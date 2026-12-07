import assert from "node:assert/strict"
import test from "node:test"
import { load } from "./typescript-loader.mjs"

const sse = {
  sseEvent: (level, message, data = {}) =>
    `data: ${JSON.stringify({ level, message, ...data })}\n\n`,
}
const overrides = { "@/features/conversations/lib/close": sse }
const { mergeWorkerFeature, updateWorkerFeature } = load(
  "features/taskrouter/lib/update-worker-feature.ts",
  overrides
)
const workspaceSid = `WS${"0".repeat(32)}`
const credentials = {
  accountSid: `AC${"4".repeat(32)}`,
  authToken: "5".repeat(32),
}
const workerSids = [1, 2, 3].map((value) => `WK${String(value).repeat(32)}`)
const input = {
  workspaceSid,
  workerSids,
  feature: "dasa_cdc_integration",
  enabled: true,
}

test("preserves unrelated attributes and feature properties, including enabled=false", () => {
  const attributes = {
    routing: { skills: ["SUPORTE"], levels: { SUPORTE: 1 } },
    roles: ["admin"],
    config_overrides: {
      other: 1,
      features: {
        existing: { enabled: true },
        dasa_cdc_integration: { enabled: true, extra: 42 },
      },
    },
  }
  const expected = structuredClone(attributes)
  expected.config_overrides.features.dasa_cdc_integration.enabled = false
  assert.deepEqual(
    JSON.parse(
      mergeWorkerFeature(JSON.stringify(attributes), input.feature, false)
    ),
    expected
  )
})

test("creates missing containers and rejects malformed attributes without replacing them", () => {
  for (const raw of [
    "{}",
    '{"config_overrides":{}}',
    '{"config_overrides":{"features":{}}}',
  ]) {
    assert.deepEqual(
      JSON.parse(mergeWorkerFeature(raw, input.feature, true)).config_overrides
        .features,
      { dasa_cdc_integration: { enabled: true } }
    )
  }
  for (const raw of [
    "invalid",
    "null",
    "[]",
    '{"config_overrides":null}',
    '{"config_overrides":{"features":[]}}',
    '{"config_overrides":{"features":{"dasa_cdc_integration":false}}}',
  ]) {
    assert.throws(() => mergeWorkerFeature(raw, input.feature, true))
  }
})

function mockClient(fetchWorker, update) {
  return {
    taskrouter: {
      v1: {
        workspaces: () => ({
          workers: (sid) => ({
            fetch: () => fetchWorker(sid),
            update: (body) => update(sid, body),
          }),
        }),
      },
    },
  }
}

test("batch is sequential and continues after a worker failure with generic errors", async () => {
  const calls = []
  const events = []
  const client = mockClient(
    async (sid) => {
      calls.push(`fetch:${sid}`)
      if (sid === workerSids[1]) throw new Error("SECRET")
      return { attributes: "{}" }
    },
    async (sid) => {
      calls.push(`update:${sid}`)
    }
  )
  assert.deepEqual(
    await updateWorkerFeature(
      input,
      client,
      (event) => events.push(event),
      new AbortController().signal
    ),
    { totalUpdated: 2, totalErrors: 1 }
  )
  assert.deepEqual(calls, [
    `fetch:${workerSids[0]}`,
    `update:${workerSids[0]}`,
    `fetch:${workerSids[1]}`,
    `fetch:${workerSids[2]}`,
    `update:${workerSids[2]}`,
  ])
  assert.ok(!events.join("").includes("SECRET"))
})

test("resolves an email before updating the Worker feature", async () => {
  const calls = []
  const workers = (sid) => ({
    fetch: async () => ({ sid, attributes: "{}" }),
    update: async () => calls.push(`update:${sid}`),
  })
  workers.list = async ({ friendlyName }) => {
    calls.push(`list:${friendlyName}`)
    return [{ sid: workerSids[0], attributes: "{}" }]
  }
  const client = {
    taskrouter: { v1: { workspaces: () => ({ workers }) } },
  }

  const result = await updateWorkerFeature(
    { ...input, workerSids: ["agente@empresa.com"] },
    client,
    () => {},
    new AbortController().signal
  )

  assert.deepEqual(result, { totalUpdated: 1, totalErrors: 0 })
  assert.deepEqual(calls, [
    "list:agente@empresa.com",
    `update:${workerSids[0]}`,
  ])
})

test("cancellation after fetch prevents writes; cancellation after update stops remaining workers", async () => {
  for (const cancelAt of ["fetch", "update"]) {
    const abort = new AbortController()
    let fetched = 0
    let updated = 0
    const client = mockClient(
      async () => {
        fetched++
        if (cancelAt === "fetch") abort.abort()
        return { attributes: "{}" }
      },
      async () => {
        updated++
        abort.abort()
      }
    )
    await updateWorkerFeature(input, client, () => {}, abort.signal)
    assert.equal(fetched, 1)
    assert.equal(updated, cancelAt === "fetch" ? 0 : 1)
  }
})

