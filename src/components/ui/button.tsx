import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

// Ink stamp buttons: flat, 52 px, 12 px corners. A tap squeezes the button, then ink
// spreads from the finger (`.ink-stamp` in src/app/globals.css, started by
// src/components/ink-stamp.tsx). `--ink` is the ink, `--ink-text` the text on it.
// default: the main action, solid, one per screen. outline: the second ones. gray: a small one
// for a way elsewhere, such as "See all". ghost: quiet, text only, to skip or cancel.
// destructive: deleting.
// Windows high contrast drops every fill, so there the solid button gets an edge instead.
const buttonVariants = cva(
  "ink-stamp group/button inline-flex h-13 shrink-0 items-center justify-center gap-2 rounded-lg border border-transparent bg-clip-padding px-4 text-base font-semibold whitespace-nowrap transition-[scale,background-color,border-color] outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 active:not-disabled:scale-97 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default:
          "border-0 forced-colors:border bg-primary text-primary-foreground [--ink-text:var(--primary-foreground)] [--ink:var(--primary-pressed)] hover:bg-[color-mix(in_oklch,var(--primary-pressed)_40%,var(--primary))] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        outline:
          "border-[1.5px] border-input bg-card text-foreground [--ink-text:var(--foreground)] [--ink:var(--muted)] hover:bg-muted aria-expanded:bg-muted",
        gray:
          "h-12 gap-1 bg-muted px-3 text-sm text-foreground [--ink-text:var(--foreground)] [--ink:var(--border)] hover:bg-[color-mix(in_oklch,var(--foreground)_8%,var(--muted))]",
        ghost:
          "text-foreground [--ink-text:var(--foreground)] [--ink:var(--muted)] hover:bg-muted aria-expanded:bg-muted",
        destructive:
          "bg-destructive/10 text-destructive [--ink-text:var(--destructive)] [--ink:color-mix(in_oklch,var(--destructive)_20%,var(--card))] hover:bg-destructive/20 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30 dark:focus-visible:ring-destructive/40",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

// For a button whose words can be longer than a phone is wide.
const WRAPPING = "h-auto min-h-13 max-w-full py-2 text-center whitespace-normal wrap-anywhere"

function Button({
  className,
  variant = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants, WRAPPING }
