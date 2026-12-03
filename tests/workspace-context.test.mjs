import assert from "node:assert/strict"
import test from "node:test"
import { createLoader } from "./typescript-loader.mjs"
import { componentHarness } from "./component-harness.mjs"

const sid = `WS${"1".repeat(32)}`
const otherSid = `WS${"2".repeat(32)}`
const credentials = {
  accountSid: `AC${"1".repeat(32)}`,
  authToken: "0".repeat(32),
}
const workspace = { sid, friendlyName: "Atendimento" }
const environmentWithoutWorkspace = {
  id: "environment-a",
  name: "Teste",
  ...credentials,
}
const environment = { ...environmentWithoutWorkspace, workspace }
const request = (body) =>
  new Request("http://localhost/api/taskrouter/workspaces/list", {
    method: "POST",
    body: JSON.stringify(body),
  })
const tick = () => new Promise((resolve) => setImmediate(resolve))

function browser(t) {
  const keys = [
    "window",
    "localStorage",
    "requestAnimationFrame",
    "cancelAnimationFrame",
  ]
  const previous = new Map(
    keys.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)])
  )
  const storage = new Map()
  const events = []
  const frames = []
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      dispatchEvent: (event) => events.push(event.type),
      location: { href: "http://localhost/taskrouter/gerenciar-workers" },
      history: { replaceState() {} },
    },
  })
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
  })
  globalThis.requestAnimationFrame = (callback) => {
    frames.push(callback)
    return frames.length
  }
  globalThis.cancelAnimationFrame = () => {}
  t.after(() => {
    for (const key of keys) {
      const descriptor = previous.get(key)
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    }
  })
  return {
    storage,
    events,
    flush: () => {
      while (frames.length) frames.shift()()
    },
  }
}

test("Workspace listing maps only public selection fields and opaque pagination", async () => {
  let options
  const { listWorkspaces } = createLoader()(
    "features/taskrouter/lib/workspaces.ts"
  )
  const result = await listWorkspaces(
    {
      taskrouter: {
        v1: {
          workspaces: {
            page: async (input) => {
              options = input
              return {
                instances: [
                  {
                    ...workspace,
                    accountSid: credentials.accountSid,
                    extra: "internal",
                  },
                ],
                nextPageUrl:
                  "https://taskrouter.twilio.com/v1/Workspaces?PageToken=opaque%20next",
              }
            },
          },
        },
      },
    },
    "opaque current"
  )
  assert.deepEqual(options, { pageSize: 50, pageToken: "opaque current" })
  assert.deepEqual(result, {
    workspaces: [workspace],
    nextPageToken: "opaque next",
  })
})

test("Workspace route rejects malformed bodies, credentials and page tokens before creating a client", async () => {
  let clients = 0
  const { POST } = createLoader({
    "@/lib/twilio-client": {
      getTwilioClient: () => {
        clients++
        return {}
      },
    },
  })("app/api/taskrouter/workspaces/list/route.ts")
  for (const body of [
    null,
    [],
    {},
    { ...credentials, pageToken: 7 },
    { ...credentials, pageToken: "" },
    { ...credentials, pageToken: "x".repeat(2049) },
    { ...credentials, accountSid: "ACbad" },
  ]) {
    assert.equal((await POST(request(body))).status, 400)
  }
  assert.equal(
    (await POST(new Request("http://localhost", { method: "POST", body: "{" })))
      .status,
    400
  )
  assert.equal(clients, 0)
})

test("Workspace route forwards credentials in the body and sanitizes upstream failures", async () => {
  const received = []
  const client = {}
  const route = (failure = false) =>
    createLoader({
      "@/lib/twilio-client": {
        getTwilioClient: (...args) => {
          received.push(args)
          return client
        },
      },
      "@/features/taskrouter/lib/workspaces": {
        listWorkspaces: async (...args) => {
          assert.deepEqual(args, [client, "opaque"])
          if (failure) throw new Error(credentials.authToken)
          return { workspaces: [workspace], nextPageToken: null }
        },
      },
    })("app/api/taskrouter/workspaces/list/route.ts").POST
  const response = await route()(
    request({ ...credentials, pageToken: "opaque" })
  )
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    workspaces: [workspace],
    nextPageToken: null,
  })
  assert.deepEqual(received[0], [credentials.accountSid, credentials.authToken])
  const failed = await route(true)(
    request({ ...credentials, pageToken: "opaque" })
  )
  assert.equal(failed.status, 500)
  assert.equal((await failed.text()).includes(credentials.authToken), false)
})

