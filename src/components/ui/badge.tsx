import type { HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-sm px-1.5 py-0.5 text-micro font-medium tracking-wide uppercase",
  {
    variants: {
      variant: {
        muted: "bg-elevated text-muted",
        accent: "bg-accent/15 text-accent",
        bull: "bg-bull/15 text-bull",
        bear: "bg-bear/15 text-bear",
        warn: "bg-warn/15 text-warn",
      },
    },
    defaultVariants: { variant: "muted" },
  },
);

export function Badge({
  className,
  variant,
  ...props
}: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
