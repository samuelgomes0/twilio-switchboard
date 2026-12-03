"use client"

import type * as React from "react"

import { ActionButton } from "@/components/action-button"
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { strings } from "@/lib/strings"

const s = strings.resultSheet

// Read-only results open in a wide side panel. Loaded data lives in the calling form, so
// closing and reopening keeps filters and pages without repeating the Twilio query.
export function ResultSheet({
  open,
  onOpenChange,
  title = s.title,
  description,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent closeLabel={s.closeIcon} className="sm:max-w-3xl">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription className={description ? "break-all" : "sr-only"}>
            {description ?? title}
          </SheetDescription>
        </SheetHeader>
        <SheetBody>{children}</SheetBody>
        <SheetFooter>
          <ActionButton action="primary" onClick={() => onOpenChange(false)}>
            {s.close}
          </ActionButton>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

// Shown on the page while the sheet is closed and a result exists.
export function ResultReopenBar({
  visible,
  onReopen,
}: {
  visible: boolean
  onReopen: () => void
}) {
  if (!visible) return null
  return (
    <section
      aria-label={s.reopen}
      className="mt-5 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/50 px-4 py-3 text-sm"
    >
      <p role="status" className="min-w-0 flex-1 basis-56">
        {s.ready}
      </p>
      <ActionButton action="add" onClick={onReopen}>
        {s.reopen}
      </ActionButton>
    </section>
  )
}
