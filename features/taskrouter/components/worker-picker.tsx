"use client"

import { ActionButton } from "@/components/action-button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useEnvironment } from "@/features/environments/context"
import type { WorkerListResult } from "@/features/taskrouter/types"
import { cachedPost } from "@/lib/session-cache"
import { strings } from "@/lib/strings"
import { ChevronDown } from "lucide-react"
import * as React from "react"

type WorkerSummary = WorkerListResult["workers"][number]

const SEARCH_DEBOUNCE_MS = 300

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
}

function matchedAlias(worker: WorkerSummary, term: string) {
  return term
    ? worker.aliases?.find((alias) => normalizeSearch(alias).includes(term))
    : undefined
}

function isWorkerSummary(value: unknown): value is WorkerSummary {
  if (!value || typeof value !== "object") return false
  const worker = value as Record<string, unknown>
  return (
    typeof worker.sid === "string" &&
    /^WK[a-f0-9]{32}$/i.test(worker.sid) &&
    typeof worker.friendlyName === "string" &&
    (worker.aliases === undefined ||
      (Array.isArray(worker.aliases) &&
        worker.aliases.every((alias) => typeof alias === "string")))
  )
}

function mergeWorkers(current: WorkerSummary[], loaded: WorkerSummary[]) {
  return [
    ...new Map(
      [...current, ...loaded].map((worker) => [worker.sid, worker])
    ).values(),
  ]
}

