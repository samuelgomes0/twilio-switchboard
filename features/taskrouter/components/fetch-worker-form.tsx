"use client"

import { cachedPost, invalidateCache } from "@/lib/session-cache"
import { useWorkspaceSid } from "./workspace-context"
import { useBrowserState } from "@/components/use-browser-state"

import { PageHeader } from "@/components/page-header"

import { JsonBlock } from "@/components/json-block"
import { NoEnvironmentSelected } from "@/components/no-environment-selected"

import { Tabs } from "radix-ui"
import * as React from "react"

import { ResultRegion } from "@/components/result-region"
import { RecentHistory, RecentHistoryItem } from "@/components/recent-history"
import { WorkerPicker } from "./worker-picker"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useEnvironment } from "@/features/environments/context"
import type { WorkerData } from "@/features/taskrouter/types"
import { MAX_HISTORY } from "@/lib/constants"
import {
  clearHistory as clearStoredHistory,
  environmentHistoryKey,
  pushHistory,
  readHistory,
} from "@/lib/operation-history"
import { strings } from "@/lib/strings"
import { useWorkerManagement } from "./worker-management-context"

interface HistoryEntry {
  ts: number
  workspaceSid: string
  identifier: string
  workerSid: string
  friendlyName: string
  activityName: string
}

const HISTORY_KEY = "switchboard:fetch-worker-history"
const WS_SID_RE = /^WS[a-fA-F0-9]{32}$/i

