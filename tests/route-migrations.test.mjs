import assert from "node:assert/strict"
import { existsSync, readFileSync, readdirSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import config from "../next.config.mjs"
import {
  AREA_REDIRECTS,
  REMOVED_API_ROUTES,
  REMOVED_PAGE_ROUTES,
} from "../lib/route-migrations.mjs"

test("area roots redirect directly to the filtered overview", async () => {
  const redirects = await config.redirects()
  assert.equal(redirects.length, Object.keys(AREA_REDIRECTS).length)
  for (const { source, destination, permanent } of redirects) {
    assert.equal(destination, AREA_REDIRECTS[source])
    assert.equal(permanent, true)
    assert.ok(existsSync("app/page.tsx"), destination)
    assert.ok(new URL(destination, "http://localhost").pathname === "/", "redirect must not create a chain")
  }
})

test("removed page and API route files no longer exist", () => {
  for (const legacy of REMOVED_PAGE_ROUTES) {
    assert.ok(!existsSync(`app/(pages)${legacy}/page.tsx`), `${legacy} page still exists`)
  }
  for (const legacy of REMOVED_API_ROUTES) {
    assert.ok(!existsSync(`app${legacy}/route.ts`), `${legacy} still exists`)
  }
})

test("navigation and browser requests do not reference removed routes", () => {
  function inspect(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const filename = path.join(directory, entry.name)
      if (entry.isDirectory()) inspect(filename)
      else if (/\.tsx?$/.test(filename)) {
        const source = readFileSync(filename, "utf8")
        for (const legacy of [...REMOVED_PAGE_ROUTES, ...REMOVED_API_ROUTES]) {
          assert.ok(!source.includes(`"${legacy}"`) && !source.includes(`"${legacy}?`), `${filename} still references ${legacy}`)
        }
      }
    }
  }
  inspect("features")
  inspect("components")
})
