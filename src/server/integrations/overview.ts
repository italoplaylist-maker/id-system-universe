import { serverStatus } from "@/server/monitoring/thresholds";
import { prisma } from "@/server/db/client";
import { getGitHubConfigStatus } from "@/server/github/github-service";
import { checkWhatsAppConnection } from "@/server/whatsapp/whatsapp-config";
import { getWhatsAppConfigSummary } from "@/server/whatsapp/whatsapp-provider";

export type IntegrationState = "CONNECTED" | "DISCONNECTED" | "PROBLEM";

export interface IntegrationCard {
  key: "github" | "coolify" | "whatsapp" | "servers";
  name: string;
  state: IntegrationState;
  detail: string;
  lastSyncAt?: string | null;
}

export async function getIntegrationsOverview(): Promise<IntegrationCard[]> {
  const [github, installations, providers, whatsappSummary, monitored] = await Promise.all([
    getGitHubConfigStatus(),
    prisma.gitHubInstallation.findMany({ select: { status: true, accountLogin: true, lastSyncedAt: true } }),
    prisma.infrastructureProvider.findMany({ where: { enabled: true }, select: { health: true, lastSuccessAt: true } }),
    getWhatsAppConfigSummary(),
    prisma.monitoredServer.findMany({ select: { lastSeenAt: true } }),
  ]);

  const active = installations.filter((i) => i.status === "ACTIVE");
  const githubCard: IntegrationCard = !github.configured
    ? { key: "github", name: "GitHub", state: "DISCONNECTED", detail: "GitHub App não configurado." }
    : active.length === 0
      ? { key: "github", name: "GitHub", state: "DISCONNECTED", detail: "App configurado, nenhuma conta conectada." }
      : installations.some((i) => i.status === "SUSPENDED")
        ? { key: "github", name: "GitHub", state: "PROBLEM", detail: "Há instalação suspensa." }
        : { key: "github", name: "GitHub", state: "CONNECTED", detail: active.map((i) => i.accountLogin).join(", ") };

  const online = providers.filter((p) => p.health === "ONLINE").length;
  const coolifyCard: IntegrationCard =
    providers.length === 0
      ? { key: "coolify", name: "Coolify", state: "DISCONNECTED", detail: "Nenhuma instância cadastrada." }
      : online === providers.length
        ? { key: "coolify", name: "Coolify", state: "CONNECTED", detail: `${providers.length} instância(s) online.` }
        : { key: "coolify", name: "Coolify", state: "PROBLEM", detail: `${providers.length - online} de ${providers.length} instância(s) com problema.` };

  let whatsappCard: IntegrationCard;
  if (!whatsappSummary.configured) {
    whatsappCard = { key: "whatsapp", name: "WhatsApp", state: "DISCONNECTED", detail: "Não configurado." };
  } else {
    const status = await checkWhatsAppConnection();
    whatsappCard = status.connected
      ? { key: "whatsapp", name: "WhatsApp", state: "CONNECTED", detail: `Instância ${whatsappSummary.instance}.` }
      : { key: "whatsapp", name: "WhatsApp", state: "PROBLEM", detail: `Instância sem conexão (${status.detail ?? "desconhecido"}).` };
  }

  const serversCard: IntegrationCard = {
    key: "servers",
    name: "Servidores / SSH",
    state: !monitored.length ? "DISCONNECTED" : monitored.some((server) => serverStatus(server.lastSeenAt) === "ONLINE") ? "CONNECTED" : "PROBLEM",
    detail: monitored.length ? `${monitored.length} servidor(es) cadastrados no coletor.` : "Nenhum servidor cadastrado no coletor.",
  };

  githubCard.lastSyncAt = latest(active.map((installation) => installation.lastSyncedAt));
  coolifyCard.lastSyncAt = latest(providers.map((provider) => provider.lastSuccessAt));
  serversCard.lastSyncAt = latest(monitored.map((server) => server.lastSeenAt));

  return [githubCard, coolifyCard, whatsappCard, serversCard];
}


function latest(values: (Date | null)[]) {
  const timestamps = values.flatMap((value) => value ? [value.getTime()] : []);
  return timestamps.length ? new Date(Math.max(...timestamps)).toISOString() : null;
}
