// In-memory cache for read-only API calls. It lives in the module scope, so it
// survives client-side navigation and is dropped when the page is closed or
// reloaded. Nothing is persisted to storage (the key holds credentials).
interface CachedResponse {
  status: number
  body: string
}

const cache = new Map<string, CachedResponse>()

function cacheKey(url: string, body: unknown) {
  return `${url}\n${JSON.stringify(body)}`
}

function isCacheable(body: string) {
  try {
    const json = JSON.parse(body) as Record<string, unknown> | null
    return !json?.error && !json?.partial && !json?.hasMore
  } catch {
    return false
  }
}

/**
 * POSTs JSON like `fetch`, but replays a previous successful response for the
 * same URL and body until the page is closed. Failed, partial and truncated
 * responses are never cached.
 */
export async function cachedPost(
  url: string,
  body: unknown,
  signal?: AbortSignal
): Promise<Response> {
  const key = cacheKey(url, body)
  const hit = cache.get(key)
  if (hit) {
    signal?.throwIfAborted()
    return new Response(hit.body, {
      status: hit.status,
      headers: { "Content-Type": "application/json" },
    })
  }
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  })
  if (response.ok) {
    const text = await response.clone().text()
    if (isCacheable(text))
      cache.set(key, { status: response.status, body: text })
  }
  return response
}

/** Drops cached responses whose URL starts with `prefix` (all when omitted). */
export function invalidateCache(prefix = "") {
  for (const key of cache.keys()) if (key.startsWith(prefix)) cache.delete(key)
}
