import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { SettingsTabs } from "@/features/settings/components/settings-tabs"
import { parseSettingsTab } from "@/features/settings/tabs"
import { strings } from "@/lib/strings"

const s = strings.environments.page

export const metadata: Metadata = {
  title: s.metadata.title,
  description: s.metadata.description,
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>
}) {
  const { tab } = await searchParams
  return (
    <div className="workspace-page">
      <PageHeader title={s.title} description={s.subtitle} />
      <SettingsTabs
        initialTab={parseSettingsTab(Array.isArray(tab) ? tab[0] : tab)}
      />
    </div>
  )
}
