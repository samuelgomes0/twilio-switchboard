import { cn } from "@/lib/utils"
import { strings } from "@/lib/strings"

const JSON_TOKEN =
  /("(?:\\.|[^"\\])*"(?=\s*:))|("(?:\\.|[^"\\])*")|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/g

function tryParseJson(raw: string): unknown {
  try {
    return JSON.parse(raw)
  } catch {
    return raw
  }
}

export function JsonBlock({
  value,
  className = "max-h-72 overflow-auto rounded-md p-4 font-mono text-xs leading-relaxed",
}: {
  value: string
  className?: string
}) {
  const parsed = tryParseJson(value)
  const isEmpty =
    parsed === null ||
    parsed === "" ||
    (typeof parsed === "object" && Object.keys(parsed).length === 0)

  if (isEmpty) {
    return (
      <span className="text-xs text-muted-foreground italic">
        {strings.common.empty}
      </span>
    )
  }

  const formatted = JSON.stringify(parsed, null, 2)
  const segments: React.ReactNode[] = []
  let end = 0
  for (const token of formatted.matchAll(JSON_TOKEN)) {
    segments.push(formatted.slice(end, token.index))
    const kind = token[1] ? "key" : token[2] ? "string" : "literal"
    segments.push(
      <span key={token.index} data-json-token={kind}>
        {token[0]}
      </span>
    )
    end = token.index + token[0].length
  }
  segments.push(formatted.slice(end))

  return (
    <pre tabIndex={0} className={cn("json-block", className)}>
      <code>{segments}</code>
    </pre>
  )
}
