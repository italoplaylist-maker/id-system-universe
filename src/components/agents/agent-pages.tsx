"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Bot, Terminal } from "lucide-react";
import { useRoomAgents, useOrchestratorTasks } from "@/hooks/use-orchestrator";
import { useAgentSessions } from "@/hooks/use-agents";
import { useProjects } from "@/hooks/use-projects";
import { useSession } from "@/hooks/use-session";
import { canUser, hasGlobalProjectScope } from "@/server/auth/rbac";
import { agentLabels } from "@/lib/operation-labels";
import { agentTitle } from "@/lib/agent-title";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingSkeleton, PageHeader, StatusIndicator, panelClass, rowClass, selectClass } from "@/components/workspace/page-ui";

const CommandCenter = dynamic(() => import("./command-center").then((m) => m.CommandCenter), { loading: () => <LoadingSkeleton /> });
const TaskDetail = dynamic(() => import("./command-center").then((m) => m.TaskDetail), { loading: () => <LoadingSkeleton /> });
const CltAgentPanel = dynamic(() => import("./team/clt-agent-panel").then((m) => m.CltAgentPanel), { loading: () => <LoadingSkeleton /> });
const CommercialPanel = dynamic(() => import("./team/commercial-panel").then((m) => m.CommercialPanel), { loading: () => <LoadingSkeleton /> });
const TimelinePanel = dynamic(() => import("./timeline-panel").then((m) => m.TimelinePanel), { loading: () => <LoadingSkeleton /> });
const FeedsDialog = dynamic(() => import("./feed-dialogs").then((m) => m.FeedsDialog));

export function AgentPages({ page }: { page: "agents" | "tasks" | "sessions" }) {
  const { data: user, isLoading } = useSession();
  if (isLoading) return <main className="workspace-page"><LoadingSkeleton /></main>;
  if (!user || !hasGlobalProjectScope(user.role) || !canUser(user, "provider:read")) return <main className="workspace-page"><EmptyState error title="Acesso restrito" /></main>;
  const canWrite = canUser(user, "provider:write");
  if (page === "tasks") return <Tasks canWrite={canWrite} />;
  if (page === "sessions") return <Sessions canWrite={canWrite} />;
  return <Agents canWrite={canWrite} />;
}

function Agents({ canWrite }: { canWrite: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const query = useRoomAgents();
  const projects = useProjects();
  const agentId = params.get("agent");
  const view = params.get("view");
  const selected = query.data?.find((agent) => agent.id === agentId);
  const go = (view: string, id?: string) => router.push(`/agents?view=${view}${id ? "&agent=" + encodeURIComponent(id) : ""}`);
  const close = () => router.push("/agents");

  return <main className="workspace-page">
    <PageHeader title="Agentes" description="Gerencie agentes Claude, equipes e execuções.">
      <div className="flex flex-wrap gap-2">
        {query.data?.some((agent) => agent.team === "COMERCIAL") && <Button size="sm" onClick={() => go("commercial")}>Comercial</Button>}
        <Button size="sm" variant="primary" onClick={() => go("commands")}><Terminal size={14} /> Central de comandos</Button>
      </div>
    </PageHeader>
    {view === "commands" ? <div className="relative h-[calc(100dvh-12rem)] min-h-[30rem] overflow-hidden rounded-lg border border-border">
      <CommandCenter initialAgentId={agentId} onClose={close} canWrite={canWrite} />
    </div> : view === "commercial" ? <div className="relative h-[calc(100dvh-12rem)] min-h-[30rem] overflow-hidden rounded-lg border border-border">
      <CommercialPanel canWrite={canWrite} onClose={close} onSelectAgent={(id) => go("team", id)} onOpenCenter={() => go("commands")} />
    </div> : view === "team" && selected ? <div className="relative h-[calc(100dvh-12rem)] min-h-[30rem] overflow-hidden rounded-lg border border-border">
      <CltAgentPanel agentId={selected.id} canWrite={canWrite} onClose={close} onSelectAgent={(id) => go("team", id)} onOpenCenter={() => go("commands", selected.id)} />
    </div> : <>
      {query.isLoading && <LoadingSkeleton />}
      {query.isError && <EmptyState error title="Falha ao carregar agentes"><Button size="sm" onClick={() => void query.refetch()}>Tentar novamente</Button></EmptyState>}
      {query.data?.length === 0 && <EmptyState title="Nenhum agente cadastrado" description="Abra a central de comandos para gerenciar agentes e equipes." />}
      <div className="grid gap-3 min-[640px]:grid-cols-2 xl:grid-cols-3">
        {query.data?.map((agent) => <article key={agent.id} className={`${panelClass} space-y-3 p-4`}>
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-md border border-border bg-surface-raised text-muted"><Bot size={19} /></span>
            <div className="min-w-0 flex-1"><h2 className="break-words text-sm font-semibold">{agent.name}</h2><p className="break-words text-xs text-muted">{agent.specialty ?? agent.roleTitle ?? "Claude"} · {agent.model ?? "Modelo padrão"}</p></div>
          </div>
          <StatusIndicator label={agentLabels[agent.state] ?? agent.state} tone={agent.state === "ERROR" ? "text-status-error" : agent.state === "WAITING" ? "text-status-warning" : agent.state === "PAUSED" ? "text-muted" : "text-status-running"} />
          <p className="text-xs text-muted">{projects.data?.find((project) => project.id === agent.projectId)?.name ?? "Sem sistema vinculado"} · {agent.hasSession ? "Sessão disponível" : "Sem sessão"}</p>
          {agent.currentTask && <p className="line-clamp-2 text-sm">{agent.currentTask.prompt}</p>}
          {agent.lastFinishedAt && <p className="text-xs text-muted">Última execução em {new Date(agent.lastFinishedAt).toLocaleString("pt-BR")}</p>}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => go("commands", agent.id)}>Abrir agente</Button>
            {agent.team && <Button size="sm" variant="ghost" onClick={() => go("team", agent.id)}>Painel da equipe</Button>}
          </div>
        </article>)}
      </div>
    </>}
  </main>;
}

