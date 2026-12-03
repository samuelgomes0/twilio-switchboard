"use client"
import { useBrowserState } from "@/components/use-browser-state"

import { ActionBar } from "@/components/action-bar"

import { ActionButton } from "@/components/action-button"
import { InputActions } from "@/components/input-actions"

import { NoEnvironmentSelected } from "@/components/no-environment-selected"

import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useEnvironment } from "@/features/environments/context"
import { strings } from "@/lib/strings"
import {
  addVariable,
  deleteVariable,
  readVariables,
  updateVariable,
  VARIABLE_GROUPS,
  type VariableGroup,
} from "@/lib/variables"
import * as React from "react"

const s = strings.variables.manager

const SORTED_GROUPS = [...VARIABLE_GROUPS].sort((a, b) =>
  a.label.localeCompare(b.label, "pt-BR")
)

interface GroupState {
  values: string[]
  addValue: string
  editingIndex: number | null
  editValue: string
  confirmDeleteIndex: number | null
}

const EMPTY_GROUP: GroupState = {
  values: [],
  addValue: "",
  editingIndex: null,
  editValue: "",
  confirmDeleteIndex: null,
}

function VariableGroupPanel({
  group,
  environmentId,
}: {
  group: VariableGroup
  environmentId?: string
}) {
  const [state, setState] = useBrowserState<GroupState>(
    () => ({ ...EMPTY_GROUP, values: readVariables(group.key, environmentId) }),
    EMPTY_GROUP,
    `${group.key}:${environmentId ?? "global"}`
  )

  function set(patch: Partial<GroupState>) {
    setState((prev) => ({ ...prev, ...patch }))
  }

  function handleAdd() {
    if (!state.addValue.trim()) return
    set({
      values: addVariable(group.key, state.addValue, environmentId),
      addValue: "",
    })
  }

  function handleUpdate(index: number) {
    if (!state.editValue.trim()) return
    const next = updateVariable(
      group.key,
      state.values[index],
      state.editValue,
      environmentId
    )
    set({ values: next, editingIndex: null, editValue: "" })
  }

  function handleDelete(index: number) {
    const next = deleteVariable(group.key, state.values[index], environmentId)
    set({ values: next, confirmDeleteIndex: null })
  }

  return (
    <div>
      <form
        className="mb-3 flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          handleAdd()
        }}
      >
        <Label htmlFor={`variable-add-${group.key}`} className="sr-only">
          {s.valueLabel}
        </Label>
        <Input
          id={`variable-add-${group.key}`}
          className="field-control-compact min-w-0 flex-1 font-mono placeholder:font-sans"
          value={state.addValue}
          onChange={(e) => set({ addValue: e.target.value })}
          placeholder={s.valuePlaceholder}
        />
        <ActionButton
          action="add"
          type="submit"
          disabled={!state.addValue.trim()}
        >
          {s.addButton}
        </ActionButton>
      </form>

      {state.values.length === 0 ? (
        <div className="settings-list">
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">
            {s.emptyHint}
          </p>
        </div>
      ) : (
        <div className="settings-list">
          {state.values.map((val, i) =>
            state.editingIndex === i ? (
              <div key={val} className="px-4 py-2">
                <InputActions>
                  <Label
                    htmlFor={`variable-edit-${group.key}-${i}`}
                    className="sr-only"
                  >
                    {s.valueLabel}
                  </Label>
                  <Input
                    id={`variable-edit-${group.key}-${i}`}
                    className="field-control-compact min-w-0 flex-1 font-mono"
                    value={state.editValue}
                    onChange={(e) => set({ editValue: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleUpdate(i)
                      if (e.key === "Escape")
                        set({ editingIndex: null, editValue: "" })
                    }}
                    autoFocus
                  />
                  <ActionBar>
                    <ActionButton
                      action="save"
                      onClick={() => handleUpdate(i)}
                      disabled={!state.editValue.trim()}
                    >
                      {s.saveButton}
                    </ActionButton>
                    <ActionButton
                      action="cancel"
                      onClick={() => set({ editingIndex: null, editValue: "" })}
                    >
                      {strings.common.cancel}
                    </ActionButton>
                  </ActionBar>
                </InputActions>
              </div>
            ) : state.confirmDeleteIndex === i ? (
              <div key={val} className="space-y-3 px-4 py-3">
                <p className="truncate font-mono text-sm text-destructive">
                  {s.deleteConfirm(val)}
                </p>
                <ActionBar className="justify-end">
                  <ActionButton
                    action="cancel"
                    onClick={() => set({ confirmDeleteIndex: null })}
                  >
                    {strings.common.cancel}
                  </ActionButton>
                  <ActionButton action="delete" onClick={() => handleDelete(i)}>
                    {s.deleteButton}
                  </ActionButton>
                </ActionBar>
              </div>
            ) : (
              <div
                key={val}
                className="flex items-center justify-between gap-2 px-4 py-2"
              >
                <span className="min-w-0 flex-1 font-mono text-sm break-all">
                  {val}
                </span>
                <ActionBar>
                  <ActionButton
                    action="edit"
                    iconOnly
                    aria-label={s.editAriaLabel}
                    onClick={() =>
                      set({
                        editingIndex: i,
                        editValue: val,
                        confirmDeleteIndex: null,
                      })
                    }
                  />
                  <ActionButton
                    action="delete"
                    iconOnly
                    aria-label={s.deleteAriaLabel}
                    onClick={() =>
                      set({ confirmDeleteIndex: i, editingIndex: null })
                    }
                  />
                </ActionBar>
              </div>
            )
          )}
        </div>
      )}
      <p className="helper-text mt-2 text-muted-foreground">{s.limitHint}</p>
    </div>
  )
}

export function VariablesManager() {
  const { activeEnvironment } = useEnvironment()
  const [selectedKey, setSelectedKey] = React.useState<string>(
    SORTED_GROUPS[0].key
  )
  const visibleGroups = activeEnvironment
    ? SORTED_GROUPS
    : SORTED_GROUPS.filter((group) => group.scope === "global")
  const group =
    visibleGroups.find((item) => item.key === selectedKey) ?? visibleGroups[0]
  const environmentId =
    group.scope === "environment" ? activeEnvironment?.id : undefined

  return (
    <div>
      {!activeEnvironment && <NoEnvironmentSelected className="mb-4" />}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div
          className="pill-group"
          role="group"
          data-level="2"
          aria-label={s.groupsAriaLabel}
        >
          {visibleGroups.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={item.key === group.key}
              onClick={() => setSelectedKey(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
        {group.scope === "global" && (
          <Badge variant="info">{s.globalScope}</Badge>
        )}
      </div>
      <VariableGroupPanel
        key={`${group.key}:${environmentId ?? "global"}`}
        group={group}
        environmentId={environmentId}
      />
    </div>
  )
}
