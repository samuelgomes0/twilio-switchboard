"use client"

import { SearchInput } from "@/components/search-input"
import { Button } from "@/components/ui/button"
import { conversationsTools } from "@/features/conversations/tools"
import { taskrouterTools } from "@/features/taskrouter/tools"
import { numbersTools } from "@/features/numbers/tools"
import { strings } from "@/lib/strings"
import { ChevronRight, Settings2 } from "lucide-react"
import Link from "next/link"
import * as React from "react"

const s = strings.interface
const GROUPS = [
  {
    id: "conversations",
    label: strings.sidebar.sections.conversations,
    tools: conversationsTools,
  },
  {
    id: "taskrouter",
    label: strings.sidebar.sections.taskrouter,
    tools: taskrouterTools,
  },
  {
    id: "numbers",
    label: strings.sidebar.sections.numbers,
    tools: numbersTools,
  },
]
const TOOLS = GROUPS.flatMap((group) =>
  group.tools
    .filter((tool) => tool.available)
    .map((tool) => ({ ...tool, groupId: group.id, groupLabel: group.label }))
)

const COUNTS: Record<string, number> = Object.fromEntries(
  GROUPS.map((group) => [
    group.id,
    TOOLS.filter((tool) => tool.groupId === group.id).length,
  ])
)

export function ToolDirectory({ initialArea = "" }: { initialArea?: string }) {
  const [query, setQuery] = React.useState("")
  const [area, setArea] = React.useState(
    GROUPS.some((group) => group.id === initialArea) ? initialArea : ""
  )
  const term = query.trim().toLocaleLowerCase("pt-BR")
  const matches = TOOLS.filter(
    (tool) =>
      (!area || tool.groupId === area) &&
      `${tool.label} ${tool.description} ${tool.groupLabel}`
        .toLocaleLowerCase("pt-BR")
        .includes(term)
  )

  return (
    <div className="workspace-page directory-page">
      <header className="directory-heading">
        <div>
          <h1>{s.homeTitle}</h1>
          <p>{s.homeDescription}</p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/configuracoes/ambientes-twilio">
            <Settings2 aria-hidden="true" className="size-3.5" />
            {s.configureEnvironment}
          </Link>
        </Button>
      </header>
      <section aria-labelledby="directory-title" className="directory-list">
        <h2 id="directory-title" className="sr-only">
          {s.toolDirectory}
        </h2>
        <div className="directory-toolbar">
          <div className="pill-group" role="group" aria-label={s.filterArea}>
            {[{ id: "", label: s.allAreas }, ...GROUPS].map((group) => (
              <button
                key={group.id}
                type="button"
                aria-pressed={area === group.id}
                onClick={() => setArea(group.id)}
              >
                {group.label}
                <span>{group.id ? COUNTS[group.id] : TOOLS.length}</span>
              </button>
            ))}
          </div>
          <div className="directory-search">
            <label className="sr-only" htmlFor="directory-search">
              {s.searchTools}
            </label>
            <SearchInput
              id="directory-search"
              aria-label={s.searchTools}
              placeholder={s.toolSearch}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </div>
        <div className="directory-box">
          <ul className="directory-rows" aria-label={s.toolDirectory}>
            {matches.map(
              ({ href, label, description, icon: Icon, groupLabel }) => {
                const id = `directory-${href.replace(/[^a-z0-9]+/gi, "-")}`
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      className="directory-row"
                      aria-labelledby={`${id}-name`}
                      aria-describedby={`${id}-purpose ${id}-area`}
                    >
                      <span className="directory-tool-icon" aria-hidden="true">
                        <Icon className="size-4" />
                      </span>
                      <span className="directory-text">
                        <span id={`${id}-name`} className="directory-name">
                          {label}
                        </span>
                        <span
                          id={`${id}-purpose`}
                          className="directory-purpose"
                        >
                          {description}
                        </span>
                      </span>
                      <span id={`${id}-area`} className="directory-tag">
                        {groupLabel}
                      </span>
                      <ChevronRight
                        aria-hidden="true"
                        className="directory-open size-4"
                      />
                    </Link>
                  </li>
                )
              }
            )}
          </ul>
          {!matches.length && (
            <p className="directory-empty" role="status">
              {s.emptyCatalog}
            </p>
          )}
        </div>
        <p className="directory-footer" role="status">
          {s.catalogCount(matches.length)}
        </p>
      </section>
    </div>
  )
}
