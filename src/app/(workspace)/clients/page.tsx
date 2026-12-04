"use client";

import { useState } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useSession } from "@/hooks/use-session";
import { useClients } from "@/hooks/use-billing";
import { useProjects } from "@/hooks/use-projects";
import { canUser } from "@/server/auth/rbac";
import { formatPhoneBR } from "@/lib/phone";
import { EmptyState, LoadingSkeleton, PageHeader } from "@/components/workspace/page-ui";
import { normalizeSearch } from "@/lib/system-display";
import { ClientFormDialog } from "@/components/billing/client-form-dialog";

export default function ClientsPage() {
  const { data: user, isLoading: sessionLoading } = useSession();
  const canView = user ? canUser(user, "billing:view") : false;
  const canManage = user ? canUser(user, "billing:manage") : false;
  const { data: clients, isLoading, isError } = useClients(canView);
  const { data: projects } = useProjects();
  const [q, setQ] = useState("");
  const names = new Map((projects ?? []).map((p) => [p.id, p.name]));
  const filtered = clients?.filter((c) => normalizeSearch(`${c.name} ${c.tradeName ?? ""} ${c.document ?? ""} ${c.email ?? ""}`).includes(normalizeSearch(q)));

  if (!sessionLoading && !canView) {
    return (
      <div className="min-h-screen bg-background p-6">
        <Link href="/" className="text-xs uppercase tracking-[0.2em] text-muted hover:text-foreground">← Voltar ao Universe</Link>
        <p className="mt-4 text-sm text-muted">Você não tem acesso ao cadastro de clientes.</p>
      </div>
    );
  }

  return (
    <main className="workspace-page">
      <PageHeader title="Clientes" description="Gerencie cadastros e vínculos com os sistemas.">{canManage && <ClientFormDialog />}</PageHeader>
        <Input aria-label="Buscar cliente" placeholder="Buscar cliente…" value={q} onChange={(e) => setQ(e.target.value)} className="mb-6 max-w-xs" />
        {isLoading && <LoadingSkeleton />}
        {!isLoading && filtered?.length === 0 && <EmptyState title="Nenhum cliente encontrado" />}
        {isError && <EmptyState error title="Falha ao carregar clientes" />}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered?.map((client) => (
            <Link key={client.id} href={`/clients/${client.id}`}>
              <Card className="p-4 transition-colors hover:border-accent/50">
                <p className="font-semibold">{client.tradeName ?? client.name}</p>
                {client.tradeName && <p className="text-xs text-muted">{client.name}</p>}
                <p className="mt-2 text-xs text-muted">{client.whatsapp ? formatPhoneBR(client.whatsapp) : "Sem WhatsApp"}</p>
                {client.email && <p className="break-all text-xs text-muted">{client.email}</p>}
                {client.document && <p className="text-xs text-muted">{client.document}</p>}
                <p className="mt-1 truncate text-xs text-muted">{client.projectIds.map((id) => names.get(id)).filter(Boolean).join(", ") || "Sem sistemas vinculados"}</p>
                {!client.active && <p className="mt-2 text-[10px] uppercase text-muted">Inativo</p>}
              </Card>
            </Link>
          ))}
        </div>
    </main>
  );
}
