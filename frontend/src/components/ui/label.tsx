import * as React from "react";
import * as LabelPrimitive from "@radix-ui/react-label";
import { cn } from "@/lib/utils";

export const Label = React.forwardRef<
  React.ElementRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root>
>(({ className, ...props }, ref) => (
  <LabelPrimitive.Root ref={ref} className={cn("text-sm font-semibold leading-none", className)} {...props} />
));
Label.displayName = "Label";

/** Accessible field wrapper: label, control, hint and error wired together. */
export const Field = ({
  id, label, hint, error, children,
}: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) => (
  <div className="grid gap-1.5">
    <Label htmlFor={id}>{label}</Label>
    {children}
    {error ? (
      <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{error}</p>
    ) : hint ? (
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">{hint}</p>
    ) : null}
  </div>
);
