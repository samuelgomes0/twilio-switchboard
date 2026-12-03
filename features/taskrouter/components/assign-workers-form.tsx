"use client"

import { invalidateCache } from "@/lib/session-cache"
import { useWorkspaceSid } from "./workspace-context"
import {
  useOperationDraft,
  useUnsavedChanges,
} from "@/components/use-operation-draft"
import { isTargetResult, type TargetResult } from "@/lib/operation-review"
import {
  OperationReopenBar,
  OperationSheet,
} from "@/components/operation-sheet"
import { OperationForm } from "@/components/operation-form"

import { ConfirmationEnvironment } from "@/components/confirmation-environment"
import { useBrowserState } from "@/components/use-browser-state"

import { PageHeader } from "@/components/page-header"

import { ActionBar } from "@/components/action-bar"

import { ActionButton } from "@/components/action-button"

import { NoEnvironmentSelected } from "@/components/no-environment-selected"
import { Loader2, Play } from "lucide-react"
import * as React from "react"

import { createLogEntry, type LogEntry } from "@/components/log-output"
import { StoredInput } from "@/components/stored-input"
import {
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogRoot,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { WarningBadge } from "@/components/warning-badge"
import { WriteNotice } from "@/components/write-notice"

import { RecentHistory, RecentHistoryItem } from "@/components/recent-history"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useEnvironment } from "@/features/environments/context"
import { MAX_HISTORY, MAX_ITEMS } from "@/lib/constants"
import {
  clearHistory as clearStoredHistory,
  environmentHistoryKey,
  pushHistory,
  readHistory,
} from "@/lib/operation-history"
import { consumeSseStream } from "@/lib/sse-reader"
import { STORED_KEYS } from "@/lib/stored-keys"
import { strings } from "@/lib/strings"
import { useWorkerManagement } from "./worker-management-context"

type Status = "idle" | "running" | "done" | "error" | "cancelled"

interface Summary {
  totalUpdated: number
  totalSkipped: number
  totalErrors: number
}

interface HistoryEntry {
  ts: number
  workspaceSid: string
  skill: string
  updated: number
  skipped: number
  errors: number
}

interface Progress {
  current: number
  total: number
}

const HISTORY_KEY = "switchboard:assign-workers-history"
const SKILLS_KEY = STORED_KEYS.skillNames