test("environment storage keeps legacy choices and Variables without using them as bindings", async (t) => {
  const { storage } = browser(t)
  const { getEnvironments, mutateEnvironments } = createLoader()(
    "features/environments/storage.ts"
  )
  const key = "twilio-environments"
  const legacyKey = `switchboard:taskrouter-workspace:${environment.id}`
  const legacy = environmentWithoutWorkspace
  const other = {
    ...environment,
    id: "environment-b",
    workspace: { ...workspace, sid: otherSid },
  }
  storage.set(key, JSON.stringify([legacy, other]))
  storage.set(legacyKey, JSON.stringify(workspace))
  storage.set("switchboard:workspace-sids", JSON.stringify([sid]))
  assert.deepEqual(getEnvironments(), [legacy, other])
  assert.equal(
    await mutateEnvironments(() => [
      { ...legacy, workspace: { sid: "invalid", friendlyName: "" } },
    ]),
    false
  )
  assert.deepEqual(getEnvironments(), [legacy, other])
  assert.equal(
    await mutateEnvironments((current) =>
      current.map((entry) => (entry.id === legacy.id ? environment : entry))
    ),
    true
  )
  assert.deepEqual(getEnvironments(), [environment, other])
  assert.equal(storage.get(legacyKey), JSON.stringify(workspace))
  assert.equal(storage.get("switchboard:workspace-sids"), JSON.stringify([sid]))
})

test("TaskRouter gate only mounts operation forms for the active environment's explicit binding", () => {
  let activeEnvironment = null
  const children = "operation"
  const harness = componentHarness(
    "features/taskrouter/components/workspace-context.tsx",
    "TaskrouterWorkspaceGate",
    {
      "@/features/environments/context": {
        useEnvironment: () => ({ activeEnvironment }),
      },
    },
    { children }
  )
  assert.notEqual(harness.render(), children)
  activeEnvironment = { ...environment, workspace: null }
  assert.equal(harness.render().type.name, "WorkspaceRequired")
  activeEnvironment = environment
  assert.equal(harness.render(), children)
  activeEnvironment = { ...environment, id: "unbound", workspace: undefined }
  assert.equal(harness.render().type.name, "WorkspaceRequired")
})

test("changing the active binding increments the environment revision and switching restores only the new binding", async (t) => {
  const { flush } = browser(t)
  const other = { ...environment, id: "environment-b", workspace: null }
  let environments = [environment, other]
  let activeId = environment.id
  let refresh
  const harness = componentHarness(
    "features/environments/context.tsx",
    "EnvironmentProvider",
    {
      "@/features/environments/storage": {
        getEnvironments: () => environments,
        getActiveEnvironmentId: () => activeId,
        setActiveEnvironmentId: (id) => {
          activeId = id
          return true
        },
        subscribeEnvironments: (listener) => {
          refresh = listener
          return () => {}
        },
        mutateEnvironments: async (change) => {
          environments = change(environments)
          refresh()
          return true
        },
      },
      "@/lib/unsaved-changes": { confirmDiscardChanges: () => true },
    }
  )
  const render = () => harness.render().props.value
  render()
  harness.flushEffects()
  flush()
  assert.equal(render().activeEnvironment.workspace.sid, sid)
  assert.equal(render().activeEnvironmentRevision, 0)
  const binding = { sid: otherSid, friendlyName: "Financeiro" }
  await render().updateEnvironment(environment.id, {
    ...environment,
    workspace: binding,
  })
  assert.deepEqual(render().activeEnvironment.workspace, binding)
  assert.equal(render().activeEnvironmentRevision, 1)
  await render().updateEnvironment(environment.id, {
    ...environmentWithoutWorkspace,
    authToken: "9".repeat(32),
  })
  assert.deepEqual(render().activeEnvironment.workspace, binding)
  assert.equal(render().activeEnvironmentRevision, 2)
  render().setActive(other.id)
  assert.equal(render().activeEnvironment.workspace, null)
  render().setActive(environment.id)
  assert.deepEqual(render().activeEnvironment.workspace, binding)
  await render().updateEnvironment(environment.id, {
    ...environmentWithoutWorkspace,
    accountSid: `AC${"2".repeat(32)}`,
  })
  assert.equal(render().activeEnvironment.workspace, null)
  harness.dispose()
})

