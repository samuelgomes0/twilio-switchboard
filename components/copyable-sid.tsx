"use client"

import { strings } from "@/lib/strings"
import { Check, Copy } from "lucide-react"
import * as React from "react"

// The identifier itself is the control: a trailing icon and a hover tint signal that it copies on click.
export function CopyableSid({ value }: { value: string }) {
  const [feedback, setFeedback] = React.useState<"idle" | "copied" | "error">(
    "idle"
  )
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  React.useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    []
  )
  async function copyValue() {
    try {
      await navigator.clipboard.writeText(value)
      setFeedback("copied")
    } catch {
      setFeedback("error")
    }
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setFeedback("idle"), 2000)
  }
  const labels = strings.interface
  return (
    <>
      <button
        type="button"
        className="copyable-sid"
        onClick={copyValue}
        title={labels.copyHint}
        aria-label={`${labels.copyHint}: ${value}`}
      >
        <span className="copyable-sid-value">{value}</span>
        <span className="copyable-sid-icon" aria-hidden="true">
          {feedback === "copied" ? (
            <>
              <Check className="size-3.5" />
              {labels.copied}
            </>
          ) : (
            <Copy className="size-3.5" />
          )}
        </span>
      </button>
      <span
        role="status"
        className={
          feedback === "error" ? "text-xs text-destructive" : "sr-only"
        }
      >
        {feedback === "error"
          ? labels.copyFailed
          : feedback === "copied"
            ? labels.copied
            : ""}
      </span>
    </>
  )
}
