import assert from "node:assert/strict"
import { readFileSync, existsSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import test from "node:test"
import ts from "typescript"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { createLoader } from "./typescript-loader.mjs"

const require = createRequire(import.meta.url)
const { strings } = createLoader()("lib/strings.ts")
const noop = () => {}
const environment = { id: "test", name: "Teste", accountSid: "", authToken: "" }
const tools = [
  ["conversations/close", "CloseForm"],
  ["conversations/conversation", "ConversationForm"],
  ["conversations/fetch-by-participant", "FetchByParticipantForm"],
  ["numbers/list-numbers", "ListNumbersForm"],
  ["taskrouter/assign-workers", "AssignWorkersForm"],
  ["taskrouter/close-tasks-by-queue", "CloseTasksByQueueForm"],
  ["taskrouter/fetch-worker", "FetchWorkerForm"],
  ["taskrouter/search-tasks", "SearchTasksForm"],
  ["taskrouter/update-worker-feature", "UpdateWorkerFeatureForm"],
  ["variables/variables-manager", "VariablesManager"],
].map(([entry, name]) => {
  const [domain, component] = entry.split("/")
  return [
    `features/${domain}/components/${component}${/manager/.test(component) ? "" : "-form"}.tsx`,
    name,
  ]
})

// SSR seeds hook initializers in memory; effects, requests and handlers do not run.
function render(
  file,
  name,
  { activeEnvironment = environment, states = {}, props = {} } = {}
) {
  const cache = new Map()
  const mocks = {
    "next/link": {
      __esModule: true,
      default: ({ children, href, ...rest }) =>
        React.createElement(
          "a",
          { ...rest, href: typeof href === "string" ? href : href.pathname },
          children
        ),
    },
    "next/navigation": {
      usePathname: () => "/",
      useRouter: () => ({ push: noop }),
      useSearchParams: () => new URLSearchParams(),
    },
    "next/dynamic": { __esModule: true, default: () => () => null },
    "@/features/environments/context": {
      useEnvironment: () => ({
        activeEnvironment,
        environments: activeEnvironment ? [activeEnvironment] : [],
      }),
    },
  }
  function load(relative) {
    if (cache.has(relative)) return cache.get(relative)
    let source = readFileSync(relative, "utf8")
    const seeds = states[relative] ?? {}
    const ast = ts.createSourceFile(
      relative,
      source,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX
    )
    const edits = []
    function visit(node) {
      if (
        ts.isVariableDeclaration(node) &&
        ts.isArrayBindingPattern(node.name) &&
        node.initializer &&
        ts.isCallExpression(node.initializer)
      ) {
        const key = node.name.elements[0]?.name?.getText(ast)
        if (Object.hasOwn(seeds, key)) {
          const argument =
            node.initializer.arguments[
              node.initializer.expression.getText(ast) === "useBrowserState"
                ? 1
                : 0
            ]
          const value = JSON.stringify(seeds[key]).replace(
            /"timestamp":"([^"]+)"/g,
            '"timestamp":new Date("$1")'
          )
          if (argument)
            edits.push([argument.getStart(ast), argument.end, value])
          else
            edits.push([
              node.initializer.getStart(ast),
              node.initializer.end,
              `${node.initializer.expression.getText(ast)}(${value})`,
            ])
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(ast)
    for (const [start, end, value] of edits.sort((a, b) => b[0] - a[0]))
      source = source.slice(0, start) + value + source.slice(end)
    const code = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    }).outputText
    const loadedModule = { exports: {} }
    cache.set(relative, loadedModule.exports)
    const localRequire = (id) => {
      if (Object.hasOwn(mocks, id)) return mocks[id]
      if (id.startsWith("@/") || id.startsWith(".")) {
        const stem = id.startsWith("@/")
          ? id.slice(2)
          : path.posix.join(path.posix.dirname(relative), id)
        return load([`${stem}.ts`, `${stem}.tsx`].find(existsSync))
      }
      return require(id)
    }
    new Function("require", "module", "exports", code)(
      localRequire,
      loadedModule,
      loadedModule.exports
    )
    return loadedModule.exports
  }
  return renderToStaticMarkup(React.createElement(load(file)[name], props))
}