function Tasks({ canWrite }: { canWrite: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [scope, setScope] = useState<"active" | "history">("active");
  const [agent, setAgent] = useState("");
  const agents = useRoomAgents();
  const projects = useProjects();
  const query = useOrchestratorTasks(scope, agent || null);
  const task = params.get("task");
  return <main className="workspace-page">
    <PageHeader title="Tarefas" description="Acompanhe a fila de execução e o histórico dos agentes.">
      {canWrite && <Link href="/agents?view=commands" className="rounded-md bg-accent px-3 py-2 text-xs font-medium text-on-accent">Nova tarefa</Link>}
    </PageHeader>
    {task ? <div className={`${panelClass} p-4`}><TaskDetail key={task} taskId={task} canWrite={canWrite} onBack={() => router.push("/tasks")} /></div> : <>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button size="sm" variant={scope === "active" ? "primary" : "secondary"} onClick={() => setScope("active")}>Ativas</Button>
        <Button size="sm" variant={scope === "history" ? "primary" : "secondary"} onClick={() => setScope("history")}>Histórico</Button>
        <select aria-label="Filtrar por agente" className={selectClass} value={agent} onChange={(event) => setAgent(event.target.value)}><option value="">Todos os agentes</option>{agents.data?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      </div>
      {query.isLoading && <LoadingSkeleton />}
      {query.isError && <EmptyState error title="Falha ao carregar tarefas"><Button size="sm" onClick={() => void query.refetch()}>Tentar novamente</Button></EmptyState>}
      {query.data?.length === 0 && <EmptyState title="Nenhuma tarefa neste período" />}
      {!!query.data?.length && <div className={panelClass}>{query.data.map((item) => <Link key={item.id} href={`/tasks?task=${item.id}`} className={rowClass}>
        <span className="min-w-0 flex-1"><span className="block truncate font-medium">{item.prompt}</span><span className="text-xs text-muted">{item.agentName} · {projects.data?.find((project) => project.id === item.projectId)?.name ?? "Sem sistema"} · Prioridade {item.priority > 0 ? "alta" : item.priority < 0 ? "baixa" : "normal"} · {new Date(item.createdAt).toLocaleString("pt-BR")}{item.startedAt && item.finishedAt ? ` · ${Math.round((Date.parse(item.finishedAt) - Date.parse(item.startedAt)) / 1000)} s` : ""}</span></span>
        <StatusIndicator label={agentLabels[item.status] ?? item.status} />
      </Link>)}</div>}
    </>}
  </main>;
}

function Sessions({ canWrite }: { canWrite: boolean }) {
  const query = useAgentSessions();
  const [session, setSession] = useState<string | null>(null);
  return <main className="workspace-page">
    <PageHeader title="Sessões" description="Acompanhe as sessões observadas do Claude Code.">{canWrite && <FeedsDialog />}</PageHeader>
    {query.isLoading && <LoadingSkeleton />}
    {query.isError && <EmptyState error title="Falha ao carregar sessões"><Button size="sm" onClick={() => void query.refetch()}>Tentar novamente</Button></EmptyState>}
    {query.data?.length === 0 && <EmptyState title="Nenhuma sessão observada" description="As sessões conectadas aparecem aqui quando enviam eventos." />}
    {!!query.data?.length && <div className={panelClass}>{query.data.map((item) => <button key={item.id} onClick={() => setSession(item.id)} className={rowClass}>
      <span className="min-w-0 break-words"><span className="block font-medium">{agentTitle(item)}</span><span className="text-xs text-muted">{item.repo ?? item.feedName} · {new Date(item.lastEventAt).toLocaleString("pt-BR")}</span></span>
      <StatusIndicator label={agentLabels[item.state] ?? item.state} />
    </button>)}</div>}
    {session && <div className="relative mt-4 h-[min(42rem,75dvh)] overflow-hidden rounded-lg border border-border"><TimelinePanel sessionId={session} onClose={() => setSession(null)} canSend={canWrite} /></div>}
  </main>;
}
