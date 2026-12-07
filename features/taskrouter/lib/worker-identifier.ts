import { MAX_ITEMS } from "@/lib/constants"

const WORKER_SID_RE = /^WK[0-9a-f]{32}$/i
const MAX_NAME_LENGTH = 100
const CONTROL_CHARACTERS_RE = /[\u0000-\u001f\u007f]/

/** SID (WK…) or exact friendly name, matching what `resolveWorker` accepts. */
export function isWorkerIdentifier(value: unknown): value is string {
  if (typeof value !== "string") return false
  const identifier = value.trim()
  return (
    identifier.length > 0 &&
    (WORKER_SID_RE.test(identifier) ||
      (identifier.length <= MAX_NAME_LENGTH &&
        !CONTROL_CHARACTERS_RE.test(identifier)))
  )
}

/** One name per line; blanks and duplicates are dropped and the list is capped. */
export function parseWorkerNames(text: string, existing: string[] = []) {
  const known = new Set(existing.map((name) => name.trim()).filter(Boolean))
  const added: string[] = []
  let ignored = 0
  for (const line of text.split(/\r?\n/)) {
    const name = line.trim()
    if (!name || known.has(name)) continue
    if (known.size >= MAX_ITEMS) {
      ignored++
      continue
    }
    known.add(name)
    added.push(name)
  }
  return { added, ignored }
}
