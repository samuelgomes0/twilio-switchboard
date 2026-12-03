"use client"

import { Tabs } from "radix-ui"
import * as React from "react"

import { ContactsManager } from "@/features/contacts/components/contacts-manager"
import { EnvironmentsManager } from "@/features/environments/components/environments-manager"
import { useEnvironment } from "@/features/environments/context"
import { SETTINGS_TABS, type SettingsTab } from "@/features/settings/tabs"
import { VariablesManager } from "@/features/variables/components/variables-manager"
import { readContacts } from "@/lib/contacts"
import { strings } from "@/lib/strings"
import { readVariables, VARIABLE_GROUPS } from "@/lib/variables"

const s = strings.environments.page

export function SettingsTabs({ initialTab }: { initialTab: SettingsTab }) {
  const [tab, setTab] = React.useState<SettingsTab>(initialTab)
  const { environments } = useEnvironment()
  const [counts, setCounts] = React.useState({ contacts: 0, variables: 0 })

  // Contatos e valores vivem no localStorage dentro de cada aba; a contagem é
  // relida após cada interação para os números das abas não ficarem velhos.
  const refreshCounts = React.useCallback(() => {
    const variables = VARIABLE_GROUPS.reduce(
      (total, group) =>
        total +
        (group.scope === "global"
          ? readVariables(group.key).length
          : environments.reduce(
              (sum, env) => sum + readVariables(group.key, env.id).length,
              0
            )),
      0
    )
    setCounts({ contacts: readContacts().length, variables })
  }, [environments])
  React.useEffect(() => {
    const frame = requestAnimationFrame(refreshCounts)
    return () => cancelAnimationFrame(frame)
  }, [refreshCounts, tab])
  const total: Record<SettingsTab, number> = {
    environments: environments.length,
    contacts: counts.contacts,
    variables: counts.variables,
  }

  function selectTab(next: string) {
    const value = SETTINGS_TABS.find((item) => item === next)
    if (!value) return
    setTab(value)
    const url = new URL(window.location.href)
    url.searchParams.set("tab", value)
    window.history.replaceState(null, "", url)
  }

  return (
    <Tabs.Root
      value={tab}
      onValueChange={selectTab}
      onClickCapture={() => requestAnimationFrame(refreshCounts)}
      onSubmitCapture={() => requestAnimationFrame(refreshCounts)}
    >
      <Tabs.List aria-label={s.tabsAriaLabel} className="tab-list">
        {SETTINGS_TABS.map((value) => (
          <Tabs.Trigger key={value} value={value} className="tab-trigger">
            {s.tabs[value]}
            <span className="count">{total[value]}</span>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      <Tabs.Content value="environments">
        <EnvironmentsManager />
      </Tabs.Content>
      <Tabs.Content value="contacts">
        <ContactsManager />
      </Tabs.Content>
      <Tabs.Content value="variables">
        <VariablesManager />
      </Tabs.Content>
    </Tabs.Root>
  )
}
