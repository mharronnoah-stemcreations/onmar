import * as React from "react";
import { Card } from "@/components/ui/card";

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center justify-center p-10 text-center">
      {icon ? (
        <div className="mb-3 rounded-full bg-[var(--bg-surface-muted)] p-3 text-[var(--text-secondary)]">
          {icon}
        </div>
      ) : null}
      <h3 className="text-base font-semibold text-[var(--text-primary)]">
        {title}
      </h3>
      <p className="mt-1 max-w-md text-sm text-[var(--text-secondary)]">
        {description}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </Card>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
            {label}
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            {value}
          </p>
          {hint ? (
            <p className="mt-1 text-xs text-[var(--text-secondary)]">{hint}</p>
          ) : null}
        </div>
        {icon ? (
          <div className="rounded-[var(--radius-md)] bg-[var(--bg-surface-muted)] p-2.5 text-[var(--brand-accent)]">
            {icon}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
