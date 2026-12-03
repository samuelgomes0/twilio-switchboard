"use client"
import { LookupForm } from "@/components/lookup-form"
import { useBrowserState } from "@/components/use-browser-state"

import { PageHeader } from "@/components/page-header"

import { ActionButton } from "@/components/action-button"

import { NoEnvironmentSelected } from "@/components/no-environment-selected"
import { Loader2 } from "lucide-react"
import * as React from "react"

import { ContactInput } from "@/components/contact-input"
import { ResultRegion } from "@/components/result-region"
import { RecentHistory, RecentHistoryItem } from "@/components/recent-history"
import { Button } from "@/components/ui/button"
import { FetchByParticipantResultsSkeleton } from "@/features/conversations/components/fetch-by-participant-skeleton"
import { useParticipantSearch } from "@/features/conversations/components/use-participant-search"
import { useEnvironment } from "@/features/environments/context"
import { MAX_HISTORY } from "@/lib/constants"
import {
  clearHistory as clearStoredHistory,
  environmentHistoryKey,
  pushHistory,
  readHistory,
} from "@/lib/operation-history"
import { strings } from "@/lib/strings"
import { ConversationResult } from "@/features/conversations/components/conversation-result"
import { shortSid } from "@/lib/short-sid"
import { ConversationStateBadge } from "@/features/conversations/components/conversation-state-badge"

type StateFilter = "all" | "active" | "inactive" | "closed"

interface HistoryEntry {
  ts: number
  phone: string
  stateFilter: StateFilter
  count: number
}

const HISTORY_KEY = "switchboard:fetch-by-participant-history"
const PHONE_RE = /^\d{10,11}$/

