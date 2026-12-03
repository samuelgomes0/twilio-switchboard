"use client"

import { useWorkspaceSid } from "./workspace-context"
import { LookupForm } from "@/components/lookup-form"
import { useBrowserState } from "@/components/use-browser-state"

import { PageHeader } from "@/components/page-header"

import { ActionButton } from "@/components/action-button"
import { JsonBlock } from "@/components/json-block"
import { NoEnvironmentSelected } from "@/components/no-environment-selected"

import { Tabs } from "radix-ui"
import { Loader2 } from "lucide-react"
import * as React from "react"

import { ResultReopenBar, ResultSheet } from "@/components/result-sheet"
import { RecentHistory, RecentHistoryItem } from "@/components/recent-history"
import { StoredInput } from "@/components/stored-input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { useEnvironment } from "@/features/environments/context"
import type { WorkerData } from "@/features/taskrouter/types"
import { MAX_HISTORY } from "@/lib/constants"
import {
  clearHistory as clearStoredHistory,
  environmentHistoryKey,
  pushHistory,
  readHistory,
} from "@/lib/operation-history"
import { STORED_KEYS } from "@/lib/stored-keys"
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
const WORKER_IDS_KEY = STORED_KEYS.workerIdentifiers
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
  const [sheetOpen, setSheetOpen] = React.useState(false)
  const [searchedIdentifier, setSearchedIdentifier] = React.useState("")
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
    if (remember) {
      setSearchedIdentifier(requestedIdentifier)
      setSheetOpen(true)
    }
    setLoading(true)
    setError(null)
    setData(null)
    management?.setSelectedWorker(null)
    management?.setWorkerLoading(true)
    const controller = new AbortController()
    abortRef.current = controller

    try {
      const res = await fetch("/api/taskrouter/get-worker-details", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceSid,
          identifier: requestedIdentifier,
          accountSid: activeEnvironment.accountSid,
          authToken: activeEnvironment.authToken,
        }),
        signal: controller.signal,
      })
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
      <ResultReopenBar
        visible={!sheetOpen && (loading || !!data || !!error)}
        onReopen={() => setSheetOpen(true)}
      />
      <ResultSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        description={searchedIdentifier}
      >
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
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-sm break-all text-muted-foreground">
                      {data.worker.sid}
                    </p>
                    <CardTitle className="mt-1 text-base">
                      {data.worker.friendlyName}
                    </CardTitle>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={activityVariant(data.worker.activityName)}>
                      {data.worker.activityName}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {management && (
                  <div className="flex flex-wrap gap-2">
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
                        management.openWorkerAction("features", data.worker.sid)
                      }
                    >
                      {
                        strings.taskrouter.workerManagement.actions
                          .configureFeature
                      }
                    </Button>
                  </div>
                )}
                {/* Skills */}
                {routing?.skills && routing.skills.length > 0 && (
                  <>
                    <div>
                      <p className="mb-2 text-xs text-muted-foreground">
                        {strings.taskrouter.fetchWorker.result.skills}
                      </p>
                      <ul className="space-y-1">
                        {routing.skills.map((skill) => (
                          <li
                            key={skill}
                            className="flex items-center justify-between rounded-md bg-muted/40 px-3 py-1.5 text-xs"
                          >
                            <span className="font-medium">{skill}</span>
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
                    </div>
                    <Separator />
                  </>
                )}

                {/* Dates */}
                <div className="grid grid-cols-1 gap-x-4 gap-y-3 text-xs sm:grid-cols-2">
                  <div>
                    <p className="mb-0.5 text-muted-foreground">
                      {strings.taskrouter.fetchWorker.result.dateCreated}
                    </p>
                    <p className="font-medium">
                      {formatDate(data.worker.dateCreated)}
                    </p>
                  </div>
                  <div>
                    <p className="mb-0.5 text-muted-foreground">
                      {strings.taskrouter.fetchWorker.result.dateUpdated}
                    </p>
                    <p className="font-medium">
                      {formatDate(data.worker.dateUpdated)}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="mb-0.5 text-muted-foreground">
                      {strings.taskrouter.fetchWorker.result.dateStatusChanged}
                    </p>
                    <p className="font-medium">
                      {formatDate(data.worker.dateStatusChanged)}
                    </p>
                  </div>
                </div>

                <Separator />

                {/* Full attributes */}
                <div>
                  <p className="mb-1.5 text-xs text-muted-foreground">
                    {strings.taskrouter.fetchWorker.result.fullAttributes}
                  </p>
                  <JsonBlock value={data.worker.attributes} />
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </ResultSheet>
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
      <LookupForm
        onSubmit={handleSubmit}
        label={strings.taskrouter.fetchWorker.identifierLabel}
        htmlFor="identifier"
        submit={
          <ActionButton
            action="search"
            aria-busy={loading}
            type="submit"
            disabled={!canSubmit}
          >
            {loading && (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            )}
            {strings.common.search}
          </ActionButton>
        }
      >
        <StoredInput
          id="identifier"
          storageKey={WORKER_IDS_KEY}
          environmentId={activeEnvironment?.id}
          value={identifier}
          onChange={setIdentifier}
          placeholder={strings.common.placeholders.worker}
          disabled={loading || !!management?.runningTab}
          containerClassName="min-w-0 flex-1"
          className="search-control font-sans placeholder:font-sans"
        />
      </LookupForm>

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
