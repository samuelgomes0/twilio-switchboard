"use client"

import {
  OperationReopenBar,
  OperationSheet,
} from "@/components/operation-sheet"
import { readWorkerConfiguration } from "@/features/taskrouter/lib/worker-configuration"
import { useWorkspaceSid } from "./workspace-context"
import {
  useOperationDraft,
  useUnsavedChanges,
} from "@/components/use-operation-draft"
import { OperationForm } from "@/components/operation-form"

import { PageHeader } from "@/components/page-header"
import { Select } from "@/components/ui/select"

import { ActionBar } from "@/components/action-bar"

import { ActionButton } from "@/components/action-button"

import { NoEnvironmentSelected } from "@/components/no-environment-selected"
import { WarningBadge } from "@/components/warning-badge"
import { WriteNotice } from "@/components/write-notice"
import { Loader2, Play } from "lucide-react"
import * as React from "react"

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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useEnvironment } from "@/features/environments/context"
import { MAX_ITEMS } from "@/lib/constants"
import { strings } from "@/lib/strings"
import { useUpdateWorkerFeature } from "./use-update-worker-feature"
import { useWorkerManagement } from "./worker-management-context"

export function UpdateWorkerFeatureForm() {
  const management = useWorkerManagement()
  const messages = strings.taskrouter.updateWorkerFeature
  const { activeEnvironment } = useEnvironment()
  const workspaceSid = useWorkspaceSid()
  const [localWorkers, setLocalWorkers] = React.useState<string[]>([""])
  const workers = management?.workers ?? localWorkers
  const setWorkers = management?.setWorkers ?? setLocalWorkers
  const [feature, setFeature] = useOperationDraft(
    "",
    `${activeEnvironment?.id}:${workspaceSid}:worker:feature`
  )
  const [enabled, setEnabled] = useOperationDraft(
    true,
    `${activeEnvironment?.id}:${workspaceSid}:worker:enabled`
  )
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [sheetOpen, setSheetOpen] = React.useState(false)
  const { logs, results, status, run, cancel } = useUpdateWorkerFeature()
  const workerIdentifiers = [
    ...new Set(workers.map((sid) => sid.trim()).filter(Boolean)),
  ]
  const configuredFeatures = management?.selectedWorker
    ? (readWorkerConfiguration(management.selectedWorker.attributes)
        ?.features ?? [])
    : []
  useUnsavedChanges(status === "running" || !!feature.trim())
  const running = status === "running"
  const valid =
    (!management || management.canWrite) &&
    /^WS[0-9a-f]{32}$/i.test(workspaceSid.trim()) &&
    workerIdentifiers.length > 0 &&
    workerIdentifiers.length <= MAX_ITEMS &&
    workerIdentifiers.every(
      (identifier) =>
        /^WK[0-9a-f]{32}$/i.test(identifier) ||
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)
    ) &&
    /^[a-zA-Z][a-zA-Z0-9_-]{0,99}$/.test(feature.trim()) &&
    !["constructor", "prototype", "__proto__"].includes(feature.trim())

  return (
    <div className="workspace-page">
      {!management && (
        <PageHeader
          title={messages.title}
          description={messages.subtitle}
          badge={<WarningBadge />}
          embedded
        />
      )}
      {!activeEnvironment && <NoEnvironmentSelected />}
      <OperationForm
        onSubmit={(event) => {
          event.preventDefault()
          if (valid && activeEnvironment && !running && !management?.runningTab)
            setConfirmOpen(true)
        }}
        bodyClassName="space-y-6"
        notice={<WriteNotice />}
        actions={
          <>
            <ActionButton
              action="primary"
              aria-busy={running}
              type="submit"
              disabled={
                !valid ||
                !activeEnvironment ||
                running ||
                !!management?.runningTab
              }
              aria-label={messages.submit}
            >
              {running ? (
                <>
                  <Loader2
                    className="size-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  {strings.common.processing}
                </>
              ) : (
                <>
                  <Play className="size-3.5" aria-hidden="true" />
                  {messages.submit}
                </>
              )}
            </ActionButton>
            {running && (
              <ActionButton action="stop" type="button" onClick={cancel}>
                {strings.common.cancel}
              </ActionButton>
            )}
          </>
        }
      >
        <fieldset disabled={running} className="space-y-5">
          {!management && (
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium">
                {messages.workersLabel}
              </legend>
              <>
                <div className="min-w-0 flex-1 space-y-2">
                  {workers.map((worker, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <Label
                        htmlFor={`feature-worker-${index}`}
                        className="sr-only"
                      >
                        {messages.workerLabel(index + 1)}
                      </Label>
                      <Input
                        id={`feature-worker-${index}`}
                        value={worker}
                        onChange={(event) =>
                          setWorkers((previous) =>
                            previous.map((sid, position) =>
                              position === index ? event.target.value : sid
                            )
                          )
                        }
                        placeholder={strings.common.placeholders.worker}
                        className="min-w-0 flex-1"
                      />
                      <ActionButton
                        action="remove"
                        iconOnly
                        type="button"
                        disabled={running || workers.length === 1}
                        onClick={() =>
                          setWorkers((previous) =>
                            previous.filter((_, position) => position !== index)
                          )
                        }
                        aria-label={messages.removeWorker(index + 1)}
                      ></ActionButton>
                    </div>
                  ))}
                </div>
                <ActionBar>
                  <ActionButton
                    action="add"
                    type="button"
                    disabled={running || workers.length >= MAX_ITEMS}
                    onClick={() => setWorkers((previous) => [...previous, ""])}
                  >
                    {messages.addWorker}
                  </ActionButton>
                </ActionBar>
              </>
            </fieldset>
          )}
          <div className="space-y-2">
            <Label htmlFor="feature-name">{messages.featureLabel}</Label>
            <Input
              id="feature-name"
              value={feature}
              onChange={(event) => {
                setFeature(event.target.value)
                const existing = configuredFeatures.find(
                  (item) => item.name === event.target.value.trim()
                )
                if (existing && existing.enabled !== null)
                  setEnabled(existing.enabled)
              }}
              list="worker-feature-names"
              placeholder={messages.featurePlaceholder}
              maxLength={100}
            />
            <datalist id="worker-feature-names">
              {configuredFeatures.map((item) => (
                <option key={item.name} value={item.name} />
              ))}
            </datalist>
          </div>
        </fieldset>
        <div className="space-y-2">
          <Label htmlFor="feature-enabled">{messages.enabledLabel}</Label>

          <div className="min-w-0 flex-1">
            <Select
              disabled={running}
              id="feature-enabled"
              value={String(enabled)}
              onChange={(event) => setEnabled(event.target.value === "true")}
            >
              <option value="true">{messages.enabled}</option>
              <option value="false">{messages.disabled}</option>
            </Select>
          </div>
        </div>
      </OperationForm>
      <AlertDialogRoot open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{messages.confirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {messages.confirmDescription(
                feature.trim(),
                enabled,
                workerIdentifiers.length,
                workspaceSid.trim(),
                activeEnvironment?.name ?? ""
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
          <AlertDialogFooter>
            <AlertDialogCancel>{strings.common.cancel}</AlertDialogCancel>
            <AlertDialogAction
              disabled={
                !valid ||
                !activeEnvironment ||
                running ||
                !!management?.runningTab
              }
              onClick={() => {
                if (!activeEnvironment || !valid || running) return
                const releaseOperation = management?.acquireOperation(
                  "features",
                  cancel
                )
                if (management && !releaseOperation) return
                setSheetOpen(true)
                void run({
                  workspaceSid: workspaceSid.trim(),
                  workerSids: workerIdentifiers,
                  feature: feature.trim(),
                  enabled,
                  accountSid: activeEnvironment.accountSid,
                  authToken: activeEnvironment.authToken,
                }).finally(() => releaseOperation?.())
              }}
            >
              {messages.submit}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialogRoot>
      <OperationReopenBar
        status={status}
        results={results ?? []}
        onReopen={() => setSheetOpen(true)}
      />
      <OperationSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        status={status}
        description={messages.sheetDescription(
          feature.trim(),
          enabled,
          workerIdentifiers.length,
          activeEnvironment?.name ?? ""
        )}
        results={results ?? []}
        logs={logs}
        onCancel={cancel}
      />
    </div>
  )
}
