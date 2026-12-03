import assert from "node:assert/strict"
import test from "node:test"
import twilio from "twilio"
import { createLoader } from "./typescript-loader.mjs"

const sid = (prefix, n) => prefix + n.toString(16).padStart(32, "0")
const credentials = { accountSid: sid("AC", 1), authToken: "2".repeat(32) }
const workspaceSid = sid("WS", 3)
const queueSid = sid("WQ", 4)
const otherQueue = sid("WQ", 5)
const conversation = sid("CH", 6)
const badConversation = sid("CH", 7)
const input = { workspaceSid, queueSid, scope: "both" }
const target = (n, assignmentStatus = "pending", relatedId = null) => ({
  id: sid("WT", n),
  assignmentStatus,
  relatedId,
})
const review = (...targets) => ({
  generatedAt: Date.now(),
  targets,
  partial: false,
})
const task = (target, overrides = {}) => ({
  sid: target.id,
  taskQueueSid: queueSid,
  assignmentStatus: target.assignmentStatus,
  attributes: JSON.stringify({ conversationSid: target.relatedId }),
  ...overrides,
})
const request = (body) =>
  new Request("http://localhost", {
    method: "POST",
    body: JSON.stringify(body),
  })
const events = (text) =>
  text
    .trim()
    .split("\n\n")
    .map((line) => JSON.parse(line.slice(6)))

function fixture({
  read,
  send = async () => {},
  closeConversation = async () => {},
  update = async () => {},
  page,
} = {}) {
  const trace = []
  const tasks = Object.assign(
    (id) => ({
      async fetchWithHttpInfo() {
        trace.push(["read", id])
        return { headers: { etag: "5" }, body: await read(id) }
      },
      async update(params) {
        trace.push(["update", id, params])
        await update(id, params)
      },
    }),
    { page }
  )
  const client = {
    taskrouter: {
      v1: {
        workspaces: (workspace) => {
          assert.equal(workspace, workspaceSid)
          return { tasks }
        },
      },
    },
    conversations: {
      v1: {
        conversations: (id) => ({
          async update(params) {
            trace.push(["close-conversation", id, params])
            await closeConversation(id, params)
          },
          messages: {
            async create(params) {
              trace.push(["send", id, params])
              await send(id, params)
            },
          },
        }),
      },
    },
  }
  return { client, trace }
}

function setup(client) {
  let clients = 0
  const load = createLoader({
    "@/lib/twilio-client": {
      getTwilioClient: () => {
        clients++
        return client
      },
    },
  })
  return {
    load,
    count: () => clients,
    POST: load("app/api/taskrouter/close-tasks-by-queue/route.ts").POST,
  }
}

test("queue listing scopes SDK pagination to the selected Workspace", async () => {
  const client = twilio(credentials.accountSid, credentials.authToken)
  const calls = []
  client.request = async (options) => {
    calls.push(options)
    const token = options.params.PageToken
    return {
      statusCode: 200,
      headers: {},
      body: {
        task_queues: [
          {
            sid: token ? otherQueue : queueSid,
            friendly_name: token ? "Outra" : "Suporte",
          },
        ],
        meta: {
          key: "task_queues",
          next_page_url: token
            ? null
            : "https://taskrouter.twilio.com/v1/TaskQueues?PageToken=opaque%2Btoken",
        },
      },
    }
  }
  const { load, count } = setup(client)
  const { POST } = load("app/api/taskrouter/queues/list/route.ts")
  for (const fields of [
    { pageToken: null },
    { pageToken: "x".repeat(2049) },
    { workspaceSid: queueSid },
  ]) {
    assert.equal(
      (await POST(request({ ...credentials, workspaceSid, ...fields }))).status,
      400
    )
  }
  assert.equal(count(), 0)
  const first = await (
    await POST(request({ ...credentials, workspaceSid }))
  ).json()
  assert.deepEqual(first, {
    queues: [{ sid: queueSid, friendlyName: "Suporte" }],
    nextPageToken: "opaque+token",
  })
  const second = await (
    await POST(
      request({ ...credentials, workspaceSid, pageToken: first.nextPageToken })
    )
  ).json()
  assert.deepEqual(second, {
    queues: [{ sid: otherQueue, friendlyName: "Outra" }],
    nextPageToken: null,
  })
  assert.ok(
    calls.every(
      ({ uri, params }) =>
        uri.endsWith(`/Workspaces/${workspaceSid}/TaskQueues`) &&
        params.PageSize === 50
    )
  )
  assert.equal(calls[1].params.PageToken, "opaque+token")
})