test("Task history can only replay within the binding and a remount aborts the pending request", async (t) => {
  const { storage, flush } = browser(t)
  const calls = []
  const taskSid = `WT${"3".repeat(32)}`
  storage.set(
    `switchboard:search-tasks-history:${environment.id}`,
    JSON.stringify([
      {
        workspaceSid: otherSid,
        mode: "phone",
        phone: "+551100000000",
        ts: 0,
        count: 0,
      },
      { mode: "phone", phone: "+551100000001", ts: 0, count: 0 },
      {
        workspaceSid: sid,
        mode: "sid",
        taskSid,
        ts: 0,
        assignmentStatus: "pending",
      },
    ])
  )
  const previous = globalThis.fetch
  globalThis.fetch = async (url, options) => {
    calls.push({ url, body: JSON.parse(options.body), signal: options.signal })
    return new Promise((_, reject) => {
      options.signal.addEventListener(
        "abort",
        () => reject(options.signal.reason),
        { once: true }
      )
    })
  }
  t.after(() => {
    globalThis.fetch = previous
  })
  const harness = componentHarness(
    "features/taskrouter/components/search-tasks-form.tsx",
    "SearchTasksForm",
    {
      "@/features/environments/context": {
        useEnvironment: () => ({ activeEnvironment: environment }),
      },
    },
    { initialPhone: "+5511999999999", workspaceSid: otherSid }
  )
  harness.render()
  harness.flushEffects()
  flush()
  harness.render()
  assert.equal(calls.length, 0)
  const history = harness.find((node) => node.type?.name === "RecentHistory")
  const items = history.props.children
  assert.equal(items.length, 1)
  items[0].props.onSelect()
  assert.equal(calls.length, 1)
  assert.equal(calls[0].body.workspaceSid, sid)
  assert.equal(calls[0].body.taskSid, taskSid)
  harness.dispose()
  assert.equal(calls[0].signal.aborted, true)
  await tick()
  assert.equal(
    JSON.parse(
      storage.get(`switchboard:search-tasks-history:${environment.id}`)
    ).length,
    3
  )
})