function fmtTs(ts: number) {
  return new Date(ts).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function formatDate(d: Date | null | string): string {
  if (!d) return strings.common.notAvailable
  const date = typeof d === "string" ? new Date(d) : d
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

const STATE_OPTIONS: { value: StateFilter; label: string }[] = [
  {
    value: "all",
    label: strings.conversations.fetchByParticipant.stateOptions.all,
  },
  {
    value: "active",
    label: strings.conversations.fetchByParticipant.stateOptions.active,
  },
  {
    value: "inactive",
    label: strings.conversations.fetchByParticipant.stateOptions.inactive,
  },
  {
    value: "closed",
    label: strings.conversations.fetchByParticipant.stateOptions.closed,
  },
]

export function FetchByParticipantForm() {
  const { activeEnvironment } = useEnvironment()
  return <ParticipantSearchForm key={activeEnvironment?.id ?? ""} />
}

function ParticipantSearchForm() {
  const { activeEnvironment } = useEnvironment()
  const historyKey = activeEnvironment
    ? environmentHistoryKey(HISTORY_KEY, activeEnvironment.id)
    : ""
  const [phone, setPhone] = React.useState("")
  const [phoneError, setPhoneError] = React.useState<string | null>(null)
  const [stateFilter, setStateFilter] = React.useState<StateFilter>("all")
  const {
    results,
    loading,
    error,
    pages,
    cancelled,
    search,
    cancel,
    updateConversation,
  } = useParticipantSearch(activeEnvironment)
  const [visibleCount, setVisibleCount] = React.useState(20)
  const [selectedSid, setSelectedSid] = React.useState<string | null>(null)
  const [detailRevision, setDetailRevision] = React.useState(0)
  const detailRef = React.useRef<HTMLDivElement>(null)
  const [history, setHistory] = useBrowserState<HistoryEntry[]>(
    () => (historyKey ? readHistory<HistoryEntry>(historyKey) : []),
    [],
    historyKey
  )

  const canSubmit = phone.trim().length > 0 && !loading && !!activeEnvironment

  async function runSearch(
    requestedPhone = phone.trim(),
    requestedStateFilter = stateFilter
  ) {
    if (loading || !activeEnvironment || !PHONE_RE.test(requestedPhone)) return
    setVisibleCount(20)
    const conversations = await search(requestedPhone)
    if (!conversations) return
    const entry: HistoryEntry = {
      ts: Date.now(),
      phone: requestedPhone,
      stateFilter: requestedStateFilter,
      count: conversations.length,
    }
    pushHistory(historyKey, entry)
    setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    if (!PHONE_RE.test(phone.trim())) {
      setPhoneError(strings.conversations.fetchByParticipant.invalidPhone)
      return
    }
    setPhoneError(null)
    void runSearch()
  }

  function clearHistory() {
    if (historyKey) clearStoredHistory(historyKey)
    setHistory([])
  }

  const filteredResults =
    results === null
      ? null
      : stateFilter === "all"
        ? results
        : results.filter((pc) => pc.conversationState === stateFilter)
  const displayedCount = Math.max(
    visibleCount,
    filteredResults?.filter(
      (conversation) => conversation.conversationState === "active"
    ).length ?? 0
  )
  const shownResults = filteredResults?.slice(0, displayedCount) ?? []
  const selected =
    shownResults.find((pc) => pc.conversationSid === selectedSid) ??
    shownResults[0]
  function selectConversation(sid: string) {
    setSelectedSid(sid)
    // On narrow screens the detail stacks below the list; bring it into view.
    detailRef.current?.scrollIntoView({ block: "nearest" })
  }
  const loadMoreButton =
    filteredResults && filteredResults.length > displayedCount ? (
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setVisibleCount(displayedCount + 20)}
      >
        {strings.conversations.fetchByParticipant.results.loadMore}
      </Button>
    ) : null

  return (
    <div className="workspace-page">
      <PageHeader
        title={strings.conversations.fetchByParticipant.title}
        description={strings.conversations.fetchByParticipant.subtitle}
      />

      {/* No environment warning */}
      {!activeEnvironment && <NoEnvironmentSelected />}

      {/* Form */}
      <LookupForm
        onSubmit={handleSubmit}
        label={strings.conversations.fetchByParticipant.phoneLabel}
        htmlFor="phone"
        submit={
          <ActionButton
            action="search"
            aria-busy={loading}
            type="submit"
            disabled={!canSubmit}
          >
            {loading && (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            )}
            {strings.common.search}
          </ActionButton>
        }
        hint={
          phoneError && (
            <p
              id="participant-phone-error"
              className="helper-text text-destructive"
            >
              {phoneError}
            </p>
          )
        }
        extra={
          <div className="lookup-filter">
            <span id="state-filter-label" className="lookup-label">
              {strings.conversations.fetchByParticipant.filterLabel}
            </span>
            <div
              role="group"
              aria-labelledby="state-filter-label"
              className="pill-group"
              data-level="2"
            >
              {STATE_OPTIONS.map((opt) => (
                <button
                  aria-pressed={stateFilter === opt.value}
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setStateFilter(opt.value)
                    setVisibleCount(20)
                  }}
                  disabled={loading}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        }
      >
        <ContactInput
          id="phone"
          aria-describedby={phoneError ? "participant-phone-error" : undefined}
          aria-invalid={!!phoneError}
          value={phone}
          onChange={(v) => {
            setPhone(v)
            if (phoneError) setPhoneError(null)
          }}
          placeholder={strings.common.placeholders.localPhone}
          disabled={loading}
          prefix="whatsapp:+55"
          containerClassName="min-w-0 flex-1"
          className="search-control pl-[7.5rem]"
        />
      </LookupForm>

      {(loading || error || cancelled || results !== null) && (
        <ResultRegion>
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          {loading && (
            <div className="space-y-3">
              <p role="status" className="text-sm text-muted-foreground">
                {strings.conversations.fetchByParticipant.progress(
                  pages,
                  results?.length ?? 0
                )}
              </p>
              <Button type="button" variant="outline" onClick={cancel}>
                {strings.common.cancel}
              </Button>
            </div>
          )}
          {cancelled && (
            <p role="status" className="text-sm text-muted-foreground">
              {strings.conversations.fetchByParticipant.cancelled}
            </p>
          )}
          {loading && results === null && (
            <FetchByParticipantResultsSkeleton announce={false} />
          )}

          {filteredResults !== null &&
            !(loading && filteredResults.length === 0) &&
            (filteredResults.length === 0 ? (
              <div>
                <p className="text-sm text-muted-foreground">
                  {results?.length === 0
                    ? strings.conversations.fetchByParticipant.results.none
                    : strings.conversations.fetchByParticipant.results.noneFiltered(
                        stateFilter
                      )}
                </p>
                {loadMoreButton && <div className="mt-3">{loadMoreButton}</div>}
              </div>
            ) : (
              <div className="result-section">
                <div className="master-detail">
                  <nav
                    className="master-list"
                    aria-label={
                      strings.conversations.fetchByParticipant.listLabel
                    }
                  >
                    <p className="master-list-header" aria-live="polite">
                      {strings.conversations.fetchByParticipant.results.count(
                        filteredResults.length
                      )}
                      {stateFilter !== "all" &&
                        results &&
                        results.length !== filteredResults.length &&
                        strings.conversations.fetchByParticipant.results.totalSuffix(
                          results.length
                        )}
                    </p>
                    <ul>
                      {shownResults.map((pc) => (
                        <li key={pc.conversationSid}>
                          <button
                            type="button"
                            className="master-item"
                            aria-current={
                              pc.conversationSid === selected?.conversationSid
                            }
                            onClick={() =>
                              selectConversation(pc.conversationSid)
                            }
                          >
                            <span className="master-item-head">
                              <span className="master-item-title">
                                {shortSid(pc.conversationSid)}
                              </span>
                              <ConversationStateBadge
                                state={pc.conversationState}
                              />
                            </span>
                            <span className="master-item-meta">
                              {
                                strings.conversations.fetchByParticipant.results
                                  .dateUpdated
                              }{" "}
                              {formatDate(pc.conversationDateUpdated)}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    {loadMoreButton && (
                      <div className="master-list-footer">{loadMoreButton}</div>
                    )}
                  </nav>
                  <div ref={detailRef} className="master-detail-pane">
                    {selected && activeEnvironment && (
                      <ConversationResult
                        key={`${selected.conversationSid}:${detailRevision}`}
                        sid={selected.conversationSid}
                        environment={activeEnvironment}
                        initialTab="details"
                        refresh={() => setDetailRevision((value) => value + 1)}
                        onConversationUpdated={updateConversation}
                      />
                    )}
                  </div>
                </div>
              </div>
            ))}
        </ResultRegion>
      )}

      {/* History */}
      {history.length > 0 && (
        <RecentHistory onClear={clearHistory}>
          {history.map((h, i) => (
            <RecentHistoryItem
              key={i}
              title={h.phone}
              date={fmtTs(h.ts)}
              detail={[
                h.stateFilter !== "all" ? h.stateFilter : null,
                strings.conversations.fetchByParticipant.history.item(h.count),
              ]
                .filter(Boolean)
                .join(" · ")}
              onSelect={() => {
                setPhone(h.phone)
                setStateFilter(h.stateFilter)
                void runSearch(h.phone, h.stateFilter)
              }}
              ariaLabel={strings.common.recentHistory.reuse}
            />
          ))}
        </RecentHistory>
      )}
    </div>
  )
}
