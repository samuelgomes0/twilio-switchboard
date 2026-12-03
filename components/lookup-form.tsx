import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import type { ComponentProps, ReactNode } from "react"

type LookupFormProps = Omit<ComponentProps<"form">, "children"> & {
  /** Texto do rótulo; fica acima da barra e sempre associado ao campo. */
  label: ReactNode
  htmlFor: string
  /** Botão de envio, exibido dentro da barra. */
  submit: ReactNode
  /** Dica ou erro abaixo da barra. */
  hint?: ReactNode
  /** Controles auxiliares abaixo da barra (filtros, modo). */
  extra?: ReactNode
  children: ReactNode
}

export function LookupForm({
  label,
  htmlFor,
  submit,
  hint,
  extra,
  className,
  children,
  ...props
}: LookupFormProps) {
  return (
    <form
      data-slot="lookup-form"
      className={cn("lookup-form", className)}
      {...props}
    >
      <Label htmlFor={htmlFor}>{label}</Label>
      <div className="lookup-bar">
        {children}
        {submit}
      </div>
      {hint}
      {extra}
    </form>
  )
}
