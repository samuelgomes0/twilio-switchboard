import { Button } from "@/components/ui/button"
import { strings } from "@/lib/strings"
import { ChevronRight, Clock, RotateCcw } from "lucide-react"
import { Children, type ReactNode } from "react"

export function RecentHistory({
  children,
  onClear,
}: {
  children: ReactNode
  onClear: () => void
}) {
  const s = strings.common.recentHistory
  return (
    <section className="lookup-panel" aria-label={s.title}>
      <div className="lookup-panel-header">
        <h2 className="section-heading">
          {s.title}
          <span className="history-count">{Children.count(children)}</span>
        </h2>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          data-action="clear"
          onClick={onClear}
        >
          <RotateCcw aria-hidden="true" className="size-3.5" />
          {strings.common.clear}
        </Button>
      </div>
      <div className="lookup-box">
        <div className="lookup-columns" aria-hidden="true">
          <span />
          <span>{s.queryColumn}</span>
          <span>{s.dateColumn}</span>
          <span />
        </div>
        <ul className="lookup-rows">{children}</ul>
      </div>
    </section>
  )
}

export function RecentHistoryItem({
  title,
  detail,
  date,
  onSelect,
  ariaLabel,
}: {
  /** Valor consultado (SID, telefone); exibido em fonte mono. */
  title: ReactNode
  /** Contexto da consulta (estado, contagem, fila). */
  detail?: ReactNode
  date: string
  onSelect?: () => void
  ariaLabel?: string
}) {
  const content = (
    <>
      <Clock aria-hidden="true" className="lookup-row-icon" />
      <span className="lookup-main">
        <span className="lookup-sid">{title}</span>
        {detail && <span className="lookup-detail">{detail}</span>}
      </span>
      <span className="lookup-date">{date}</span>
      {onSelect ? (
        <ChevronRight aria-hidden="true" className="lookup-row-open" />
      ) : (
        <span />
      )}
    </>
  )
  return (
    <li>
      {onSelect ? (
        <button
          type="button"
          className="lookup-row"
          aria-label={ariaLabel}
          onClick={onSelect}
        >
          {content}
        </button>
      ) : (
        <div className="lookup-row">{content}</div>
      )}
    </li>
  )
}
