"use client"

import { useWorkspaceSid } from "./workspace-context"
import { useBrowserState } from "@/components/use-browser-state"
import { TaskCard } from "./task-result-card"

import { PageHeader } from "@/components/page-header"

import { LookupForm } from "@/components/lookup-form"

import { ActionButton } from "@/components/action-button"
import { NoEnvironmentSelected } from "@/components/no-environment-selected"
import { inferChannel } from "@/features/taskrouter/lib/infer-channel"

import { Loader2 } from "lucide-react"
import * as React from "react"

import { ResultReopenBar, ResultSheet } from "@/components/result-sheet"
import { RecentHistory, RecentHistoryItem } from "@/components/recent-history"
import { SearchInput } from "@/components/search-input"
import { useEnvironment } from "@/features/environments/context"
import type { SearchTaskResult, TaskData } from "@/features/taskrouter/types"
import { MAX_HISTORY } from "@/lib/constants"
import {
  clearHistory as clearStoredHistory,
  environmentHistoryKey,
  pushHistory,
  readHistory,
} from "@/lib/operation-history"
import { strings } from "@/lib/strings"

// ─── Types ───────────────────────────────────────────────────────────────────

type SearchMode = "sid" | "phone"

interface SidHistoryEntry {
  ts: number
  mode: "sid"
  workspaceSid?: string
  taskSid: string
  assignmentStatus: string
  taskQueueFriendlyName: string | null
}

interface PhoneHistoryEntry {
  ts: number
  mode: "phone"
  workspaceSid?: string
  phone: string
  count: number
}

type HistoryEntry = SidHistoryEntry | PhoneHistoryEntry

// ─── Constants ───────────────────────────────────────────────────────────────

const HISTORY_KEY = "switchboard:search-tasks-history"
const TASK_SID_RE = /^WT[a-fA-F0-9]{32}$/i

// ─── Formatting ──────────────────────────────────────────────────────────────