test("preview follows TaskRouter pages, filters ineligible tasks and reports truncation", async () => {
  const first = target(1)
  const second = target(2, "reserved", conversation)
  const third = target(3, "assigned", conversation)
  const { POST } = setup(
    fixture({
      page: async (params) => {
        assert.deepEqual(params, {
          taskQueueSid: queueSid,
          assignmentStatus: ["pending", "reserved", "assigned"],
          pageSize: 50,
        })
        return {
          instances: [
            task(first),
            task(second),
            task(target(4), { assignmentStatus: "wrapping" }),
            task(target(5), { taskQueueSid: otherQueue }),
          ],
          nextPage: async () => ({
            instances: [
              task(first),
              task(third),
              ...Array.from({ length: 998 }, (_, index) =>
                task(target(index + 10))
              ),
            ],
            nextPage: () =>
              assert.fail("stops once the preview is known to be partial"),
          }),
        }
      },
    }).client
  )
  const response = await POST(
    request({ ...credentials, ...input, previewOnly: true })
  )
  assert.equal(response.status, 200)
  const data = await response.json()
  assert.equal(data.targets.length, 1000)
  assert.deepEqual(data.targets.slice(0, 3), [first, second, third])
  assert.equal(data.partial, true)
})

test("route rejects invalid credentials, scope, message and review before creating the client", async () => {
  const { POST, count } = setup({})
  for (const fields of [
    { workspaceSid: "bad" },
    { authToken: null },
    { queueSid: workspaceSid },
    { scope: "wrapping" },
    { message: 42 },
    { message: "a".repeat(1601) },
    { previewOnly: "true" },
    { previewOnly: true, review: review(target(1)) },
    {},
    { review: review() },
    { review: review(target(1), target(1)) },
    { review: review(target(1, "wrapping")) },
    { scope: "waiting", review: review(target(1, "assigned")) },
    { review: { ...review(target(1)), generatedAt: Date.now() - 360_000 } },
  ]) {
    const response = await POST(
      request({ ...credentials, ...input, ...fields })
    )
    assert.equal(response.status, 400, JSON.stringify(fields))
    assert.equal(typeof (await response.json()).error, "string")
  }
  assert.equal((await POST(request(null))).status, 400)
  assert.equal(
    (await POST(new Request("http://localhost", { method: "POST", body: "{" })))
      .status,
    400
  )
  assert.equal(count(), 0)
})

test("empty scoped previews are read-only and upstream errors are sanitized", async () => {
  const { POST } = setup(
    fixture({
      page: async ({ assignmentStatus }) => {
        if (assignmentStatus.includes("assigned"))
          throw new Error(credentials.authToken)
        assert.deepEqual(assignmentStatus, ["pending", "reserved"])
        return { instances: [], nextPage: () => undefined }
      },
    }).client
  )
  const empty = await POST(
    request({ ...credentials, ...input, scope: "waiting", previewOnly: true })
  )
  assert.equal(empty.status, 200)
  assert.deepEqual((await empty.json()).targets, [])
  const failed = await POST(
    request({ ...credentials, ...input, scope: "assigned", previewOnly: true })
  )
  assert.equal(failed.status, 500)
  assert.equal((await failed.text()).includes(credentials.authToken), false)
})

