"use client";

import Link from "next/link";
import { GitBranch, Server, MessageCircle, Boxes, Bot, ArrowUpRight } from "lucide-react";
import { useIntegrations } from "@/hooks/use-integrations";
import { useOrchestratorStatus } from "@/hooks/use-orchestrator";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingSkeleton, panelClass, StatusIndicator } from "@/components/workspace/page-ui";

const LABELS = { CONNECTED: "Conectado", DISCONNECTED: "Desconectado", PROBLEM: "Atenção" };
const TONES = { CONNECTED: "text-status-running", DISCONNECTED: "text-muted", PROBLEM: "text-status-warning" };
const ICONS = { github: GitBranch, coolify: Boxes, whatsapp: MessageCircle, servers: Server };
const HREFS = { github: "#github", coolify: "/settings/infrastructure", whatsapp: "#whatsapp", servers: "/servers" };

export function IntegrationCards() {
  const query = useIntegrations();
  const claude = useOrchestratorStatus();

  if (query.isLoading) return <LoadingSkeleton count={4} />;

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
      {query.isError && <EmptyState error title="Falha ao consultar integrações"><Button size="sm" onClick={() => void query.refetch()}>Tentar novamente</Button></EmptyState>}
      {query.data?.map((card) => {
        const Icon = ICONS[card.key];
        return <article key={card.key} className={`${panelClass} flex flex-col gap-2 p-4`}>
          <div className="flex items-center gap-2"><Icon size={16} className="text-muted" /><h2 className="text-sm font-semibold">{card.name}</h2></div>
          <StatusIndicator label={LABELS[card.state]} tone={TONES[card.state]} />
          <p className="break-words text-xs text-muted">{card.detail}</p>
          {card.lastSyncAt && <p className="text-xs text-muted">Última sincronização em {new Date(card.lastSyncAt).toLocaleString("pt-BR")}</p>}
          <Link href={HREFS[card.key]} className="mt-auto flex items-center gap-1 pt-2 text-xs font-medium text-accent">Configurar <ArrowUpRight size={13} /></Link>
        </article>;
      })}
      <article className={`${panelClass} flex flex-col gap-2 p-4`}>
        <div className="flex items-center gap-2"><Bot size={16} className="text-muted" /><h2 className="text-sm font-semibold">Claude</h2></div>
        <StatusIndicator label={claude.data ? claude.data.authenticated ? "Conectado" : "Desconectado" : "Indisponível"} tone={claude.data?.authenticated ? "text-status-running" : "text-muted"} />
        <p className="text-xs text-muted">Execução de tarefas pelo Claude Agent SDK.</p>
        <Link href="/agents?view=commands" className="mt-auto flex items-center gap-1 pt-2 text-xs font-medium text-accent">Configurar <ArrowUpRight size={13} /></Link>
      </article>
    </div>
  );
}
