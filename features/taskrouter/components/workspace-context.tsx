"use client"

import type { ReactNode } from "react"
import { NoEnvironmentSelected } from "@/components/no-environment-selected"
import { useEnvironment } from "@/features/environments/context"
import { WorkspaceRequired } from "./workspace-required"

export function useWorkspaceSid(): string {
  return useEnvironment().activeEnvironment?.workspace?.sid ?? ""
}

export function TaskrouterWorkspaceGate({ children }: { children: ReactNode }) {
  const { activeEnvironment } = useEnvironment()
  if (!activeEnvironment) {
    return (
      <div className="workspace-page">
        <NoEnvironmentSelected />
      </div>
    )
  }
  return activeEnvironment.workspace ? children : <WorkspaceRequired />
}
