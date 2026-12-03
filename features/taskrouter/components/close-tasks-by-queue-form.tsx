"use client"

import { invalidateCache } from "@/lib/session-cache"
import { Loader2, ListChecks } from "lucide-react"
import Link from "next/link"
import * as React from "react"

import { ActionButton } from "@/components/action-button"
import { ConfirmationEnvironment } from "@/components/confirmation-environment"
import { createLogEntry, type LogEntry } from "@/components/log-output"
import { NoEnvironmentSelected } from "@/components/no-environment-selected"
import { OperationForm } from "@/components/operation-form"
import { PageHeader } from "@/components/page-header"
import { StoredTextarea } from "@/components/stored-textarea"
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
import { buttonVariants } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { useOperationReview } from "@/components/use-operation-review"
import { useUnsavedChanges } from "@/components/use-operation-draft"
import { WarningBadge } from "@/components/warning-badge"
import { WriteNotice } from "@/components/write-notice"
import { useEnvironment } from "@/features/environments/context"
import {
  CloseTasksSheet,
  summarizeRun,
  type ResultRow,
  type RunProgress,
  type RunStatus,
} from "@/features/taskrouter/components/close-tasks-sheet"
import { QueuePicker } from "@/features/taskrouter/components/queue-picker"
import { useWorkspaceSid } from "@/features/taskrouter/components/workspace-context"
import {
  CLOSE_TASK_MESSAGE_LIMIT,
  isCloseTasksByQueueReview,
} from "@/features/taskrouter/lib/close-tasks-review"
import type {
  CloseTasksByQueueResult,
  CloseTasksByQueueReview,
  CloseTasksByQueueScope,
  CloseTasksByQueueTotals,
} from "@/features/taskrouter/types"
import { consumeSseStream } from "@/lib/sse-reader"
import { STORED_KEYS } from "@/lib/stored-keys"
import { strings } from "@/lib/strings"

const s = strings.taskrouter.closeTasksByQueue
const SCOPES: CloseTasksByQueueScope[] = ["waiting", "assigned", "both"]
const WORKSPACE_SID_PATTERN = /^WS[a-f0-9]{32}$/i

function isCloseTasksByQueueResult(
  value: unknown
): value is CloseTasksByQueueResult {
  if (!value || typeof value !== "object") return false
  const result = value as Record<string, unknown>
  return (
    typeof result.id === "string" &&
    result.id.length > 0 &&
    result.id.length <= 512 &&
    typeof result.status === "string" &&
    ["success", "skipped", "error"].includes(result.status) &&
    typeof result.messageStatus === "string" &&
    ["not_requested", "not_sent", "sent", "failed"].includes(
      result.messageStatus
    ) &&
    (result.reason === undefined ||
      (typeof result.reason === "string" && result.reason in s.results.reason))
  )
}

function readTotals(payload: Record<string, unknown>): CloseTasksByQueueTotals {
  const count = (value: unknown) => (typeof value === "number" ? value : 0)
  return {
    totalClosed: count(payload.totalClosed),
    totalSkipped: count(payload.totalSkipped),
    totalErrors: count(payload.totalErrors),
    totalMessagesSent: count(payload.totalMessagesSent),
  }
}

