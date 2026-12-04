"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useOperations, type DeploymentRow } from "@/hooks/use-operations";
import { useApplications, useRedeployApplication } from "@/hooks/use-applications";
import { useSession } from "@/hooks/use-session";
import { canUser } from "@/server/auth/rbac";
import { useUiStore } from "@/store/ui-store";
import { DeploymentLog } from "@/components/deployments/deployment-list";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deploymentLabels } from "@/lib/operation-labels";
import { normalizeSearch } from "@/lib/system-display";
import { EmptyState, LoadingSkeleton, PageHeader, StatusIndicator, panelClass, rowClass, selectClass } from "./page-ui";
import { toast } from "sonner";

export function DeploymentsPage() {
  const params = useSearchParams();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const link = params.get("run") ?? "";
  const [selection, setSelection] = useState<{ link: string; id: string | null } | null>(null);
  const open = selection?.link === link ? selection.id : link;
  const query = useOperations({ status, page, project: params.get("project") ?? "", run: link });
  const runs = query.data?.selected && !query.data.runs.some((run) => run.id === query.data.selected?.id) && open === link
    ? [query.data.selected, ...query.data.runs] : query.data?.runs;
  return (
    <main className="workspace-page">
      <PageHeader title="Implantações" description="Acompanhe a fila, o histórico e os logs dos deploys." />
      <div className="mb-4 flex flex-wrap gap-2">
        {[["", "Todas"], ["RUNNING", "Em andamento"], ["QUEUED", "Na fila"], ["SUCCESS", "Concluídas"], ["FAILED", "Falharam"]].map(([key, label]) => <Button key={key} size="sm" variant={status === key ? "primary" : "secondary"} aria-pressed={status === key} onClick={() => { setPage(1); setStatus(key); }}>{label}</Button>)}
      </div>
      {query.isLoading && <LoadingSkeleton />}
      {query.isError && <EmptyState error title="Falha ao carregar implantações"><Button size="sm" onClick={() => void query.refetch()}>Tentar novamente</Button></EmptyState>}
      {link && query.isSuccess && !query.isPlaceholderData && !query.data.selected && <p role="alert" className="mb-4 text-sm text-status-error">Implantação indisponível.</p>}
    {runs?.length === 0 && <EmptyState title="Nenhuma implantação encontrada" />}
      {!!runs?.length && <div className={panelClass}>
        {runs.map((run) => <div key={run.id} className="border-b border-border last:border-b-0">
          <button className={rowClass} aria-expanded={open === run.id} onClick={() => setSelection({ link, id: open === run.id ? null : run.id })}>
            <span className="min-w-0 break-words"><span className="block font-medium">{run.application.project?.name ?? run.application.name}</span><span className="text-xs text-muted">{run.application.name} · {run.application.provider.name}</span></span>
            <span className="min-w-0 text-xs text-muted">{run.branch ?? "—"} {run.commitSha?.slice(0, 7)} · {new Date(run.createdAt).toLocaleString("pt-BR")}</span>
            <StatusIndicator label={deploymentLabels[run.status] ?? run.status} tone={run.status === "FAILED" ? "text-status-error" : run.status === "SUCCESS" ? "text-status-running" : "text-status-deploying"} />
          </button>
          {open === run.id && <DeploymentDetails run={run} />}
        </div>)}
      </div>}
      {(page > 1 || query.data?.hasMore) && <div className="mt-4 flex items-center justify-end gap-3"><Button size="sm" disabled={page === 1 || query.isPlaceholderData} onClick={() => setPage(page - 1)}>Anterior</Button><span className="text-xs text-muted">Página {page}</span><Button size="sm" disabled={!query.data?.hasMore || query.isPlaceholderData} onClick={() => setPage(page + 1)}>Próxima</Button></div>}
    </main>
  );
}

