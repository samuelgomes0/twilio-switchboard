import { AlertTriangle } from "lucide-react"
import Link from "next/link"

import { PageHeader } from "@/components/page-header"
import { strings } from "@/lib/strings"

// Shown by the TaskRouter layout when the active environment has no linked Workspace.
export function WorkspaceRequired() {
  const message = strings.taskrouter.workspaceRequired
  return (
    <div className="workspace-page">
      <PageHeader title={message.title} description={message.subtitle} />
      <div
        role="status"
        className="mb-5 flex items-start gap-3 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3.5 text-sm"
      >
        <AlertTriangle
          className="mt-0.5 size-4 shrink-0 text-warning"
          aria-hidden="true"
        />
        <div className="space-y-2">
          <ol className="list-decimal space-y-1 pl-5 text-warning/90">
            {message.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <Link
            href="/configuracoes/ambientes-twilio"
            className="inline-block font-medium text-warning underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-ring"
          >
            {message.link}
          </Link>
        </div>
      </div>
    </div>
  )
}