function ReviewPanel({
  review,
  queueName,
}: {
  review: CloseTasksByQueueReview
  queueName: string
}) {
  const assigned = review.targets.filter(
    (target) => target.assignmentStatus === "assigned"
  ).length
  const waiting = review.targets.length - assigned
  return (
    <section className="mt-5 space-y-3" aria-labelledby="close-tasks-review">
      <h2 id="close-tasks-review" className="text-sm font-semibold">
        {s.review.title}
      </h2>
      <p className="text-sm">
        {s.review.summary(review.targets.length, queueName)}
      </p>
      <ul className="helper-text flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
        <li>{s.review.waiting(waiting)}</li>
        <li>{s.review.assigned(assigned)}</li>
      </ul>
      <p className="helper-text max-w-prose text-muted-foreground">
        {s.review.hint}
      </p>
      {review.partial && (
        <p role="status" className="text-sm text-warning">
          {s.review.partial}
        </p>
      )}
      {review.targets.length > 0 && (
        <div
          className="max-h-72 overflow-auto rounded-md border"
          role="region"
          aria-label={s.review.title}
          tabIndex={0}
        >
          <table className="w-full min-w-[22rem] text-left">
            <thead>
              <tr className="helper-text border-b">
                <th className="p-3">{s.review.columnTask}</th>
                <th className="p-3">{s.review.columnStatus}</th>
              </tr>
            </thead>
            <tbody>
              {review.targets.map((target) => (
                <tr
                  key={target.id}
                  className="helper-text border-b last:border-0"
                >
                  <td className="p-3 font-mono break-all">{target.id}</td>
                  <td className="p-3">
                    {s.review.status[target.assignmentStatus]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export function CloseTasksByQueueForm() {
  const { activeEnvironment } = useEnvironment()
  const workspaceSid = useWorkspaceSid()
  const [picked, setPicked] = React.useState<{
    queue: { sid: string; friendlyName: string }
    scope: string
  } | null>(null)
  const [scope, setScope] = React.useState<CloseTasksByQueueScope>("waiting")
  const [message, setMessage] = React.useState("")
  const [results, setResults] = React.useState<ResultRow[]>([])
  const [logs, setLogs] = React.useState<LogEntry[]>([])
  const [status, setStatus] = React.useState<RunStatus>("idle")
  const [totals, setTotals] = React.useState<CloseTasksByQueueTotals | null>(
    null
  )
  const [progress, setProgress] = React.useState<RunProgress | null>(null)
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [sheetOpen, setSheetOpen] = React.useState(false)
  // The run keeps the queue and environment it started with, even if the form changes later.
  const [runInfo, setRunInfo] = React.useState({ queue: "", environment: "" })
  const confirmedRef = React.useRef(false)
  const abortRef = React.useRef<AbortController | null>(null)
  const analyzeRef = React.useRef<HTMLButtonElement>(null)
  const submitRef = React.useRef<HTMLButtonElement>(null)
  const reopenRef = React.useRef<HTMLButtonElement>(null)
  const reopenedRef = React.useRef(false)
  React.useEffect(() => () => abortRef.current?.abort(), [])

  const trimmedWorkspaceSid = workspaceSid.trim()
  const pickerScope = `${activeEnvironment?.id ?? ""}:${trimmedWorkspaceSid}`
  // A queue chosen for another environment or Workspace never carries over.
  const queue = picked?.scope === pickerScope ? picked.queue : null
  const trimmedMessage = message.trim()
  const messageTooLong = trimmedMessage.length > CLOSE_TASK_MESSAGE_LIMIT
  const targetPreview = useOperationReview<CloseTasksByQueueReview>(
    "/api/taskrouter/close-tasks-by-queue",
    "WT",
    {
      workspaceSid: trimmedWorkspaceSid,
      queueSid: queue?.sid,
      scope,
      message: trimmedMessage || undefined,
    },
    isCloseTasksByQueueReview
  )
  useUnsavedChanges(status === "running" || message.trim().length > 0)

  const busy = status === "running" || targetPreview.loading
  const canReview =
    WORKSPACE_SID_PATTERN.test(trimmedWorkspaceSid) &&
    !!queue &&
    !messageTooLong &&
    !busy &&
    !!activeEnvironment
  const review = targetPreview.review
  const canClose = canReview && !!review?.targets.length
  const run = summarizeRun(status, results, totals)
  // Starting a run invalidates the review, so the submit button is usually disabled when the
  // sheet closes: focus goes to the reopen button after a reopen, otherwise to the review button.
  function returnFocus() {
    const target = reopenedRef.current
      ? reopenRef.current
      : submitRef.current && !submitRef.current.disabled
        ? submitRef.current
        : analyzeRef.current
    reopenedRef.current = false
    target?.focus()
  }

  const submitHint = busy
    ? null
    : !canReview
      ? s.submitHintFields
      : !review
        ? s.submitHintReview
        : review.targets.length === 0
          ? s.submitHintEmpty
          : null

  function addLog(level: LogEntry["level"], text: string) {
    setLogs((previous) => [...previous, createLogEntry(level, text)])
  }

  function reset() {
    setResults([])
    setLogs([])
    setStatus("idle")
    setTotals(null)
    setProgress(null)
  }

  function clearAll() {
    setSheetOpen(false)
    reset()
    setMessage("")
  }

  function handleAbort() {
    abortRef.current?.abort()
    targetPreview.cancel()
  }

  async function runSubmit() {
    if (!canReview || !activeEnvironment || !queue || abortRef.current) return
    const current = targetPreview.currentReview()
    if (!current) return
    targetPreview.invalidate()
    reset()
    setResults(
      current.targets.map((target) => ({ id: target.id, status: "pending" }))
    )
    setStatus("running")
    setRunInfo({
      queue: queue.friendlyName || queue.sid,
      environment: activeEnvironment.name,
    })
    reopenedRef.current = false
    setSheetOpen(true)
    let final = null as {
      failed: boolean
      totals: CloseTasksByQueueTotals
    } | null
    const controller = new AbortController()
    abortRef.current = controller
    try {
      invalidateCache("/api/taskrouter/")
      const response = await fetch("/api/taskrouter/close-tasks-by-queue", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceSid: trimmedWorkspaceSid,
          queueSid: queue.sid,
          scope,
          message: trimmedMessage || undefined,
          review: current,
          accountSid: activeEnvironment.accountSid,
          authToken: activeEnvironment.authToken,
        }),
      })
      if (!response.ok || !response.body) {
        let text: string = strings.common.apiConnectionError
        try {
          const json = (await response.json()) as { error?: string }
          if (json.error) text = json.error
        } catch {
          // The generic connection error above is enough when the body is not JSON.
        }
        addLog("error", text)
        setStatus("error")
        return
      }
      await consumeSseStream(response.body.getReader(), (payload) => {
        if (isCloseTasksByQueueResult(payload.result)) {
          const result = payload.result
          setResults((previous) =>
            previous.map((item) => (item.id === result.id ? result : item))
          )
        }
        const reported = payload.progress as Partial<RunProgress> | undefined
        if (
          reported &&
          typeof reported.current === "number" &&
          typeof reported.total === "number" &&
          reported.total > 0
        )
          setProgress({ current: reported.current, total: reported.total })
        addLog(payload.level, payload.message)
        // The final frame is only recorded here: the state is published once the stream
        // has ended cleanly, so an early EOF or abort can never read as a success.
        if (payload.done === true)
          final = {
            failed: payload.level === "error",
            totals: readTotals(payload),
          }
      })
      if (final && !final.failed) {
        setTotals(final.totals)
        setStatus("done")
      } else {
        if (!final) addLog("error", strings.common.unexpectedError)
        setStatus("error")
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        addLog("warning", strings.common.aborted)
        setStatus("cancelled")
        return
      }
      addLog("error", strings.common.unexpectedError)
      setStatus("error")
    } finally {
      abortRef.current = null
    }
  }

  function handleFormSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (canClose && targetPreview.currentReview()) {
      confirmedRef.current = false
      setConfirmOpen(true)
    }
  }

  const queueName = queue?.friendlyName || queue?.sid || ""
  const sidWorkspaceKey = WORKSPACE_SID_PATTERN.test(trimmedWorkspaceSid)
    ? trimmedWorkspaceSid
    : ""

  return (
    <div className="workspace-page">
      <PageHeader
        title={s.title}
        description={s.subtitle}
        badge={<WarningBadge />}
      />
      {!activeEnvironment && <NoEnvironmentSelected />}
      <OperationForm
        onSubmit={handleFormSubmit}
        bodyClassName="space-y-6"
        notice={
          <div className="form-notes">
            <WriteNotice />
            {submitHint && (
              <p id="close-tasks-submit-hint" className="form-notes-hint">
                {submitHint}
              </p>
            )}
          </div>
        }
        actions={
          <>
            <ActionButton
              id="close-tasks-analyze"
              ref={analyzeRef}
              action="search"
              disabled={!canReview}
              aria-busy={targetPreview.loading}
              onClick={() => void targetPreview.analyze()}
            >
              {targetPreview.loading ? s.analyzing : s.analyze}
            </ActionButton>
            <ActionButton
              id="close-tasks-submit"
              ref={submitRef}
              action="destructive"
              type="submit"
              aria-busy={status === "running"}
              aria-describedby={
                submitHint ? "close-tasks-submit-hint" : undefined
              }
              disabled={!canClose}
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
                  <ListChecks aria-hidden="true" className="size-3.5" />
                  {s.submit}
                </>
              )}
            </ActionButton>
            {busy && (
              <ActionButton action="stop" onClick={handleAbort}>
                {strings.common.cancel}
              </ActionButton>
            )}
            {(logs.length > 0 || status !== "idle") && status !== "running" && (
              <ActionButton action="clear" onClick={clearAll}>
                {strings.common.clear}
              </ActionButton>
            )}
          </>
        }
      >
        <div className="space-y-1">
          <p className="text-sm leading-5 font-medium">{s.workspaceLabel}</p>
          <p className="text-sm break-words" data-testid="linked-workspace">
            {activeEnvironment?.workspace
              ? s.workspaceLinked(
                  activeEnvironment.workspace.friendlyName,
                  activeEnvironment.workspace.sid
                )
              : s.workspaceRequired}
          </p>
          <p className="helper-text text-muted-foreground">
            <Link
              href="/configuracoes/ambientes-twilio"
              className="underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-ring"
            >
              {s.workspaceChange}
            </Link>
          </p>
        </div>

        <QueuePicker
          key={`${activeEnvironment?.id ?? ""}:${sidWorkspaceKey}`}
          id="close-tasks-queue"
          workspaceSid={sidWorkspaceKey}
          value={queue}
          onSelect={(chosen) =>
            setPicked(chosen ? { queue: chosen, scope: pickerScope } : null)
          }
          disabled={busy}
        />

        <fieldset className="space-y-2" disabled={busy}>
          <legend className="mb-2 text-sm font-medium">{s.scope.legend}</legend>
          <div className="choice-grid">
            {SCOPES.map((option) => (
              <label key={option} className="choice-option">
                <input
                  type="radio"
                  name="close-tasks-scope"
                  value={option}
                  checked={scope === option}
                  onChange={() => setScope(option)}
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">
                    {s.scope.options[option].label}
                  </span>
                  <span className="helper-text block text-muted-foreground">
                    {s.scope.options[option].hint}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="space-y-2">
          <Label htmlFor="close-tasks-message">{s.message.label}</Label>
          <StoredTextarea
            id="close-tasks-message"
            storageKey={STORED_KEYS.closeMessages}
            value={message}
            onChange={setMessage}
            placeholder={s.message.placeholder}
            disabled={busy}
            rows={3}
          />
          <p
            className={
              messageTooLong
                ? "helper-text text-destructive"
                : "helper-text text-muted-foreground"
            }
            role={messageTooLong ? "alert" : undefined}
          >
            {messageTooLong
              ? s.message.tooLong(CLOSE_TASK_MESSAGE_LIMIT)
              : s.message.counter(
                  trimmedMessage.length,
                  CLOSE_TASK_MESSAGE_LIMIT
                )}
          </p>
        </div>
      </OperationForm>

      {targetPreview.error && (
        <p role="alert" className="mt-5 text-sm text-destructive">
          {targetPreview.error}
        </p>
      )}
      {review && <ReviewPanel review={review} queueName={queueName} />}
      <AlertDialogRoot open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            // Confirming opens the sheet, which owns the focus; dismissing returns it to the form.
            event.preventDefault()
            if (!confirmedRef.current) returnFocus()
            confirmedRef.current = false
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{s.confirm.title}</AlertDialogTitle>
            <WarningBadge />
            <AlertDialogDescription>
              {s.confirm.description(
                review?.targets.length ?? 0,
                queueName,
                activeEnvironment?.name ?? ""
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2 pt-1">
            <ConfirmationEnvironment />
            <p className="text-sm">{s.confirm.effects[scope]}</p>
            <p className="text-sm">{s.confirm.conversationClose}</p>
            <p className="text-sm">
              {trimmedMessage
                ? s.confirm.withMessage
                : s.confirm.withoutMessage}
            </p>
            {review?.partial && (
              <p role="status" className="text-sm text-warning">
                {s.review.partial}
              </p>
            )}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>{strings.common.cancel}</AlertDialogCancel>
            <AlertDialogAction
              disabled={!canClose}
              className={buttonVariants({ variant: "destructive" })}
              onClick={() => {
                confirmedRef.current = true
                setConfirmOpen(false)
                void runSubmit()
              }}
            >
              {s.confirm.action(review?.targets.length ?? 0)}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialogRoot>

      {status !== "idle" && (
        <section
          aria-label={s.results.title}
          className="mt-5 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/50 px-4 py-3 text-sm"
        >
          <p role="status" className="min-w-0 flex-1 basis-56">
            {s.sheet.title[run.outcome]}
            {totals && (
              <span className="block text-muted-foreground">
                {s.summary.closed(totals.totalClosed)} ·{" "}
                {s.summary.skipped(totals.totalSkipped)} ·{" "}
                {s.summary.errors(totals.totalErrors)}
              </span>
            )}
          </p>
          <ActionButton
            id="close-tasks-reopen"
            ref={reopenRef}
            action="add"
            onClick={() => {
              reopenedRef.current = true
              setSheetOpen(true)
            }}
          >
            {s.sheet.reopen}
          </ActionButton>
        </section>
      )}
      <CloseTasksSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        status={status}
        progress={progress}
        results={results}
        totals={totals}
        logs={logs}
        queueName={runInfo.queue}
        environmentName={runInfo.environment}
        onCancel={handleAbort}
        onReturnFocus={returnFocus}
      />
    </div>
  )
}