function inspectReferences(html) {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1])
  assert.equal(new Set(ids).size, ids.length, "IDs must be unique")
  for (const match of html.matchAll(
    /(?:aria-describedby|aria-labelledby|\bfor)="([^"]+)"/g
  ))
    for (const reference of match[1].split(/\s+/))
      assert.ok(ids.includes(reference), reference)
}

test("all missing-environment consumers expose one nonurgent contextual status", () => {
  for (const [file, name] of tools) {
    const html = render(file, name, { activeEnvironment: null })
    assert.equal(
      html.split(strings.common.noEnvironmentSelected.title).length - 1,
      1,
      file
    )
    assert.equal(
      html.split(strings.common.noEnvironmentSelected.message).length - 1,
      1,
      file
    )
    assert.match(html, /role="status"/)
    assert.doesNotMatch(html, /role="alert"/)
    assert.match(html, /href="\/configuracoes\/ambientes-twilio"/)
    inspectReferences(html)
    assert.ok(
      !render(file, name).includes(strings.common.noEnvironmentSelected.title),
      file
    )
  }
})

test("operation errors remain inline alerts with escaped messages", () => {
  for (const [file, name] of tools.filter(([file]) =>
    /fetch-by-participant|create-address-config|list-numbers|fetch-worker|search-tasks/.test(
      file
    )
  )) {
    const stateFile = /fetch-by-participant/.test(file)
      ? "features/conversations/components/use-participant-search.ts"
      : file
    const html = render(file, name, {
      states: { [stateFile]: { error: "Falha <interna>" } },
    })
    assert.match(html, /role="alert"[^>]*>Falha &lt;interna&gt;<\/div>/)
    inspectReferences(html)
  }
})

test("participant search shows progress with enabled cancellation and all loaded active matches", () => {
  const file = "features/conversations/components/fetch-by-participant-form.tsx"
  const hook = "features/conversations/components/use-participant-search.ts"
  const results = Array.from({ length: 25 }, (_, index) => ({
    conversationSid: `CH${index}`,
    conversationState: "active",
  }))
  const html = render(file, "FetchByParticipantForm", {
    states: { [hook]: { loading: true, pages: 2, results } },
  })
  assert.ok(
    html.includes(strings.conversations.fetchByParticipant.progress(2, 25))
  )
  assert.equal(
    html.split(strings.conversations.fetchByParticipant.progress(2, 25))
      .length - 1,
    1
  )
  assert.equal((html.match(/class="master-item"/g) ?? []).length, 25)
  assert.doesNotMatch(html, /Exibir mais/)
  const cancelButton = html.match(/<button\b[^>]*>Cancelar<\/button>/)?.[0]
  assert.ok(cancelButton)
  assert.doesNotMatch(cancelButton, /\sdisabled(?:=|\s|>)/)
  inspectReferences(html)
})

test("field errors retain their accessible descriptions and invalid flags", () => {
  const file = "features/environments/components/environment-form.tsx"
  const html = render(file, "EnvironmentForm", {
    states: {
      [file]: {
        errors: {
          name: "Nome obrigatório",
          accountSid: "SID inválido",
          authToken: "Token inválido",
        },
      },
    },
    props: { onSave: noop, onCancel: noop },
  })
  assert.equal((html.match(/aria-invalid="true"/g) ?? []).length, 3)
  for (const field of ["name", "sid", "token"])
    assert.ok(html.includes(`env-${field}-error`))
  inspectReferences(html)
})

test("single-conversation close action appears only for active details", () => {
  const sid = "CH" + "1".repeat(32)
  for (const state of ["active", "inactive", "closed", "unknown"]) {
    const details = render(
      "features/conversations/components/conversation-details.tsx",
      "ConversationSummary",
      {
        props: {
          conversation: { sid, state, attributes: "{}" },
          participants: [],
          environmentId: "env-1",
          onRefresh: noop,
          onUpdated: noop,
        },
      }
    )
    for (const html of [details]) {
      assert.equal(
        html.includes(strings.conversations.closeSingle.ariaLabel(sid)),
        state === "active"
      )
      inspectReferences(html)
    }
  }
})

