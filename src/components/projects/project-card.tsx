"use client";

import Link from "next/link";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { ArrowUpRight, Boxes, Ellipsis, FileText, GitBranch, Rocket, Star } from "lucide-react";
import { ProjectHealthBadge } from "@/components/ui/project-health-badge";
import { useUiStore } from "@/store/ui-store";
import { latestDeployment, systemUrl } from "@/lib/system-display";
import { panelClass } from "@/components/workspace/page-ui";
import type { UniverseApplication, UniverseProject } from "@/types/domain";

export interface SystemMetrics {
  cpu: number;
  memory: number;
}

export function SystemLogo({ project }: { project: UniverseProject }) {
  const icon = project.icon?.trim();
  return <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-lg border border-border bg-surface-raised text-sm font-semibold">{icon || project.name.slice(0, 2).toUpperCase()}</span>;
}

export function ProjectCard({ project, resources = [], metrics, favorite, onFavorite, onDeploy, canLogs = true }: {
  project: UniverseProject;
  resources?: UniverseApplication[];
  metrics?: SystemMetrics;
  favorite?: boolean;
  onFavorite?: () => void;
  onDeploy?: () => void;
  canLogs?: boolean;
}) {
  const selectApplication = useUiStore((s) => s.selectApplication);
  const requestTab = useUiStore((s) => s.requestTab);
  const primary = resources.find((resource) => systemUrl(resource.fqdn)) ?? resources[0];
  const url = systemUrl(primary?.fqdn);
  const providers = [...new Set(resources.map((resource) => resource.providerName))].join(", ");
  const linked = resources.find((resource) => resource.autoDeploy !== null && resource.autoDeploy !== undefined);
  const deployDate = latestDeployment(resources);
  const repository = linked?.repository ?? primary?.repository;

  return (
    <article className={`${panelClass} flex h-full flex-col transition-colors hover:border-muted/50`}>
      <div className="flex items-start gap-3 p-4">
        <SystemLogo project={project} />
        <div className="min-w-0 flex-1">
          <Link href={`/projects/${project.id}`} className="block break-words text-sm font-semibold hover:text-accent">{project.name}</Link>
          <p className="mt-0.5 truncate text-xs text-muted" title={url?.host}>{url?.host ?? project.category ?? "Domínio indisponível"}</p>
        </div>
        {onFavorite && <button className="workspace-icon -mr-1 -mt-1" aria-label={favorite ? "Remover dos favoritos" : "Adicionar aos favoritos"} aria-pressed={favorite} onClick={onFavorite}><Star size={15} className={favorite ? "fill-current text-status-warning" : undefined} /></button>}
      </div>
      <div className="flex flex-1 flex-col gap-2.5 px-4 pb-4">
        <div className="flex flex-wrap items-center gap-2"><ProjectHealthBadge health={project.health} />{!project.enabled && <span className="text-xs text-muted">Desativado</span>}</div>
        {project.description && <p className="line-clamp-2 text-xs leading-relaxed text-muted">{project.description}</p>}
        <div className="flex flex-wrap items-center gap-2 text-xs"><Boxes size={14} className="text-muted" /><span>{project.resourceCount} {project.resourceCount === 1 ? "recurso" : "recursos"}</span><span className="min-w-0 truncate text-muted" title={providers}>{providers || (project.providerCount ? `${project.providerCount} provedores` : "Sem provedor")}</span></div>
        {metrics && <p className="text-xs text-muted">CPU {metrics.cpu.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% · RAM {Math.round(metrics.memory)} MB</p>}
        {deployDate && <p className="text-xs text-muted">Última implantação em {new Date(deployDate).toLocaleDateString("pt-BR")}</p>}
        {repository && <p className="flex min-w-0 items-center gap-2 text-xs text-muted" title={repository}><GitBranch size={14} className="shrink-0" /><span className="truncate">{repository}</span></p>}
        {linked && <p className="text-xs text-muted">Auto Deploy {resources.some((resource) => resource.autoDeploy) ? "ativo" : "desligado"}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-1 border-t border-border px-3 py-2 text-xs font-medium">
        {url ? <a href={url.href} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 rounded-md px-2 py-1.5 hover:bg-surface-raised">Abrir <ArrowUpRight size={13} /></a> : <Link href={`/projects/${project.id}`} className="rounded-md px-2 py-1.5 hover:bg-surface-raised">Detalhes</Link>}
        {onDeploy && <button className="flex items-center gap-1.5 rounded-md px-2 py-1.5 hover:bg-surface-raised" onClick={onDeploy}><Rocket size={13} /> Implantar</button>}
        <Menu.Root>
          <Menu.Trigger className="workspace-icon ml-auto" aria-label={`Opções de ${project.name}`}><Ellipsis size={17} /></Menu.Trigger>
          <Menu.Portal>
            <Menu.Content align="end" sideOffset={4} className="z-40 min-w-40 rounded-md border border-border bg-surface p-1 shadow-lg">
              <Menu.Item asChild><Link href={`/projects/${project.id}`} className="block rounded px-3 py-2 outline-none data-highlighted:bg-surface-raised">Ver sistema</Link></Menu.Item>
              {primary && canLogs && <Menu.Item onSelect={() => { selectApplication(primary.id); requestTab("logs"); }} className="flex items-center gap-2 rounded px-3 py-2 outline-none data-highlighted:bg-surface-raised"><FileText size={14} /> Ver logs</Menu.Item>}
            </Menu.Content>
          </Menu.Portal>
        </Menu.Root>
      </div>
    </article>
  );
}
