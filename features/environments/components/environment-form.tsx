"use client"
import { OperationForm } from "@/components/operation-form"

import { ActionButton } from "@/components/action-button"

import { CheckCircle2, Eye, EyeOff, Loader2, PlugZap, WifiOff } from "lucide-react"
import * as React from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { EnvironmentWorkspacePicker } from "@/features/environments/components/environment-workspace-picker"
import type { WorkspaceSummary } from "@/features/taskrouter/types"
import { strings } from "@/lib/strings"

export interface FormState {
  name: string
  accountSid: string
  authToken: string
  workspace?: WorkspaceSummary | null
}

const EMPTY_FORM: FormState = {
  name: "",
  accountSid: "",
  authToken: "",
  workspace: null,
}

type TestState = "idle" | "loading" | "success" | "error"

function validateForm(form: FormState): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!form.name.trim()) {
    errors.name = strings.environments.form.nameRequired
  }
  if (!form.accountSid.trim()) {
    errors.accountSid = strings.environments.form.accountSidRequired
  } else if (!/^AC[a-f0-9]{32}$/i.test(form.accountSid.trim())) {
    errors.accountSid = strings.environments.form.accountSidInvalid
  }
  if (!form.authToken.trim()) {
    errors.authToken = strings.environments.form.authTokenRequired
  } else if (form.authToken.trim().length !== 32) {
    errors.authToken = strings.environments.form.authTokenInvalid
  }
  return errors
}

