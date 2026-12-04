"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowUpRight, Pencil, Rocket, Trash2 } from "lucide-react";
import { useProjectDetail, useUpdateProject, useDeleteProject } from "@/hooks/use-projects";
import { useActivity } from "@/hooks/use-activity";
import { useUiStore } from "@/store/ui-store";
import { EmptyState, LoadingSkeleton, MetricCard, PageHeader, panelClass, rowClass } from "@/components/workspace/page-ui";
import { SystemLogo } from "@/components/projects/project-card";
import { latestDeployment, systemUrl } from "@/lib/system-display";
import { useServers } from "@/hooks/use-servers";
import { useClients } from "@/hooks/use-billing";
import { hasGlobalProjectScope } from "@/server/auth/rbac";
import { Boxes, Cpu, MemoryStick, Server } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { ProjectHealthBadge } from "@/components/ui/project-health-badge";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ApiClientError } from "@/lib/api-client";
import { useSession } from "@/hooks/use-session";
import { useBillingSummary, useCharges } from "@/hooks/use-billing";
import { useDeploymentRuns, useResourceRepository } from "@/hooks/use-github-repos";
import { canUser } from "@/server/auth/rbac";
import { formatBRL } from "@/lib/money";
import { ChargesTable } from "@/components/billing/charges-table";
import { ChargeDrawer } from "@/components/billing/charge-drawer";
import { ChargeFormDialog } from "@/components/billing/charge-form-dialog";
import { cn } from "@/lib/cn";

type Tab = "overview" | "resources" | "github" | "metrics" | "billing" | "activity" | "settings";

const TAB_LABEL: Record<Tab, string> = { overview: "Visão geral", resources: "Recursos", github: "GitHub", metrics: "Métricas", billing: "Cliente e cobranças", activity: "Atividade", settings: "Configurações" };

