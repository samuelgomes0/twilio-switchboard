import { TriangleAlert } from "lucide-react"

import { strings } from "@/lib/strings"
import { cn } from "@/lib/utils"
import type { ComponentProps } from "react"

export function WriteNotice({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      data-slot="write-notice"
      className={cn("write-notice", className)}
      {...props}
    >
      <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
      <span>{strings.common.writeNotice}</span>
    </p>
  )
}
