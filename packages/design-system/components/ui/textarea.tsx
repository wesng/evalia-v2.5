import * as React from "react"

import { cn } from "@repo/design-system/lib/utils"

interface TextareaProps extends React.ComponentProps<"textarea"> {
  variant?: 'default' | 'compact'
}

function Textarea({ className, variant = 'default', ...props }: TextareaProps) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:bg-input/30 flex field-sizing-content w-full rounded-md border bg-transparent shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50",
        variant === 'compact' 
          ? "min-h-[40px] px-3 py-2 text-sm"
          : "min-h-16 px-3 py-2 text-base md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
export type { TextareaProps }
