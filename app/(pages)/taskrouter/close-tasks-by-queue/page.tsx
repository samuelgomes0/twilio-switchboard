import type { Metadata } from "next"

import { CloseTasksByQueueForm } from "@/features/taskrouter/components/close-tasks-by-queue-form"
import { strings } from "@/lib/strings"

export const metadata: Metadata = {
  title: strings.taskrouter.closeTasksByQueue.metadata.title,
  description: strings.taskrouter.closeTasksByQueue.metadata.description,
}

export default function CloseTasksByQueuePage() {
  return <CloseTasksByQueueForm />
}
