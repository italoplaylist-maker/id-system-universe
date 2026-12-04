import type { ReactNode } from "react";
import { CircleAlert, Inbox, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {children}
    </div>
  );
}

export function EmptyState({ title, description, error = false, children }: { title: string; description?: string; error?: boolean; children?: ReactNode }) {
  const Icon = error ? CircleAlert : Inbox;
  return (
    <div role={error ? "alert" : undefined} className="grid justify-items-center gap-2 rounded-lg border border-dashed border-border px-5 py-9 text-center">
      <Icon size={20} className={error ? "text-status-error" : "text-muted"} />
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="max-w-md text-sm text-muted">{description}</p>}
      {children}
    </div>
  );
}

export function LoadingSkeleton({ count = 3 }: { count?: number }) {
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Carregando">{Array.from({ length: count }, (_, index) => <div key={index} className="h-24 animate-pulse rounded-lg border border-border bg-surface" />)}</div>;
}

export function MetricCard({ label, value, icon: Icon, tone }: { label: string; value: ReactNode; icon: LucideIcon; tone?: string }) {
  return <article className="min-w-0 rounded-lg border border-border bg-surface p-3.5">
    <div className="flex items-center justify-between gap-2 text-xs text-muted"><span>{label}</span><Icon size={16} className={cn("shrink-0", tone)} /></div>
    <p className="mt-2 break-words text-xl font-semibold tabular-nums">{value ?? "—"}</p>
  </article>;
}

export function StatusIndicator({ label, tone = "text-muted" }: { label: string; tone?: string }) {
  return <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", tone)}><span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />{label}</span>;
}

export const selectClass = "h-9 max-w-full rounded-md border border-border bg-surface px-2.5 text-sm outline-none focus-visible:border-accent";
export const rowClass = "flex w-full min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 text-left text-sm last:border-b-0 hover:bg-surface-raised";
export const panelClass = "min-w-0 rounded-lg border border-border bg-surface";