export function EnvironmentForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: FormState
  onSave: (form: FormState) => Promise<boolean>
  onCancel: () => void
}) {
  const [form, setForm] = React.useState<FormState>(initial ?? EMPTY_FORM)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [saving, setSaving] = React.useState(false)
  const savingRef = React.useRef(false)
  const [saveError, setSaveError] = React.useState(false)
  const [showToken, setShowToken] = React.useState(false)
  const [testState, setTestState] = React.useState<TestState>("idle")
  const [testError, setTestError] = React.useState<string | null>(null)
  const testAbortRef = React.useRef<AbortController | null>(null)
  const fieldRefs = React.useRef<
    Partial<Record<keyof FormState, HTMLInputElement | null>>
  >({})
  React.useEffect(() => () => testAbortRef.current?.abort(), [])

  function focusFirstInvalid(invalid: Record<string, string>) {
    const first = (["name", "accountSid", "authToken"] as const).find(
      (field) => invalid[field]
    )
    if (first) fieldRefs.current[first]?.focus()
  }

  const credentialsComplete =
    /^AC[a-f0-9]{32}$/i.test(form.accountSid.trim()) &&
    form.authToken.trim().length === 32

  const [accountChanged, setAccountChanged] = React.useState(false)

  function handleChange(
    field: "name" | "accountSid" | "authToken",
    value: string
  ) {
    testAbortRef.current?.abort()
    testAbortRef.current = null
    // A Workspace belongs to one account: changing the Account SID drops the link,
    // and going back to the original SID restores it.
    const sameAccount =
      field === "accountSid" &&
      value.trim() === (initial?.accountSid.trim() ?? "")
    if (field === "accountSid")
      setAccountChanged(!sameAccount && !!form.workspace)
    setForm((prev) => ({
      ...prev,
      [field]: value,
      ...(field === "accountSid"
        ? { workspace: sameAccount ? (initial?.workspace ?? null) : null }
        : {}),
    }))
    setTestState("idle")
    setTestError(null)
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (savingRef.current) return
    const errs = validateForm(form)
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      focusFirstInvalid(errs)
      return
    }
    savingRef.current = true
    setSaving(true)
    setSaveError(false)
    try {
      const saved = await onSave({
        name: form.name.trim(),
        accountSid: form.accountSid.trim(),
        authToken: form.authToken.trim(),
        workspace: form.workspace ?? null,
      })
      if (!saved) setSaveError(true)
    } catch {
      setSaveError(true)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  async function handleTest() {
    const credErrors: Record<string, string> = {}
    if (!form.accountSid.trim()) {
      credErrors.accountSid = strings.environments.form.accountSidRequired
    } else if (!/^AC[a-f0-9]{32}$/i.test(form.accountSid.trim())) {
      credErrors.accountSid = strings.environments.form.accountSidInvalid
    }
    if (!form.authToken.trim()) {
      credErrors.authToken = strings.environments.form.authTokenRequired
    } else if (form.authToken.trim().length !== 32) {
      credErrors.authToken = strings.environments.form.authTokenInvalid
    }
    if (Object.keys(credErrors).length > 0) {
      setErrors((prev) => ({ ...prev, ...credErrors }))
      focusFirstInvalid(credErrors)
      return
    }

    setTestState("loading")
    setTestError(null)
    const controller = new AbortController()
    testAbortRef.current?.abort()
    testAbortRef.current = controller

    try {
      const res = await fetch("/api/environments/verify-twilio-credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountSid: form.accountSid.trim(),
          authToken: form.authToken.trim(),
        }),
        signal: controller.signal,
      })
      const json = (await res.json()) as { ok?: boolean; error?: string }
      if (controller.signal.aborted || testAbortRef.current !== controller)
        return
      if (res.ok && json.ok) {
        setTestState("success")
      } else {
        setTestState("error")
        setTestError(json.error ?? strings.environments.form.testError)
      }
    } catch (error) {
      if (
        controller.signal.aborted ||
        (error instanceof Error && error.name === "AbortError")
      )
        return
      setTestState("error")
      setTestError(strings.common.networkError)
    } finally {
      if (testAbortRef.current === controller) testAbortRef.current = null
    }
  }

  return (
    <OperationForm
      onSubmit={handleSubmit}
      bodyClassName="space-y-4"
      actions={
        <>
          <Button
            aria-busy={testState === "loading"}
            type="button"
            variant="outline"

            disabled={!credentialsComplete || testState === "loading" || saving}
            onClick={handleTest}
            className="gap-1.5"
          >
            {testState === "loading" ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <PlugZap className="size-3.5" aria-hidden="true" />
            )}
            {testState === "loading"
              ? strings.environments.form.testingButton
              : strings.environments.form.testButton}
          </Button>
          <ActionButton
            action="save"
            type="submit"
            disabled={saving}
            aria-busy={saving}
          >
            {strings.environments.form.saveButton}
          </ActionButton>
          <ActionButton
            action="cancel"
            type="button"
            onClick={onCancel}
            disabled={saving}
          >
            {strings.environments.form.cancelButton}
          </ActionButton>
        </>
      }
    >
      {saveError && (
        <p role="alert" className="text-sm text-destructive">
          {strings.common.storageSaveFailed}
        </p>
      )}
      <fieldset disabled={saving} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="env-name">
            {strings.environments.form.nameLabel}
          </Label>
          <Input
            id="env-name"
            ref={(element) => {
              fieldRefs.current.name = element
            }}
            autoFocus
            aria-describedby={errors.name ? "env-name-error" : undefined}
            placeholder={strings.environments.form.namePlaceholder}
            value={form.name}
            onChange={(e) => handleChange("name", e.target.value)}
            aria-invalid={!!errors.name}
          />
          {errors.name && (
            <p id="env-name-error" className="helper-text text-destructive">
              {errors.name}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="env-sid">
            {strings.environments.form.accountSidLabel}
          </Label>
          <Input
            id="env-sid"
            ref={(element) => {
              fieldRefs.current.accountSid = element
            }}
            aria-describedby={errors.accountSid ? "env-sid-error" : undefined}
            placeholder={strings.common.placeholders.accountSid}
            value={form.accountSid}
            onChange={(e) => handleChange("accountSid", e.target.value)}
            className="font-mono text-sm"
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="off"
            aria-invalid={!!errors.accountSid}
          />
          {errors.accountSid && (
            <p id="env-sid-error" className="helper-text text-destructive">
              {errors.accountSid}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="env-token">
            {strings.environments.form.authTokenLabel}
          </Label>

          <div className="min-w-0 flex-1">
            <div className="relative flex items-center">
              <Input
                id="env-token"
                ref={(element) => {
                  fieldRefs.current.authToken = element
                }}
                aria-describedby={
                  errors.authToken ? "env-token-error" : undefined
                }
                type={showToken ? "text" : "password"}
                placeholder={strings.environments.form.authTokenPlaceholder}
                value={form.authToken}
                onChange={(e) => handleChange("authToken", e.target.value)}
                className="pr-10 font-mono text-sm"
                spellCheck={false}
                autoCorrect="off"
                autoCapitalize="off"
                aria-invalid={!!errors.authToken}
              />
              <button
                type="button"
                onClick={() => setShowToken((v) => !v)}
                className="absolute right-3 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                aria-label={
                  showToken
                    ? strings.environments.form.hideTokenAriaLabel
                    : strings.environments.form.showTokenAriaLabel
                }
              >
                {showToken ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
          </div>

          {errors.authToken && (
            <p id="env-token-error" className="helper-text text-destructive">
              {errors.authToken}
            </p>
          )}
        </div>

        <EnvironmentWorkspacePicker
          id="env-workspace"
          accountSid={form.accountSid}
          authToken={form.authToken}
          value={form.workspace ?? null}
          onChange={(workspace) => {
            setAccountChanged(false)
            setForm((prev) => ({ ...prev, workspace }))
          }}
        />
        {accountChanged && (
          <p role="status" className="helper-text text-warning">
            {strings.environments.form.workspace.changedAccount}
          </p>
        )}

        {/* Test credentials */}
        <div className="flex flex-wrap items-center gap-3">
          {testState === "success" && (
            <span
              role="status"
              className="helper-text flex items-center gap-1.5 font-medium text-success dark:text-success"
            >
              <CheckCircle2 className="size-3.5" />
              {strings.environments.form.testSuccess}
            </span>
          )}
          {testState === "error" && (
            <span
              role="alert"
              className="helper-text flex items-center gap-1.5 font-medium text-destructive"
            >
              <WifiOff className="size-3.5" />
              {testError ?? strings.environments.form.testError}
            </span>
          )}
        </div>
      </fieldset>
    </OperationForm>
  )
}