test("conversation details link to the Task search only for a participant with a phone address", () => {
  const render_ = (participants) =>
    render(
      "features/conversations/components/conversation-details.tsx",
      "ConversationSummary",
      {
        props: {
          conversation: {
            sid: "CH" + "1".repeat(32),
            state: "closed",
            attributes: "{}",
          },
          participants,
          environmentId: "env-1",
          onRefresh: noop,
          onUpdated: noop,
        },
      }
    )
  const label = strings.conversations.consult.searchTasksForNumber
  const customer = {
    sid: "MB1",
    messagingBinding: { address: "whatsapp:+5511999999999" },
  }
  const agent = { sid: "MB2", identity: "agente", messagingBinding: null }
  const html = render_([agent, customer])
  assert.ok(html.includes(label))
  assert.ok(
    html.includes("phone=whatsapp%3A%2B5511999999999&amp;environmentId=env-1")
  )
  assert.ok(!render_([agent]).includes(label))
  assert.ok(!render_([]).includes(label))
})

test("short-action loading is named and decorative spinners stay hidden", () => {
  for (const [file, name] of tools.filter(([file]) =>
    /list-numbers|search-tasks/.test(file)
  )) {
    const html = render(file, name, { states: { [file]: { loading: true } } })
    assert.match(html, /role="status"/)
    assert.ok(html.includes(strings.common.processing))
    assert.match(html, /lucide-loader[^>]*aria-hidden="true"/)
  }
})

test("credential verification distinguishes existing success from failure", () => {
  const file = "features/environments/components/environment-form.tsx"
  const props = { onSave: noop, onCancel: noop }
  const success = render(file, "EnvironmentForm", {
    props,
    states: { [file]: { testState: "success" } },
  })
  assert.match(success, /role="status"/)
  assert.ok(success.includes(strings.environments.form.testSuccess))
  assert.doesNotMatch(success, /role="alert"/)
  const failure = render(file, "EnvironmentForm", {
    props,
    states: {
      [file]: { testState: "error", testError: "Falha na verificação" },
    },
  })
  assert.match(failure, /role="alert"/)
  assert.ok(failure.includes("Falha na verificação"))
  assert.ok(!failure.includes(strings.environments.form.testSuccess))
})

test("credential verification aborts stale requests when form values change", () => {
  const source = readFileSync(
    "features/environments/components/environment-form.tsx",
    "utf8"
  )
  assert.match(source, /testAbortRef\.current\?\.abort\(\)/)
  assert.match(source, /signal: controller\.signal/)
  assert.match(source, /testAbortRef\.current !== controller/)
})

test("initial skeleton announces loading once and hides decorative content", () => {
  const html = render("components/page-loading.tsx", "PageLoading")
  assert.equal((html.match(/role="status"/g) ?? []).length, 1)
  assert.ok(html.includes(strings.common.loadingPage))
  assert.match(html, /aria-hidden="true" class="motion-safe:animate-pulse"/)
})

test("valid empty results and filtered emptiness remain distinct from failures", () => {
  const file = "features/conversations/components/conversation-messages.tsx"
  const props = {
    participants: [],
    data: { messages: [], hasMore: false, conversation: { sid: "test" } },
  }
  let html = render(file, "ConversationMessages", { props })
  assert.ok(html.includes(strings.conversations.history.result.empty))
  assert.doesNotMatch(html, /role="alert"/)
  props.data.messages = [
    { sid: "message", author: "Agente", body: "Olá", dateCreated: null },
  ]
  html = render(file, "ConversationMessages", {
    props,
    states: {
      "features/conversations/components/use-message-filters.ts": {
        contentQuery: "ausente",
      },
    },
  })
  assert.ok(
    html.includes(strings.conversations.history.result.noFilteredMessages)
  )
  inspectInputActions(html, ["export", "clear"])
  assert.ok(!html.includes(strings.conversations.history.result.empty))
  assert.doesNotMatch(html, /role="alert"/)
})

test("message truncation remains a nonblocking warning", () => {
  const html = render(
    "features/conversations/components/conversation-messages.tsx",
    "ConversationMessages",
    {
      props: {
        participants: [],
        data: { messages: [], hasMore: true, conversation: { sid: "test" } },
      },
    }
  )
  assert.ok(html.includes(strings.conversations.history.result.limitWarning))
  assert.match(html, /bg-warning-soft/)
  assert.doesNotMatch(html, /role="alert"/)
})