// The typed text stays the lookup identifier (SID or friendly name); the list only helps find it.
// The parent remounts this component (via `key`) when the environment or Workspace changes.
export function WorkerPicker({
  id,
  workspaceSid,
  value,
  onChange,
  onSelect,
  disabled,
  label,
  hideLabel,
  describedBy,
}: {
  id: string
  workspaceSid: string
  value: string
  onChange: (identifier: string) => void
  /** Called when the user picks a Worker from the list. */
  onSelect: (worker: WorkerSummary) => void
  disabled?: boolean
  label: string
  hideLabel?: boolean
  describedBy?: string
}) {
  const { activeEnvironment } = useEnvironment()
  const labels = strings.taskrouter.fetchWorker.picker
  const [workers, setWorkers] = React.useState<WorkerSummary[] | null>(null)
  const [nextPageToken, setNextPageToken] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [open, setOpen] = React.useState(false)
  const [activeSid, setActiveSid] = React.useState<string | null>(null)
  const [settledSearch, setSettledSearch] = React.useState("")
  const abortRef = React.useRef<AbortController | null>(null)
  const tokenRef = React.useRef<string | null>(null)
  const searchRef = React.useRef("")
  const wantsRemainingRef = React.useRef(false)
  const seenTokensRef = React.useRef(new Set<string>())
  const validWorkspace = /^WS[a-f0-9]{32}$/i.test(workspaceSid)
  const canLoad = !!activeEnvironment && validWorkspace

  async function loadPage(pageToken?: string) {
    if (!activeEnvironment || !validWorkspace || abortRef.current) return false
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)
    setError(null)
    try {
      const response = await cachedPost(
        "/api/taskrouter/workers/list",
        {
          accountSid: activeEnvironment.accountSid,
          authToken: activeEnvironment.authToken,
          workspaceSid,
          ...(pageToken ? { pageToken } : {}),
        },
        controller.signal
      )
      const result = (await response.json()) as Partial<WorkerListResult>
      if (controller.signal.aborted) return false
      if (
        !response.ok ||
        !Array.isArray(result.workers) ||
        !result.workers.every(isWorkerSummary) ||
        (result.nextPageToken !== null &&
          typeof result.nextPageToken !== "string")
      )
        throw new Error()
      const loaded = result.workers
      setWorkers((current) => mergeWorkers(current ?? [], loaded))
      if (pageToken) seenTokensRef.current.add(pageToken)
      const next = result.nextPageToken ?? null
      tokenRef.current = next && !seenTokensRef.current.has(next) ? next : null
      setNextPageToken(tokenRef.current)
      return true
    } catch {
      if (!controller.signal.aborted) setError(labels.loadError)
      return false
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null
        setLoading(false)
        if (wantsRemainingRef.current) {
          wantsRemainingRef.current = false
          void loadRemaining()
        }
      }
    }
  }

  // Walks the pending pages one request at a time while a search is active.
  async function loadRemaining() {
    if (abortRef.current) {
      wantsRemainingRef.current = true
      return
    }
    while (tokenRef.current && searchRef.current.trim()) {
      if (!(await loadPage(tokenRef.current))) return
    }
  }

  React.useEffect(() => {
    let mounted = true
    queueMicrotask(() => {
      if (mounted && canLoad) void loadPage()
    })
    return () => {
      mounted = false
      abortRef.current?.abort()
      abortRef.current = null
      wantsRemainingRef.current = false
    }
    // The first page is requested once per mounted environment and Workspace.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  React.useEffect(() => {
    const timer = setTimeout(() => {
      searchRef.current = value
      setSettledSearch(value)
      if (value.trim() && (tokenRef.current || abortRef.current))
        void loadRemaining()
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  const term = normalizeSearch(value)
  const matches = React.useMemo(
    () =>
      (workers ?? []).filter(
        (worker) =>
          !term ||
          normalizeSearch(worker.friendlyName).includes(term) ||
          worker.sid.toLowerCase().includes(term) ||
          !!matchedAlias(worker, term)
      ),
    [workers, term]
  )
  const listId = `${id}-options`
  const activeIndex = matches.findIndex((worker) => worker.sid === activeSid)
  const activeOption = matches[activeIndex]
  const expanded = open && !disabled && matches.length > 0

  function choose(worker: WorkerSummary) {
    onSelect(worker)
    searchRef.current = ""
    wantsRemainingRef.current = false
    setActiveSid(null)
    setOpen(false)
  }

  React.useEffect(() => {
    if (open && activeOption) {
      document
        .getElementById(`${listId}-${activeOption.sid}`)
        ?.scrollIntoView?.({ block: "nearest" })
    }
  }, [open, activeOption, listId])

  const partial =
    !!term && (!!nextPageToken || settledSearch.trim() !== value.trim())
  const statusId = `${id}-status`
  const status =
    error ||
    (loading || partial
      ? labels.loading
      : term && matches.length === 0 && workers
        ? labels.noMatch
        : workers?.length === 0 && !nextPageToken
          ? labels.empty
          : "")

  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id} className={hideLabel ? "sr-only" : undefined}>
        {label}
      </Label>
      <div
        className="relative"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
        }}
      >
        <Input
          id={id}
          className="pr-9"
          role="combobox"
          aria-autocomplete="list"
          aria-controls={expanded ? listId : undefined}
          aria-expanded={expanded}
          aria-activedescendant={
            expanded && activeOption
              ? `${listId}-${activeOption.sid}`
              : undefined
          }
          aria-describedby={[statusId, describedBy].filter(Boolean).join(" ")}
          autoComplete="off"
          disabled={disabled}
          placeholder={strings.common.placeholders.worker}
          value={value}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(event) => {
            onChange(event.target.value)
            setActiveSid(null)
            setOpen(true)
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return
            if (event.key === "Escape" && open) {
              event.preventDefault()
              setOpen(false)
            } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault()
              setOpen(true)
              const index =
                event.key === "ArrowDown"
                  ? Math.min(activeIndex + 1, matches.length - 1)
                  : activeIndex < 0
                    ? matches.length - 1
                    : Math.max(0, activeIndex - 1)
              setActiveSid(matches[index]?.sid ?? null)
              if (
                event.key === "ArrowDown" &&
                activeIndex === matches.length - 1 &&
                !term &&
                nextPageToken &&
                !error
              )
                void loadPage(nextPageToken)
            } else if (event.key === "Enter" && expanded && activeOption) {
              event.preventDefault()
              choose(activeOption)
            }
          }}
        />
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        {expanded && (
          <ul
            id={listId}
            role="listbox"
            aria-label={labels.choose}
            aria-busy={loading}
            onScroll={(event) => {
              const list = event.currentTarget
              if (
                !term &&
                nextPageToken &&
                !error &&
                list.scrollHeight - list.scrollTop - list.clientHeight < 48
              )
                void loadPage(nextPageToken)
            }}
            className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
          >
            {matches.map((worker) => (
              <li
                id={`${listId}-${worker.sid}`}
                key={worker.sid}
                role="option"
                aria-selected={worker.sid === value.trim()}
                className={`cursor-pointer rounded-sm px-3 py-2 text-sm break-words hover:bg-accent ${worker.sid === activeSid ? "bg-accent text-accent-foreground" : ""}`}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => choose(worker)}
              >
                {labels.option(
                  matchedAlias(worker, term)
                    ? `${matchedAlias(worker, term)} (${worker.friendlyName})`
                    : worker.friendlyName,
                  worker.sid
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div
        id={statusId}
        role="status"
        className={status ? "helper-text text-muted-foreground" : "sr-only"}
      >
        {status}
      </div>
      {error && (
        <ActionButton
          action="refresh"
          disabled={disabled || loading}
          onClick={() => {
            if (term && tokenRef.current) void loadRemaining()
            else void loadPage(tokenRef.current ?? undefined)
          }}
        >
          {labels.retry}
        </ActionButton>
      )}
    </div>
  )
}