test("execution revalidates queue and state, skips changed targets, and updates sequentially with If-Match", async () => {
  const selected = [
    target(1),
    target(2, "reserved"),
    target(3, "assigned"),
    target(4),
    target(5),
    target(6),
  ]
  const byId = new Map(selected.map((item) => [item.id, item]))
  const { client, trace } = fixture({
    read: async (id) =>
      task(byId.get(id), {
        ...(id === selected[3].id ? { taskQueueSid: otherQueue } : {}),
        ...(id === selected[4].id ? { assignmentStatus: "wrapping" } : {}),
      }),
    update: async (id) => {
      if (id === selected[5].id) throw { status: 412 }
    },
  })
  const { POST } = setup(client)
  const response = await POST(
    request({ ...credentials, ...input, review: review(...selected) })
  )
  assert.equal(response.headers.get("content-type"), "text/event-stream")
  const payloads = events(await response.text())
  assert.deepEqual(
    trace.map(([name, id]) => [name, id]),
    [
      ...selected.slice(0, 3).flatMap(({ id }) => [
        ["read", id],
        ["update", id],
      ]),
      ["read", selected[3].id],
      ["read", selected[4].id],
      ["read", selected[5].id],
      ["update", selected[5].id],
    ]
  )
  assert.deepEqual(
    trace
      .filter(([name]) => name === "update")
      .map(([, , params]) => params.assignmentStatus),
    ["canceled", "canceled", "wrapping", "canceled"]
  )
  assert.ok(
    trace
      .filter(([name]) => name === "update")
      .every(([, , params]) => params.ifMatch === "5" && params.reason)
  )
  assert.equal(payloads.filter(({ done }) => done).length, 1)
  assert.deepEqual(
    payloads.map(({ result }) => result?.status).filter(Boolean),
    ["success", "success", "success", "skipped", "skipped", "skipped"]
  )
  assert.deepEqual(
    (({ totalClosed, totalSkipped, totalErrors, totalMessagesSent }) => ({
      totalClosed,
      totalSkipped,
      totalErrors,
      totalMessagesSent,
    }))(payloads.at(-1)),
    { totalClosed: 3, totalSkipped: 3, totalErrors: 0, totalMessagesSent: 0 }
  )
})

test("execution sends once per Conversation, blocks failed groups and reports confirmed send with close failure", async () => {
  const selected = [
    target(1, "pending", conversation),
    target(2, "assigned", conversation),
    target(3, "pending", badConversation),
    target(4, "pending", badConversation),
    target(5),
    target(6, "pending", conversation),
  ]
  const byId = new Map(selected.map((item) => [item.id, item]))
  const { client, trace } = fixture({
    read: async (id) =>
      task(
        byId.get(id),
        id === selected[5].id
          ? {
              attributes: JSON.stringify({
                from: badConversation,
                channelSid: badConversation,
              }),
            }
          : {}
      ),
    send: async (id) => {
      if (id === badConversation) throw new Error(credentials.authToken)
    },
    update: async (id) => {
      if (id === selected[0].id) throw new Error(credentials.authToken)
    },
  })
  const { POST } = setup(client)
  const response = await POST(
    request({
      ...credentials,
      ...input,
      message: "  Aviso  ",
      review: review(...selected),
    })
  )
  const text = await response.text()
  const payloads = events(text)
  assert.equal(text.includes(credentials.authToken), false)
  assert.equal(text.includes("Aviso"), false)
  assert.deepEqual(
    trace.filter(([name]) => name !== "read"),
    [
      ["send", conversation, { body: "Aviso" }],
      ["close-conversation", conversation, { state: "closed" }],
      [
        "update",
        selected[0].id,
        {
          assignmentStatus: "canceled",
          ifMatch: "5",
          reason: "Encerrada em lote pelo Switchboard",
        },
      ],
      [
        "update",
        selected[1].id,
        {
          assignmentStatus: "wrapping",
          ifMatch: "5",
          reason: "Encerrada em lote pelo Switchboard",
        },
      ],
      ["send", badConversation, { body: "Aviso" }],
    ]
  )
  assert.deepEqual(
    payloads.flatMap(({ result }) => (result ? [result] : [])),
    [
      {
        id: selected[0].id,
        status: "error",
        reason: "close_failed",
        messageStatus: "sent",
      },
      { id: selected[1].id, status: "success", messageStatus: "sent" },
      {
        id: selected[2].id,
        status: "error",
        reason: "message_failed",
        messageStatus: "failed",
      },
      {
        id: selected[3].id,
        status: "error",
        reason: "message_failed",
        messageStatus: "failed",
      },
      {
        id: selected[4].id,
        status: "error",
        reason: "missing_conversation",
        messageStatus: "not_sent",
      },
      {
        id: selected[5].id,
        status: "skipped",
        reason: "changed",
        messageStatus: "not_sent",
      },
    ]
  )
  assert.equal(payloads.at(-1).totalClosed, 1)
  assert.equal(payloads.at(-1).totalErrors, 4)
  assert.equal(payloads.at(-1).totalMessagesSent, 1)
})