test("phone examples and hints match each form's accepted format without removing the ninth digit", () => {
  for (const [file, name] of tools.filter(([file]) =>
    /close-form|fetch-by-participant/.test(file)
  )) {
    const html = render(file, name)
    assert.match(html, /placeholder="DDD \+ número, ex\.: 11999999999"/)
    assert.ok(!html.includes("apenas dígitos, sem +55"))
    assert.ok(html.includes("whatsapp:+55"))
    assert.ok(!html.includes("sem dígito 9"))
  }
})

test("lookup forms put one submit action inside the search bar after the field, in both task modes", () => {
  for (const [file, name] of tools.filter(([file]) =>
    /conversation-form|fetch-by-participant|search-tasks/.test(file)
  )) {
    for (const mode of ["sid", "phone"]) {
      const html = render(file, name, { states: { [file]: { mode } } })
      const form = html.match(/<form\b[^>]*>(.*?)<\/form>/s)?.[1]
      assert.ok(form, file)
      const search =
        form.match(/<button\b[^>]*data-action="search"[^>]*>/g) ?? []
      assert.equal(search.length, 1, file)
      assert.match(search[0], /type="submit"/)
      assert.match(search[0], /data-variant="default"/)
      assert.match(form, /class="lookup-bar"/)
      assert.ok(
        form.indexOf('data-action="search"') > form.indexOf("<input"),
        file
      )
      inspectReferences(html)
    }
  }
})

test("worker lookup uses the queue-picker field and searches on selection, without a submit button", () => {
  const file = "features/taskrouter/components/fetch-worker-form.tsx"
  const html = render(file, "FetchWorkerForm")
  const form = html.match(/<form\b[^>]*>(.*?)<\/form>/s)?.[1]
  assert.ok(form)
  assert.doesNotMatch(form, /data-action="search"/)
  assert.match(form, /role="combobox"/)
  assert.doesNotMatch(form, /class="lookup-bar"/)
})

test("settings save and cancel share size and order in the footer", () => {
  for (const [file, name, options] of [
    [
      "features/contacts/components/contacts-manager.tsx",
      "ContactsManager",
      {
        states: {
          "features/contacts/components/contacts-manager.tsx": {
            showAddForm: true,
          },
        },
      },
    ],
    [
      "features/environments/components/environment-form.tsx",
      "EnvironmentForm",
      { props: { onSave: noop, onCancel: noop } },
    ],
  ]) {
    const html = render(file, name, options)
    const footer = html.slice(html.lastIndexOf('data-slot="action-bar"'))
    assert.ok(
      footer.indexOf('data-action="save"') <
        footer.indexOf('data-action="cancel"')
    )
    assert.match(
      footer,
      /<button(?=[^>]*data-action="save")(?=[^>]*data-variant="default")(?=[^>]*data-size="default")/
    )
    assert.match(
      footer,
      /<button(?=[^>]*data-action="cancel")(?=[^>]*data-variant="outline")(?=[^>]*data-size="default")/
    )
    assert.ok(!footer.includes("<input"))
    inspectInputActions(html, ["save", "cancel"])
    inspectReferences(html)
  }
})

test("number result actions precede the table and keep export available", () => {
  const file = "features/numbers/components/list-numbers-form.tsx"
  const html = render(file, "ListNumbersForm", {
    states: {
      [file]: {
        results: [
          {
            id: "sender",
            friendlyName: "Teste",
            phoneNumber: "11999999999",
            service: "Conversations",
          },
        ],
      },
    },
  })
  for (const action of ["refresh", "export"]) {
    assert.ok(html.indexOf(`data-action="${action}"`) < html.indexOf("<table"))
    assert.match(
      html,
      new RegExp(
        `<button(?=[^>]*data-action="${action}")(?=[^>]*data-variant="outline")(?=[^>]*data-size="default")`
      )
    )
  }
  assert.match(
    html,
    /<button(?=[^>]*data-action="export")(?=[^>]*aria-haspopup="menu")/
  )
  inspectInputActions(html, ["refresh", "export"])
})

