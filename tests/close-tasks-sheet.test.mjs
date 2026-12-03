import assert from "node:assert/strict"
import test from "node:test"
import { componentHarness } from "./component-harness.mjs"

const sid = (prefix, digit) => prefix + digit.repeat(32)
const environment = {
  id: "sheet-test",
  name: "Ambiente simulado",
  accountSid: sid("AC", "1"),
  authToken: "2".repeat(32),
  workspace: { sid: sid("WS", "3"), friendlyName: "Atendimento" },
}
const queue = { sid: sid("WQ", "4"), friendlyName: "Fila de teste" }
const targets = [
  {
    id: sid("WT", "5"),
    relatedId: sid("CH", "6"),
    assignmentStatus: "pending",
  },
  { id: sid("WT", "7"), relatedId: null, assignmentStatus: "reserved" },
]
const confirmed = {
  id: targets[0].id,
  status: "success",
  messageStatus: "sent",
}
const tick = () => new Promise((resolve) => setImmediate(resolve))

function setup(t, { previewTargets = targets } = {}) {
  const previous = globalThis.fetch
  const requests = []
  let controller
  const encoder = new TextEncoder()
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "/api/taskrouter/close-tasks-by-queue")
    const body = JSON.parse(options.body)
    requests.push({ body, signal: options.signal })
    if (body.previewOnly) {
      return Response.json({
        generatedAt: Date.now(),
        targets: previewTargets,
        partial: false,
      })
    }
    return new Response(
      new ReadableStream({
        start(stream) {
          controller = stream
          options.signal.addEventListener(
            "abort",
            () => stream.error(options.signal.reason),
            { once: true }
          )
        },
      })
    )
  }
  t.after(() => {
    globalThis.fetch = previous
  })
  const harness = componentHarness(
    "features/taskrouter/components/close-tasks-by-queue-form.tsx",
    "CloseTasksByQueueForm",
    {
      "@/features/environments/context": {
        useEnvironment: () => ({ activeEnvironment: environment }),
      },
    }
  )
  t.after(() => harness.dispose())
  const render = () => {
    harness.render()
    harness.flushEffects()
  }
  const component = (name) => harness.find((node) => node.type?.name === name)
  const submit = () =>
    component("OperationForm").props.onSubmit({ preventDefault() {} })
  const analyze = () =>
    component("OperationForm")
      .props.actions.props.children.find(
        (node) => node.props?.id === "close-tasks-analyze"
      )
      .props.onClick()
  const confirm = () => component("AlertDialogAction").props.onClick
  const sheet = () => component("CloseTasksSheet").props
  render()
  component("QueuePicker").props.onSelect(queue)
  render()
  return {
    requests,
    render,
    submit,
    analyze,
    confirm,
    sheet,
    alert: () => component("AlertDialogRoot").props,
    send(payload) {
      controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`))
    },
    end() {
      controller.close()
    },
  }
}

test("sheet starts only from a confirmed preview and consumes one execution for a double submit", async (t) => {
  const flow = setup(t)
  flow.submit()
  assert.equal(flow.alert().open, false)
  assert.equal(flow.requests.length, 0)

  flow.analyze()
  await tick()
  flow.render()
  flow.submit()
  flow.render()
  assert.equal(flow.alert().open, true)
  assert.equal(flow.sheet().open, false)
  assert.equal(flow.requests.length, 1)

  const confirm = flow.confirm()
  confirm()
  confirm()
  flow.render()
  assert.equal(flow.requests.length, 2)
  assert.deepEqual(flow.requests[1].body.review.targets, targets)
  assert.equal(flow.requests[1].body.workspaceSid, environment.workspace.sid)
  assert.equal(flow.sheet().open, true)
  assert.equal(flow.sheet().status, "running")

  flow.send({ level: "success", message: "Confirmada", result: confirmed })
  await tick()
  flow.render()
  flow.sheet().onCancel()
  await tick()
  flow.render()
  assert.equal(flow.requests[1].signal.aborted, true)
  assert.equal(flow.sheet().status, "cancelled")
  assert.deepEqual(flow.sheet().results, [
    confirmed,
    { id: targets[1].id, status: "pending" },
  ])
  assert.equal(flow.sheet().totals, null)
  assert.equal(flow.requests.length, 2)
})

test("empty preview cannot enter confirmation or open the execution sheet", async (t) => {
  const flow = setup(t, { previewTargets: [] })
  flow.analyze()
  await tick()
  flow.render()
  flow.submit()
  flow.render()
  assert.equal(flow.alert().open, false)
  assert.equal(flow.sheet().open, false)
  assert.equal(flow.requests.length, 1)
})

test("a final SSE error remains an error and keeps per-target confirmations", async (t) => {
  const flow = setup(t)
  flow.analyze()
  await tick()
  flow.render()
  flow.submit()
  flow.render()
  flow.confirm()()
  flow.send({ level: "success", message: "Confirmada", result: confirmed })
  flow.send({ level: "error", message: "Falha", done: true, totalErrors: 0 })
  await tick()
  flow.render()
  assert.equal(flow.sheet().status, "running")
  flow.end()
  await tick()
  flow.render()
  assert.equal(flow.sheet().status, "error")
  assert.deepEqual(flow.sheet().results, [
    confirmed,
    { id: targets[1].id, status: "pending" },
  ])
  assert.equal(flow.sheet().totals, null)
})