test("queue search filters locally between keystrokes and then follows subsequent page tokens", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] })
  const previous = globalThis.fetch
  const calls = []
  const currentQueue = { sid: `WQ${"1".repeat(32)}`, friendlyName: "Suporte" }
  const laterQueue = { sid: `WQ${"2".repeat(32)}`, friendlyName: "Financeiro" }
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "/api/taskrouter/queues/list")
    const body = JSON.parse(options.body)
    calls.push(body)
    assert.equal(body.workspaceSid, sid)
    switch (body.pageToken) {
      case undefined:
        return Response.json({ queues: [currentQueue], nextPageToken: "next" })
      case "next":
        return Response.json({ queues: [], nextPageToken: "last" })
      case "last":
        return Response.json({ queues: [laterQueue], nextPageToken: null })
      default:
        assert.fail("unexpected page token")
    }
  }
  t.after(() => {
    globalThis.fetch = previous
  })
  const harness = componentHarness(
    "features/taskrouter/components/queue-picker.tsx",
    "QueuePicker",
    {
      "@/features/environments/context": {
        useEnvironment: () => ({ activeEnvironment: environment }),
      },
    },
    { id: "queue", workspaceSid: sid, value: null, onSelect() {} }
  )
  function type(value) {
    harness
      .find((node) => node.props?.id === "queue")
      .props.onChange({ target: { value } })
    harness.render()
    harness.flushEffects()
  }
  const option = (queue) =>
    harness.find(
      (node) => node.props?.role === "option" && node.props.id === `queue-options-${queue.sid}`
    )
  harness.render()
  harness.flushEffects()
  await tick()
  harness.render()
  assert.deepEqual(
    calls.map(({ pageToken }) => pageToken),
    [undefined]
  )
  harness.find((node) => node.props?.id === "queue").props.onFocus()
  harness.render()
  assert.ok(option(currentQueue))
  for (const value of ["f", "fi", "fin"]) {
    type(value)
    assert.equal(option(currentQueue), null)
    t.mock.timers.tick(100)
    assert.equal(calls.length, 1)
  }
  t.mock.timers.tick(200)
  await tick()
  await tick()
  harness.render()
  assert.deepEqual(
    calls.map(({ pageToken }) => pageToken),
    [undefined, "next", "last"]
  )
  assert.ok(option(laterQueue))
  assert.equal(option(currentQueue), null)
  harness.dispose()
})

test("individual Worker mode requires a lookup, uses its canonical SID and keeps batch targets separate", (t) => {
  browser(t)
  const harness = componentHarness(
    "features/taskrouter/components/worker-management-form.tsx",
    "WorkerManagementForm",
    {
      "@/features/environments/context": {
        useEnvironment: () => ({ activeEnvironment: environment }),
      },
    }
  )
  let context = harness.render().props.value
  assert.equal(context.mode, "individual")
  const navigation = () =>
    harness.find(
      (node) => node.props?.["aria-label"] === "Operações de Workers"
    )
  assert.equal(navigation(), null)
  assert.equal(context.canWrite, false)
  assert.equal(
    context.acquireOperation("skills", () => {}),
    null
  )
  context.setIdentifier("Nome amigável")
  context = harness.render().props.value
  const worker = {
    sid: `WK${"1".repeat(32)}`,
    workspaceSid: sid,
    friendlyName: "Agente",
    attributes: "{}",
  }
  context.setSelectedWorker(worker, sid, "Nome amigável")
  context = harness.render().props.value
  assert.equal(context.canWrite, true)
  assert.ok(navigation())
  assert.deepEqual(context.workers, [worker.sid])
  const release = context.acquireOperation("features", () => {})
  context.setMode("batch")
  context.setIdentifier("other")
  assert.equal(harness.render().props.value.mode, "individual")
  assert.equal(harness.render().props.value.identifier, "Nome amigável")
  release()
  context = harness.render().props.value
  assert.equal(context.refreshRevision, 1)
  context.setMode("batch")
  context = harness.render().props.value
  assert.deepEqual(context.workers, [""])
  context.setWorkers(["batch-a", "batch-b"])
  context = harness.render().props.value
  assert.deepEqual(context.workers, ["batch-a", "batch-b"])
  context.setMode("individual")
  context = harness.render().props.value
  assert.equal(context.identifier, "Nome amigável")
  assert.deepEqual(context.workers, [])
  assert.equal(context.canWrite, false)
  context.setIdentifier("Outro agente")
  context = harness.render().props.value
  assert.equal(context.selectedWorker, null)
  assert.equal(navigation(), null)
  assert.equal(context.canWrite, false)
  context.setMode("batch")
  context = harness.render().props.value
  assert.deepEqual(context.workers, ["batch-a", "batch-b"])
  assert.ok(navigation())
})