function inspectInputActions(html, actions) {
  const ancestors = []
  const found = new Set()
  for (const match of html.matchAll(/<(\/?)([a-z][a-z0-9-]*)\b([^>]*)>/gi)) {
    const [, closing, tag, attributes] = match
    if (closing) {
      ancestors.pop()
      continue
    }
    const action = attributes.match(/data-action="([^"]+)"/)?.[1]
    if (tag === "button" && actions.includes(action)) {
      found.add(action)
      assert.ok(
        ancestors.some(
          (parent) =>
            parent.includes('data-slot="input-actions"') ||
            parent.includes('data-form-actions="true"') ||
            /^form\b/.test(parent)
        ),
        action
      )
      if (action === "stop") {
        assert.doesNotMatch(attributes, /\bdisabled=/)
        assert.ok(
          !ancestors.some((parent) => /^fieldset\b.*\bdisabled=/.test(parent))
        )
      }
    }
    if (
      !/^(input|br|hr|img|meta|link|area|base|col|embed|param|source|track|wbr)$/.test(
        tag
      ) &&
      !attributes.endsWith("/")
    ) {
      ancestors.push(`${tag} ${attributes}`)
    }
  }
  for (const action of actions) assert.ok(found.has(action), action)
}

test("variable add and edit actions stay beside their inputs", () => {
  const file = "features/variables/components/variables-manager.tsx"
  for (const showAdd of [true, false]) {
    const html = render(file, "VariablesManager", {
      states: {
        [file]: {
          state: {
            values: ["valor"],
            showAdd,
            addValue: "novo",
            editingIndex: showAdd ? null : 0,
            editValue: "valor",
            confirmDeleteIndex: null,
          },
        },
      },
    })
    inspectInputActions(html, ["save", "cancel"])
    inspectReferences(html)
  }
})

test("cross-tool context is prefilled only for its source environment", () => {
  const CH = `CH${"1".repeat(32)}`
  for (const [file, name, props, id, expected] of [
    [
      "features/conversations/components/conversation-form.tsx",
      "ConversationForm",
      { initialSid: CH },
      "conversation-sid",
      CH,
    ],
    [
      "features/taskrouter/components/search-tasks-form.tsx",
      "SearchTasksForm",
      { initialPhone: "whatsapp:+5511999999999" },
      "phone",
      "whatsapp:+5511999999999",
    ],
  ]) {
    let html = render(file, name, {
      props: { ...props, initialEnvironmentId: environment.id },
    })
    assert.match(
      html,
      new RegExp(
        `<input(?=[^>]*id="${id}")(?=[^>]*value="${expected.replaceAll("+", "\\+")}")`
      )
    )
    assert.ok(!html.includes(strings.common.contextEnvironmentMismatch))
    html = render(file, name, {
      props: { ...props, initialEnvironmentId: "other" },
    })
    assert.ok(html.includes(strings.common.contextEnvironmentMismatch))
    assert.ok(!html.includes(`value="${expected}"`))
    assert.match(html, /role="status"/)
    inspectReferences(html)
  }
})

test("first use explains environment setup", () => {
  const file = "features/environments/components/environments-manager.tsx"
  const html = render(file, "EnvironmentsManager", { activeEnvironment: null })
  assert.ok(html.includes(strings.environments.manager.emptyHint))
  for (const step of strings.environments.manager.setupSteps)
    assert.ok(html.includes(step))
  assert.ok(html.includes(strings.environments.manager.localCredentials))
})

test("number classification explains uncertainty next to results", () => {
  const file = "features/numbers/components/list-numbers-form.tsx"
  const html = render(file, "ListNumbersForm", {
    states: {
      [file]: {
        results: [
          {
            id: "sender",
            friendlyName: "Teste",
            phoneNumber: "11999999999",
            service: "Programmable Chat",
          },
        ],
      },
    },
  })
  assert.ok(html.includes(strings.numbers.list.classificationHint))
  assert.ok(html.includes("Programmable Chat (estimado)"))
})

test("directory supports category links and safely ignores unknown areas", () => {
  const file = "components/tool-directory.tsx"
  const html = render(file, "ToolDirectory", {
    props: { initialArea: "numbers" },
  })
  assert.ok(html.includes(strings.numbers.list.breadcrumb))
  assert.ok(!html.includes(strings.taskrouter.searchTasks.breadcrumb))
  const fallback = render(file, "ToolDirectory", {
    props: { initialArea: "unknown" },
  })
  assert.ok(fallback.includes(strings.numbers.list.breadcrumb))
  assert.ok(fallback.includes(strings.taskrouter.searchTasks.breadcrumb))
})

