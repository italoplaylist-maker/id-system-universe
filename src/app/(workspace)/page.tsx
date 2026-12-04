"use client";

import Link from "next/link";
import { Activity, ArrowUpRight, Bot, CircleAlert, Layers3, Power, Rocket, Server, Wallet } from "lucide-react";
import { useProjects } from "@/hooks/use-projects";
import { useApplications } from "@/hooks/use-applications";
import { useServers } from "@/hooks/use-servers";
import { useRoomAgents } from "@/hooks/use-orchestrator";
import { useActivity } from "@/hooks/use-activity";
import { useBillingSummary } from "@/hooks/use-billing";
import { useSession } from "@/hooks/use-session";
import { useOperations } from "@/hooks/use-operations";
import { canUser, hasGlobalProjectScope } from "@/server/auth/rbac";
import { formatBRL } from "@/lib/money";
import { ProjectHealthBadge } from "@/components/ui/project-health-badge";
import { EmptyState, LoadingSkeleton, MetricCard, PageHeader, panelClass, rowClass } from "@/components/workspace/page-ui";
import { deploymentLabels } from "@/lib/operation-labels";

export default function Dashboard() {
  const { data: user } = useSession();
  const global = !!user && hasGlobalProjectScope(user.role);
  const financial = !!user && canUser(user, "billing:view");
  const projects = useProjects();
  const apps = useApplications();
  const operations = useOperations();
  const activity = useActivity(12);
  const servers = useServers(global);
  const agents = useRoomAgents(global);
  const billing = useBillingSummary({}, financial);
  const failures = [projects, apps, operations, activity, ...(global ? [servers, agents] : []), ...(financial ? [billing] : [])].filter((query) => query.isError);

  return (
    <main className="workspace-page space-y-6">
      <PageHeader title="Dashboard" description="Acompanhe a saúde dos sistemas e as operações da ID System." />
      {failures.length > 0 && <EmptyState error title="Alguns indicadores estão indisponíveis"><button className="text-sm underline" onClick={() => failures.forEach((query) => void query.refetch())}>Tentar novamente</button></EmptyState>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 2xl:grid-cols-7">
        <MetricCard label="Sistemas" value={projects.data?.length} icon={Layers3} />
        <MetricCard label="Recursos em execução" value={apps.data?.filter((a) => a.status === "RUNNING").length} icon={Activity} tone="text-status-running" />
        <MetricCard label="Recursos offline" value={apps.data?.filter((a) => a.status === "STOPPED" || a.status === "ERROR").length} icon={Power} />
        <MetricCard label="Deploys ativos" value={operations.data?.activeCount} icon={Rocket} tone="text-status-deploying" />
        <MetricCard label="Incidentes abertos" value={operations.data?.openIncidents} icon={CircleAlert} tone="text-status-error" />
        {global && <><MetricCard label="Servidores" value={servers.data?.length} icon={Server} /><MetricCard label="Agentes em atividade" value={agents.data?.filter((a) => a.currentTask).length} icon={Bot} /></>}
      </div>
      {financial && <div className="grid gap-3 sm:grid-cols-3">
        <MetricCard label="A receber" value={billing.data && formatBRL(billing.data.toReceiveCents)} icon={Wallet} />
        <MetricCard label="Cobranças vencidas" value={billing.data && formatBRL(billing.data.overdueCents)} icon={Wallet} tone="text-status-error" />
        <MetricCard label="Recebido no mês" value={billing.data && formatBRL(billing.data.receivedCents)} icon={Wallet} tone="text-status-running" />
      </div>}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className={panelClass}>
          <SectionTitle title="Sistemas recentes" href="/projects" />
          {projects.isLoading && <div className="p-4"><LoadingSkeleton count={2} /></div>}
          {projects.data?.length === 0 && <p className="p-4 text-sm text-muted">Nenhum sistema disponível.</p>}
          {[...(projects.data ?? [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5).map((project) =>
            <Link href={`/projects/${project.id}`} key={project.id} className={rowClass}>
              <span className="min-w-0 break-words font-medium">{project.name} <span className="ml-1 text-xs font-normal text-muted">{project.resourceCount} {project.resourceCount === 1 ? "recurso" : "recursos"}</span></span>
              <ProjectHealthBadge health={project.health} />
            </Link>,
          )}
        </section>
        <section className={panelClass}>
          <SectionTitle title="Implantações recentes" href="/deployments" />
          {operations.data?.runs.length === 0 && <p className="p-4 text-sm text-muted">Nenhuma implantação registrada.</p>}
          {operations.data?.runs.slice(0, 5).map((run) =>
            <Link href={`/deployments?run=${run.id}`} key={run.id} className={rowClass}>
              <span className="min-w-0 break-words font-medium">{run.application.project?.name ?? run.application.name}</span>
              <span className="text-xs text-muted">{deploymentLabels[run.status] ?? run.status}</span>
            </Link>,
          )}
        </section>
        {global && <section className={panelClass}>
          <SectionTitle title="Infraestrutura" href="/servers" />
          {servers.data?.length === 0 && <p className="p-4 text-sm text-muted">Nenhum servidor cadastrado.</p>}
          {servers.data?.slice(0, 4).map((server) => <Link href={`/monitoring?server=${server.id}`} key={server.id} className={rowClass}>
            <span>{server.name}</span><span className="text-xs text-muted">{server.latest ? `CPU ${Math.round(server.latest.cpuPercent)}% · RAM ${Math.round(server.latest.mem.percent)}%` : "Métricas indisponíveis"}</span>
          </Link>)}
        </section>}
        {global && <section className={panelClass}>
          <SectionTitle title="Atividade dos agentes" href="/agents" />
          {agents.data?.length === 0 && <p className="p-4 text-sm text-muted">Nenhum agente cadastrado.</p>}
          {agents.data?.slice(0, 4).map((agent) => <Link href={`/agents?agent=${agent.id}&view=commands`} key={agent.id} className={rowClass}>
            <span>{agent.name}</span><span className="max-w-full truncate text-xs text-muted">{agent.activity ?? agent.specialty ?? "Sem atividade recente"}</span>
          </Link>)}
        </section>}
        <section className={panelClass}>
          <SectionTitle title="Eventos recentes" href="/activity" />
          {activity.data?.universeEvents.length === 0 && <p className="p-4 text-sm text-muted">Nenhum evento registrado.</p>}
          {activity.data?.universeEvents.slice(0, 4).map((event) => <div className={rowClass} key={event.id}><span className="break-words">{event.message}</span><time className="text-xs text-muted">{new Date(event.createdAt).toLocaleString("pt-BR")}</time></div>)}
        </section>
        <section className={panelClass}>
          <SectionTitle title="Alertas importantes" href="/incidents" />
          {operations.data?.openIncidents === 0 && <p className="p-4 text-sm text-muted">Nenhum incidente de implantação aberto.</p>}
          {operations.data?.incidents.filter((incident) => incident.status !== "RESOLVED").slice(0, 4).map((incident) => <Link href="/incidents" key={incident.id} className={rowClass}><span>{incident.application.project?.name ?? incident.application.name}</span><span className="text-xs text-status-warning">{incident.status === "ESCALATED" ? "Requer atenção" : "Em acompanhamento"}</span></Link>)}
        </section>
      </div>
    </main>
  );
}

function SectionTitle({ title, href }: { title: string; href: string }) {
  return <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3"><h2 className="text-sm font-semibold">{title}</h2><Link href={href} aria-label={`Abrir ${title.toLowerCase()}`} className="workspace-icon"><ArrowUpRight size={15} /></Link></div>;
}
