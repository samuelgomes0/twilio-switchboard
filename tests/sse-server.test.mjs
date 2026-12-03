import assert from "node:assert/strict"
import test from "node:test"
import { setTimeout as delay } from "node:timers/promises"
import { createLoader } from "./typescript-loader.mjs"

const credentials = {
  accountSid: `AC${"1".repeat(32)}`,
  authToken: "2".repeat(32),
}
const workspaceSid = `WS${"3".repeat(32)}`

const flows = [
  ["conversations/close-by-number", "conversations/close", "closeConversations", { participants: ["11999999999"] }, { totalClosed: 2, totalErrors: 0 }],
  ["taskrouter/add-skill-to-workers", "taskrouter/assign-workers", "assignWorkersToQueue", { workspaceSid, skill: "skill", emails: ["worker"] }, { totalUpdated: 2, totalSkipped: 1, totalErrors: 0 }],
  ["taskrouter/set-worker-feature-status", "taskrouter/update-worker-feature", "updateWorkerFeature", { workspaceSid: `WS${"0".repeat(32)}`, workerSids: [`WK${"0".repeat(32)}`], feature: "feature", enabled: false }, { totalUpdated: 2, totalErrors: 0 }],
]

for (const [endpoint, lib, operationName, input, result] of flows) {
  const [domain, action] = lib.split("/")
  function route(operation) {
    const load = createLoader()
    const original = load("features/conversations/lib/close.ts")
    return createLoader({
      "@/lib/twilio-client": { getTwilioClient: () => ({}) },
      [`@/features/${domain}/lib/${action}`]: { ...original, [operationName]: operation },
    })(`app/api/${endpoint}/route.ts`).POST
  }
  const request = signal => ({ json: async () => ({ ...input, ...credentials }), signal })

  test(`${endpoint}: preserves headers, UTF-8 event bytes, completion fields and closing`, async () => {
    const event = 'data: {"level":"info","message":"ação 😀"}\n\n'
    const POST = route(async (...args) => { args[2](event); return result })
    const response = await POST(request(new AbortController().signal))
    assert.deepEqual(Object.fromEntries(response.headers), {
      "cache-control": "no-cache", "connection": "keep-alive",
      "content-type": "text/event-stream", "x-accel-buffering": "no",
    })
    const text = await response.text()
    assert.ok(text.includes(event))
    assert.ok(text.endsWith("\n\n"))
    const events = text.trim().split("\n\n").map(line => JSON.parse(line.slice(5)))
    const last = events.at(-1)
    assert.equal(last.done, true)
    for (const [key, value] of Object.entries(result)) assert.equal(last[key], value)
    assert.equal(last.level, "success")
    assert.equal(events.length, action === "close" || action === "assign-workers" ? 3 : 2)
  })

  test(`${endpoint}: unexpected operation errors become a sanitized final event`, async () => {
    const response = await route(async () => { throw new Error("private failure") })(request(new AbortController().signal))
    const text = await response.text()
    assert.equal(text.includes("private failure"), false)
    const last = JSON.parse(text.trim().split("\n\n").at(-1).slice(5))
    assert.equal(last.done, true)
    assert.equal(last.level, "error")
  })

  test(`${endpoint}: abort propagates and the response body closes without consumer cancellation`, async () => {
    for (const mode of ["request", "response", "preaborted"]) {
      const controller = new AbortController()
      if (mode === "preaborted") controller.abort()
      let receivedSignal
      let finish
      const gate = new Promise(resolve => { finish = resolve })
      const response = await route(async (...args) => {
        receivedSignal = args[3]
        await gate
        return result
      })(request(controller.signal))
      const reader = response.body.getReader()
      if (mode === "request") controller.abort()
      if (mode === "response") await reader.cancel()
      if (mode === "preaborted") assert.equal(receivedSignal, undefined)
      else assert.equal(receivedSignal?.aborted, true)
      finish()
      const timeout = new AbortController()
      try {
        const readToEnd = async () => {
          while (!(await reader.read()).done) {}
        }
        await Promise.race([
          readToEnd(),
          delay(1000, undefined, { signal: timeout.signal }).then(() => {
            assert.fail(`SSE body did not close after ${mode}`)
          }),
        ])
      } finally {
        timeout.abort()
        reader.releaseLock()
      }
    }
  })
}

test("skill assignment validates level before creating the client and preserves zero and absence", async () => {
  let clientsCreated = 0
  const receivedLevels = []
  const { POST } = createLoader({
    "@/lib/twilio-client": { getTwilioClient: () => { clientsCreated++; return {} } },
    "@/features/taskrouter/lib/assign-workers": {
      assignWorkersToQueue: async ({ level }) => {
        receivedLevels.push(level)
        return { totalUpdated: 1, totalSkipped: 0, totalErrors: 0 }
      },
    },
  })("app/api/taskrouter/add-skill-to-workers/route.ts")
  const submit = optionalFields => POST(new Request("http://localhost", {
    method: "POST",
    body: JSON.stringify({ ...credentials, workspaceSid, skill: "skill", emails: ["worker"], ...optionalFields }),
  }))

  for (const level of [true, false, [], [0], {}, "", " ", "bad", -1, 6, "Infinity"]) {
    const response = await submit({ level })
    assert.equal(response.status, 400, JSON.stringify(level))
    assert.equal(typeof (await response.json()).error, "string")
  }
  assert.equal(clientsCreated, 0)
  assert.deepEqual(receivedLevels, [])

  for (const fields of [{}, { level: null }, { level: 0 }, { level: " 0 " }, { level: 2.5 }, { level: "5" }]) {
    const response = await submit(fields)
    assert.equal(response.status, 200)
    await response.text()
  }
  assert.equal(clientsCreated, 6)
  assert.deepEqual(receivedLevels, [null, null, 0, 0, 2.5, 5])
})

test("SSE serialization retains JSON escaping, field overwrite order and exceptions", () => {
  const { sseEvent } = createLoader()("features/conversations/lib/close.ts")
  assert.equal(sseEvent("info", "ação\n😀"), 'data: {"level":"info","message":"ação\\n😀"}\n\n')
  assert.equal(sseEvent("info", "old", { level: "warning", message: "new", done: true }), 'data: {"level":"warning","message":"new","done":true}\n\n')
  assert.throws(() => sseEvent("info", "message", { value: 1n }), TypeError)
})