test("directory lists each tool once with a single named link", () => {
  const html = render("components/tool-directory.tsx", "ToolDirectory")
  assert.ok(!html.includes("<table"))
  const links = [...html.matchAll(/<a [^>]*class="directory-row"[^>]*>/g)]
  const hrefs = links.map(([tag]) => tag.match(/href="([^"]+)"/)[1])
  assert.ok(hrefs.length > 0)
  assert.equal(new Set(hrefs).size, hrefs.length)
  for (const [tag] of links) {
    assert.match(tag, /aria-labelledby="directory-[^"]+-name"/)
    assert.match(
      tag,
      /aria-describedby="directory-[^"]+-purpose directory-[^"]+-area"/
    )
  }
  assert.equal(
    (html.match(/class="directory-purpose"/g) ?? []).length,
    hrefs.length
  )
  inspectReferences(html)
})

test("write forms show a permanent notice inside the action footer", () => {
  for (const [file, name] of [
    ["features/conversations/components/close-form.tsx", "CloseForm"],
    [
      "features/taskrouter/components/assign-workers-form.tsx",
      "AssignWorkersForm",
    ],
    [
      "features/taskrouter/components/update-worker-feature-form.tsx",
      "UpdateWorkerFeatureForm",
    ],
  ]) {
    const html = render(file, name)
    const footer = html.slice(html.indexOf('data-form-actions="true"'))
    assert.ok(footer.includes(strings.common.writeNotice), file)
    assert.ok(
      footer.indexOf(strings.common.writeNotice) < footer.indexOf("<button"),
      file
    )
    assert.ok(html.includes(strings.common.warningBadge.label), file)
  }
})

test("close submit explains why it is unavailable and points to the review", () => {
  const file = "features/conversations/components/close-form.tsx"
  const empty = render(file, "CloseForm")
  assert.ok(empty.includes(strings.conversations.close.submitHintFields))
  assert.match(empty, /aria-describedby="close-submit-hint"/)
  const filled = render(file, "CloseForm", {
    states: { [file]: { phones: ["11999999999"] } },
  })
  assert.ok(filled.includes(strings.conversations.close.submitHintReview))
  assert.ok(filled.includes(strings.operationReview.analyze))
})

test("close tasks by queue shows filters, write notice and why it is unavailable", () => {
  const file = "features/taskrouter/components/close-tasks-by-queue-form.tsx"
  const s = strings.taskrouter.closeTasksByQueue
  const html = render(file, "CloseTasksByQueueForm")
  assert.ok(html.includes(s.title))
  assert.ok(html.includes(strings.common.writeNotice))
  assert.ok(html.includes(strings.common.warningBadge.label))
  assert.ok(html.includes(s.workspaceRequired))
  for (const option of Object.values(s.scope.options))
    assert.ok(html.includes(option.label))
  assert.match(
    html,
    /name="close-tasks-scope"[^>]*checked|checked[^>]*name="close-tasks-scope"/
  )
  assert.ok(html.includes(s.submitHintFields))
  assert.match(html, /aria-describedby="close-tasks-submit-hint"/)
  assert.ok(html.includes(s.message.counter(0, 1600)))
})

test("environment form offers the connection test before saving", () => {
  const html = render(
    "features/environments/components/environment-form.tsx",
    "EnvironmentForm",
    { props: { onSave: noop, onCancel: noop } }
  )
  assert.ok(
    html.indexOf(strings.environments.form.testButton) <
      html.indexOf(strings.environments.form.saveButton)
  )
})

test("WhatsApp senders tool keeps one name and flags Programmable Chat as an estimate", () => {
  const name = strings.numbers.list.title
  assert.equal(strings.sidebar.nav.numbers.listNumbers.label, name)
  assert.equal(strings.numbers.list.breadcrumb, name)
  assert.equal(strings.numbers.list.metadata.title, name)
  assert.equal(strings.numbers.list.submit, name)
  assert.ok(strings.numbers.list.subtitle.includes("estimativa"))
  const html = render("components/sidebar-nav.tsx", "SidebarNav")
  assert.ok(html.includes(name))
})

