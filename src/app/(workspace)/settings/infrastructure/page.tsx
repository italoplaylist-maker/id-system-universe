"use client";

import { useProviders } from "@/hooks/use-providers";
import { useSession } from "@/hooks/use-session";
import { canUser } from "@/server/auth/rbac";
import { ProviderCard } from "@/components/providers/provider-card";
import { AddProviderDialog } from "@/components/providers/provider-form-dialog";
import { EmptyState, LoadingSkeleton, PageHeader } from "@/components/workspace/page-ui";
import { Button } from "@/components/ui/button";

export default function InfrastructurePage() {
  const { data: user } = useSession();
  const query = useProviders();

  return (
    <>
      <PageHeader title="Configurações de infraestrutura" description="Gerencie as instâncias Coolify conectadas.">
        {user && canUser(user, "provider:write") && <AddProviderDialog />}
      </PageHeader>
      {query.isLoading && <LoadingSkeleton />}
      {query.isError && <EmptyState error title="Falha ao carregar instâncias"><Button size="sm" onClick={() => void query.refetch()}>Tentar novamente</Button></EmptyState>}
      {query.data?.length === 0 && <EmptyState title="Nenhuma instância disponível" description="As instâncias Coolify conectadas aparecem aqui." />}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{query.data?.map((provider) => <ProviderCard key={provider.id} provider={provider} canManage={!!user && canUser(user, "provider:write")} />)}</div>
    </>
  );
}
