"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { useSession } from "@/hooks/use-session";
import { NotificationsDialog } from "@/components/notifications/notifications-dialog";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingSkeleton, PageHeader, panelClass, rowClass } from "@/components/workspace/page-ui";

interface NotificationRow {
  id: string;
  title: string;
  message: string;
  href: string;
  at: string;
}

export default function NotificationsPage() {
  const { data: user } = useSession();
  return <main className="workspace-page">
    <PageHeader title="Notificações" description="Consulte os avisos recentes e configure os canais de entrega."><NotificationsDialog variant="pill" /></PageHeader>
    {user ? <History key={user.id} userId={user.id} /> : <LoadingSkeleton />}
  </main>;
}

function History({ userId }: { userId: string }) {
  const key = `universe-notifications:${userId}`;
  const [read, setRead] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem(key) ?? "[]") as string[]; } catch { return []; }
  });
  const [unreadOnly, setUnreadOnly] = useState(false);
  const query = useQuery({
    queryKey: ["notification-history", userId],
    queryFn: () => apiFetch<{ items: NotificationRow[] }>("/api/notifications/history"),
    refetchInterval: 20_000,
  });
  const items = query.data?.items.filter((event) => !unreadOnly || !read.includes(event.id));

  function mark(id: string) {
    const updated = [id, ...read.filter((item) => item !== id)].slice(0, 300);
    setRead(updated);
    try { localStorage.setItem(key, JSON.stringify(updated)); } catch {}
  }

  return <>
    <div className="mb-4"><Button size="sm" aria-pressed={unreadOnly} onClick={() => setUnreadOnly(!unreadOnly)}>{unreadOnly ? "Mostrar todos" : "Apenas não lidas"}</Button></div>
    {query.isLoading && <LoadingSkeleton />}
    {query.isError && <EmptyState error title="Falha ao carregar notificações"><Button size="sm" onClick={() => void query.refetch()}>Tentar novamente</Button></EmptyState>}
    {items?.length === 0 && <EmptyState title="Nenhuma notificação disponível" />}
    {!!items?.length && <div className={panelClass}>{items.map((event) => <div key={event.id} className={rowClass}>
      <Link href={event.href} onClick={() => mark(event.id)} className="min-w-0 flex-1 break-words hover:text-accent">
        <span className={read.includes(event.id) ? "text-muted" : "font-medium"}>{event.title}</span>{event.message && <span className="block text-xs text-muted">{event.message}</span>}<time className="block text-xs text-muted">{new Date(event.at).toLocaleString("pt-BR")}</time>
      </Link>
      {!read.includes(event.id) && <Button size="sm" variant="ghost" onClick={() => mark(event.id)}>Marcar como lida</Button>}
    </div>)}</div>}
  </>;
}