test("queue or state changes during message send leave the task open and retain send confirmation", async () => {
  const selected = target(1, "assigned", conversation)
  let reads = 0
  const { client, trace } = fixture({
    read: async () =>
      task(selected, ++reads === 1 ? {} : { taskQueueSid: otherQueue }),
  })
  const { POST } = setup(client)
  const payloads = events(
    await (
      await POST(
        request({
          ...credentials,
          ...input,
          message: "Aviso",
          review: review(selected),
        })
      )
    ).text()
  )
  assert.deepEqual(
    trace.map(([name]) => name),
    ["read", "send", "close-conversation", "read"]
  )
  assert.deepEqual(payloads.find(({ result }) => result).result, {
    id: selected.id,
    status: "skipped",
    messageStatus: "sent",
    reason: "changed",
  })
  assert.equal(payloads.at(-1).totalMessagesSent, 1)
})

test("abort during an in-flight read or send prevents later writes and targets", async () => {
  const { closeTasksByQueue } = createLoader()(
    "features/taskrouter/lib/close-tasks-by-queue.ts"
  )
  const selected = target(1, "assigned", conversation)
  for (const phase of ["read", "send"]) {
    const controller = new AbortController()
    const { client, trace } = fixture({
      read: async () => {
        if (phase === "read") controller.abort()
        return task(selected)
      },
      send: async () => controller.abort(),
    })
    await assert.rejects(
      closeTasksByQueue(
        { ...input, message: "Aviso" },
        review(selected, target(2)),
        client,
        () => {},
        controller.signal
      ),
      { name: "AbortError" }
    )
    assert.deepEqual(
      trace.map(([name]) => name),
      phase === "read" ? ["read"] : ["read", "send"]
    )
  }
})

test("aborting a preview prevents fetching the next page", async () => {
  const { previewCloseTasksByQueue } = createLoader()(
    "features/taskrouter/lib/close-tasks-by-queue.ts"
  )
  const controller = new AbortController()
  const { client, trace } = fixture({
    page: async () => {
      controller.abort()
      return {
        instances: [task(target(1))],
        nextPage: () =>
          assert.fail("should not request the next page after abort"),
      }
    },
  })
  await assert.rejects(
    previewCloseTasksByQueue(input, client, controller.signal),
    {
      name: "AbortError",
    }
  )
  assert.deepEqual(trace, [])
})

test("SDK wire contract paginates the preview and sends only a versioned Task state update", async () => {
  const client = twilio(credentials.accountSid, credentials.authToken)
  const selected = target(1, "assigned")
  const taskBody = {
    sid: selected.id,
    task_queue_sid: queueSid,
    workspace_sid: workspaceSid,
    assignment_status: "assigned",
    attributes: "{}",
  }
  const calls = []
  client.request = async (options) => {
    calls.push(options)
    if (calls.length === 1) {
      return {
        statusCode: 200,
        headers: {},
        body: {
          tasks: [],
          meta: {
            key: "tasks",
            next_page_url: `https://taskrouter.twilio.com/v1/Workspaces/${workspaceSid}/Tasks?PageToken=next`,
          },
        },
      }
    }
    if (calls.length === 2) {
      return {
        statusCode: 200,
        headers: {},
        body: {
          tasks: [taskBody],
          meta: { key: "tasks", next_page_url: null },
        },
      }
    }
    return { statusCode: 200, headers: { etag: '"7"' }, body: taskBody }
  }
  const { POST } = setup(client)
  const options = { ...credentials, ...input, scope: "assigned" }
  const preview = await (
    await POST(request({ ...options, previewOnly: true }))
  ).json()
  assert.deepEqual(preview.targets, [selected])
  const payloads = events(
    await (await POST(request({ ...options, review: preview }))).text()
  )
  assert.equal(payloads.at(-1).totalClosed, 1)
  assert.deepEqual(calls[0].params, {
    TaskQueueSid: queueSid,
    AssignmentStatus: ["assigned"],
    PageSize: 50,
  })
  assert.ok(calls[1].uri.endsWith("Tasks?PageToken=next"))
  assert.ok(calls[2].uri.endsWith(`/Tasks/${selected.id}`))
  assert.ok(calls[3].uri.endsWith(`/Tasks/${selected.id}`))
  assert.deepEqual(
    calls.map(({ method }) => method.toUpperCase()),
    ["GET", "GET", "GET", "POST"]
  )
  assert.equal(calls[3].headers["If-Match"], '"7"')
  assert.deepEqual(calls[3].data, {
    AssignmentStatus: "wrapping",
    Reason: "Encerrada em lote pelo Switchboard",
  })
})

