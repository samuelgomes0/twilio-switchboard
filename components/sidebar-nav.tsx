"use client"

import {
  AtSign,
  BookUser,
  FileSearch2,
  Hash,
  LayoutDashboard,
  ListChecks,
  Network,
  MessageSquareOff,
  Search,
  Settings2,
  SlidersHorizontal,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import * as React from "react"

import { strings } from "@/lib/strings"

interface NavItem {
  label: string
  href: string
  icon: React.ElementType
}

const conversationsNavItems: NavItem[] = [
  {
    label: strings.conversations.consult.title,
    href: "/conversations/consultar-conversation",
    icon: FileSearch2,
  },
  {
    label: strings.sidebar.nav.conversations.fetchByParticipant.label,
    href: "/conversations/conversations-por-numero",
    icon: AtSign,
  },
  {
    label: strings.sidebar.nav.conversations.close.label,
    href: "/conversations/encerrar-por-numero",
    icon: MessageSquareOff,
  },
]

const taskrouterNavItems: NavItem[] = [
  {
    label: strings.sidebar.nav.taskrouter.searchTasks.label,
    href: "/taskrouter/consultar-task",
    icon: Search,
  },
  {
    label: strings.taskrouter.closeTasksByQueue.title,
    href: "/taskrouter/encerrar-tasks-por-fila",
    icon: ListChecks,
  },
  {
    label: strings.taskrouter.workerManagement.title,
    href: "/taskrouter/gerenciar-workers",
    icon: Settings2,
  },
]

const numbersNavItems: NavItem[] = [
  {
    label: strings.sidebar.nav.numbers.listNumbers.label,
    href: "/numbers/listar-senders-do-whatsapp",
    icon: Hash,
  },
]

const configNavItems: NavItem[] = [
  {
    label: strings.sidebar.nav.config.manageEnvironments.label,
    href: "/configuracoes/ambientes-twilio",
    icon: Settings2,
  },
  {
    label: strings.sidebar.nav.config.manageContacts.label,
    href: "/configuracoes/contatos-salvos",
    icon: BookUser,
  },
  {
    label: strings.sidebar.nav.config.manageVariables.label,
    href: "/configuracoes/valores-de-autocomplete",
    icon: SlidersHorizontal,
  },
]

function NavSection({
  label,
  items,
  pathname,
  onNavigate,
  collapsed,
}: {
  label: string
  items: NavItem[]
  pathname: string
  onNavigate?: () => void
  collapsed?: boolean
}) {
  const id = React.useId()
  return (
    <section className="nav-group" aria-labelledby={id}>
      <h2 id={id} className="nav-section-label">
        {label}
      </h2>
      {items.map(({ label: itemLabel, href, icon: ItemIcon }) => (
        <Link
          key={href}
          href={href}
          onClick={onNavigate}
          className="nav-link"
          title={collapsed ? itemLabel : undefined}
          aria-label={collapsed ? itemLabel : undefined}
          aria-current={
            pathname === href || pathname.startsWith(`${href}/`)
              ? "page"
              : undefined
          }
        >
          <ItemIcon aria-hidden="true" className="size-4 shrink-0" />
          <span className="nav-label">{itemLabel}</span>
        </Link>
      ))}
    </section>
  )
}
export function getNavigationTrail(pathname: string) {
  const groups = [
    {
      href: "/?area=conversations",
      prefix: "/conversations/",
      label: strings.sidebar.sections.conversations,
      items: conversationsNavItems,
    },
    {
      href: "/?area=taskrouter",
      prefix: "/taskrouter/",
      label: strings.sidebar.sections.taskrouter,
      items: taskrouterNavItems,
    },
    {
      href: "/?area=numbers",
      prefix: "/numbers/",
      label: strings.sidebar.sections.numbers,
      items: numbersNavItems,
    },
    {
      href: "/configuracoes",
      prefix: "/configuracoes/",
      label: strings.sidebar.sections.settings,
      items: configNavItems,
    },
  ]
  const group = groups.find(
    (item) => pathname === item.href || pathname.startsWith(item.prefix)
  )
  if (!group) return []
  const item = group.items.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  )
  return item ? [group, item] : [group]
}

export function SidebarNav({
  onNavigate,
  collapsed = false,
}: {
  onNavigate?: () => void
  collapsed?: boolean
}) {
  const pathname = usePathname()
  return (
    <div className="navigation-panel">
      <Link
        href="/"
        className="nav-brand"
        aria-label={strings.sidebar.title}
        onClick={onNavigate}
      >
        <span className="nav-brand-mark">
          <Network aria-hidden="true" className="size-4" />
        </span>
        <span className="nav-brand-copy">{strings.sidebar.title}</span>
      </Link>
      <nav
        className="nav-content"
        aria-label={strings.sidebar.navigationAriaLabel}
      >
        <Link
          href="/"
          onClick={onNavigate}
          className="nav-link"
          aria-label={collapsed ? strings.interface.home : undefined}
          title={collapsed ? strings.interface.home : undefined}
          aria-current={pathname === "/" ? "page" : undefined}
        >
          <LayoutDashboard aria-hidden="true" className="size-4 shrink-0" />
          <span className="nav-label">{strings.interface.home}</span>
        </Link>
        <NavSection
          label={strings.sidebar.sections.conversations}
          items={conversationsNavItems}
          collapsed={collapsed}
          pathname={pathname}
          onNavigate={onNavigate}
        />
        <NavSection
          label={strings.sidebar.sections.taskrouter}
          items={taskrouterNavItems}
          collapsed={collapsed}
          pathname={pathname}
          onNavigate={onNavigate}
        />
        <NavSection
          label={strings.sidebar.sections.numbers}
          items={numbersNavItems}
          collapsed={collapsed}
          pathname={pathname}
          onNavigate={onNavigate}
        />
      </nav>
      <div className="nav-footer">
        <NavSection
          label={strings.sidebar.sections.settings}
          items={configNavItems}
          collapsed={collapsed}
          pathname={pathname}
          onNavigate={onNavigate}
        />
      </div>
    </div>
  )
}
