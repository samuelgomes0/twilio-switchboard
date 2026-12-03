"use client"
import { CopyableSid } from "@/components/copyable-sid"
import { JsonBlock } from "@/components/json-block"
import { Badge } from "@/components/ui/badge"
import type { SearchTaskResult } from "@/features/taskrouter/types"
import { strings } from "@/lib/strings"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { useEnvironment } from "@/features/environments/context"
import { taskInvestigationLinks } from "@/features/taskrouter/lib/task-investigation-links"
function formatDate(d: Date | null | string): string {
  if (!d) return strings.common.notAvailable
  const date = typeof d === "string" ? new Date(d) : d
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
}

function formatAge(sec: number): string {
  if (sec < 60) return strings.taskrouter.searchTasks.duration.seconds(sec)
  const m = Math.floor(sec / 60)
  const s = sec % 60
  if (m < 60) return strings.taskrouter.searchTasks.duration.minutes(m, s)
  const h = Math.floor(m / 60)
  return strings.taskrouter.searchTasks.duration.hours(h, m % 60)
}

type BadgeVariant =
  "success" | "warning" | "destructive" | "secondary" | "info" | "outline"

export function TaskStatusBadge({ status }: { status: string }) {
  return <Badge variant={statusVariant(status)}>{status}</Badge>
}

function statusVariant(s: string): BadgeVariant {
  if (s === "assigned") return "success"
  if (s === "reserved") return "info"
  if (s === "pending") return "warning"
  if (s === "wrapping") return "warning"
  if (s === "canceled") return "destructive"
  if (s === "completed") return "secondary"
  return "outline"
}

function channelLabel(channel: "whatsapp" | "voice" | "unknown"): string {
  if (channel === "whatsapp")
    return strings.taskrouter.searchTasks.result.channelWhatsapp
  if (channel === "voice")
    return strings.taskrouter.searchTasks.result.channelVoice
  return strings.taskrouter.searchTasks.result.channelUnknown
}

function channelVariant(
  channel: "whatsapp" | "voice" | "unknown"
): BadgeVariant {
  if (channel === "whatsapp") return "success"
  if (channel === "voice") return "info"
  return "outline"
}

export function TaskCard({ task }: { task: SearchTaskResult }) {
  const { activeEnvironment } = useEnvironment()
  const links = activeEnvironment
    ? taskInvestigationLinks(task, activeEnvironment.id)
    : null
  const result = strings.taskrouter.searchTasks.result
  return (
    <article className="result-stack">
      <section className="result-section">
        <div className="result-summary">
          <div className="result-summary-main">
            <h2 className="result-title">
              <CopyableSid value={task.sid} />
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {task.channel !== "unknown" && (
                <Badge variant={channelVariant(task.channel)}>
                  {channelLabel(task.channel)}
                </Badge>
              )}
              <TaskStatusBadge status={task.assignmentStatus} />
            </div>
          </div>
          {links?.conversation && (
            <nav aria-label={strings.taskrouter.searchTasks.relatedResources}>
              <Button asChild variant="outline" size="sm">
                <Link href={links.conversation}>
                  {strings.taskrouter.searchTasks.openConversation}
                </Link>
              </Button>
            </nav>
          )}
        </div>
        <dl className="kv-list result-panel">
          <div>
            <dt>{result.priority}</dt>
            <dd>{task.priority}</dd>
          </div>
          <div>
            <dt>{result.age}</dt>
            <dd>{formatAge(task.age)}</dd>
          </div>
          {task.workflowFriendlyName && (
            <div>
              <dt>{result.workflow}</dt>
              <dd>{task.workflowFriendlyName}</dd>
            </div>
          )}
          {task.taskQueueFriendlyName && (
            <div>
              <dt>{result.queue}</dt>
              <dd>{task.taskQueueFriendlyName}</dd>
            </div>
          )}
          <div>
            <dt>{result.dateCreated}</dt>
            <dd>{formatDate(task.dateCreated)}</dd>
          </div>
        </dl>
      </section>

      <section className="result-section">
        <h3 className="result-heading">{result.attributes}</h3>
        <JsonBlock
          value={task.attributes}
          className="max-h-80 overflow-y-auto rounded-xl border border-border p-4 font-mono text-xs leading-relaxed"
        />
      </section>
    </article>
  )
}
