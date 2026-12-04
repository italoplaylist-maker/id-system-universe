"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, Server } from "lucide-react";
import { useSession } from "@/hooks/use-session";
import { useServers, type ServerOverview } from "@/hooks/use-servers";
import { canUser, hasGlobalProjectScope } from "@/server/auth/rbac";
import { formatMb, formatUptime } from "@/lib/format-metrics";
import { ServerDetail, StatusPill } from "./server-detail";
import { AddServerDialog, DeleteServerButton, RotateTokenButton } from "./server-dialogs";
import { EmptyState, LoadingSkeleton, PageHeader, panelClass, selectClass } from "@/components/workspace/page-ui";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";

export function ServersPage({ monitoring = false }: { monitoring?: boolean }) {
  const { data: user, isLoading } = useSession();
  const canView = !!user && canUser(user, "provider:read") && hasGlobalProjectScope(user.role);
  const canManage = !!user && canUser(user, "provider:write") && canView;
  const query = useServers(canView);
  const params = useSearchParams();
  const router = useRouter();
  const current = query.data?.find((server) => server.id === params.get("server")) ?? query.data?.[0];

  return <main className="workspace-page">
    <PageHeader title={monitoring ? "Monitoramento" : "Servidores"} description={monitoring ? "Consulte as métricas e o histórico dos servidores monitorados." : "Acompanhe a capacidade e disponibilidade da infraestrutura."}>
      {canManage && !monitoring && <AddServerDialog />}
    </PageHeader>
    {!isLoading && !canView && <EmptyState error title="Você não tem acesso aos servidores" />}
    {(isLoading || (canView && query.isLoading)) && <LoadingSkeleton />}
    {query.isError && <EmptyState error title="Falha ao carregar servidores"><Button size="sm" onClick={() => void query.refetch()}>Tentar novamente</Button></EmptyState>}
    {query.data?.length === 0 && <EmptyState title="Nenhum servidor monitorado" description="Cadastre um servidor e instale o coletor para acompanhar suas métricas." />}
    {!monitoring && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{query.data?.map((server) => <ServerCard key={server.id} server={server} />)}</div>}
    {monitoring && current && <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select value={current.id} aria-label="Servidor monitorado" className={selectClass} onChange={(event) => router.replace(`/monitoring?server=${event.target.value}`)}>
            {query.data?.map((server) => <option key={server.id} value={server.id}>{server.name}</option>)}
          </select>
          <StatusPill status={current.status} />
        </div>
        {canManage && <div className="flex flex-wrap gap-2"><RotateTokenButton serverId={current.id} /><DeleteServerButton serverId={current.id} name={current.name} onDeleted={() => router.replace("/monitoring")} /></div>}
      </div>
      <ServerDetail key={current.id} server={current} />
    </>}
  </main>;
}

function ServerCard({ server }: { server: ServerOverview }) {
  const latest = server.latest;
  const hosted = [...new Set(server.containers.flatMap((container) => container.appName ? [container.appName] : []))];
  return <article className={`${panelClass} flex flex-col gap-3 p-4`}>
    <div className="flex flex-wrap items-center gap-2"><Server size={17} className="text-muted" /><h2 className="min-w-0 flex-1 break-words text-sm font-semibold">{server.name}</h2><StatusPill status={server.status} /></div>
    {server.hostname && <p className="truncate text-xs text-muted" title={server.hostname}>{server.hostname}</p>}
    {latest && server.status === "ONLINE" ? <>
      <Usage label="CPU" value={latest.cpuPercent} detail={`${latest.cpuPercent.toFixed(1)}%`} />
      <Usage label="RAM" value={latest.mem.percent} detail={`${formatMb(latest.mem.usedMb)} / ${formatMb(latest.mem.totalMb)}`} />
      <Usage label="Disco" value={latest.disk.percent} detail={`${formatMb(latest.disk.usedMb)} / ${formatMb(latest.disk.totalMb)}`} />
      <p className="text-xs text-muted">{formatUptime(latest.uptimeSec)} em execução · {latest.containersRunning}/{latest.containersTotal} contêineres</p>
      {!!hosted.length && <p className="truncate text-xs text-muted" title={hosted.join(", ")}>{hosted.join(", ")}</p>}
    </> : <p className="text-sm text-muted">Métricas indisponíveis</p>}
    <Link href={`/monitoring?server=${server.id}`} className="mt-auto inline-flex items-center gap-1 text-xs font-medium text-accent">Ver monitoramento <ArrowUpRight size={13} /></Link>
  </article>;
}

function Usage({ label, value, detail }: { label: string; value: number; detail: string }) {
  return <div><div className="flex justify-between gap-2 text-xs"><span>{label}</span><span className="text-muted">{detail}</span></div><progress aria-label={label} max={100} value={Math.max(0, Math.min(100, value))} className="mt-1 h-1.5 w-full accent-accent" /></div>;
}
