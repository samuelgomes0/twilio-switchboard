import { ListChecks, Search, User } from "lucide-react"

import { strings } from "@/lib/strings"
import type { Tool } from "@/lib/tool"

export const taskrouterTools: Tool[] = [
  {
    label: strings.taskrouter.searchTasks.breadcrumb,
    description: strings.taskrouter.searchTasks.subtitle,
    href: "/taskrouter/consultar-task",
    icon: Search,
    available: true,
  },
  {
    label: strings.taskrouter.closeTasksByQueue.title,
    description: strings.taskrouter.closeTasksByQueue.subtitle,
    href: "/taskrouter/encerrar-tasks-por-fila",
    icon: ListChecks,
    available: true,
  },
  {
    label: strings.taskrouter.workerManagement.title,
    description: strings.taskrouter.workerManagement.subtitle,
    href: "/taskrouter/gerenciar-workers",
    icon: User,
    available: true,
  },
]
