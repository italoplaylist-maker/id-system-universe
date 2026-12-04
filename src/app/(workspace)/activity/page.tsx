"use client";

import { EmptyState, LoadingSkeleton, PageHeader } from "@/components/workspace/page-ui";
import { useActivity } from "@/hooks/use-activity";
import { Card } from "@/components/ui/card";

const STATUS_COLORS: Record<string, string> = {
  SUCCESS: "text-status-running",
  FAILED: "text-status-error",
  RUNNING: "text-status-deploying",
  REQUESTED: "text-muted",
};

export default function ActivityPage() {
  const { data, isLoading, isError } = useActivity(100);

  return (
    <main className="workspace-page">
      <PageHeader title="Auditoria" description="Consulte os eventos e ações registrados no Universe." />
      {isLoading && <LoadingSkeleton />}
      {isError && <EmptyState error title="Falha ao carregar a auditoria" />}
      <div className="grid gap-4 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Eventos recentes</h2>
          <Card className="divide-y divide-border">
            {data?.universeEvents.map((event) => (
              <div key={event.id} className="px-4 py-3 text-sm">
                <p>{event.message}</p>
                <p className="mt-0.5 text-xs text-muted">{new Date(event.createdAt).toLocaleString("pt-BR")}</p>
              </div>
            ))}
            {!isLoading && data?.universeEvents.length === 0 && <p className="p-4 text-sm text-muted">Nenhum evento registrado.</p>}
          </Card>
        </section>

        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Registro de auditoria</h2>
          <Card className="divide-y divide-border">
            {data?.auditEvents.map((event) => (
              <div key={event.id} className="px-4 py-3 text-sm">
                <div className="flex items-center justify-between">
                  <p className="font-medium">{event.action.replaceAll("_", " ")}</p>
                  <span className={`text-xs ${STATUS_COLORS[event.status] ?? "text-muted"}`}>{event.status}</span>
                </div>
                <p className="mt-0.5 text-xs text-muted">
                  {event.user?.email ?? "Sistema"}
                  {event.project ? ` · ${event.project.name}` : ""}
                  {event.application ? ` / ${event.application.name}` : ""}
                  {event.provider ? ` · ${event.provider.name}` : ""}
                </p>
                <p className="text-[11px] text-muted/70">{new Date(event.createdAt).toLocaleString("pt-BR")}</p>
              </div>
            ))}
            {!isLoading && data?.auditEvents.length === 0 && <p className="p-4 text-sm text-muted">Nenhuma ação registrada.</p>}
          </Card>
        </section>
      </div>
    </main>
  );
}