function fmtTs(ts: number) {
  return new Date(ts).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

// ─── Channel inference ───────────────────────────────────────────────────────

function taskDataToResult(task: TaskData): SearchTaskResult {
  return {
    ...task,
    channel: inferChannel(task.attributes, task.taskChannelUniqueName),
  }
}

// ─── Badge variants ──────────────────────────────────────────────────────────

// ─── Sub-components ──────────────────────────────────────────────────────────

// ─── Main form ───────────────────────────────────────────────────────────────

export function SearchTasksForm({
  initialPhone = "",
  initialEnvironmentId,
}: {
  initialPhone?: string
  initialEnvironmentId?: string
}) {
  const { activeEnvironment } = useEnvironment()
  const contextMismatch =
    !!initialEnvironmentId && initialEnvironmentId !== activeEnvironment?.id
  const phoneFromLink =
    !contextMismatch && /^(?:whatsapp:)?\+?\d{10,15}$/.test(initialPhone)
      ? initialPhone
      : ""
  const historyKey = activeEnvironment
    ? environmentHistoryKey(HISTORY_KEY, activeEnvironment.id)
    : ""
  const [mode, setMode] = React.useState<SearchMode>(
    phoneFromLink ? "phone" : "sid"
  )
  const workspaceSid = useWorkspaceSid()
  const [taskSid, setTaskSid] = React.useState("")
  const [phone, setPhone] = React.useState(phoneFromLink)
  const [hasMore, setHasMore] = React.useState(false)
  const [sheetOpen, setSheetOpen] = React.useState(false)
  const [searchedValue, setSearchedValue] = React.useState("")
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>(
    {}
  )
  const [tasks, setTasks] = React.useState<SearchTaskResult[] | null>(null)
  const [history, setHistory] = useBrowserState<HistoryEntry[]>(
    () => (historyKey ? readHistory<HistoryEntry>(historyKey) : []),
    [],
    historyKey
  )
  const abortRef = React.useRef<AbortController | null>(null)
  React.useEffect(() => () => abortRef.current?.abort(), [])

  function handleModeChange(newMode: SearchMode) {
    if (newMode === mode) return
    setMode(newMode)
    setTaskSid("")
    setPhone("")
    setTasks(null)
    setHasMore(false)
    setError(null)
    setFieldErrors({})
  }

  const secondaryFilled =
    mode === "sid" ? taskSid.trim().length > 0 : phone.trim().length > 0

  const canSubmit =
    workspaceSid.trim().length > 0 &&
    secondaryFilled &&
    !loading &&
    !!activeEnvironment

  async function runSearch(
    requestedMode = mode,
    requestedValue = mode === "sid" ? taskSid.trim() : phone.trim()
  ) {
    if (
      !activeEnvironment ||
      loading ||
      abortRef.current ||
      !workspaceSid ||
      !requestedValue
    )
      return
    setSearchedValue(requestedValue)
    setSheetOpen(true)
    setLoading(true)
    setError(null)
    setTasks(null)
    setHasMore(false)
    const controller = new AbortController()
    abortRef.current = controller

    try {
      if (requestedMode === "sid") {
        const res = await fetch("/api/taskrouter/get-task-by-sid", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workspaceSid: workspaceSid,
            taskSid: requestedValue,
            accountSid: activeEnvironment.accountSid,
            authToken: activeEnvironment.authToken,
          }),
          signal: controller.signal,
        })
        const json = (await res.json()) as { task: TaskData; error?: string }
        if (controller.signal.aborted) return
        if (!res.ok || json.error) {
          setError(json.error ?? strings.common.unknown)
          return
        }
        const result = taskDataToResult(json.task)
        setTasks([result])
        const entry: SidHistoryEntry = {
          ts: Date.now(),
          mode: "sid",
          workspaceSid: workspaceSid,
          taskSid: result.sid,
          assignmentStatus: result.assignmentStatus,
          taskQueueFriendlyName: result.taskQueueFriendlyName,
        }
        pushHistory(historyKey, entry)
        setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY))
      } else {
        const res = await fetch("/api/taskrouter/search-tasks-by-number", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workspaceSid: workspaceSid,
            phoneNumber: requestedValue,
            accountSid: activeEnvironment.accountSid,
            authToken: activeEnvironment.authToken,
          }),
          signal: controller.signal,
        })
        const json = (await res.json()) as {
          tasks: SearchTaskResult[]
          phone: string
          hasMore?: boolean
          error?: string
        }
        if (controller.signal.aborted) return
        if (!res.ok || json.error) {
          setError(json.error ?? strings.common.unknown)
          return
        }
        setTasks(json.tasks)
        setHasMore(json.hasMore === true)
        const entry: PhoneHistoryEntry = {
          ts: Date.now(),
          mode: "phone",
          workspaceSid: workspaceSid,
          phone: json.phone,
          count: json.tasks.length,
        }
        pushHistory(historyKey, entry)
        setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY))
      }
    } catch {
      if (!controller.signal.aborted) setError(strings.common.networkError)
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null
        setLoading(false)
      }
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    const errs: Record<string, string> = {}
    if (mode === "sid" && !TASK_SID_RE.test(taskSid.trim()))
      errs.taskSid = strings.taskrouter.searchTasks.taskSidInvalid
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs)
      return
    }
    setFieldErrors({})
    void runSearch()
  }

  function clearHistory() {
    if (historyKey) clearStoredHistory(historyKey)
    setHistory([])
  }

  const reusableHistory = history.filter(
    (entry) => entry.workspaceSid === workspaceSid
  )

  const searchAction = (
    <>
      <ActionButton
        action="search"
        aria-busy={loading}
        type="submit"
        disabled={!canSubmit}
      >
        {loading && (
          <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
        )}
        {strings.taskrouter.searchTasks.submit}
      </ActionButton>
    </>
  )

  return (
    <div className="workspace-page">
      <PageHeader
        title={strings.taskrouter.searchTasks.title}
        description={strings.taskrouter.searchTasks.subtitle}
      />

      {/* No environment warning */}
      {!activeEnvironment && <NoEnvironmentSelected />}
      {contextMismatch && activeEnvironment && (
        <p role="status" className="mb-5 text-sm text-muted-foreground">
          {strings.common.contextEnvironmentMismatch}
        </p>
      )}

      {/* Mode toggle */}
      <div className="segmented">
        <button
          aria-pressed={mode === "sid"}
          type="button"
          onClick={() => handleModeChange("sid")}
        >
          {strings.taskrouter.searchTasks.modeSid}
        </button>
        <button
          aria-pressed={mode === "phone"}
          type="button"
          onClick={() => handleModeChange("phone")}
        >
          {strings.taskrouter.searchTasks.modePhone}
        </button>
      </div>

      {/* Form */}
      <LookupForm
        onSubmit={handleSubmit}
        label={
          mode === "sid"
            ? strings.taskrouter.searchTasks.taskSidLabel
            : strings.taskrouter.searchTasks.phoneLabel
        }
        htmlFor={mode === "sid" ? "taskSid" : "phone"}
        submit={searchAction}
        hint={
          mode === "sid" &&
          fieldErrors.taskSid && (
            <p id="task-sid-feedback" className="helper-text text-destructive">
              {fieldErrors.taskSid}
            </p>
          )
        }
      >
        {mode === "sid" ? (
          <SearchInput
            id="taskSid"
            aria-describedby={
              fieldErrors.taskSid ? "task-sid-feedback" : undefined
            }
            value={taskSid}
            onChange={(e) => {
              setTaskSid(e.target.value)
              if (fieldErrors.taskSid)
                setFieldErrors((p) => {
                  const n = { ...p }
                  delete n.taskSid
                  return n
                })
            }}
            placeholder={strings.common.placeholders.taskSid}
            disabled={loading}
            className="min-w-0 flex-1 font-mono"
            aria-invalid={!!fieldErrors.taskSid}
          />
        ) : (
          <SearchInput
            id="phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={strings.common.placeholders.phone}
            disabled={loading}
            className="min-w-0 flex-1"
          />
        )}
      </LookupForm>

      <ResultReopenBar
        visible={!sheetOpen && (loading || tasks !== null || !!error)}
        onReopen={() => setSheetOpen(true)}
      />
      <ResultSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        description={searchedValue}
      >
        {/* Error */}
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
          >
            {error}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div
            role="status"
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            {strings.common.processing}
          </div>
        )}

        {/* Results */}
        {tasks !== null && !loading && (
          <div className="space-y-4">
            {mode === "phone" && (
              <p className="text-sm font-medium text-foreground">
                {tasks.length === 0
                  ? strings.taskrouter.searchTasks.result.none
                  : strings.taskrouter.searchTasks.result.count(tasks.length)}
              </p>
            )}
            {hasMore && (
              <p
                role="status"
                className="rounded-lg border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-warning"
              >
                {strings.taskrouter.searchTasks.result.limitWarning}
              </p>
            )}
            {tasks.map((task) => (
              <TaskCard key={task.sid} task={task} />
            ))}
          </div>
        )}
      </ResultSheet>

      {/* History */}
      {reusableHistory.length > 0 && (
        <RecentHistory onClear={clearHistory}>
          {reusableHistory.map((h, i) => (
            <RecentHistoryItem
              key={i}
              title={h.mode === "sid" ? h.taskSid : h.phone}
              date={fmtTs(h.ts)}
              detail={
                h.mode === "sid"
                  ? [h.assignmentStatus, h.taskQueueFriendlyName]
                      .filter(Boolean)
                      .join(" · ")
                  : strings.taskrouter.searchTasks.history.itemPhone(h.count)
              }
              onSelect={() => {
                setMode(h.mode)
                if (h.mode === "sid") setTaskSid(h.taskSid)
                else setPhone(h.phone)
                void runSearch(h.mode, h.mode === "sid" ? h.taskSid : h.phone)
              }}
              ariaLabel={strings.common.recentHistory.reuse}
            />
          ))}
        </RecentHistory>
      )}
    </div>
  )
}
