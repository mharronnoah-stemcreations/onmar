import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "neutral" | "accent" | "success" | "warning" | "danger" | "info";
}

export function Badge({
  className,
  variant = "neutral",
  ...props
}: BadgeProps) {
  const styles: Record<NonNullable<BadgeProps["variant"]>, string> = {
    neutral:
      "bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-[var(--border-default)]",
    accent:
      "bg-[var(--brand-accent-soft)] text-[var(--brand-accent)] border-transparent",
    success:
      "bg-[var(--status-success-bg)] text-[var(--status-success)] border-transparent",
    warning:
      "bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-transparent",
    danger:
      "bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-transparent",
    info:
      "bg-[var(--status-info-bg)] text-[var(--status-info)] border-transparent",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        styles[variant],
        className,
      )}
      {...props}
    />
  );
}
