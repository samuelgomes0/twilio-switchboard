"use client"

import { AlertTriangle, CheckCircle2, ChevronDown, XCircle } from "lucide-react"
import * as React from "react"

import { ActionButton } from "@/components/action-button"
import { LogOutput, type LogEntry } from "@/components/log-output"
import {
  OperationRecovery,
  OperationResults,
} from "@/components/operation-review"
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import type { TargetResult } from "@/lib/operation-review"
import { strings } from "@/lib/strings"
import { cn } from "@/lib/utils"

export type OperationSheetStatus =
  "idle" | "running" | "done" | "error" | "cancelled"

type Outcome = "running" | "success" | "partial" | "error" | "cancelled"

const s = strings.operationSheet
const TONE: Record<Exclude<Outcome, "running">, string> = {
  success: "border-success/30 bg-success-soft text-success",
  partial: "border-warning/30 bg-warning-soft text-warning",
  error: "border-destructive/30 bg-destructive/10 text-destructive",
  cancelled: "border-warning/30 bg-warning-soft text-warning",
}
const ICON = {
  success: CheckCircle2,
  partial: AlertTriangle,
  error: XCircle,
  cancelled: AlertTriangle,
}

function outcomeOf(
  status: OperationSheetStatus,
  results: TargetResult[]
): Outcome {
  if (status === "running" || status === "idle") return "running"
  if (status === "cancelled" || status === "error") return status
  return results.some((result) => result.status !== "success")
    ? "partial"
    : "success"
}

// Shared run panel for confirmed writes: progress, outcome, per-target results and an on-demand log.
// While the run is active every dismissal path is blocked; Cancel is the only safe control.
export function OperationSheet({
  open,
  onOpenChange,
  status,
  description,
  results,
  logs,
  progress,
  summary,
  onCancel,
  onReturnFocus,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  status: OperationSheetStatus
  description: string
  results: TargetResult[]
  logs: LogEntry[]
  progress?: { current: number; total: number } | null
  summary?: React.ReactNode
  onCancel: () => void
  onReturnFocus?: () => void
}) {
  const [logOpen, setLogOpen] = React.useState(false)
  const cancelRef = React.useRef<HTMLButtonElement>(null)
  const running = status === "running"
  const outcome = outcomeOf(status, results)
  const Icon = outcome === "running" ? null : ICON[outcome]
  const processed = results.filter(
    (result) => result.status !== "pending"
  ).length
  const total = progress?.total ?? results.length
  const block = (event: Event) => {
    if (running) event.preventDefault()
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => (running ? undefined : onOpenChange(next))}
    >
      <SheetContent
        closeLabel={running ? undefined : s.closeIcon}
        onEscapeKeyDown={block}
        onPointerDownOutside={block}
        onInteractOutside={block}
        onOpenAutoFocus={(event) => {
          if (running && cancelRef.current) {
            event.preventDefault()
            cancelRef.current.focus()
          }
        }}
        onCloseAutoFocus={(event) => {
          if (!onReturnFocus) return
          event.preventDefault()
          onReturnFocus()
        }}
      >
        <SheetHeader>
          <SheetTitle>{s.title[outcome]}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <SheetBody>
          {running && total > 0 && (
            <div className="space-y-1.5">
              <div className="helper-text flex justify-between gap-3 text-muted-foreground">
                <span>
                  {s.processing(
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
                  style={{ width: `${(processed / total) * 100}%` }}
                />
              </div>
            </div>
          )}
          <div role="status" aria-live="polite">
            {Icon && outcome !== "running" && (
              <div
                className={cn(
                  "flex items-start gap-3 rounded-lg border px-4 py-3 text-sm",
                  TONE[outcome]
                )}
              >
                <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-medium">{s.outcome[outcome]}</p>
                  {summary && <p className="text-foreground">{summary}</p>}
                </div>
              </div>
            )}
          </div>
          <OperationResults results={results} />
          <OperationRecovery
            status={outcome === "partial" ? "error" : status}
          />
          {logs.length > 0 && (
            <section className="space-y-2">
              <button
                type="button"
                aria-expanded={logOpen}
                aria-controls="operation-sheet-log"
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
                {logOpen ? s.logHide : s.logShow}
              </button>
              <div id="operation-sheet-log" hidden={!logOpen}>
                <LogOutput entries={logs} />
              </div>
            </section>
          )}
        </SheetBody>
        <SheetFooter>
          {running ? (
            <>
              <p className="helper-text mr-auto min-w-0 flex-1 basis-48 text-muted-foreground">
                {s.lockedHint}
              </p>
              <ActionButton ref={cancelRef} action="stop" onClick={onCancel}>
                {s.cancel}
              </ActionButton>
            </>
          ) : (
            <ActionButton action="primary" onClick={() => onOpenChange(false)}>
              {s.close}
            </ActionButton>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

// Keeps the last run reachable after the sheet closes, since results no longer render inline.
export function OperationReopenBar({
  status,
  results,
  onReopen,
}: {
  status: OperationSheetStatus
  results: TargetResult[]
  onReopen: () => void
}) {
  if (status === "idle" || status === "running") return null
  return (
    <section
      aria-label={s.reopen}
      className="mt-5 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/50 px-4 py-3 text-sm"
    >
      <p role="status" className="min-w-0 flex-1 basis-56">
        {s.title[outcomeOf(status, results)]}
      </p>
      <ActionButton action="add" onClick={onReopen}>
        {s.reopen}
      </ActionButton>
    </section>
  )
}
