export type SseLevel = "info" | "success" | "warning" | "error"

export interface SsePayload {
  level: SseLevel
  message: string
  done?: boolean
  [key: string]: unknown
}

export class SseProtocolError extends Error {
  constructor() {
    super("Invalid or incomplete SSE response")
    this.name = "SseProtocolError"
  }
}

function parsePayload(data: string): SsePayload {
  let value: unknown
  try {
    value = JSON.parse(data)
  } catch {
    throw new SseProtocolError()
  }

  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new SseProtocolError()
  }

  const payload = value as Record<string, unknown>
  if (
    (payload.level !== "info" &&
      payload.level !== "success" &&
      payload.level !== "warning" &&
      payload.level !== "error") ||
    typeof payload.message !== "string" ||
    (payload.done !== undefined && typeof payload.done !== "boolean")
  ) {
    throw new SseProtocolError()
  }

  return payload as SsePayload
}

export async function consumeSseStream(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  onEvent: (payload: SsePayload) => void
): Promise<SsePayload> {
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true })
  let buffer = ""
  let finalPayload: SsePayload | null = null
  function decode(bytes?: Uint8Array) {
    try {
      return decoder.decode(bytes, { stream: bytes !== undefined })
    } catch {
      throw new SseProtocolError()
    }
  }

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decode(value)
      const events = buffer.split(/\r?\n\r?\n/)
      buffer = events.pop() ?? ""

      for (const event of events) {
        if (finalPayload || !event.startsWith("data: ") || /[\r\n]/.test(event)) {
          throw new SseProtocolError()
        }
        const payload = parsePayload(event.slice("data: ".length))
        if (payload.done === true) finalPayload = payload
        else onEvent(payload)
      }
    }
    buffer += decode()
    if (buffer || !finalPayload) throw new SseProtocolError()
    // Wait for EOF so trailing data cannot be reported as success.
    onEvent(finalPayload)
    return finalPayload
  } finally {
    try {
      await reader.cancel()
    } finally {
      reader.releaseLock()
    }
  }
}
