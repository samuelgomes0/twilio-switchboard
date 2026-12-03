import type { ReactNode } from "react"
import { TaskrouterWorkspaceGate } from "@/features/taskrouter/components/workspace-context"

export default function TaskrouterLayout({
  children,
}: {
  children: ReactNode
}) {
  return <TaskrouterWorkspaceGate>{children}</TaskrouterWorkspaceGate>
}
