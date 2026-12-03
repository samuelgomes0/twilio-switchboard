"use client"

import { cachedPost, invalidateCache } from "@/lib/session-cache"
import * as React from "react"

import { ActionButton } from "@/components/action-button"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { isWorkspaceSummary } from "@/features/taskrouter/lib/workspace-storage"
import type {
  WorkspaceListResult,
  WorkspaceSummary,
} from "@/features/taskrouter/types"
import { strings } from "@/lib/strings"

const labels = strings.environments.form.workspace

// Lists the Workspaces of the account described by the credentials being edited, so the
// link can be chosen before the environment is saved. The Workspace is never typed by hand.
export function EnvironmentWorkspacePicker({
  id,
  accountSid,
  authToken,
  value,
  onChange,
}: {
  id: string
  accountSid: string
  authToken: string
  value: WorkspaceSummary | null
  onChange: (workspace: WorkspaceSummary) => void
}) {
  const [workspaces, setWorkspaces] = React.useState<WorkspaceSummary[] | null>(
    null
  )
  const [nextPageToken, setNextPageToken] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const abortRef = React.useRef<AbortController | null>(null)
  const credentialsReady =
    /^AC[a-f0-9]{32}$/i.test(accountSid.trim()) &&
    authToken.trim().length === 32

  // Changing the credentials makes any loaded list, and any request in flight, stale.
  React.useEffect(() => {
    return () => {
      abortRef.current?.abort()
      abortRef.current = null
      setWorkspaces(null)
      setNextPageToken(null)
      setLoading(false)
      setError(null)
    }
  }, [accountSid, authToken])

  async function load(pageToken?: string) {
    if (!credentialsReady || abortRef.current) return
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)
    setError(null)
    try {
      const response = await cachedPost(
        "/api/taskrouter/workspaces/list",
        {
          accountSid: accountSid.trim(),
          authToken: authToken.trim(),
          ...(pageToken ? { pageToken } : {}),
        },
        controller.signal
      )
      const result = (await response.json()) as Partial<WorkspaceListResult>
      if (controller.signal.aborted) return
      if (
        !response.ok ||
        !Array.isArray(result.workspaces) ||
        !result.workspaces.every(isWorkspaceSummary) ||
        (result.nextPageToken !== null &&
          typeof result.nextPageToken !== "string")
      )
        throw new Error()
      const loaded = result.workspaces
      setWorkspaces((current) => [
        ...new Map(
          [...(pageToken ? (current ?? []) : []), ...loaded].map((item) => [
            item.sid,
            item,
          ])
        ).values(),
      ])
      setNextPageToken(result.nextPageToken ?? null)
    } catch {
      if (!controller.signal.aborted) setError(labels.loadError)
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null
        setLoading(false)
      }
    }
  }

  const options =
    value && !workspaces?.some((item) => item.sid === value.sid)
      ? [value, ...(workspaces ?? [])]
      : (workspaces ?? [])

  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={workspaces ? `${id}-choices` : undefined}>
        {labels.label}
      </Label>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
        {workspaces ? (
          <Select
            id={`${id}-choices`}
            className="h-12 min-w-0 flex-1"
            value={value?.sid ?? ""}
            aria-busy={loading}
            onChange={(event) => {
              const workspace = options.find(
                (item) => item.sid === event.target.value
              )
              if (workspace) onChange(workspace)
            }}
          >
            <option value="">{labels.placeholder}</option>
            {options.map((workspace) => (
              <option key={workspace.sid} value={workspace.sid}>
                {labels.option(workspace.friendlyName, workspace.sid)}
              </option>
            ))}
          </Select>
        ) : (
          <div
            id={`${id}-current`}
            className="flex min-h-12 min-w-0 flex-1 flex-col justify-center rounded-lg border border-input bg-card px-3.5 py-1.5"
          >
            {value ? (
              <>
                <span className="truncate text-sm">
                  {value.friendlyName || value.sid}
                </span>
                <span className="truncate font-mono text-xs text-muted-foreground">
                  {value.sid}
                </span>
              </>
            ) : (
              <span className="helper-text break-words text-warning">
                {labels.missing}
              </span>
            )}
          </div>
        )}
        <ActionButton
          action="refresh"
          type="button"
          className="h-12 shrink-0 rounded-lg px-4"
          disabled={!credentialsReady || loading}
          aria-busy={loading}
          aria-describedby={credentialsReady ? undefined : `${id}-needs`}
          onClick={() => {
            invalidateCache("/api/taskrouter/workspaces/")
            void load()
          }}
        >
          {workspaces ? labels.refresh : labels.list}
        </ActionButton>
      </div>
      {!credentialsReady && (
        <p id={`${id}-needs`} className="helper-text text-muted-foreground">
          {labels.needCredentials}
        </p>
      )}
      {workspaces?.length === 0 && (
        <p role="status" className="helper-text text-muted-foreground">
          {labels.empty}
        </p>
      )}
      {nextPageToken && (
        <ActionButton
          action="add"
          type="button"
          disabled={loading}
          onClick={() => void load(nextPageToken)}
        >
          {labels.more}
        </ActionButton>
      )}
      {error && (
        <p role="alert" className="helper-text text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