function fmtTs(ts: number) {
  return new Date(ts).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function formatDate(d: Date | null | string): string {
  if (!d) return strings.common.notAvailable
  const date = typeof d === "string" ? new Date(d) : d
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
}

type ActivityVariant = "success" | "secondary" | "outline"

function activityVariant(name: string): ActivityVariant {
  if (name === "Available") return "success"
  if (name === "Offline") return "secondary"
  return "outline"
}

interface WorkerRouting {
  skills?: string[]
  levels?: Record<string, number>
}

function parseRouting(attributes: string): WorkerRouting | null {
  try {
    const parsed = JSON.parse(attributes) as { routing?: WorkerRouting }
    return parsed.routing ?? null
  } catch {
    return null
  }
}

export function FetchWorkerForm({ children }: { children?: React.ReactNode }) {
  const management = useWorkerManagement()
  const { activeEnvironment } = useEnvironment()
  const historyKey = activeEnvironment
    ? environmentHistoryKey(HISTORY_KEY, activeEnvironment.id)
    : ""
  const workspaceSid = useWorkspaceSid()
  const [localIdentifier, setLocalIdentifier] = React.useState("")
  const identifier = management?.identifier ?? localIdentifier
  const setIdentifier = (value: string) => {
    if (management) management.setIdentifier(value)
    else setLocalIdentifier(value)
  }
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [result, setData] = React.useState<{
    worker: WorkerData
    workspaceSid: string
    identifier: string
  } | null>(null)
  const data =
    result?.workspaceSid === workspaceSid.trim() &&
    result.identifier === identifier.trim()
      ? result
      : null
  const currentSelection = React.useRef({ workspaceSid, identifier })
  React.useEffect(() => {
    currentSelection.current = { workspaceSid, identifier }
  }, [workspaceSid, identifier])
  const [history, setHistory] = useBrowserState<HistoryEntry[]>(
    () => (historyKey ? readHistory<HistoryEntry>(historyKey) : []),
    [],
    historyKey
  )
  const abortRef = React.useRef<AbortController | null>(null)
  React.useEffect(() => () => abortRef.current?.abort(), [])

  const canSubmit =
    workspaceSid.trim().length > 0 &&
    identifier.trim().length > 0 &&
    !loading &&
    !!activeEnvironment &&
    !management?.runningTab

  async function runSearch(
    requestedIdentifier = identifier.trim(),
    remember = true
  ) {
    if (
      loading ||
      management?.runningTab ||
      abortRef.current ||
      !activeEnvironment ||
      !WS_SID_RE.test(workspaceSid) ||
      !requestedIdentifier
    )
      return
    setLoading(true)
    setError(null)
    setData(null)
    management?.setSelectedWorker(null)
    management?.setWorkerLoading(true)
    const controller = new AbortController()
    abortRef.current = controller

    try {
      const res = await cachedPost(
        "/api/taskrouter/get-worker-details",
        {
          workspaceSid,
          identifier: requestedIdentifier,
          accountSid: activeEnvironment.accountSid,
          authToken: activeEnvironment.authToken,
        },
        controller.signal
      )
      const json = (await res.json()) as { worker: WorkerData; error?: string }
      if (
        controller.signal.aborted ||
        currentSelection.current.workspaceSid.trim() !== workspaceSid ||
        currentSelection.current.identifier.trim() !== requestedIdentifier
      )
        return
      if (!res.ok || json.error) {
        setError(json.error ?? strings.common.unknown)
        return
      }
      setData({
        ...json,
        workspaceSid,
        identifier: requestedIdentifier,
      })
      management?.setSelectedWorker(
        json.worker,
        workspaceSid,
        requestedIdentifier
      )
      if (!remember) return
      const entry: HistoryEntry = {
        ts: Date.now(),
        workspaceSid,
        identifier: requestedIdentifier,
        workerSid: json.worker.sid,
        friendlyName: json.worker.friendlyName,
        activityName: json.worker.activityName,
      }
      pushHistory(historyKey, entry)
      setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY))
    } catch {
      if (!controller.signal.aborted) setError(strings.common.networkError)
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null
        setLoading(false)
        management?.setWorkerLoading(false)
      }
    }
  }

  const refreshRef = React.useRef<() => void>(() => {})
  React.useEffect(() => {
    refreshRef.current = () => {
      void runSearch(identifier.trim(), false)
    }
  })
  const revision = management?.refreshRevision ?? 0
  const lastRevisionRef = React.useRef(revision)
  React.useEffect(() => {
    if (revision === lastRevisionRef.current) return
    lastRevisionRef.current = revision
    invalidateCache("/api/taskrouter/get-worker")
    refreshRef.current()
  }, [revision])

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    void runSearch()
  }

  function clearHistory() {
    if (historyKey) clearStoredHistory(historyKey)
    setHistory([])
  }

  const reusableHistory = history.filter(
    (entry) => entry.workspaceSid === workspaceSid
  )
  const routing = data ? parseRouting(data.worker.attributes) : null

  const resultsContent = (
    <>
      {(loading || !!data || !!error) && (
        <ResultRegion>
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
            >
              {error}
            </div>
          )}
          {loading && !data && (
            <p role="status" className="text-sm text-muted-foreground">
              {strings.common.processing}
            </p>
          )}
          {data && (
            <div className="result-stack">
              <section className="result-section">
                <div className="result-summary">
                  <div className="result-summary-main">
                    <h2 className="text-base font-semibold [overflow-wrap:anywhere]">
                      {data.worker.friendlyName}
                    </h2>
                    <p className="result-title text-muted-foreground">
                      {data.worker.sid}
                    </p>
                    <div>
                      <Badge
                        variant={activityVariant(data.worker.activityName)}
                      >
                        {data.worker.activityName}
                      </Badge>
                    </div>
                  </div>
                  {management && (
                    <div className="result-item-actions">
                      <Button
                        size="sm"
                        type="button"
                        variant="outline"
                        disabled={!!management.runningTab}
                        onClick={() =>
                          management.openWorkerAction("skills", data.worker.sid)
                        }
                      >
                        {strings.taskrouter.workerManagement.actions.addSkill}
                      </Button>
                      <Button
                        size="sm"
                        type="button"
                        variant="outline"
                        disabled={!!management.runningTab}
                        onClick={() =>
                          management.openWorkerAction(
                            "features",
                            data.worker.sid
                          )
                        }
                      >
                        {
                          strings.taskrouter.workerManagement.actions
                            .configureFeature
                        }
                      </Button>
                    </div>
                  )}
                </div>
                <dl className="kv-list result-panel">
                  <div>
                    <dt>{strings.taskrouter.fetchWorker.result.dateCreated}</dt>
                    <dd>{formatDate(data.worker.dateCreated)}</dd>
                  </div>
                  <div>
                    <dt>{strings.taskrouter.fetchWorker.result.dateUpdated}</dt>
                    <dd>{formatDate(data.worker.dateUpdated)}</dd>
                  </div>
                  <div>
                    <dt>
                      {strings.taskrouter.fetchWorker.result.dateStatusChanged}
                    </dt>
                    <dd>{formatDate(data.worker.dateStatusChanged)}</dd>
                  </div>
                </dl>
              </section>

              {routing?.skills && routing.skills.length > 0 && (
                <section className="result-section">
                  <h3 className="result-heading">
                    {strings.taskrouter.fetchWorker.result.skills}
                    <span className="result-count">
                      {routing.skills.length}
                    </span>
                  </h3>
                  <ul className="result-list result-panel max-h-80 overflow-y-auto overscroll-contain">
                    {routing.skills.map((skill) => (
                      <li
                        key={skill}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                      >
                        <span className="font-medium [overflow-wrap:anywhere]">
                          {skill}
                        </span>
                        {routing.levels?.[skill] !== undefined && (
                          <span className="text-muted-foreground">
                            {strings.taskrouter.fetchWorker.result.level(
                              routing.levels[skill]
                            )}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section className="result-section">
                <h3 className="result-heading">
                  {strings.taskrouter.fetchWorker.result.fullAttributes}
                </h3>
                <JsonBlock
                  value={data.worker.attributes}
                  className="max-h-96 overflow-y-auto rounded-xl border border-border p-4 font-mono text-xs leading-relaxed"
                />
              </section>
            </div>
          )}
        </ResultRegion>
      )}
      {/* History */}
      {reusableHistory.length > 0 && !management?.runningTab && (
        <RecentHistory onClear={clearHistory}>
          {reusableHistory.map((h, i) => (
            <RecentHistoryItem
              key={i}
              title={h.workerSid}
              detail={`${h.friendlyName} · ${h.activityName}`}
              date={fmtTs(h.ts)}
              onSelect={() => {
                setIdentifier(h.identifier)
                void runSearch(h.identifier)
              }}
              ariaLabel={strings.common.recentHistory.reuse}
            />
          ))}
        </RecentHistory>
      )}
    </>
  )

  return (
    <div className="workspace-page">
      {!management && (
        <PageHeader
          title={strings.taskrouter.fetchWorker.title}
          description={strings.taskrouter.fetchWorker.subtitle}
          embedded
        />
      )}

      {/* No environment warning */}
      {!activeEnvironment && <NoEnvironmentSelected />}

      {/* Form */}
      <form
        data-slot="worker-lookup-form"
        className="operation-form"
        onSubmit={handleSubmit}
      >
        <WorkerPicker
          key={`${activeEnvironment?.id ?? ""}:${workspaceSid}`}
          id="identifier"
          label={strings.taskrouter.fetchWorker.identifierLabel}
          workspaceSid={workspaceSid}
          value={identifier}
          onChange={setIdentifier}
          onSelect={(worker) => {
            setIdentifier(worker.sid)
            void runSearch(worker.sid)
          }}
          disabled={loading || !!management?.runningTab}
        />
      </form>

      {children}
      {management?.selectedWorker ? (
        <Tabs.Content
          value="details"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          {resultsContent}
        </Tabs.Content>
      ) : (
        resultsContent
      )}
    </div>
  )
}