test("sends through the Conversation service explicitly linked by the task", async () => {
  const serviceSid = sid("IS", 8)
  const selected = target(1, "pending", conversation)
  const { client, trace } = fixture({
    read: async () =>
      task(selected, {
        attributes: JSON.stringify({
          conversationSid: conversation,
          chatServiceSid: serviceSid,
        }),
      }),
  })
  client.conversations.v1.services = (service) => {
    assert.equal(service, serviceSid)
    return { conversations: client.conversations.v1.conversations }
  }
  const { POST } = setup(client)
  const response = await POST(
    request({
      ...credentials,
      ...input,
      message: "Aviso",
      review: review(selected),
    })
  )
  const payloads = events(await response.text())
  assert.deepEqual(
    trace.map(([name]) => name),
    ["read", "send", "close-conversation", "read", "update"]
  )
  assert.equal(payloads.at(-1).totalMessagesSent, 1)
  assert.equal(payloads.at(-1).totalClosed, 1)
})

test("closes the Conversation once without a message and blocks the group after a close failure", async () => {
  const selected = [
    target(1, "pending", conversation),
    target(2, "pending", conversation),
    target(3, "pending", badConversation),
    target(4, "pending", badConversation),
  ]
  const byId = new Map(selected.map((item) => [item.id, item]))
  const { client, trace } = fixture({
    read: async (id) => task(byId.get(id)),
    closeConversation: async (id) => {
      if (id === badConversation) throw new Error(credentials.authToken)
    },
  })
  const { POST } = setup(client)
  const text = await (
    await POST(
      request({ ...credentials, ...input, review: review(...selected) })
    )
  ).text()
  const payloads = events(text)
  assert.equal(text.includes(credentials.authToken), false)
  assert.deepEqual(
    trace.filter(([name]) => name !== "read").map(([name, id]) => [name, id]),
    [
      ["close-conversation", conversation],
      ["update", selected[0].id],
      ["update", selected[1].id],
      ["close-conversation", badConversation],
    ]
  )
  assert.deepEqual(
    payloads.flatMap(({ result }) =>
      result ? [result.status + ":" + (result.reason ?? "")] : []
    ),
    [
      "success:",
      "success:",
      "error:conversation_close_failed",
      "error:conversation_close_failed",
    ]
  )
  assert.equal(payloads.at(-1).totalMessagesSent, 0)
})

test("a Task already finished by Flex after the Conversation closes counts as closed without a second update", async () => {
  const selected = target(1, "assigned", conversation)
  let reads = 0
  const { client, trace } = fixture({
    read: async () =>
      task(selected, ++reads === 1 ? {} : { assignmentStatus: "wrapping" }),
  })
  const { POST } = setup(client)
  const payloads = events(
    await (
      await POST(
        request({ ...credentials, ...input, review: review(selected) })
      )
    ).text()
  )
  assert.deepEqual(
    trace.map(([name]) => name),
    ["read", "close-conversation", "read"]
  )
  assert.equal(payloads.at(-1).totalClosed, 1)
  assert.equal(payloads.at(-1).totalErrors, 0)
})

test("a Conversation already in its final closed state skips the message and still closes the Task", async () => {
  const selected = [
    target(1, "pending", conversation),
    target(2, "assigned", conversation),
  ]
  const byId = new Map(selected.map((item) => [item.id, item]))
  const { client, trace } = fixture({
    read: async (id) => task(byId.get(id)),
    send: async () => {
      throw { status: 400, code: 50377 }
    },
  })
  const { POST } = setup(client)
  const payloads = events(
    await (
      await POST(
        request({
          ...credentials,
          ...input,
          message: "Aviso",
          review: review(...selected),
        })
      )
    ).text()
  )
  assert.deepEqual(
    trace.filter(([name]) => name !== "read").map(([name, id]) => [name, id]),
    [
      ["send", conversation],
      ["update", selected[0].id],
      ["update", selected[1].id],
    ]
  )
  assert.deepEqual(
    payloads.flatMap(({ result }) => (result ? [result] : [])),
    [
      { id: selected[0].id, status: "success", messageStatus: "not_sent" },
      { id: selected[1].id, status: "success", messageStatus: "not_sent" },
    ]
  )
  assert.equal(payloads.filter(({ level }) => level === "warning").length, 1)
  assert.equal(payloads.at(-1).totalMessagesSent, 0)
  assert.equal(payloads.at(-1).totalClosed, 2)
})