function fmtTs(ts: number) {
  return new Date(ts).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export function AssignWorkersForm() {
  const management = useWorkerManagement()
  const { activeEnvironment } = useEnvironment()
  const historyKey = activeEnvironment
    ? environmentHistoryKey(HISTORY_KEY, activeEnvironment.id)
    : ""
  const workspaceSid = useWorkspaceSid()
  const [skill, setSkill] = useOperationDraft(
    "",
    `${activeEnvironment?.id}:${workspaceSid}:worker:skill`
  )
  const [levelInput, setLevelInput] = useOperationDraft(
    "",
    `${activeEnvironment?.id}:${workspaceSid}:worker:level`
  )
  const [localWorkers, setLocalWorkers] = React.useState<string[]>([""])
  const workers = management?.workers ?? localWorkers
  const setWorkers = management?.setWorkers ?? setLocalWorkers
  const [results, setResults] = React.useState<TargetResult[]>([])
  const [logs, setLogs] = React.useState<LogEntry[]>([])
  const [status, setStatus] = React.useState<Status>("idle")
  const [sheetOpen, setSheetOpen] = React.useState(false)
  const [summary, setSummary] = React.useState<Summary | null>(null)
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [history, setHistory] = useBrowserState<HistoryEntry[]>(
    () => (historyKey ? readHistory<HistoryEntry>(historyKey) : []),
    [],
    historyKey
  )
  const [progress, setProgress] = React.useState<Progress | null>(null)
  useUnsavedChanges(
    status === "running" || !!skill.trim() || !!levelInput.trim()
  )
  const abortRef = React.useRef<AbortController | null>(null)
  React.useEffect(() => () => abortRef.current?.abort(), [])

  const emails = [
    ...new Set(workers.map((identifier) => identifier.trim()).filter(Boolean)),
  ]
  const canSubmit =
    workspaceSid.trim().length > 0 &&
    skill.trim().length > 0 &&
    emails.length > 0 &&
    emails.length <= MAX_ITEMS &&
    status !== "running" &&
    !management?.runningTab &&
    (!management || management.canWrite) &&
    !!activeEnvironment

  function addLog(level: LogEntry["level"], message: string) {
    setLogs((prev) => [...prev, createLogEntry(level, message)])
  }

  function reset() {
    setResults([])
    setLogs([])
    setStatus("idle")
    setSummary(null)
    setProgress(null)
  }

  function clearHistory() {
    if (historyKey) clearStoredHistory(historyKey)
    setHistory([])
  }

  function handleAbort() {
    abortRef.current?.abort()
  }

  async function runSubmit() {
    if (!canSubmit || !activeEnvironment) return

    if (abortRef.current) return
    const releaseOperation = management?.acquireOperation("skills", handleAbort)
    if (management && !releaseOperation) return
    reset()
    setStatus("running")
    setSheetOpen(true)
    setResults(emails.map((id) => ({ id, status: "pending" as const })))

    const rawLevel = levelInput.trim() !== "" ? Number(levelInput.trim()) : null
    const level = rawLevel !== null ? Math.min(5, Math.max(0, rawLevel)) : null

    const controller = new AbortController()
    abortRef.current = controller

    try {
      invalidateCache("/api/taskrouter/get-worker")
      const res = await fetch("/api/taskrouter/add-skill-to-workers", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceSid: workspaceSid.trim(),
          skill: skill.trim(),
          level,
          emails,
          accountSid: activeEnvironment.accountSid,
          authToken: activeEnvironment.authToken,
        }),
      })

      if (!res.ok || !res.body) {
        const text = await res.text()
        let message: string = strings.common.apiConnectionError
        try {
          const json = JSON.parse(text) as { error?: string }
          if (json.error) message = json.error
        } catch {
          // ignore
        }
        addLog("error", message)
        setStatus("error")
        return
      }

      const reader = res.body.getReader()
      await consumeSseStream(reader, (payload) => {
        if (isTargetResult(payload.result)) {
          const result = payload.result
          setResults((previous) =>
            previous.map((item) => (item.id === result.id ? result : item))
          )
        }
        if (
          typeof payload.progress === "object" &&
          payload.progress !== null &&
          "current" in payload.progress &&
          "total" in payload.progress &&
          typeof payload.progress.current === "number" &&
          typeof payload.progress.total === "number"
        ) {
          setProgress(payload.progress as Progress)
        }
        addLog(payload.level, payload.message)

        if (payload.done === true) {
          if (payload.level === "error") {
            setStatus("error")
            return
          }
          const updated =
            typeof payload.totalUpdated === "number" ? payload.totalUpdated : 0
          const skipped =
            typeof payload.totalSkipped === "number" ? payload.totalSkipped : 0
          const errors =
            typeof payload.totalErrors === "number" ? payload.totalErrors : 0
          setSummary({
            totalUpdated: updated,
            totalSkipped: skipped,
            totalErrors: errors,
          })
          setStatus("done")
          const entry: HistoryEntry = {
            ts: Date.now(),
            workspaceSid: workspaceSid.trim(),
            skill: skill.trim(),
            updated,
            skipped,
            errors,
          }
          pushHistory(historyKey, entry)
          setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY))
        }
      })
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        addLog("warning", strings.common.aborted)
        setStatus("cancelled")
        return
      }
      const message = strings.common.unexpectedError
      addLog("error", message)
      setStatus("error")
    } finally {
      abortRef.current = null
      releaseOperation?.()
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return

    setConfirmOpen(true)
  }

  return (
    <div className="workspace-page">
      {!management && (
        <PageHeader
          title={strings.taskrouter.assignWorkers.title}
          description={strings.taskrouter.assignWorkers.subtitle}
          badge={<WarningBadge />}
          embedded
        />
      )}

      {/* No environment warning */}
      {!activeEnvironment && <NoEnvironmentSelected />}

      <OperationForm
        onSubmit={handleFormSubmit}
        bodyClassName="space-y-6"
        notice={<WriteNotice />}
        actions={
          <>
            <ActionButton
              action="primary"
              aria-busy={status === "running"}
              type="submit"
              disabled={!canSubmit}
            >
              {status === "running" ? (
                <>
                  <Loader2
                    className="size-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  {strings.common.processing}
                </>
              ) : (
                <>
                  <Play className="size-3.5" />
                  {strings.taskrouter.assignWorkers.submit}
                </>
              )}
            </ActionButton>

            {status === "running" && (
              <ActionButton action="stop" type="button" onClick={handleAbort}>
                {strings.common.cancel}
              </ActionButton>
            )}

            {(logs.length > 0 || status !== "idle") && status !== "running" && (
              <ActionButton action="clear" type="button" onClick={reset}>
                {strings.common.clear}
              </ActionButton>
            )}
          </>
        }
      >
        {!management && (
          <fieldset className="space-y-2" disabled={status === "running"}>
            <legend className="mb-2 text-sm font-medium">
              {strings.taskrouter.assignWorkers.workersLabel}
            </legend>
            <>
              <div className="min-w-0 flex-1 space-y-2">
                {workers.map((worker, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Label
                      htmlFor={`skill-worker-${index}`}
                      className="sr-only"
                    >
                      {strings.taskrouter.assignWorkers.workerLabel(index + 1)}
                    </Label>
                    <Input
                      id={`skill-worker-${index}`}
                      value={worker}
                      onChange={(event) =>
                        setWorkers((previous) =>
                          previous.map((identifier, position) =>
                            position === index ? event.target.value : identifier
                          )
                        )
                      }
                      placeholder={
                        strings.taskrouter.assignWorkers.workerPlaceholder
                      }
                      className="min-w-0 flex-1"
                    />
                    <ActionButton
                      action="remove"
                      iconOnly
                      type="button"
                      disabled={workers.length === 1}
                      onClick={() =>
                        setWorkers((previous) =>
                          previous.filter((_, position) => position !== index)
                        )
                      }
                      aria-label={strings.taskrouter.assignWorkers.removeWorker(
                        index + 1
                      )}
                    ></ActionButton>
                  </div>
                ))}
              </div>
              <ActionBar>
                <ActionButton
                  action="add"
                  type="button"
                  disabled={workers.length >= MAX_ITEMS}
                  onClick={() => setWorkers((previous) => [...previous, ""])}
                >
                  {strings.taskrouter.assignWorkers.addWorker}
                </ActionButton>
              </ActionBar>
            </>
          </fieldset>
        )}

        {/* Skill name */}
        <div className="space-y-2">
          <Label htmlFor="skill">
            {strings.taskrouter.assignWorkers.skillLabel}
          </Label>
          <StoredInput
            id="skill"
            storageKey={SKILLS_KEY}
            environmentId={activeEnvironment?.id}
            value={skill}
            onChange={setSkill}
            placeholder={strings.common.placeholders.skill}
            disabled={status === "running"}
            className="font-sans text-sm placeholder:font-sans"
          />
        </div>

        {/* Level */}
        <div className="space-y-2">
          <Label htmlFor="level">
            {strings.taskrouter.assignWorkers.levelLabel}{" "}
            <span className="font-normal text-muted-foreground">
              {strings.taskrouter.assignWorkers.levelOptional}
            </span>
          </Label>

          <div className="min-w-0 flex-1">
            <Input
              id="level"
              type="number"
              placeholder={strings.common.placeholders.level}
              min={0}
              max={5}
              value={levelInput}
              onChange={(e) => setLevelInput(e.target.value)}
              disabled={status === "running"}
            />
          </div>
        </div>
      </OperationForm>

      {/* Confirmation dialog */}
      <AlertDialogRoot open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {strings.taskrouter.assignWorkers.confirmTitle}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {strings.taskrouter.assignWorkers.confirmDescription(
                skill.trim(),
                emails.length,
                workspaceSid.trim()
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {management?.selectedWorker && (
            <p className="text-sm break-all">
              {strings.taskrouter.workerManagement.selectedTarget(
                management.selectedWorker.friendlyName,
                management.selectedWorker.sid
              )}
            </p>
          )}
          <ConfirmationEnvironment />
          <AlertDialogFooter>
            <AlertDialogCancel>{strings.common.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmOpen(false)
                void runSubmit()
              }}
            >
              {strings.taskrouter.assignWorkers.confirmAction}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialogRoot>

      <OperationReopenBar
        status={status}
        results={results}
        onReopen={() => setSheetOpen(true)}
      />
      <OperationSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        status={status}
        description={strings.taskrouter.assignWorkers.sheetDescription(
          skill.trim(),
          emails.length,
          activeEnvironment?.name ?? ""
        )}
        results={results}
        logs={logs}
        progress={progress}
        summary={
          summary
            ? [
                strings.taskrouter.assignWorkers.summary.updated(
                  summary.totalUpdated
                ),
                strings.taskrouter.assignWorkers.summary.skipped(
                  summary.totalSkipped
                ),
                summary.totalErrors > 0 &&
                  strings.taskrouter.assignWorkers.summary.errors(
                    summary.totalErrors
                  ),
              ]
                .filter(Boolean)
                .join(" · ")
            : undefined
        }
        onCancel={handleAbort}
      />

      {/* History */}
      {history.length > 0 && (
        <RecentHistory onClear={clearHistory}>
          {history.map((h, i) => (
            <RecentHistoryItem
              key={i}
              title={h.workspaceSid}
              date={fmtTs(h.ts)}
              detail={
                <>
                  {h.skill} ·{" "}
                  {strings.taskrouter.assignWorkers.history.item(h.updated)}
                  {h.skipped > 0 &&
                    strings.taskrouter.assignWorkers.history.itemSkipped(
                      h.skipped
                    )}
                  {h.errors > 0 && (
                    <span className="text-destructive">
                      {strings.taskrouter.assignWorkers.history.itemErrors(
                        h.errors
                      )}
                    </span>
                  )}
                </>
              }
            />
          ))}
        </RecentHistory>
      )}
    </div>
  )
}
