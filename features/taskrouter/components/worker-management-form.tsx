"use client"

import * as React from "react"
import { Tabs } from "radix-ui"
import {
  useOperationDraft,
  useUnsavedChanges,
} from "@/components/use-operation-draft"
import { PageHeader } from "@/components/page-header"
import { ActionButton } from "@/components/action-button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { WarningBadge } from "@/components/warning-badge"
import { useEnvironment } from "@/features/environments/context"
import type { WorkerData } from "@/features/taskrouter/types"
import { MAX_ITEMS } from "@/lib/constants"
import { strings } from "@/lib/strings"
import { AssignWorkersForm } from "./assign-workers-form"
import { FetchWorkerForm } from "./fetch-worker-form"
import { parseWorkerNames } from "@/features/taskrouter/lib/worker-identifier"
import { UpdateWorkerFeatureForm } from "./update-worker-feature-form"
import { WorkerPicker } from "./worker-picker"
import { WorkerCurrentConfiguration } from "./worker-current-configuration"
import { useWorkspaceSid } from "./workspace-context"
import {
  WorkerManagementProvider,
  type WorkerManagementTab,
  type WorkerManagementMode,
} from "./worker-management-context"

export function WorkerManagementForm({
  initialTab = "details",
  initialMode,
}: {
  initialTab?: WorkerManagementTab
  initialMode?: WorkerManagementMode
}) {
  const labels = strings.taskrouter.workerManagement
  const { activeEnvironment } = useEnvironment()
  const [mode, setModeState] = React.useState<WorkerManagementMode>(
    initialMode ?? (initialTab === "details" ? "individual" : "batch")
  )
  const [tab, setTab] = React.useState<WorkerManagementTab>(
    mode === "batch" && initialTab === "details" ? "skills" : initialTab
  )
  const workspaceSid = useWorkspaceSid()
  const [identifier, updateIdentifier] = useOperationDraft(
    "",
    `${activeEnvironment?.id}:${workspaceSid}:worker:identifier`
  )
  const [batchWorkers, setBatchWorkers] = useOperationDraft<string[]>(
    [""],
    `${activeEnvironment?.id}:${workspaceSid}:worker:batch`
  )
  const [snapshot, setSnapshot] = React.useState<{
    worker: WorkerData
    workspaceSid: string
    identifier: string
  } | null>(null)
  const [pastedNames, setPastedNames] = React.useState("")
  const [pasteFeedback, setPasteFeedback] = React.useState("")
  const [workerLoading, setWorkerLoading] = React.useState(false)
  const [refreshRevision, setRefreshRevision] = React.useState(0)
  const [runningTab, setRunningTab] = React.useState<Exclude<
    WorkerManagementTab,
    "details"
  > | null>(null)
  useUnsavedChanges(
    runningTab !== null || batchWorkers.some((value) => !!value.trim())
  )
  const operationRef = React.useRef<{ cancel: () => void } | null>(null)
  const selectedWorker =
    mode === "individual" &&
    snapshot?.workspaceSid === workspaceSid.trim() &&
    snapshot.identifier === identifier.trim()
      ? snapshot.worker
      : null
  const workers =
    mode === "individual"
      ? selectedWorker
        ? [selectedWorker.sid]
        : []
      : batchWorkers
  const canWrite =
    !!workspaceSid && (mode === "batch" || (!!selectedWorker && !workerLoading))

  function setIdentifier(value: string) {
    if (!operationRef.current) updateIdentifier(value)
  }
  function setWorkers(value: React.SetStateAction<string[]>) {
    if (!operationRef.current) setBatchWorkers(value)
  }
  function addPastedNames() {
    const { added, ignored } = parseWorkerNames(pastedNames, batchWorkers)
    if (added.length > 0) {
      setWorkers((previous) => {
        const filled = previous.filter((name) => name.trim())
        return [...filled, ...added]
      })
      setPastedNames("")
    }
    setPasteFeedback(
      [
        added.length > 0
          ? labels.pasteNames.added(added.length)
          : ignored === 0 && labels.pasteNames.nothingNew,
        ignored > 0 && labels.pasteNames.ignored(ignored, MAX_ITEMS),
      ]
        .filter(Boolean)
        .join(" ")
    )
  }
  function setSelectedWorker(
    worker: WorkerData | null,
    requestedWorkspace = workspaceSid.trim(),
    requestedIdentifier = identifier.trim()
  ) {
    setSnapshot(
      worker
        ? {
            worker,
            workspaceSid: requestedWorkspace,
            identifier: requestedIdentifier,
          }
        : null
    )
  }
  function updateUrl(
    nextMode: WorkerManagementMode,
    nextTab: WorkerManagementTab
  ) {
    const url = new URL(window.location.href)
    url.searchParams.set("mode", nextMode)
    url.searchParams.set("tab", nextTab)
    window.history.replaceState(null, "", url)
  }
  function selectTab(nextTab: WorkerManagementTab) {
    if (mode === "batch" && nextTab === "details") return
    if (mode === "individual" && nextTab !== "details" && !selectedWorker)
      return
    setTab(nextTab)
    updateUrl(mode, nextTab)
  }
  function setMode(nextMode: WorkerManagementMode) {
    if (operationRef.current || nextMode === mode) return
    const nextTab = nextMode === "individual" ? "details" : "skills"
    setModeState(nextMode)
    if (nextMode === "individual") {
      setSnapshot(null)
      setRefreshRevision((previous) => previous + 1)
    }
    setTab(nextTab)
    updateUrl(nextMode, nextTab)
  }
  function acquireOperation(
    nextTab: Exclude<WorkerManagementTab, "details">,
    cancel: () => void
  ) {
    if (operationRef.current || !canWrite) return null
    const operation = { cancel }
    operationRef.current = operation
    setRunningTab(nextTab)
    return () => {
      if (operationRef.current !== operation) return
      operationRef.current = null
      setRunningTab(null)
      if (mode === "individual") setRefreshRevision((previous) => previous + 1)
    }
  }
  const tabs =
    mode === "batch"
      ? (["skills", "features"] as const)
      : (["details", "skills", "features"] as const)
  const activeTab =
    mode === "individual" && !selectedWorker && !runningTab ? "details" : tab
  const navigation = (
    <Tabs.List
      aria-label={labels.tabsLabel}
      className="tab-list"
      data-level="2"
    >
      {tabs.map((value) => (
        <Tabs.Trigger key={value} value={value} className="tab-trigger">
          {labels.tabs[value]}
        </Tabs.Trigger>
      ))}
    </Tabs.List>
  )
  const actionKey = `${mode}:${workspaceSid}:${mode === "individual" ? identifier : batchWorkers.join(",")}`

  return (
    <WorkerManagementProvider
      value={{
        mode,
        setMode,
        identifier,
        setIdentifier,
        selectedWorker,
        setSelectedWorker,
        workerLoading,
        setWorkerLoading,
        canWrite,
        refreshRevision,
        runningTab,
        acquireOperation,
        workers,
        setWorkers,
        openWorkerAction(nextTab, sid) {
          if (!operationRef.current && selectedWorker?.sid === sid)
            selectTab(nextTab)
        },
      }}
    >
      <div className="workspace-page">
        <PageHeader
          title={labels.title}
          description={labels.subtitle}
          badge={activeTab !== "details" && <WarningBadge />}
        />
        <div role="group" aria-label={labels.modeLabel} className="segmented">
          {(["individual", "batch"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              disabled={!!runningTab}
              onClick={() => setMode(value)}
            >
              {labels.modes[value]}
            </button>
          ))}
        </div>
        <p className="helper-text mb-6 text-muted-foreground">
          {mode === "individual" ? labels.individualHint : labels.batchHint}
        </p>
        {runningTab && (
          <div
            role="status"
            className="mb-5 space-y-3 rounded-lg border border-info/40 bg-info-soft px-4 py-3 text-sm"
          >
            <p>{labels.operationRunning}</p>
            <div className="flex flex-wrap gap-2">
              <ActionButton
                action="primary"
                onClick={() => selectTab(runningTab)}
              >
                {labels.viewOperation}
              </ActionButton>
              <ActionButton
                action="stop"
                onClick={() => operationRef.current?.cancel()}
              >
                {strings.common.cancel}
              </ActionButton>
            </div>
          </div>
        )}
        {mode === "batch" && (
          <fieldset disabled={!!runningTab} className="mb-6 min-w-0 space-y-3">
            <legend className="mb-2 text-sm font-medium">
              {strings.taskrouter.assignWorkers.workersLabel}
            </legend>
            {batchWorkers.map((worker, index) => (
              <div key={index} className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <WorkerPicker
                    key={`${activeEnvironment?.id ?? ""}:${workspaceSid}`}
                    id={`shared-worker-${index}`}
                    label={strings.taskrouter.assignWorkers.workerLabel(
                      index + 1
                    )}
                    hideLabel
                    workspaceSid={workspaceSid}
                    value={worker}
                    disabled={!!runningTab}
                    onChange={(value) =>
                      setWorkers((previous) =>
                        previous.map((item, position) =>
                          position === index ? value : item
                        )
                      )
                    }
                    onSelect={(picked) =>
                      setWorkers((previous) =>
                        previous.map((item, position) =>
                          position === index
                            ? picked.friendlyName || picked.sid
                            : item
                        )
                      )
                    }
                  />
                </div>
                {batchWorkers.length > 1 && (
                  <ActionButton
                    action="remove"
                    iconOnly
                    type="button"
                    disabled={!!runningTab}
                    aria-label={strings.taskrouter.assignWorkers.removeWorker(
                      index + 1
                    )}
                    onClick={() =>
                      setWorkers((previous) =>
                        previous.filter((_, position) => position !== index)
                      )
                    }
                  />
                )}
              </div>
            ))}
            <ActionButton
              action="add"
              type="button"
              disabled={!!runningTab || batchWorkers.length >= MAX_ITEMS}
              onClick={() => setWorkers((previous) => [...previous, ""])}
            >
              {strings.taskrouter.assignWorkers.addWorker}
            </ActionButton>
            <div className="space-y-2 pt-2">
              <Label htmlFor="shared-worker-names">
                {labels.pasteNames.label}
              </Label>
              <Textarea
                id="shared-worker-names"
                value={pastedNames}
                disabled={!!runningTab}
                aria-describedby="shared-worker-names-hint"
                placeholder={labels.pasteNames.placeholder}
                onChange={(event) => setPastedNames(event.target.value)}
              />
              <p
                id="shared-worker-names-hint"
                className="helper-text text-muted-foreground"
              >
                {labels.pasteNames.hint}
              </p>
              <ActionButton
                action="add"
                type="button"
                disabled={!!runningTab || !pastedNames.trim()}
                onClick={addPastedNames}
              >
                {labels.pasteNames.submit}
              </ActionButton>
              <p role="status" className="helper-text text-muted-foreground">
                {pasteFeedback}
              </p>
            </div>
          </fieldset>
        )}
        {mode === "individual" && selectedWorker && tab !== "details" && (
          <div
            role="status"
            className="mb-5 rounded-lg border border-border bg-card px-4 py-3"
          >
            <p className="font-medium break-words">
              {selectedWorker.friendlyName}
            </p>
            <p className="mt-1 font-mono text-xs break-all text-muted-foreground">
              {selectedWorker.sid}
            </p>
          </div>
        )}
        {mode === "individual" && workerLoading && (
          <p role="status" className="mb-4 text-sm text-muted-foreground">
            {labels.refreshing}
          </p>
        )}
        <Tabs.Root
          value={activeTab}
          onValueChange={(value) => selectTab(value as WorkerManagementTab)}
        >
          {mode === "batch" && navigation}
          <div hidden={mode === "batch"}>
            <FetchWorkerForm>
              {mode === "individual" && selectedWorker && navigation}
            </FetchWorkerForm>
          </div>
          <Tabs.Content
            value="skills"
            forceMount
            className="data-[state=inactive]:hidden"
          >
            {mode === "individual" && selectedWorker && (
              <WorkerCurrentConfiguration
                worker={selectedWorker}
                section="skills"
              />
            )}
            <AssignWorkersForm key={`skills:${actionKey}`} />
          </Tabs.Content>
          <Tabs.Content
            value="features"
            forceMount
            className="data-[state=inactive]:hidden"
          >
            {mode === "individual" && selectedWorker && (
              <WorkerCurrentConfiguration
                worker={selectedWorker}
                section="features"
              />
            )}
            <UpdateWorkerFeatureForm key={`features:${actionKey}`} />
          </Tabs.Content>
        </Tabs.Root>
      </div>
    </WorkerManagementProvider>
  )
}
