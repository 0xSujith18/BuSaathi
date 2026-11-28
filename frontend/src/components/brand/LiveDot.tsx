import { cn } from "@/lib/utils";

/** Pulsing live-signal dot. Pulse is the only ambient motion in the product. */
export const LiveDot = ({ active = true, className }: { active?: boolean; className?: string }) => (
  <span className={cn("relative inline-flex size-2.5", className)} role="img" aria-label={active ? "Live" : "Offline"}>
    {active && <span className="absolute inset-0 animate-live-ping rounded-full bg-accent" />}
    <span className={cn("relative size-2.5 rounded-full", active ? "bg-accent" : "bg-muted-foreground/50")} />
  </span>
);
