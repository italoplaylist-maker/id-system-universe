"use client";

import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { LayoutGrid, List, RefreshCw, Search, Star } from "lucide-react";
import { toast } from "sonner";
import { useProjects } from "@/hooks/use-projects";
import { useApplications, useRedeployApplication, useSyncAll } from "@/hooks/use-applications";
import { useSession } from "@/hooks/use-session";
import { useClients } from "@/hooks/use-billing";
import { useServers } from "@/hooks/use-servers";
import { canUser, hasGlobalProjectScope } from "@/server/auth/rbac";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ProjectCard, SystemLogo, type SystemMetrics } from "@/components/projects/project-card";
import { ProjectHealthBadge } from "@/components/ui/project-health-badge";
import { CreateProjectDialog } from "@/components/projects/create-project-dialog";
import { UnassignedResourcesPanel } from "@/components/projects/unassigned-resources-panel";
import { EmptyState, LoadingSkeleton, PageHeader, panelClass, selectClass } from "@/components/workspace/page-ui";
import { latestDeployment, normalizeSearch, systemUrl } from "@/lib/system-display";
import type { UniverseApplication } from "@/types/domain";

function storedFavorites(key: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch { return []; }
}

export default function ProjectsPage() {
  const { data: user } = useSession();
  if (!user) return <main className="workspace-page"><LoadingSkeleton /></main>;
  return <Systems key={user.id} user={user} />;
}

