import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { toneOf, type Tone } from "@/lib/status";

const badgeVariants = cva("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", {
  variants: {
    tone: {
      neutral: "bg-muted text-muted-foreground",
      info: "bg-blue/12 text-blue",
      success: "bg-accent/14 text-emerald-700 dark:text-accent",
      warning: "bg-warning/18 text-amber-800 dark:text-warning",
      danger: "bg-destructive/12 text-destructive",
    } satisfies Record<Tone, string>,
  },
  defaultVariants: { tone: "neutral" },
});

export const Badge = ({ className, tone, ...p }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) => (
  <span className={cn(badgeVariants({ tone }), className)} {...p} />
);

/** Badge driven by the shared trip/request status vocabulary. */
export const StatusBadge = ({ kind, status }: { kind: "trip" | "request"; status: string }) => {
  const { label, tone } = toneOf(kind, status);
  return (
    <Badge tone={tone}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {label}
    </Badge>
  );
};
