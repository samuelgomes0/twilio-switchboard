export const SETTINGS_TABS = ["environments", "contacts", "variables"] as const

export type SettingsTab = (typeof SETTINGS_TABS)[number]

export function parseSettingsTab(value: string | undefined): SettingsTab {
  return SETTINGS_TABS.find((tab) => tab === value) ?? "environments"
}