function EditProjectDialog({ project }: { project: { id: string; name: string; description: string | null; category: string | null; icon: string | null } }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description ?? "");
  const [category, setCategory] = useState(project.category ?? "");
  const [icon, setIcon] = useState(project.icon ?? "");
  const updateProject = useUpdateProject();

  async function handleSave() {
    try {
      await updateProject.mutateAsync({ id: project.id, name, description: description || null, category: category.trim() || null, icon: icon.trim() || null });
      toast.success("Sistema atualizado.");
      setOpen(false);
    } catch (error) {
      toast.error(error instanceof ApiClientError ? error.message : "Não foi possível atualizar o sistema.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Pencil className="h-3.5 w-3.5" /> Editar sistema
        </Button>
      </DialogTrigger>
      <DialogContent title="Editar sistema">
        <div className="space-y-3">
          <Input aria-label="Nome" value={name} onChange={(e) => setName(e.target.value)} />
          <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descrição" aria-label="Descrição" />
          <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Categoria" aria-label="Categoria" maxLength={60} />
          <Input value={icon} onChange={(e) => setIcon(e.target.value)} placeholder="Iniciais ou símbolo" aria-label="Identificação visual" maxLength={4} />
          <Button variant="primary" className="w-full" onClick={handleSave} disabled={updateProject.isPending}>
            Salvar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ProjectGitHubRow({ resource }: { resource: { id: string; name: string; resourceType: string } }) {
  const selectApplication = useUiStore((s) => s.selectApplication);
  const requestTab = useUiStore((s) => s.requestTab);
  const deployable = resource.resourceType === "APPLICATION";
  const { data: repository } = useResourceRepository(deployable ? resource.id : null);
  const { data: runs } = useDeploymentRuns(deployable ? resource.id : null);
  const production = runs?.production;

  return (
    <button
      onClick={() => {
        selectApplication(resource.id);
        requestTab("github");
      }}
      disabled={!deployable}
      className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left text-sm hover:bg-surface-raised disabled:cursor-default disabled:opacity-60"
    >
      <div className="min-w-0">
        <p className="font-medium">{resource.name}</p>
        <p className="truncate text-xs text-muted">
          {!deployable ? "Sem deploy via Git" : repository ? `${repository.repositoryFullName} · ${repository.branch} · Auto Deploy ${repository.autoDeploy ? "ativo" : "desligado"}` : "Sem repositório vinculado"}
        </p>
      </div>
      <p className="shrink-0 text-xs text-muted">{production?.commitSha ? <>Em produção: <span className="font-mono">{production.commitSha.slice(0, 7)}</span></> : ""}</p>
    </button>
  );
}

function ProjectBilling({ projectId, canManage }: { projectId: string; canManage: boolean }) {
  const { data: summary } = useBillingSummary({ projectId });
  const { data: clients } = useClients();
  const linked = clients?.filter((client) => client.projectIds.includes(projectId));
  const { data: charges } = useCharges({ projectId });
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">
          {summary ? `A receber ${formatBRL(summary.toReceiveCents)} · Vencido ${formatBRL(summary.overdueCents)}` : "Carregando…"}
        </p>
        {canManage && <ChargeFormDialog defaultProjectId={projectId} />}
      </div>
      {!!linked?.length && <div className="flex flex-wrap gap-2">{linked.map((client) => <Link key={client.id} href={`/clients/${client.id}`} className="rounded-md border border-border px-3 py-2 text-sm hover:text-accent">{client.tradeName ?? client.name}</Link>)}</div>}
      <ChargesTable items={charges?.items ?? []} onOpen={setOpen} emptyText="Nenhuma cobrança vinculada a este projeto." />
      <ChargeDrawer chargeId={open} onClose={() => setOpen(null)} />
    </div>
  );
}

export default function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("overview");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const query = useProjectDetail(id);
  const project = query.data;
  const { data: activity } = useActivity(12, id);
  const deleteProject = useDeleteProject();
  const selectApplication = useUiStore((s) => s.selectApplication);
  const requestTab = useUiStore((s) => s.requestTab);
  const { data: user } = useSession();
  const canSeeBilling = !!user && canUser(user, "billing:view");
  const canManageBilling = !!user && canUser(user, "billing:manage");
  const canManage = !!user && canUser(user, "project:write");
  const canLogs = !!user && canUser(user, "application:logs");
  const canDeploy = !!user && canUser(user, "application:redeploy");
  const canMetrics = !!user && hasGlobalProjectScope(user.role);
  const tabs: Tab[] = ["overview", "resources", "github", ...(canMetrics ? ["metrics" as const] : []), "activity", ...(canSeeBilling ? ["billing" as const] : []), ...(canManage ? ["settings" as const] : [])];

  if (query.isLoading) return <main className="workspace-page"><LoadingSkeleton /></main>;
  if (!project) return <main className="workspace-page"><EmptyState error title="Sistema indisponível" description={query.error?.message}><Button size="sm" onClick={() => void query.refetch()}>Tentar novamente</Button></EmptyState></main>;

  const primary = project.resources.find((resource) => systemUrl(resource.fqdn)) ?? project.resources[0];
  const url = systemUrl(primary?.fqdn);
  const providers = [...new Set(project.resources.map((resource) => resource.providerName))];
  const deployable = project.resources.find((resource) => resource.resourceType === "APPLICATION");
  const date = latestDeployment(project.resources);

  return (
    <main className="workspace-page">
      <Link href="/projects" className="mb-3 inline-block text-xs font-medium text-muted hover:text-foreground">← Sistemas</Link>
      <div className="flex items-start gap-3">
        <SystemLogo project={project} />
        <div className="min-w-0 flex-1">
          <PageHeader title={project.name} description={project.description ?? undefined}>
            <div className="flex flex-wrap gap-2">
              {url && <a href={url.href} target="_blank" rel="noreferrer" className="flex items-center gap-1 rounded-md border border-border px-3 py-2 text-xs hover:text-accent">Abrir sistema <ArrowUpRight size={14} /></a>}
              {canDeploy && deployable && <Button variant="primary" size="sm" onClick={() => { selectApplication(deployable.id); requestTab("overview"); }}><Rocket size={14} /> Implantar</Button>}
            </div>
          </PageHeader>
        </div>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-muted">
        <ProjectHealthBadge health={project.health} />
        {url && <span className="break-all">{url.hostname}</span>}
        {providers.map((name) => <span key={name} className="rounded-md border border-border px-2 py-1">{name}</span>)}
        {project.category && <span>{project.category}</span>}
      </div>
      <nav aria-label="Seções do sistema" className="mb-5 flex flex-wrap gap-1 border-b border-border">
        {tabs.map((t) => <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t}
          className={cn("border-b-2 px-3 py-2 text-sm", tab === t ? "border-accent text-foreground" : "border-transparent text-muted hover:text-foreground")}>{TAB_LABEL[t]}</button>)}
        <Link href={`/deployments?project=${id}`} className="px-3 py-2 text-sm text-muted hover:text-foreground">Implantações</Link>
        {canLogs && <Link href={`/logs?project=${id}`} className="px-3 py-2 text-sm text-muted hover:text-foreground">Logs</Link>}
      </nav>
        {tab === "overview" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <MetricCard label="Recursos" value={project.resourceCount} icon={Boxes} />
              <MetricCard label="Em execução" value={project.resources.filter((r) => r.status === "RUNNING").length} icon={Cpu} />
              <MetricCard label="Provedores" value={project.providerCount} icon={Server} />
              <MetricCard label="Última implantação" value={date ? new Date(date).toLocaleDateString("pt-BR") : "—"} icon={Rocket} />
            </div>
            {deployable && <ProductionCommit id={deployable.id} />}
            {!!activity?.universeEvents.length && <section className={panelClass}>
              <h2 className="border-b border-border px-4 py-3 text-sm font-semibold">Eventos recentes</h2>
              {activity.universeEvents.slice(0, 4).map((event) => <div key={event.id} className={rowClass}><span>{event.message}</span><time className="text-xs text-muted">{new Date(event.createdAt).toLocaleString("pt-BR")}</time></div>)}
            </section>}
          </div>
        )}

        {tab === "metrics" && canMetrics && <ProjectMetrics ids={project.resources.map((resource) => resource.id)} />}
        {tab === "settings" && canManage && <section className={`${panelClass} flex flex-wrap gap-3 p-4`}>
          <EditProjectDialog project={project} />
          <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)}><Trash2 size={14} /> Excluir sistema</Button>
        </section>}

        {tab === "resources" && (
          <Card className="divide-y divide-border">
            {project.resources.map((resource) => (
              <button
                key={resource.id}
                onClick={() => selectApplication(resource.id)}
                className="flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-surface-raised"
              >
                <div>
                  <p className="font-medium">{resource.name}</p>
                  <p className="text-xs text-muted">{resource.providerName} · {resource.resourceType === "APPLICATION" ? "Aplicação" : resource.resourceType === "DATABASE" ? "Banco de dados" : "Serviço"}{resource.lastDeployedAt ? ` · ${new Date(resource.lastDeployedAt).toLocaleDateString("pt-BR")}` : ""}</p>
                </div>
                <StatusBadge status={resource.status} />
              </button>
            ))}
            {project.resources.length === 0 && <p className="p-4 text-sm text-muted">Nenhum recurso vinculado.</p>}
          </Card>
        )}

        {tab === "github" && (
          <Card className="divide-y divide-border">
            {project.resources.map((resource) => (
              <ProjectGitHubRow key={resource.id} resource={resource} />
            ))}
            {project.resources.length === 0 && <p className="p-4 text-sm text-muted">Nenhum recurso neste sistema.</p>}
          </Card>
        )}

        {tab === "billing" && canSeeBilling && <ProjectBilling projectId={project.id} canManage={canManageBilling} />}

        {tab === "activity" && (
          <Card className="divide-y divide-border">
            {activity?.universeEvents.map((event) => (
              <div key={event.id} className="px-4 py-3 text-sm">
                <p>{event.message}</p>
                <p className="mt-0.5 text-xs text-muted">{new Date(event.createdAt).toLocaleString()}</p>
              </div>
            ))}
            {activity?.universeEvents.length === 0 && <CardContent className="text-sm text-muted">Nenhum evento registrado.</CardContent>}
          </Card>
        )}

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Excluir ${project.name}?`}
        description="Os recursos serão desvinculados e poderão ser associados a outro sistema."
        confirmLabel="Excluir sistema"
        requireTypedConfirmation={project.name}
        danger
        onConfirm={async () => {
          await deleteProject.mutateAsync(project.id);
          toast.success(`${project.name} excluído.`);
          router.push("/projects");
        }}
      />
    </main>
  );
}


function ProductionCommit({ id }: { id: string }) {
  const { data } = useDeploymentRuns(id);
  const current = data?.production;
  const last = data?.runs[0];
  if (!current && !last) return null;
  return <div className={`${panelClass} flex flex-wrap gap-4 p-4 text-sm`}>
    {current?.commitSha && <p>Versão em produção <code className="ml-1 text-xs text-muted">{current.commitSha.slice(0, 12)}</code></p>}
    {last?.commitSha && <p>Último commit registrado <code className="ml-1 text-xs text-muted">{last.commitSha.slice(0, 12)}</code></p>}
  </div>;
}

function ProjectMetrics({ ids }: { ids: string[] }) {
  const query = useServers();
  if (query.isLoading) return <LoadingSkeleton />;
  if (query.isError) return <EmptyState error title="Falha ao carregar métricas"><Button size="sm" onClick={() => void query.refetch()}>Tentar novamente</Button></EmptyState>;
  const items = query.data?.flatMap((server) => server.status === "ONLINE" ? server.containers.filter((container) => container.applicationId && ids.includes(container.applicationId)).map((container) => ({ server, container })) : []) ?? [];
  if (!items.length) return <EmptyState title="Métricas indisponíveis" description="Nenhum contêiner monitorado está vinculado a este sistema." />;
  return <div className="space-y-4">
    <div className="grid grid-cols-2 gap-3">
      <MetricCard icon={Cpu} label="CPU dos contêineres" value={`${items.reduce((sum, item) => sum + item.container.cpuPercent, 0).toFixed(1)}%`} />
      <MetricCard icon={MemoryStick} label="RAM dos contêineres" value={`${Math.round(items.reduce((sum, item) => sum + item.container.memMb, 0))} MB`} />
    </div>
    <div className={panelClass}>{items.map(({ server, container }) => <Link href={`/monitoring?server=${server.id}`} className={rowClass} key={`${server.id}:${container.name}`}>
      <span className="break-all">{container.appName ?? container.name}</span><span className="text-xs text-muted">{server.name} · CPU {container.cpuPercent.toFixed(1)}% · RAM {Math.round(container.memMb)} MB</span>
    </Link>)}</div>
  </div>;
}
