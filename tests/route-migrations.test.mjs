import assert from "node:assert/strict"
import { existsSync, readFileSync, readdirSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import config from "../next.config.mjs"
import { PAGE_ROUTES } from "../lib/route-migrations.mjs"

test("all old page URLs redirect directly to a canonical page with their tabs preserved", async () => {
  const redirects = await config.redirects()
  assert.equal(redirects.length, Object.keys(PAGE_ROUTES).length)
  for (const { source, destination, permanent } of redirects) {
    assert.equal(destination, PAGE_ROUTES[source])
    assert.equal(permanent, true)
    const url = new URL(destination, "http://localhost")
    assert.ok(existsSync(url.pathname === "/" ? "app/page.tsx" : `app/(pages)${url.pathname}/page.tsx`), destination)
    assert.ok(!Object.hasOwn(PAGE_ROUTES, url.pathname), "redirect must not create a chain")
  }
  assert.equal(new URL(PAGE_ROUTES["/conversations/history"], "http://localhost").searchParams.get("tab"), "messages")
  assert.equal(new URL(PAGE_ROUTES["/taskrouter/assign-workers"], "http://localhost").searchParams.get("tab"), "skills")
})

test("legacy page and API route files no longer exist", () => {
  for (const legacy of Object.keys(PAGE_ROUTES)) {
    if (["/conversations", "/taskrouter", "/numbers"].includes(legacy)) continue
    assert.ok(!existsSync(`app/(pages)${legacy}/page.tsx`), `${legacy} page still exists`)
  }
  for (const legacy of [
    "environments/verify",
    "conversations/close",
    "conversations/close-single",
    "conversations/fetch",
    "conversations/history",
    "conversations/fetch-by-participant",
    "numbers/list",
    "taskrouter/update-worker-feature",
    "taskrouter/assign-workers",
    "taskrouter/fetch-task",
    "taskrouter/search-tasks",
    "taskrouter/fetch-worker",
  ]) {
    assert.ok(!existsSync(`app/api/${legacy}/route.ts`), `/api/${legacy} still exists`)
  }
})

test("navigation and browser requests use canonical routes", () => {
  function inspect(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const filename = path.join(directory, entry.name)
      if (entry.isDirectory()) inspect(filename)
      else if (/\.tsx?$/.test(filename)) {
        const source = readFileSync(filename, "utf8")
        for (const legacy of Object.keys(PAGE_ROUTES)) {
          assert.ok(!source.includes(`"${legacy}"`) && !source.includes(`"${legacy}?`), `${filename} still references ${legacy}`)
        }
      }
    }
  }
  inspect("features")
  inspect("components")
})