function Systems({ user }: { user: NonNullable<ReturnType<typeof useSession>["data"]> }) {
  const preferences = `universe-systems:${user.id}`;
  const [view, setView] = useState<"grid" | "table">(() => {
    try { return localStorage.getItem(`${preferences}:view`) === "table" ? "table" : "grid"; } catch { return "grid"; }
  });
  const [favorites, setFavorites] = useState(() => storedFavorites(preferences));
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [provider, setProvider] = useState("");
  const [server, setServer] = useState("");
  const [client, setClient] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("name");
  const [deployTarget, setDeployTarget] = useState<UniverseApplication | null>(null);
  const [deployOptions, setDeployOptions] = useState<UniverseApplication[]>([]);
  const projects = useProjects();
  const apps = useApplications();
  const servers = useServers(hasGlobalProjectScope(user.role));
  const clients = useClients(canUser(user, "billing:view"));
  const canManage = canUser(user, "project:write");
  const canDeploy = canUser(user, "application:redeploy");
  const canLogs = canUser(user, "application:logs");
  const sync = useSyncAll();
  const deploy = useRedeployApplication();
  const cache = useQueryClient();

  const resources = useMemo(() => {
    const groups = new Map<string, UniverseApplication[]>();
    for (const app of apps.data ?? []) {
      if (!app.projectId) continue;
      const group = groups.get(app.projectId) ?? [];
      group.push(app);
      groups.set(app.projectId, group);
    }
    return groups;
  }, [apps.data]);

  const { metrics, serverApps } = useMemo(() => {
    const metrics = new Map<string, SystemMetrics>();
    const serverApps = new Map<string, Set<string>>();
    const projectIds = new Map(apps.data?.map((app) => [app.id, app.projectId]));
    for (const server of servers.data ?? []) {
      const hosted = new Set<string>();
      for (const container of server.containers) {
        const projectId = container.applicationId && projectIds.get(container.applicationId);
        if (!projectId) continue;
        hosted.add(projectId);
        if (server.status !== "ONLINE") continue;
        const totals = metrics.get(projectId) ?? { cpu: 0, memory: 0 };
        totals.cpu += container.cpuPercent;
        totals.memory += container.memMb;
        metrics.set(projectId, totals);
      }
      serverApps.set(server.id, hosted);
    }
    return { metrics, serverApps };
  }, [apps.data, servers.data]);

  const providers = [...new Map(apps.data?.map((app) => [app.providerId, app.providerName]))].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  const categories = [...new Set(projects.data?.flatMap((project) => project.category ? [project.category] : []))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const matchingClient = clients.data?.find((item) => item.id === client);
  const term = normalizeSearch(query);
  const rows = (projects.data ?? []).flatMap((project) => {
    const items = resources.get(project.id) ?? [];
    if ((favoriteOnly && !favorites.includes(project.id)) || (status && project.health !== status)
      || (provider && !items.some((item) => item.providerId === provider)) || (client && !matchingClient?.projectIds.includes(project.id))
      || (server && !serverApps.get(server)?.has(project.id)) || (category && project.category !== category)) return [];
    if (term && !normalizeSearch([project.name, project.description, project.category, ...items.flatMap((item) => [item.fqdn, item.repository, item.name])].join(" ")).includes(term)) return [];
    return [{ project, items, date: latestDeployment(items), usage: metrics.get(project.id) }];
  }).sort((a, b) => {
    const byName = a.project.name.localeCompare(b.project.name, "pt-BR");
    if (sort === "deploy") return (b.date ?? "").localeCompare(a.date ?? "") || byName;
    if (sort === "cpu") return (b.usage?.cpu ?? -1) - (a.usage?.cpu ?? -1) || byName;
    if (sort === "memory") return (b.usage?.memory ?? -1) - (a.usage?.memory ?? -1) || byName;
    return byName;
  });

  function toggleFavorite(id: string) {
    const updated = favorites.includes(id) ? favorites.filter((item) => item !== id) : [...favorites, id];
    setFavorites(updated);
    try { localStorage.setItem(preferences, JSON.stringify(updated)); } catch {}
  }

  return (
    <main className="workspace-page">
      <PageHeader title="Sistemas" description="Gerencie os sistemas, recursos e implantações conectados ao Universe.">
        {canManage && <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={sync.isPending} onClick={() => sync.mutate(undefined, { onSuccess: () => toast.success("Sincronização concluída."), onError: (error) => toast.error(error.message) })}><RefreshCw size={14} className={sync.isPending ? "animate-spin" : undefined} /> Sincronizar</Button>
          <CreateProjectDialog />
        </div>}
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="relative min-w-48 flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-2.5 text-muted" />
          <Input className="h-9 pl-9" type="search" aria-label="Buscar sistemas" placeholder="Buscar sistemas…" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <Button className="h-9" size="sm" aria-pressed={favoriteOnly} onClick={() => setFavoriteOnly(!favoriteOnly)}><Star size={14} className={favoriteOnly ? "fill-current text-status-warning" : undefined} /> Favoritos</Button>
        <div className="flex rounded-md border border-border bg-surface p-0.5">
          {([{ id: "grid", icon: LayoutGrid, label: "Cards" }, { id: "table", icon: List, label: "Tabela" }] as const).map(({ id, icon: Icon, label }) => (
            <button key={id} aria-label={label} title={label} aria-pressed={view === id} className={`workspace-icon ${view === id ? "bg-surface-raised text-foreground" : ""}`} onClick={() => { setView(id); try { localStorage.setItem(`${preferences}:view`, id); } catch {} }}><Icon size={16} /></button>
          ))}
        </div>
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Filter label="Status" value={status} onChange={setStatus} options={[["HEALTHY", "Online"], ["OFFLINE", "Offline"], ["DEGRADED", "Atenção"], ["DEPLOYING", "Implantando"], ["UNKNOWN", "Indisponível"]]} />
        <Filter label="Instância Coolify" value={provider} onChange={setProvider} options={providers} />
        {!!servers.data?.length && <Filter label="Servidor" value={server} onChange={setServer} options={servers.data.map((item) => [item.id, item.name])} />}
        {!!clients.data?.length && <Filter label="Cliente" value={client} onChange={setClient} options={clients.data.map((item) => [item.id, item.name])} />}
        {!!categories.length && <Filter label="Categoria" value={category} onChange={setCategory} options={categories.map((item) => [item, item])} />}
        <select className={`${selectClass} sm:ml-auto`} aria-label="Ordenar sistemas" value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="name">Nome</option><option value="deploy">Última implantação</option>
          {metrics.size > 0 && <><option value="cpu">Consumo de CPU</option><option value="memory">Consumo de RAM</option></>}
        </select>
      </div>
      {(projects.isLoading || apps.isLoading) && <LoadingSkeleton count={6} />}
      {(projects.isError || apps.isError) && <EmptyState error title="Falha ao carregar sistemas"><Button size="sm" onClick={() => { void projects.refetch(); void apps.refetch(); }}>Tentar novamente</Button></EmptyState>}
      {projects.data && apps.data && !rows.length && <EmptyState title={projects.data.length ? "Nenhum sistema encontrado" : "Nenhum sistema cadastrado"} description={projects.data.length ? "Altere a busca ou os filtros." : "Sistemas sincronizados do Coolify e cadastrados manualmente aparecem aqui."} />}
      {view === "grid" && <div className="grid gap-3 min-[600px]:grid-cols-2 min-[1080px]:grid-cols-3 min-[1500px]:grid-cols-4">
        {rows.map(({ project, items, usage }) => {
          const deployable = items.filter((item) => item.resourceType === "APPLICATION" && !item.pendingOperation);
          return <ProjectCard key={project.id} project={project} resources={items} metrics={usage} favorite={favorites.includes(project.id)} onFavorite={() => toggleFavorite(project.id)}
            canLogs={canLogs} onDeploy={canDeploy && deployable.length ? () => { setDeployOptions(deployable); setDeployTarget(deployable[0]); } : undefined} />;
        })}
      </div>}
      {view === "table" && rows.length > 0 && <div className={panelClass}>
        <table className="w-full table-fixed text-left text-sm">
          <thead className="border-b border-border text-xs text-muted"><tr><th className="w-[55%] px-3 py-3 sm:w-auto">Sistema</th><th className="px-2 py-3">Status</th><th className="hidden px-2 sm:table-cell">Recursos</th><th className="hidden px-2 lg:table-cell">Última implantação</th><th className="w-10"><span className="sr-only">Favorito</span></th></tr></thead>
          <tbody>{rows.map(({ project, items, date }) => <tr key={project.id} className="border-b border-border last:border-0 hover:bg-surface-raised">
            <td className="px-3 py-2"><Link href={`/projects/${project.id}`} className="flex items-center gap-2 hover:text-accent"><SystemLogo project={project} /><span className="min-w-0 break-words">{project.name}<span className="block truncate text-xs text-muted">{items.map((item) => systemUrl(item.fqdn)?.host).find(Boolean)}</span></span></Link></td>
            <td className="px-2"><ProjectHealthBadge health={project.health} /></td><td className="hidden px-2 sm:table-cell">{project.resourceCount}</td><td className="hidden px-2 lg:table-cell">{date ? new Date(date).toLocaleDateString("pt-BR") : "—"}</td>
            <td><button className="workspace-icon" aria-label="Favorito" aria-pressed={favorites.includes(project.id)} onClick={() => toggleFavorite(project.id)}><Star size={15} className={favorites.includes(project.id) ? "fill-current text-status-warning" : undefined} /></button></td>
          </tr>)}</tbody>
        </table>
      </div>}
      {canManage && <div className="mt-6"><UnassignedResourcesPanel /></div>}
      <ConfirmDialog open={!!deployTarget} onOpenChange={(open) => { if (!open) setDeployTarget(null); }} title={`Implantar ${deployTarget?.name ?? ""}?`} description="O Universe solicitará uma implantação da branch configurada." confirmLabel="Implantar"
        onConfirm={async () => {
          if (!deployTarget) return;
          await deploy.mutateAsync({ id: deployTarget.id, force: false });
          await cache.invalidateQueries({ queryKey: ["operations"] });
          toast.success("Implantação solicitada.");
        }}>
        {deployTarget && deployOptions.length > 1 && <label className="mb-4 flex items-center gap-2 text-xs">Recurso <select className={selectClass} value={deployTarget.id} onChange={(event) => setDeployTarget(deployOptions.find((option) => option.id === event.target.value) ?? deployTarget)}>{deployOptions.map((option) => <option value={option.id} key={option.id}>{option.name}</option>)}</select></label>}
      </ConfirmDialog>
    </main>
  );
}

function Filter({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: [string, string][] }) {
  return <select aria-label={label} className={selectClass} value={value} onChange={(event) => onChange(event.target.value)}><option value="">{label}</option>{options.map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select>;
}