function DeploymentDetails({ run }: { run: DeploymentRow }) {
  const { data: user } = useSession();
  const [confirm, setConfirm] = useState(false);
  const deploy = useRedeployApplication();
  const elapsed = run.startedAt && run.finishedAt ? Math.max(0, Math.round((Date.parse(run.finishedAt) - Date.parse(run.startedAt)) / 1000)) : null;
  const logs = run.coolifyDeploymentId && user && canUser(user, "application:logs") && run.status !== "SUPERSEDED";

  return (
    <div className="space-y-3 bg-background p-4 text-sm">
      {run.commitMessage && <p className="break-words font-medium">{run.commitMessage}</p>}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div><dt className="text-xs text-muted">Origem</dt><dd>{run.triggerSource === "MANUAL" ? "Manual" : "GitHub"}</dd></div>
        <div><dt className="text-xs text-muted">Autor</dt><dd className="break-words">{run.commitAuthor ?? "—"}</dd></div>
        <div><dt className="text-xs text-muted">Duração</dt><dd>{elapsed !== null ? `${Math.floor(elapsed / 60)} min ${elapsed % 60} s` : "—"}</dd></div>
        <div><dt className="text-xs text-muted">Commit confirmado</dt><dd className="break-words">{run.deployedCommitSha?.slice(0, 12) ?? "—"}</dd></div>
      </dl>
      <ol className="flex flex-wrap gap-3 text-xs text-muted">
        <li>Solicitada {new Date(run.createdAt).toLocaleString("pt-BR")}</li>
        {run.startedAt && <li>Iniciada {new Date(run.startedAt).toLocaleString("pt-BR")}</li>}
        {run.finishedAt && <li>Finalizada {new Date(run.finishedAt).toLocaleString("pt-BR")}</li>}
      </ol>
      {run.error && <p className="break-words text-status-error">{run.error}</p>}
      {logs && <DeploymentLog applicationId={run.applicationId} deployment={{ id: run.id, externalId: run.coolifyDeploymentId!, status: run.status as "RUNNING" | "QUEUED" | "SUCCESS" | "FAILED" | "CANCELLED", commit: run.commitSha, commitMessage: run.commitMessage, startedAt: run.startedAt, finishedAt: run.finishedAt, hasLogs: true }} />}
      {user && canUser(user, "application:redeploy") && run.status === "FAILED" && <Button size="sm" onClick={() => setConfirm(true)}>Implantar branch atual</Button>}
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Solicitar nova implantação?" description="O Universe usará a branch atual do recurso." confirmLabel="Implantar" onConfirm={async () => {
        await deploy.mutateAsync({ id: run.applicationId, force: false });
        toast.success("Implantação solicitada.");
      }} />
    </div>
  );
}

export function IncidentsPage() {
  const query = useOperations();
  const select = useUiStore((s) => s.selectApplication);
  const tab = useUiStore((s) => s.requestTab);
  return <main className="workspace-page">
    <PageHeader title="Incidentes" description="Acompanhe falhas registradas nas implantações." />
    {query.isLoading && <LoadingSkeleton />}
    {query.isError && <EmptyState error title="Falha ao carregar incidentes"><Button size="sm" onClick={() => void query.refetch()}>Tentar novamente</Button></EmptyState>}
    {query.data?.incidents.length === 0 && <EmptyState title="Nenhum incidente registrado" />}
    {!!query.data?.incidents.length && <div className={panelClass}>{query.data.incidents.map((incident) => <article key={incident.id} className={rowClass}>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{incident.application.project ? <Link className="hover:text-accent" href={`/projects/${incident.application.project.id}`}>{incident.application.project.name}</Link> : incident.application.name}</p>
        <p className="break-words text-xs text-muted">{incident.summary ?? incident.application.name} · {incident.attempts} tentativa(s) · {new Date(incident.createdAt).toLocaleDateString("pt-BR")}</p>
      </div>
      <StatusIndicator label={incident.status === "RESOLVED" ? "Resolvido" : incident.status === "ESCALATED" ? "Escalado" : "Aberto"} tone={incident.status === "RESOLVED" ? "text-status-running" : "text-status-warning"} />
      <Button size="sm" onClick={() => { select(incident.applicationId); tab("deployments"); }}>Ver implantações</Button>
    </article>)}</div>}
  </main>;
}

export function LogsPage() {
  const query = useApplications();
  const [term, setTerm] = useState("");
  const [project, setProject] = useState(useSearchParams().get("project") ?? "");
  const select = useUiStore((s) => s.selectApplication);
  const tab = useUiStore((s) => s.requestTab);
  const projects = new Map(query.data?.flatMap((item) => item.projectId && item.projectName ? [[item.projectId, item.projectName] as const] : []));
  const items = query.data?.filter((item) => (!project || item.projectId === project) && normalizeSearch(`${item.name} ${item.projectName ?? ""}`).includes(normalizeSearch(term)));
  return <main className="workspace-page">
    <PageHeader title="Logs" description="Selecione um recurso para consultar sua saída e acompanhar novas linhas." />
    <div className="mb-4 flex flex-wrap gap-2"><Input className="max-w-sm" aria-label="Buscar recursos" placeholder="Buscar recursos…" value={term} onChange={(event) => setTerm(event.target.value)} /><select aria-label="Sistema" className={selectClass} value={project} onChange={(event) => setProject(event.target.value)}><option value="">Todos os sistemas</option>{[...projects].map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></div>
    {query.isLoading && <LoadingSkeleton />}
    {query.isError && <EmptyState error title="Falha ao carregar recursos"><Button size="sm" onClick={() => void query.refetch()}>Tentar novamente</Button></EmptyState>}
    {items?.length === 0 && <EmptyState title="Nenhum recurso encontrado" />}
    {!!items?.length && <div className={panelClass}>{items.map((item) => <button key={item.id} className={rowClass} onClick={() => { select(item.id); tab("logs"); }}>
      <span className="min-w-0 break-words">{item.name} <span className="text-xs text-muted">{item.projectName ?? item.providerName}</span></span><StatusBadge status={item.status} />
    </button>)}</div>}
  </main>;
}