test("Worker state distinguishes false, zero and absent values without mutating attributes", () => {
  const { readWorkerConfiguration } = createLoader()(
    "features/taskrouter/lib/worker-configuration.ts"
  )
  const raw = JSON.stringify({
    routing: { skills: ["zero", "unset"], levels: { zero: 0 } },
    config_overrides: {
      features: {
        disabled: { enabled: false },
        unknown: {},
        active: { enabled: true },
      },
    },
  })
  assert.deepEqual(readWorkerConfiguration(raw), {
    skills: [
      { name: "zero", level: 0 },
      { name: "unset", level: null },
    ],
    features: [
      { name: "disabled", enabled: false },
      { name: "unknown", enabled: null },
      { name: "active", enabled: true },
    ],
  })
  for (const invalid of [
    "{",
    "null",
    "[]",
    '{"routing":{"skills":4}}',
    '{"config_overrides":{"features":[]}}',
  ])
    assert.equal(readWorkerConfiguration(invalid), null)
  assert.deepEqual(readWorkerConfiguration("{}"), { skills: [], features: [] })
})

test("individual Worker re-reads after a write without duplicating query history", async (t) => {
  const { storage, flush } = browser(t)
  const previous = globalThis.fetch
  let reads = 0
  const worker = {
    sid: `WK${"1".repeat(32)}`,
    workspaceSid: sid,
    friendlyName: "Agente",
    activityName: "Available",
    attributes: "{}",
    dateCreated: null,
    dateUpdated: null,
    dateStatusChanged: null,
  }
  globalThis.fetch = async () => {
    reads++
    return Response.json({
      worker: {
        ...worker,
        attributes: JSON.stringify({
          config_overrides: { features: { flag: { enabled: reads > 1 } } },
        }),
      },
    })
  }
  t.after(() => {
    globalThis.fetch = previous
  })
  const management = {
    workspaceSid: sid,
    identifier: "Nome amigável",
    runningTab: null,
    refreshRevision: 0,
    selectedWorker: null,
    setSelectedWorker(value) {
      this.selectedWorker = value
    },
    setWorkerLoading() {},
    setIdentifier() {},
  }
  const harness = componentHarness(
    "features/taskrouter/components/fetch-worker-form.tsx",
    "FetchWorkerForm",
    {
      "@/features/environments/context": {
        useEnvironment: () => ({ activeEnvironment: environment }),
      },
      "./worker-management-context": { useWorkerManagement: () => management },
    }
  )
  harness.render()
  harness.flushEffects()
  flush()
  harness.render()
  harness.flushEffects()
  harness
    .find((node) => typeof node.props?.onSubmit === "function")
    .props.onSubmit({ preventDefault() {} })
  await tick()
  harness.render()
  harness.flushEffects()
  assert.equal(reads, 1)
  assert.equal(management.selectedWorker.sid, worker.sid)
  management.refreshRevision++
  harness.render()
  harness.flushEffects()
  await tick()
  harness.render()
  harness.flushEffects()
  assert.equal(reads, 2)
  assert.equal(
    JSON.parse(management.selectedWorker.attributes).config_overrides.features
      .flag.enabled,
    true
  )
  const history = JSON.parse(
    storage.get(`switchboard:fetch-worker-history:${environment.id}`)
  )
  assert.equal(history.length, 1)
  harness.dispose()
})

test("individual plugin editing pre-fills an existing false override instead of enabling it", () => {
  const selectedWorker = {
    sid: `WK${"1".repeat(32)}`,
    workspaceSid: sid,
    friendlyName: "Agente",
    attributes: JSON.stringify({
      config_overrides: { features: { existing: { enabled: false } } },
    }),
  }
  const harness = componentHarness(
    "features/taskrouter/components/update-worker-feature-form.tsx",
    "UpdateWorkerFeatureForm",
    {
      "@/features/environments/context": {
        useEnvironment: () => ({ activeEnvironment: environment }),
      },
      "./worker-management-context": {
        useWorkerManagement: () => ({
          selectedWorker,
          workers: [selectedWorker.sid],
          workspaceSid: sid,
          canWrite: true,
          runningTab: null,
        }),
      },
    }
  )
  harness.render()
  harness
    .find((node) => node.props?.id === "feature-name")
    .props.onChange({ target: { value: "existing" } })
  harness.render()
  assert.equal(
    harness.find((node) => node.props?.id === "feature-enabled").props.value,
    "false"
  )
})
