import { cn } from "@/lib/utils";

export const LogoMark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={cn("size-9", className)} role="img" aria-label="BusSaathi logo">
    <rect width="64" height="64" rx="16" className="fill-navy dark:fill-blue/20" />
    <rect x="14" y="16" width="36" height="28" rx="7" fill="#2563EB" />
    <rect x="19" y="21" width="26" height="10" rx="3" fill="#F8FAFC" />
    <circle cx="23" cy="49" r="4" fill="#F8FAFC" />
    <circle cx="41" cy="49" r="4" fill="#F8FAFC" />
    <circle cx="47" cy="17" r="7" fill="#10B981" className="stroke-navy dark:stroke-surface" strokeWidth="3" />
  </svg>
);

export const Logo = ({ className, showTagline = false }: { className?: string; showTagline?: boolean }) => (
  <span className={cn("inline-flex items-center gap-2.5", className)}>
    <LogoMark />
    <span className="flex flex-col leading-none">
      <span className="font-display text-lg font-bold tracking-tight">BusSaathi</span>
      {showTagline && <span className="mt-1 text-xs text-muted-foreground">Your Bus, Your Time, Your Companion.</span>}
    </span>
  </span>
);
