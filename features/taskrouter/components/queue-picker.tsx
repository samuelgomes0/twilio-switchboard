"use client"

import * as React from "react"
import { ActionButton } from "@/components/action-button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ChevronDown } from "lucide-react"
import { useEnvironment } from "@/features/environments/context"
import type { TaskQueueListResult } from "@/features/taskrouter/types"
import { strings } from "@/lib/strings"

type TaskQueueSummary = TaskQueueListResult["queues"][number]

const SEARCH_DEBOUNCE_MS = 300

function isTaskQueueSummary(value: unknown): value is TaskQueueSummary {
  if (!value || typeof value !== "object") return false
  const queue = value as Record<string, unknown>
  return (
    typeof queue.sid === "string" &&
    /^WQ[a-f0-9]{32}$/i.test(queue.sid) &&
    typeof queue.friendlyName === "string"
  )
}

function mergeQueues(current: TaskQueueSummary[], loaded: TaskQueueSummary[]) {
  return [
    ...new Map(
      [...current, ...loaded].map((queue) => [queue.sid, queue])
    ).values(),
  ]
}

// A queue is only ever chosen from the listed results, so a typo can never target another queue.
// The parent remounts this component (via `key`) when the environment or the Workspace changes,
// which drops the loaded pages and aborts any request in flight.
export function QueuePicker({
  id,
  workspaceSid,
  value,
  onSelect,
  disabled,
  invalid,
  describedBy,
}: {
  id: string
  workspaceSid: string
  value: TaskQueueSummary | null
  onSelect: (queue: TaskQueueSummary | null) => void
  disabled?: boolean
  invalid?: boolean
  describedBy?: string
}) {
  const { activeEnvironment } = useEnvironment()
  const labels = strings.taskrouter.closeTasksByQueue.queue
  const [queues, setQueues] = React.useState<TaskQueueSummary[] | null>(null)
  const [nextPageToken, setNextPageToken] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [open, setOpen] = React.useState(false)
  const [activeSid, setActiveSid] = React.useState<string | null>(null)
  const [search, setSearch] = React.useState("")
  const [settledSearch, setSettledSearch] = React.useState("")
  const abortRef = React.useRef<AbortController | null>(null)
  const tokenRef = React.useRef<string | null>(null)
  const searchRef = React.useRef("")
  const wantsRemainingRef = React.useRef(false)
  const seenTokensRef = React.useRef(new Set<string>())
  const validWorkspace = /^WS[a-f0-9]{32}$/i.test(workspaceSid)
  const canLoad = !!activeEnvironment && validWorkspace

  // Loads one page and reports whether the caller may keep paginating.
  async function loadPage(pageToken?: string) {
    if (!activeEnvironment || !validWorkspace || abortRef.current) return false
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)
    setError(null)
    try {
      const response = await fetch("/api/taskrouter/queues/list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          accountSid: activeEnvironment.accountSid,
          authToken: activeEnvironment.authToken,
          workspaceSid,
          ...(pageToken ? { pageToken } : {}),
        }),
      })
      const result = (await response.json()) as Partial<TaskQueueListResult>
      if (controller.signal.aborted) return false
      if (
        !response.ok ||
        !Array.isArray(result.queues) ||
        !result.queues.every(isTaskQueueSummary) ||
        (result.nextPageToken !== null &&
          typeof result.nextPageToken !== "string")
      )
        throw new Error()
      const loaded = result.queues
      setQueues((current) => mergeQueues(current ?? [], loaded))
      // A cursor that was already requested would loop forever: treat it as the last page.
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
        // A search that settled while this request was running resumes right after it.
        if (wantsRemainingRef.current) {
          wantsRemainingRef.current = false
          void loadRemaining()
        }
      }
    }
  }

  // Walks the pages that are still pending, one request at a time, while a search is active.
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
      // Strict Mode runs setup, cleanup and setup again: the abort must also free the slot.
      abortRef.current?.abort()
      abortRef.current = null
      wantsRemainingRef.current = false
    }
    // The first page is requested once per mounted environment and Workspace.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  React.useEffect(() => {
    const timer = setTimeout(() => {
      searchRef.current = search
      setSettledSearch(search)
      if (search.trim() && (tokenRef.current || abortRef.current))
        void loadRemaining()
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const term = search.trim().toLowerCase()
  const matches = React.useMemo(
    () =>
      (queues ?? []).filter(
        (queue) =>
          !term ||
          queue.friendlyName.toLowerCase().includes(term) ||
          queue.sid.toLowerCase().includes(term)
      ),
    [queues, term]
  )
  const listId = `${id}-options`
  const activeIndex = matches.findIndex((queue) => queue.sid === activeSid)
  const activeOption = matches[activeIndex]

  function choose(queue: TaskQueueSummary) {
    onSelect(queue)
    searchRef.current = ""
    wantsRemainingRef.current = false
    setSearch("")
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
    !!term && (!!nextPageToken || settledSearch.trim() !== search.trim())
  const statusId = `${id}-status`
  const status =
    error ||
    (loading || (partial && !value)
      ? labels.loading
      : term && matches.length === 0
        ? labels.noMatch
        : queues?.length === 0 && !nextPageToken
          ? labels.empty
          : "")

  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{labels.label}</Label>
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
          aria-controls={
            open && !disabled && matches.length > 0 ? listId : undefined
          }
          aria-expanded={open && !disabled && matches.length > 0}
          aria-activedescendant={
            open && !disabled && activeOption
              ? `${listId}-${activeOption.sid}`
              : undefined
          }
          aria-invalid={invalid}
          aria-describedby={[statusId, describedBy].filter(Boolean).join(" ")}
          autoComplete="off"
          disabled={disabled || !canLoad}
          placeholder={labels.searchPlaceholder}
          value={value ? value.friendlyName || value.sid : search}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(event) => {
            if (value) onSelect(null)
            setSearch(event.target.value)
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
            } else if (event.key === "Enter" && open) {
              event.preventDefault()
              if (activeOption) choose(activeOption)
            }
          }}
        />
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        {open && !disabled && matches.length > 0 && (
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
            {matches.map((queue) => (
              <li
                id={`${listId}-${queue.sid}`}
                key={queue.sid}
                role="option"
                aria-selected={queue.sid === value?.sid}
                className={`cursor-pointer rounded-sm px-3 py-2 text-sm break-words hover:bg-accent ${queue.sid === activeSid ? "bg-accent text-accent-foreground" : ""}`}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => choose(queue)}
              >
                {labels.option(queue.friendlyName, queue.sid)}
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
