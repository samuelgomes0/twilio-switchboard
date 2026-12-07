import type { getTwilioClient } from "@/lib/twilio-client"

const MAX_ATTRIBUTE_SCAN = 1000
const WORKER_SID_RE = /^WK[a-f0-9]{32}$/i

export async function resolveWorker(
  client: ReturnType<typeof getTwilioClient>,
  workspaceSid: string,
  identifier: string
) {
  const normalizedIdentifier = identifier.trim()

  if (WORKER_SID_RE.test(normalizedIdentifier)) {
    try {
      return await client.taskrouter.v1
        .workspaces(workspaceSid)
        .workers(normalizedIdentifier)
        .fetch()
    } catch (error: unknown) {
      if ((error as { status?: number }).status === 404) return undefined
      throw error
    }
  }

  const workers = await client.taskrouter.v1
    .workspaces(workspaceSid)
    .workers.list({ friendlyName: normalizedIdentifier, limit: 1 })
  if (workers[0]) return workers[0]

  return findByAttributeName(client, workspaceSid, normalizedIdentifier)
}

function normalizeName(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
}

function hasAttributeValue(raw: string, target: string) {
  try {
    const attributes: unknown = JSON.parse(raw)
    return (
      typeof attributes === "object" &&
      attributes !== null &&
      Object.values(attributes).some(
        (value) => typeof value === "string" && normalizeName(value) === target
      )
    )
  } catch {
    return false
  }
}

// The Console search also matches the full name stored in the Worker attributes, which
// the API cannot filter on directly. An ambiguous match is treated as not found so a
// write never lands on the wrong Worker.
async function findByAttributeName(
  client: ReturnType<typeof getTwilioClient>,
  workspaceSid: string,
  name: string
) {
  const target = normalizeName(name)
  const all = await client.taskrouter.v1
    .workspaces(workspaceSid)
    .workers.list({ limit: MAX_ATTRIBUTE_SCAN })
  const matches = all.filter(
    (worker) =>
      normalizeName(worker.friendlyName ?? "") === target ||
      hasAttributeValue(worker.attributes, target)
  )
  return matches.length === 1 ? matches[0] : undefined
}
