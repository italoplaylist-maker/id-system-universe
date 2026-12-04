"use client";

import { useEffect, useState } from "react";
import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Rocket, Search } from "lucide-react";
import { toast } from "sonner";
import { useRedeployApplication } from "@/hooks/use-applications";
import type { CurrentUser } from "@/hooks/use-session";
import { useUiStore } from "@/store/ui-store";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { apiFetch } from "@/lib/api-client";
import { canUser } from "@/server/auth/rbac";
import { normalizeSearch } from "@/lib/system-display";
import { navigationFor, notificationsPage } from "@/components/workspace/navigation";

interface Result { group: string; id: string; label: string; href?: string }
const itemClass = "flex min-w-0 cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm data-[selected=true]:bg-surface-raised";

export function CommandPalette({ user }: { user: CurrentUser }) {
  const router = useRouter();
  const { commandPaletteOpen: open, setCommandPaletteOpen: setOpen, selectApplication, requestTab } = useUiStore();
  const [input, setInput] = useState("");
  const [term, setTerm] = useState("");
  const [resource, setResource] = useState<Result | null>(null);
  const [confirm, setConfirm] = useState<Result | null>(null);
  const redeploy = useRedeployApplication();

  useEffect(() => {
    const timer = setTimeout(() => setTerm(input.trim()), 180);
    return () => clearTimeout(timer);
  }, [input]);

  const results = useQuery({
    queryKey: ["global-search", user.id, term],
    queryFn: ({ signal }) => apiFetch<{ items: Result[] }>(`/api/search?q=${encodeURIComponent(term)}`, { signal }),
    enabled: open && !resource && term.length >= 2,
    staleTime: 15_000,
  });

  const items = new Map<string, Result[]>();
  if (input.trim() === term) for (const item of results.data?.items ?? []) {
    const group = items.get(item.group) ?? [];
    group.push(item);
    items.set(item.group, group);
  }
  const destinations = [...navigationFor(user).flatMap((group) => group.items), notificationsPage];
  const matches = destinations.filter((item) => normalizeSearch(item.label).includes(normalizeSearch(input)));

  function close() {
    setOpen(false);
    setResource(null);
    setInput("");
  }

  function navigate(href: string) { close(); router.push(href); }

  return <>
    <Command.Dialog open={open} shouldFilter={false} onOpenChange={(value) => value ? setOpen(true) : close()} label="Busca global"
      overlayClassName="fixed inset-0 z-50 bg-overlay"
      contentClassName="fixed left-1/2 top-[12dvh] z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-lg border border-border bg-surface shadow-xl">
      <div className="flex items-center gap-3 border-b border-border px-4 text-muted">
        <Search size={17} />
        <Command.Input autoFocus aria-label="Buscar no Universe" placeholder={resource ? resource.label : "Buscar sistemas, recursos, clientes…"} value={input}
          onValueChange={(value) => { setResource(null); setInput(value); }} className="w-full bg-transparent py-3 text-sm text-foreground outline-none placeholder:text-muted" />
      </div>
      <Command.List className="max-h-[64dvh] overflow-y-auto p-2">
        {resource ? <Command.Group heading={resource.label} className="text-xs text-muted">
          <Command.Item className={itemClass} onSelect={() => { selectApplication(resource.id); close(); }}>Abrir recurso</Command.Item>
          {canUser(user, "application:logs") && <Command.Item className={itemClass} onSelect={() => { selectApplication(resource.id); requestTab("logs"); close(); }}>Abrir logs</Command.Item>}
          {canUser(user, "application:redeploy") && <Command.Item className={itemClass} onSelect={() => { setConfirm(resource); close(); }}><Rocket size={14} /> Implantar recurso</Command.Item>}
        </Command.Group> : <>
          {results.isError && <p role="alert" className="p-3 text-sm text-status-error">Falha na busca.</p>}
          {results.isFetching && <p role="status" className="p-3 text-xs text-muted">Buscando…</p>}
          {[...items].map(([group, members]) => <Command.Group key={group} heading={group} className="px-1 py-1 text-xs text-muted [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1">
            {members.map((item) => <Command.Item key={item.id} value={item.id} className={itemClass} onSelect={() => item.href ? navigate(item.href) : setResource(item)}><span className="truncate text-foreground">{item.label}</span></Command.Item>)}
          </Command.Group>)}
          {!!matches.length && <Command.Group heading="Páginas" className="px-1 py-1 text-xs text-muted [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1">
            {matches.map(({ href, label, icon: Icon }) => <Command.Item key={href} value={href} onSelect={() => navigate(href)} className={itemClass}><Icon size={15} />{label}</Command.Item>)}
          </Command.Group>}
          {canUser(user, "billing:manage") && normalizeSearch("Criar cobrança").includes(normalizeSearch(input)) && <Command.Item className={itemClass} onSelect={() => navigate("/billing?new=1")}>Criar cobrança</Command.Item>}
          <Command.Empty className="p-3 text-sm text-muted">{input.trim().length < 2 ? "Digite pelo menos dois caracteres." : "Nenhum resultado."}</Command.Empty>
        </>}
      </Command.List>
    </Command.Dialog>
    <ConfirmDialog open={!!confirm} onOpenChange={(value) => { if (!value) setConfirm(null); }} title={`Implantar ${confirm?.label ?? ""}?`} description="O Universe usará a branch atual do recurso." confirmLabel="Implantar" onConfirm={async () => {
      if (!confirm) return;
      await redeploy.mutateAsync({ id: confirm.id, force: false });
      toast.success("Implantação solicitada.");
    }} />
  </>;
}
