import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { createServer } from "node:net"
import { once } from "node:events"
import { AREA_REDIRECTS, REMOVED_API_ROUTES, REMOVED_PAGE_ROUTES } from "../lib/route-migrations.mjs"

const PAGES = [
  "/conversations/consultar-conversation",
  "/conversations/conversations-por-numero",
  "/conversations/encerrar-por-numero",
  "/taskrouter/gerenciar-workers",
  "/taskrouter/consultar-task",
  "/taskrouter/encerrar-tasks-por-fila",
  "/numbers/listar-senders-do-whatsapp",
  "/configuracoes/ambientes-twilio",
  "/configuracoes/contatos-salvos",
  "/configuracoes/valores-de-autocomplete",
]

// Run after npm run build; all API probes use malformed JSON to avoid Twilio calls.
const reservation = createServer()
reservation.listen(0, "127.0.0.1")
await once(reservation, "listening")
const port = reservation.address().port
await new Promise(resolve => reservation.close(resolve))
const base = `http://127.0.0.1:${port}`
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
  windowsHide: true,
  stdio: ["ignore", "pipe", "pipe"],
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
})
server.stderr.resume()

try {
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Server startup timed out")), 15000)
    server.once("error", reject)
    server.once("exit", () => reject(new Error("Server exited before startup")))
    server.stdout.on("data", chunk => {
      if (String(chunk).includes("Ready in")) { clearTimeout(timeout); resolve() }
    })
  })
  const canonicalPages = new Set(["/", "/configuracoes"])
  for (const [source, destination] of Object.entries(AREA_REDIRECTS)) {
    const response = await fetch(`${base}${source}`, { redirect: "manual" })
    assert.equal(response.status, 308, source)
    const redirected = new URL(response.headers.get("location"), base)
    const target = new URL(destination, base)
    assert.equal(redirected.pathname, target.pathname, source)
    assert.equal(redirected.searchParams.get("area"), target.searchParams.get("area"), source)
    await response.body?.cancel()
  }
  for (const page of PAGES) canonicalPages.add(page)
  for (const legacy of REMOVED_PAGE_ROUTES) {
    const response = await fetch(base + legacy, { redirect: "manual" })
    assert.equal(response.status, 404, legacy)
    await response.body?.cancel()
  }
  for (const page of canonicalPages) {
    const response = await fetch(base + page, { redirect: "manual" })
    assert.equal(response.status, 200, page)
    await response.body?.cancel()
  }
  for (const legacy of REMOVED_API_ROUTES) {
    for (const method of ["GET", "POST"]) {
      const response = await fetch(base + legacy, {
        method, redirect: "manual",
        ...(method === "POST" ? { headers: { "Content-Type": "application/json" }, body: "{}" } : {}),
      })
      assert.equal(response.status, 404, `${method} ${legacy}`)
      await response.body?.cancel()
    }
  }
  process.stdout.write(`HTTP validation passed: ${Object.keys(AREA_REDIRECTS).length} area redirects, ${canonicalPages.size} canonical pages, ${REMOVED_PAGE_ROUTES.length} removed pages and ${REMOVED_API_ROUTES.length} removed API routes returning 404.\n`)
} finally {
  server.kill()
  if (server.exitCode === null && server.signalCode === null) await once(server, "exit")
}
