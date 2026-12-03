"use client"

import { AlertTriangle, CheckCircle2, ChevronDown, XCircle } from "lucide-react"
import * as React from "react"

import { ActionButton } from "@/components/action-button"
import { LogOutput, type LogEntry } from "@/components/log-output"
import { OperationRecovery } from "@/components/operation-review"
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import type {
  CloseTasksByQueueResult,
  CloseTasksByQueueTotals,
} from "@/features/taskrouter/types"
import { strings } from "@/lib/strings"
import { cn } from "@/lib/utils"

export type RunStatus = "idle" | "running" | "done" | "error" | "cancelled"

export interface RunProgress {
  current: number
  total: number
}

export type ResultRow = Omit<
  CloseTasksByQueueResult,
  "status" | "messageStatus"
> & {
  status: "pending" | CloseTasksByQueueResult["status"]
  messageStatus?: CloseTasksByQueueResult["messageStatus"]
}

type Outcome = "running" | "success" | "partial" | "error" | "cancelled"

const s = strings.taskrouter.closeTasksByQueue
const OUTCOME_TONE: Record<Exclude<Outcome, "running">, string> = {
  success: "border-success/30 bg-success-soft text-success",
  partial: "border-warning/30 bg-warning-soft text-warning",
  error: "border-destructive/30 bg-destructive/10 text-destructive",
  cancelled: "border-warning/30 bg-warning-soft text-warning",
}
const OUTCOME_ICON = {
  success: CheckCircle2,
  partial: AlertTriangle,
  error: XCircle,
  cancelled: AlertTriangle,
}

// Derives what the user needs to act on from the per-task results, not from the log text.
export function summarizeRun(
  status: RunStatus,
  results: ResultRow[],
  totals: CloseTasksByQueueTotals | null
) {
  const count = (kind: ResultRow["status"]) =>
    results.filter((result) => result.status === kind).length
  const pending = count("pending")
  const errors = count("error")
  const skipped = count("skipped")
  const closed = count("success")
  const outcome: Outcome =
    status === "running"
      ? "running"
      : status === "cancelled"
        ? "cancelled"
        : status === "error"
          ? "error"
          : errors || skipped || pending || (totals?.totalErrors ?? 0)
            ? "partial"
            : "success"
  return { outcome, pending, errors, skipped, closed }
}

