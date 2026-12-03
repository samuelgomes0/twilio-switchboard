import type * as React from "react"

import { strings } from "@/lib/strings"

// Query results render on the page, right below the command panel.
export function ResultRegion({
  label = strings.resultRegion.label,
  children,
}: {
  label?: string
  children: React.ReactNode
}) {
  return (
    <section aria-label={label} className="result-region">
      {children}
    </section>
  )
}
