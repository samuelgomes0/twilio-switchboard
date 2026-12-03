// Run against a local Switchboard instance with an external Playwright installation.
import assert from "node:assert/strict"
import { pathToFileURL } from "node:url"
import { createLoader } from "./typescript-loader.mjs"

const playwright = process.env.SWITCHBOARD_PLAYWRIGHT_PATH ?? process.argv[2]
assert.ok(playwright, "Informe o caminho da instalação externa do Playwright.")
const { chromium } = await import(pathToFileURL(`${playwright}/index.mjs`))
const { strings } = createLoader()("lib/strings.ts")
const labels = strings.taskrouter.closeTasksByQueue
const base = process.env.SWITCHBOARD_TEST_URL ?? "http://127.0.0.1:3000"
const sid = (prefix, digit) => prefix + digit.repeat(32)
const environment = {
  id: "sheet-test",
  name: "Ambiente simulado",
  accountSid: sid("AC", "1"),
  authToken: "2".repeat(32),
  workspace: { sid: sid("WS", "3"), friendlyName: "Atendimento" },
}
const queue = { sid: sid("WQ", "4"), friendlyName: "Fila de teste" }
const otherQueue = { sid: sid("WQ", "9"), friendlyName: "Outra fila" }
const targets = [
  {
    id: sid("WT", "5"),
    relatedId: sid("CH", "6"),
    assignmentStatus: "pending",
  },
  {
    id: sid("WT", "7"),
    relatedId: sid("CH", "8"),
    assignmentStatus: "reserved",
  },
]
const closed = {
  level: "success",
  message: "Primeira task encerrada",
  result: { id: targets[0].id, status: "success", messageStatus: "sent" },
  progress: { current: 1, total: 2 },
}
const failed = {
  level: "error",
  message: "Falha no encerramento",
  result: {
    id: targets[1].id,
    status: "error",
    messageStatus: "sent",
    reason: "close_failed",
  },
}
const final = {
  level: "warning",
  message: "Operação concluída",
  done: true,
  totalClosed: 1,
  totalSkipped: 0,
  totalErrors: 1,
  totalMessagesSent: 2,
}

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ reducedMotion: "reduce" })
page.setDefaultTimeout(7000)
const unexpected = []
page.on("pageerror", (error) => unexpected.push(error.message))
await page.route("**/api/**", (route) => {
  unexpected.push(`API sem mock: ${new URL(route.request().url()).pathname}`)
  return route.abort()
})
await page.addInitScript(
  ({ environment, queue, otherQueue, targets }) => {
    localStorage.setItem("twilio-environments", JSON.stringify([environment]))
    localStorage.setItem("twilio-active-env", environment.id)

    const encoder = new TextEncoder()
    const calls = []
    let controller
    let aborts = 0
    let executionHttpError = false
    window.sheetMock = {
      calls,
      get aborts() {
        return aborts
      },
      send(event) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`))
      },
      finish() {
        controller.close()
      },
      httpError() {
        executionHttpError = true
      },
    }
    const originalFetch = window.fetch.bind(window)
    window.fetch = async (resource, options = {}) => {
      const url = new URL(
        typeof resource === "string" ? resource : resource.url,
        location.href
      )
      if (!url.pathname.startsWith("/api/"))
        return originalFetch(resource, options)
      const body = JSON.parse(options.body)
      calls.push({ path: url.pathname, body })
      if (url.pathname === "/api/taskrouter/queues/list") {
        return Response.json({
          queues: [queue, otherQueue],
          nextPageToken: null,
        })
      }
      if (url.pathname !== "/api/taskrouter/close-tasks-by-queue") {
        throw new Error(`API sem mock: ${url.pathname}`)
      }
      if (body.previewOnly === true) {
        return Response.json({
          generatedAt: Date.now(),
          targets,
          partial: false,
        })
      }
      if (executionHttpError) {
        return Response.json({ error: "Falha HTTP simulada" }, { status: 500 })
      }
      const stream = new ReadableStream({
        start(streamController) {
          controller = streamController
          options.signal.addEventListener(
            "abort",
            () => {
              aborts++
              controller.error(options.signal.reason)
            },
            { once: true }
          )
        },
      })
      return new Response(stream, {
        headers: { "Content-Type": "text/event-stream" },
      })
    }
  },
  { environment, queue, otherQueue, targets }
)

const sheet = page.getByRole("dialog")
const confirm = page.getByRole("alertdialog")
const analyze = page.getByRole("button", { name: labels.analyze, exact: true })
const submit = page.locator("#close-tasks-submit")
const reopen = page.locator("#close-tasks-reopen")
const executions = () =>
  page.evaluate(() => window.sheetMock.calls.filter(({ body }) => body.review))
const send = (event) =>
  page.evaluate((event) => window.sheetMock.send(event), event)
const finish = () => page.evaluate(() => window.sheetMock.finish())

async function expectFocus(locator) {
  await page.waitForFunction(
    (element) => document.activeElement === element,
    await locator.elementHandle()
  )
}

async function pickQueue(selected) {
  const picker = page.getByRole("combobox")
  await picker.click()
  await page
    .getByRole("option", {
      name: labels.queue.option(selected.friendlyName, selected.sid),
    })
    .click()
}

async function prepare() {
  await page.goto(`${base}/taskrouter/encerrar-tasks-por-fila`)
  await pickQueue(queue)
  await page.locator("#close-tasks-message").fill("Aviso simulado")
  await analyze.click()
  await page.waitForFunction(() =>
    document.querySelector("#close-tasks-submit:enabled")
  )
}

async function openConfirmation() {
  await submit.click()
  await confirm.waitFor()
  assert.equal(
    (await executions()).length,
    0,
    "preview and alert must not start a write"
  )
}

async function execute() {
  await openConfirmation()
  const button = confirm.getByRole("button", {
    name: labels.confirm.action(targets.length),
  })
  // Two activations in the same turn exercise the ref guard before React rerenders.
  await button.evaluate((element) => {
    element.click()
    element.click()
  })
  await sheet.waitFor()
  const calls = await executions()
  assert.equal(calls.length, 1)
  assert.equal(calls[0].body.workspaceSid, environment.workspace.sid)
  assert.equal(calls[0].body.queueSid, queue.sid)
  assert.deepEqual(calls[0].body.review.targets, targets)
}

try {
  await prepare()
  await openConfirmation()
  await page.keyboard.press("Escape")
  await confirm.waitFor({ state: "hidden" })
  await expectFocus(submit)
  assert.equal((await executions()).length, 0)

  await execute()
  const cancel = sheet.getByRole("button", {
    name: labels.sheet.cancel,
    exact: true,
  })
  await expectFocus(cancel)
  for (const name of [labels.sheet.close, labels.sheet.closeIcon]) {
    assert.equal(
      await sheet.getByRole("button", { name, exact: true }).count(),
      0
    )
  }
  await page.keyboard.press("Tab")
  assert.equal(
    await sheet.evaluate((element) => element.contains(document.activeElement)),
    true
  )
  await page.keyboard.press("Escape")
  assert.equal(await sheet.isVisible(), true)
  await page.mouse.click(5, 5)
  assert.equal(await sheet.isVisible(), true)

  await send(closed)
  const progress = sheet.getByRole("progressbar", {
    name: strings.common.operationProgress,
  })
  await page.waitForFunction(() =>
    document.querySelector('[role=progressbar][aria-valuenow="1"]')
  )
  assert.equal(await progress.getAttribute("aria-valuemax"), "2")
  await cancel.click()
  await sheet
    .getByRole("heading", { name: labels.sheet.title.cancelled })
    .waitFor()
  assert.equal(
    await sheet
      .getByRole("button", { name: labels.sheet.closeIcon, exact: true })
      .count(),
    1
  )
  assert.equal(await page.evaluate(() => window.sheetMock.aborts), 1)
  const firstRow = sheet.getByRole("row").filter({ hasText: targets[0].id })
  await firstRow
    .getByText(labels.results.status.success, { exact: true })
    .waitFor()
  assert.equal((await executions()).length, 1)
  await page.keyboard.press("Escape")
  await sheet.waitFor({ state: "hidden" })
  await expectFocus(analyze)
  assert.equal(await submit.isDisabled(), true)
  await pickQueue(otherQueue)
  await reopen.click()
  await sheet
    .getByText(labels.sheet.description(queue.friendlyName, environment.name), {
      exact: true,
    })
    .waitFor()
  await sheet
    .getByRole("heading", { name: labels.sheet.title.cancelled })
    .waitFor()
  await firstRow
    .getByText(labels.results.status.success, { exact: true })
    .waitFor()
  await page.keyboard.press("Escape")
  await sheet.waitFor({ state: "hidden" })
  await expectFocus(reopen)
  assert.equal((await executions()).length, 1)

  await prepare()
  await execute()
  await send(closed)
  await send(failed)
  await send(final)
  await firstRow
    .getByText(labels.results.status.success, { exact: true })
    .waitFor()
  assert.equal(
    await sheet
      .getByRole("button", { name: labels.sheet.cancel, exact: true })
      .isVisible(),
    true
  )
  await finish()
  await sheet
    .getByRole("heading", { name: labels.sheet.title.partial })
    .waitFor()
  const failedRow = sheet.getByRole("row").filter({ hasText: targets[1].id })
  await failedRow
    .getByText(labels.results.message.sent, { exact: true })
    .waitFor()
  await failedRow
    .getByText(labels.results.reason.close_failed, { exact: true })
    .waitFor()
  const logToggle = sheet.locator("button[aria-expanded][aria-controls]")
  await logToggle.waitFor()
  assert.equal(await logToggle.getAttribute("aria-expanded"), "false")
  await logToggle.click()
  assert.equal(await logToggle.getAttribute("aria-expanded"), "true")
  await sheet.getByText(final.message, { exact: true }).waitFor()
  await sheet
    .getByRole("button", { name: labels.sheet.close, exact: true })
    .last()
    .click()
  await sheet.waitFor({ state: "hidden" })
  await expectFocus(analyze)

  await prepare()
  await execute()
  await send(closed)
  await finish()
  await sheet.getByRole("heading", { name: labels.sheet.title.error }).waitFor()
  await firstRow
    .getByText(labels.results.status.success, { exact: true })
    .waitFor()

  await prepare()
  await page.evaluate(() => window.sheetMock.httpError())
  await execute()
  await sheet.getByRole("heading", { name: labels.sheet.title.error }).waitFor()
  assert.equal((await executions()).length, 1)

  assert.deepEqual(unexpected, [])
  console.log(
    "Sheet: confirmação, proteção contra duplo clique, foco, cancelamento, resultado parcial, EOF inválido e falha HTTP aprovados."
  )
} finally {
  await browser.close()
}