test("empty environments state offers a single add action", () => {
  const html = render(
    "features/environments/components/environments-manager.tsx",
    "EnvironmentsManager",
    { activeEnvironment: null }
  )
  const label = strings.environments.manager.addButton
  assert.equal(html.split(`>${label}<`).length - 1, 1)
  assert.ok(html.includes(strings.environments.manager.emptyTitle))
})

test("environment list keeps the header action and a named select action", () => {
  const other = { ...environment, id: "other", name: "Outro" }
  const html = render(
    "features/environments/components/environments-manager.tsx",
    "EnvironmentsManager",
    { activeEnvironment: other }
  )
  assert.ok(html.includes(strings.environments.manager.addButton))
  const card = render(
    "features/environments/components/environment-card.tsx",
    "EnvironmentCard",
    {
      props: {
        env: environment,
        isActive: false,
        onSelect: noop,
        onEdit: noop,
        onDelete: noop,
      },
    }
  )
  assert.ok(
    card.includes(
      `aria-label="${strings.environments.card.selectAriaLabel(environment.name)}"`
    )
  )
  assert.match(card, /data-action="primary"/)
})

test("catalog area tags share one neutral style", () => {
  const html = render("components/tool-directory.tsx", "ToolDirectory")
  assert.ok(html.includes('class="directory-tag"'))
  assert.ok(!html.includes("data-area"))
})

test("sidebar lists every area as a labelled group of direct links", () => {
  const file = "components/sidebar-nav.tsx"
  const html = render(file, "SidebarNav")
  assert.match(html, /href="\/numbers\/listar-senders-do-whatsapp"/)
  assert.match(html, /href="\/conversations\/encerrar-por-numero"/)
  assert.match(html, /href="\/configuracoes\/ambientes-twilio"/)
  for (const section of Object.values(strings.sidebar.sections)) {
    assert.ok(html.includes(`>${section}</h2>`), section)
  }
  assert.ok(!html.includes("aria-expanded"))
  assert.ok(!html.includes('href="/?area='))
  inspectReferences(html)
  const collapsed = render(file, "SidebarNav", { props: { collapsed: true } })
  assert.ok(
    collapsed.includes(
      `aria-label="${strings.sidebar.nav.conversations.close.label}"`
    )
  )
})

test("close form groups list editing before the separate submit footer", () => {
  const file = "features/conversations/components/close-form.tsx"
  const html = render(file, "CloseForm")
  assert.ok(!html.includes('data-action="remove"'))
  assert.ok(
    html.indexOf('data-action="add"') < html.indexOf('data-slot="action-bar"')
  )
  assert.ok(
    html.indexOf('data-slot="action-bar"') <
      html.indexOf('data-action="destructive"')
  )
  assert.doesNotMatch(html, /close-phones-hint/)
  inspectReferences(html)
  const multiple = render(file, "CloseForm", {
    states: { [file]: { phones: ["11999999999", "11888888888"] } },
  })
  assert.equal((multiple.match(/data-action="remove"/g) ?? []).length, 2)
  inspectReferences(multiple)
})

test("operational forms keep exactly one direct footer after every field", () => {
  const cases = [
    ...tools,
    [
      "features/environments/components/environment-form.tsx",
      "EnvironmentForm",
    ],
    ["features/contacts/components/contacts-manager.tsx", "ContactsManager"],
  ]
  for (const [file, name] of cases) {
    const options =
      name === "EnvironmentForm"
        ? { props: { onSave: noop, onCancel: noop } }
        : name === "ContactsManager"
          ? { states: { [file]: { showAddForm: true } } }
          : {}
    const html = render(file, name, options)
    for (const form of html.matchAll(
      /<form\b[^>]*data-slot="operation-form"[^>]*>(.*?)<\/form>/gs
    )) {
      const content = form[1]
      assert.equal(
        (content.match(/data-form-actions="true"/g) ?? []).length,
        1,
        file
      )
      const footer = content.indexOf('data-form-actions="true"')
      for (const field of content.matchAll(/<(?:input|select|textarea)\b/g))
        assert.ok(field.index < footer, `${file}: field after footer`)
      const stack = []
      for (const match of content.matchAll(
        /<(\/?)([a-z][a-z0-9-]*)\b([^>]*)>/gi
      )) {
        const [, close, tag, attrs] = match
        if (close) {
          stack.pop()
          continue
        }
        if (attrs.includes('data-form-actions="true"'))
          assert.equal(stack.length, 0, `${file}: nested footer`)
        if (
          !/^(input|br|hr|img|meta|link|area|base|col|embed|param|source|track|wbr)$/.test(
            tag
          ) &&
          !attrs.endsWith("/")
        )
          stack.push(tag)
      }
    }
  }
})