function ResultsTable({ results }: { results: ResultRow[] }) {
  if (!results.length) return null
  return (
    <section className="space-y-2" aria-labelledby="close-tasks-results">
      <h3 id="close-tasks-results" className="text-sm font-semibold">
        {s.results.title}
      </h3>
      <div
        className="max-h-80 overflow-auto rounded-md border"
        role="region"
        aria-label={s.results.title}
        tabIndex={0}
      >
        <table className="w-full min-w-[30rem] text-left">
          <thead>
            <tr className="helper-text border-b">
              <th className="p-3">{s.results.columnTask}</th>
              <th className="p-3">{s.results.columnResult}</th>
              <th className="p-3">{s.results.columnMessage}</th>
              <th className="p-3">{s.results.columnReason}</th>
            </tr>
          </thead>
          <tbody>
            {results.map((result) => (
              <tr
                key={result.id}
                className="helper-text border-b last:border-0"
              >
                <td className="p-3 font-mono break-all">{result.id}</td>
                <td className="p-3 whitespace-nowrap">
                  {s.results.status[result.status]}
                </td>
                <td className="p-3 whitespace-nowrap">
                  {result.messageStatus
                    ? s.results.message[result.messageStatus]
                    : s.results.none}
                </td>
                <td className="p-3">
                  {result.reason
                    ? s.results.reason[result.reason]
                    : s.results.none}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export function CloseTasksSheet({
  open,
  onOpenChange,
  status,
  progress,
  results,
  totals,
  logs,
  queueName,
  environmentName,
  onCancel,
  onReturnFocus,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  status: RunStatus
  progress: RunProgress | null
  results: ResultRow[]
  totals: CloseTasksByQueueTotals | null
  logs: LogEntry[]
  queueName: string
  environmentName: string
  onCancel: () => void
  onReturnFocus: () => void
}) {
  const [logOpen, setLogOpen] = React.useState(false)
  const cancelRef = React.useRef<HTMLButtonElement>(null)
  const running = status === "running"
  const { outcome, pending, errors, skipped, closed } = summarizeRun(
    status,
    results,
    totals
  )
  const Icon = outcome === "running" ? null : OUTCOME_ICON[outcome]
  const total = progress?.total ?? results.length
  const processed = results.length - pending
  const pendencies = [
    pending > 0 && s.sheet.pending.notProcessed(pending),
    errors > 0 && s.sheet.pending.errors(errors),
    skipped > 0 && s.sheet.pending.skipped(skipped),
  ].filter((line): line is string => !!line)

  // The sheet blocks every dismissal path while the SSE run is active.
  const block = (event: Event) => {
    if (running) event.preventDefault()
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => (running ? undefined : onOpenChange(next))}
    >
      <SheetContent
        id="close-tasks-sheet"
        closeLabel={running ? undefined : s.sheet.closeIcon}
        onEscapeKeyDown={block}
        onPointerDownOutside={block}
        onInteractOutside={block}
        onOpenAutoFocus={(event) => {
          // Cancel is the one safe control during the run; finished runs focus the title area.
          if (running && cancelRef.current) {
            event.preventDefault()
            cancelRef.current.focus()
          }
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          onReturnFocus()
        }}
      >
        <SheetHeader>
          <SheetTitle>{s.sheet.title[outcome]}</SheetTitle>
          <SheetDescription>
            {s.sheet.description(queueName, environmentName)}
          </SheetDescription>
        </SheetHeader>
        <SheetBody>
          {running && total > 0 && (
            <div className="space-y-1.5">
              <div className="helper-text flex justify-between gap-3 text-muted-foreground">
                <span>
                  {s.sheet.processing(
                    Math.min(progress?.current ?? processed, total),
                    total
                  )}
                </span>
                <span>{Math.round((processed / total) * 100)}%</span>
              </div>
              <div
                role="progressbar"
                aria-label={strings.common.operationProgress}
                aria-valuemin={0}
                aria-valuenow={processed}
                aria-valuemax={total}
                className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{
                    width: `${(processed / total) * 100}%`,
                  }}
                />
              </div>
            </div>
          )}

          <div role="status" aria-live="polite" className="space-y-3">
            {Icon && outcome !== "running" && (
              <div
                className={cn(
                  "flex items-start gap-3 rounded-lg border px-4 py-3 text-sm",
                  OUTCOME_TONE[outcome]
                )}
              >
                <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-medium">
                    {outcome === "success"
                      ? s.sheet.outcome.success(closed)
                      : outcome === "partial"
                        ? s.sheet.outcome.partial(closed)
                        : s.sheet.outcome[outcome]}
                  </p>
                  {totals && (
                    <p className="text-foreground">
                      {s.summary.closed(totals.totalClosed)} ·{" "}
                      {s.summary.skipped(totals.totalSkipped)} ·{" "}
                      {s.summary.errors(totals.totalErrors)} ·{" "}
                      {s.summary.messages(totals.totalMessagesSent)}
                    </p>
                  )}
                </div>
              </div>
            )}
            {!running && pendencies.length > 0 && (
              <section aria-labelledby="close-tasks-pendencies">
                <h3
                  id="close-tasks-pendencies"
                  className="mb-1 text-sm font-semibold"
                >
                  {s.sheet.pendingTitle}
                </h3>
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  {pendencies.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <ResultsTable results={results} />
          <OperationRecovery
            status={outcome === "partial" && errors ? "error" : status}
          />

          {logs.length > 0 && (
            <section className="space-y-2">
              <button
                type="button"
                aria-expanded={logOpen}
                aria-controls="close-tasks-log"
                onClick={() => setLogOpen((value) => !value)}
                className="inline-flex items-center gap-1.5 rounded-md text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring"
              >
                <ChevronDown
                  className={cn(
                    "size-4 transition-transform",
                    logOpen && "rotate-180"
                  )}
                  aria-hidden="true"
                />
                {logOpen ? s.sheet.logHide : s.sheet.logShow}
              </button>
              <div id="close-tasks-log" hidden={!logOpen}>
                <LogOutput entries={logs} />
              </div>
            </section>
          )}
        </SheetBody>
        <SheetFooter>
          {running ? (
            <>
              <p className="helper-text mr-auto min-w-0 flex-1 basis-48 text-muted-foreground">
                {s.sheet.lockedHint}
              </p>
              <ActionButton ref={cancelRef} action="stop" onClick={onCancel}>
                {s.sheet.cancel}
              </ActionButton>
            </>
          ) : (
            <ActionButton action="primary" onClick={() => onOpenChange(false)}>
              {s.sheet.close}
            </ActionButton>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
