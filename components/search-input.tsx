"use client"

import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { useId, type ComponentProps } from "react"

export function SearchInput({
  className,
  ...props
}: ComponentProps<typeof Input>) {
  const generatedId = useId()
  const id = props.id ?? generatedId
  return (
    <div className="search-input-container">
      {props["aria-label"] && !props.id && (
        <label htmlFor={id} className="sr-only">
          {props["aria-label"]}
        </label>
      )}
      <Input
        type="search"
        {...props}
        id={id}
        className={cn("search-control", className)}
      />
    </div>
  )
}
