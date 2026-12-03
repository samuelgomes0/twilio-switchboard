import { TriangleAlert } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import {
  TooltipContent,
  TooltipProvider,
  TooltipRoot,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { strings } from "@/lib/strings"

export function WarningBadge() {
  return (
    <TooltipProvider>
      <TooltipRoot>
        <TooltipTrigger asChild>
          <Badge
            variant="warning"
            tabIndex={0}
            className="cursor-default gap-1 text-[0.8125rem]"
          >
            <TriangleAlert className="size-3" />
            {strings.common.warningBadge.label}
          </Badge>
        </TooltipTrigger>
        <TooltipContent>{strings.common.warningBadge.tooltip}</TooltipContent>
      </TooltipRoot>
    </TooltipProvider>
  )
}