test("environment card and form guide the user to link a Workspace", () => {
  const workspace = {
    sid: `WS${"a".repeat(32)}`,
    friendlyName: "Atendimento",
  }
  const cardFile = "features/environments/components/environment-card.tsx"
  const renderCard = (env) =>
    render(cardFile, "EnvironmentCard", {
      props: {
        env,
        isActive: false,
        onSelect: noop,
        onEdit: noop,
        onDelete: noop,
      },
    })
  const without = renderCard(environment)
  assert.ok(without.includes(strings.environments.card.workspaceMissing))
  const linked = renderCard({ ...environment, workspace })
  assert.ok(linked.includes(workspace.friendlyName))
  assert.ok(linked.includes(workspace.sid))
  assert.ok(!linked.includes(strings.environments.card.workspaceMissing))

  const form = render(
    "features/environments/components/environment-form.tsx",
    "EnvironmentForm",
    { props: { onSave: noop, onCancel: noop } }
  )
  const labels = strings.environments.form.workspace
  assert.ok(form.includes(labels.label))
  assert.ok(form.includes(labels.missing))
  assert.ok(form.includes(labels.needCredentials))
  // Sem lista carregada não existe o select `env-workspace-choices`:
  // o rótulo não pode apontar para um id inexistente.
  assert.doesNotMatch(form, /for="env-workspace-choices"/)
  assert.ok(!form.includes('id="env-workspace-choices"'))
  assert.match(form, /id="env-workspace-current"/)
  const editing = render(
    "features/environments/components/environment-form.tsx",
    "EnvironmentForm",
    {
      props: {
        onSave: noop,
        onCancel: noop,
        initial: { ...environment, workspace },
      },
    }
  )
  assert.ok(editing.includes(workspace.friendlyName))
  assert.ok(editing.includes(workspace.sid))
  assert.ok(!editing.includes(labels.missing))
})

test("queue picker exposes one labelled combobox for typing and selection", () => {
  const html = render(
    "features/taskrouter/components/queue-picker.tsx",
    "QueuePicker",
    {
      props: {
        id: "queue",
        workspaceSid: `WS${"b".repeat(32)}`,
        value: null,
        onSelect: noop,
      },
    }
  )
  const labels = strings.taskrouter.closeTasksByQueue.queue
  assert.match(html, /<label[^>]*for="queue"/)
  assert.match(html, /<input[^>]*id="queue"[^>]*role="combobox"/)
  const loaded = render(
    "features/taskrouter/components/queue-picker.tsx",
    "QueuePicker",
    {
      props: {
        id: "queue",
        workspaceSid: `WS${"b".repeat(32)}`,
        value: null,
        onSelect: noop,
      },
      states: {
        "features/taskrouter/components/queue-picker.tsx": {
          queues: [{ sid: `WQ${"1".repeat(32)}`, friendlyName: "Suporte" }],
          nextPageToken: "token",
        },
      },
    }
  )
  assert.ok(loaded.includes(labels.searchPlaceholder))
  assert.doesNotMatch(loaded, /<select\b/)
  assert.doesNotMatch(loaded, /Atualizar filas|Carregar mais filas/)
})

test("JSON blocks highlight keys, strings and literals while escaping text", () => {
  const html = render("components/json-block.tsx", "JsonBlock", {
    props: { value: '{"label":"<script>","enabled":false,"count":-2.5}' },
  })
  assert.match(html, /class="json-block\b/)
  assert.match(html, /data-json-token="key">&quot;label&quot;</)
  assert.match(html, /data-json-token="string">&quot;&lt;script&gt;&quot;</)
  assert.match(html, /data-json-token="literal">false</)
  assert.match(html, /data-json-token="literal">-2\.5</)
  assert.doesNotMatch(html, /<script>/)
})
