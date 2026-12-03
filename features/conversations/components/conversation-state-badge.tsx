import { Badge } from "@/components/ui/badge"
import { strings } from "@/lib/strings"

const labels = strings.conversations.consult

function stateLabel(state: string): string {
  if (state === "active") return labels.active
  if (state === "inactive") return labels.inactive
  if (state === "closed") return labels.closed
  return labels.unknownState
}

function stateVariant(state: string) {
  if (state === "active") return "success"
  if (state === "inactive") return "warning"
  if (state === "closed") return "secondary"
  return "outline"
}

export function ConversationStateBadge({ state }: { state: string }) {
  return <Badge variant={stateVariant(state)}>{stateLabel(state)}</Badge>
}