test("route rejects invalid bodies before creating a client", async () => {
  let created = 0
  const { POST } = load(
    "app/api/taskrouter/set-worker-feature-status/route.ts",
    {
      ...overrides,
      "@/lib/twilio-client": {
        getTwilioClient: () => {
          created++
          throw new Error()
        },
      },
    }
  )
  for (const body of [
    null,
    [],
    {},
    { ...input, enabled: "false" },
    { ...input, workerSids: [1] },
    { ...input, workerSids: Array(11).fill(workerSids[0]) },
    { ...input, feature: "__proto__" },
    { ...input, workspaceSid: "bad" },
    { ...input, accountSid: 1 },
    { ...input, authToken: {} },
  ]) {
    const response = await POST(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify(body),
      })
    )
    assert.equal(response.status, 400)
  }
  assert.equal(created, 0)
})

test("route accepts plugin names with hyphens, underscores or only letters", async () => {
  const receivedFeatures = []
  const { POST } = load(
    "app/api/taskrouter/set-worker-feature-status/route.ts",
    {
      ...overrides,
      "@/lib/twilio-client": { getTwilioClient: () => ({}) },
      "@/features/taskrouter/lib/update-worker-feature": {
        updateWorkerFeature: async ({ feature }) => {
          receivedFeatures.push(feature)
          return { totalUpdated: 1, totalErrors: 0 }
        },
      },
    }
  )

  for (const feature of ["teste-nome", "teste_nome", "testenome"]) {
    const response = await POST(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ ...input, ...credentials, feature }),
      })
    )
    assert.equal(response.status, 200)
    await response.text()
  }

  assert.deepEqual(receivedFeatures, ["teste-nome", "teste_nome", "testenome"])
})

test("route streams completion, deduplicates workers, and accepts false", async () => {
  let updated = 0
  const client = mockClient(
    async () => ({ attributes: "{}" }),
    async (_sid, body) => {
      updated++
      assert.equal(
        JSON.parse(body.attributes).config_overrides.features
          .dasa_cdc_integration.enabled,
        false
      )
    }
  )
  const { POST } = load(
    "app/api/taskrouter/set-worker-feature-status/route.ts",
    {
      ...overrides,
      "@/lib/twilio-client": { getTwilioClient: () => client },
    }
  )
  const response = await POST(
    new Request("http://localhost", {
      method: "POST",
      body: JSON.stringify({
        ...input,
        ...credentials,
        workerSids: [workerSids[0], workerSids[0]],
        enabled: false,
      }),
    })
  )
  assert.equal(response.headers.get("Content-Type"), "text/event-stream")
  assert.equal(response.headers.get("X-Accel-Buffering"), "no")
  const events = (await response.text())
    .trim()
    .split("\n\n")
    .map((event) => JSON.parse(event.slice(6)))
  assert.equal(updated, 1)
  assert.equal(events.at(-1).done, true)
  assert.equal(events.at(-1).totalUpdated, 1)
})

test("route accepts friendly names and rejects blank or control-character names", async () => {
  const received = []
  const { POST } = load(
    "app/api/taskrouter/set-worker-feature-status/route.ts",
    {
      ...overrides,
      "@/lib/twilio-client": { getTwilioClient: () => ({}) },
      "@/features/taskrouter/lib/update-worker-feature": {
        updateWorkerFeature: async ({ workerSids }) => {
          received.push(workerSids)
          return { totalUpdated: workerSids.length, totalErrors: 0 }
        },
      },
    }
  )
  const post = (names) =>
    POST(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ ...input, ...credentials, workerSids: names }),
      })
    )

  const ok = await post(["Maria Silva", " Maria Silva ", "João Souza"])
  assert.equal(ok.status, 200)
  await ok.text()
  assert.deepEqual(received, [["Maria Silva", "João Souza"]])

  for (const names of [["   "], ["a\nb"], ["x".repeat(101)]]) {
    assert.equal((await post(names)).status, 400)
  }
})

test("parseWorkerNames splits lines, drops duplicates and caps the list", () => {
  const { parseWorkerNames } = load(
    "features/taskrouter/lib/worker-identifier.ts"
  )
  assert.deepEqual(parseWorkerNames("Ana\r\n\n Bia \nAna\nCarla", ["Carla"]), {
    added: ["Ana", "Bia"],
    ignored: 0,
  })
  const many = Array.from({ length: 12 }, (_, index) => `W${index}`).join("\n")
  assert.deepEqual(parseWorkerNames(many, ["", "Ana"]).ignored, 3)
})

test("resolves a full name stored in the attributes when no friendly name matches", async () => {
  const { resolveWorker } = load("features/taskrouter/lib/resolve-worker.ts")
  const roster = [
    {
      sid: workerSids[0],
      friendlyName: "a@x.com",
      attributes: '{"full_name":"João  Souza"}',
    },
    {
      sid: workerSids[1],
      friendlyName: "b@x.com",
      attributes: '{"full_name":"Maria Silva"}',
    },
    {
      sid: workerSids[2],
      friendlyName: "c@x.com",
      attributes: '{"full_name":"Maria Silva"}',
    },
    { sid: "WK4", friendlyName: "d@x.com", attributes: "not json" },
  ]
  const workers = () => ({})
  workers.list = async ({ friendlyName }) => (friendlyName ? [] : roster)
  const client = { taskrouter: { v1: { workspaces: () => ({ workers }) } } }

  assert.equal(
    (await resolveWorker(client, workspaceSid, "joao souza")).sid,
    workerSids[0]
  )
  assert.equal(
    await resolveWorker(client, workspaceSid, "Maria Silva"),
    undefined
  )
  assert.equal(await resolveWorker(client, workspaceSid, "Ninguém"), undefined)
})
