import { randomBytes } from "node:crypto";
import { ValidationError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { recordAuditEvent } from "@/server/audit/audit-log";
import { getConfigs, setConfig } from "@/server/integrations/config";
import { prisma } from "@/server/db/client";

/**
 * Conexão do WhatsApp por QR Code: o usuário só cadastra a URL e a senha (chave global) da Evolution API.
 * A INSTÂNCIA é criada aqui, na hora, com nome gerado; o QR é lido no celular e, quando a Evolution confirma
 * ("open"), a instância passa a ser a usada pelo Universe. Todas as chamadas partem do servidor: a chave nunca vai ao navegador.
 */

const TIMEOUT_MS = 20_000;

export type ConnectState = "disconnected" | "creating" | "generating_qr" | "awaiting_scan" | "connecting" | "connected" | "qr_expired" | "communication_error" | "invalid_credentials";

export interface WhatsAppConnectView {
  state: ConnectState;
  /** Imagem do QR (data URL), quando há um para ler. */
  qr?: string;
  /** Conteúdo textual do QR. A tela o converte localmente em imagem quando a versão da Evolution não devolve base64. */
  qrText?: string;
  /** Código de pareamento (alternativa ao QR: digitar no celular). */
  pairingCode?: string;
  instance?: string;
  /** Número conectado (quando a Evolution informa). */
  number?: string | null;
  detail?: string;
}

interface Cfg {
  baseUrl: string;
  apiKey: string;
  instance: string | null;
  pending: string | null;
}

async function loadCfg(): Promise<Cfg> {
  const c = await getConfigs(["whatsapp.baseUrl", "whatsapp.apiKey", "whatsapp.instance", "whatsapp.pendingInstance"]);
  if (!c["whatsapp.baseUrl"] || !c["whatsapp.apiKey"]) throw new ValidationError("Informe a URL e a senha da Evolution API e salve antes de conectar.");
  return { baseUrl: c["whatsapp.baseUrl"], apiKey: c["whatsapp.apiKey"], instance: c["whatsapp.instance"] ?? null, pending: c["whatsapp.pendingInstance"] ?? null };
}

async function evo<T>(cfg: Cfg, method: string, path: string, body?: unknown): Promise<{ status: number; data: T | null }> {
  const url = new URL(path.replace(/^\/+/, ""), `${cfg.baseUrl.replace(/\/+$/, "")}/`).toString();
  try {
    const res = await fetch(url, {
      method,
      headers: { apikey: cfg.apiKey, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    const data = (await res.json().catch(() => null)) as T | null;
    logger.info("evolution_response", { method, path, status: res.status, responseType: Array.isArray(data) ? "array" : typeof data, fields: data && typeof data === "object" && !Array.isArray(data) ? Object.keys(data as object).slice(0, 20) : [] });
    return { status: res.status, data };
  } catch (error) {
    logger.warn("whatsapp_connect_unreachable", { message: error instanceof Error ? error.message : String(error) });
    throw new ValidationError("Não consegui falar com a Evolution API. Confira a URL e se o serviço está no ar.");
  }
}

type JsonRecord = Record<string, unknown>;

function record(value: unknown): JsonRecord | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : null;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function toDataUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;
  if (value.startsWith("data:image/")) return value;
  // PNG/JPEG/WebP em base64; não trate o texto de pareamento como se fosse imagem.
  if (/^(iVBOR|\/9j\/|UklGR)/.test(value.replace(/\s/g, ""))) return `data:image/png;base64,${value}`;
  return undefined;
}

/** Variações conhecidas entre Evolution v1/v2: qrcode, qrCode e campos no nível raiz. */
function qrFrom(body: unknown): Pick<WhatsAppConnectView, "qr" | "qrText" | "pairingCode"> {
  const root = record(body);
  const nested = root ? [root, record(root.qrcode), record(root.qrCode), record(root.instance)] : [];
  for (const q of nested) {
    if (!q) continue;
    const rawImage = text(q.base64) ?? text(q.image) ?? text(q.qrBase64);
    const qr = toDataUrl(rawImage);
    const rawCode = text(q.code) ?? text(q.qr) ?? text(q.qrcode);
    const pairingCode = text(q.pairingCode) ?? text(q.pairing_code);
    if (qr || rawCode || pairingCode) return { qr, qrText: qr ? undefined : rawCode, pairingCode };
  }
  return {};
}

async function stateOf(cfg: Cfg, name: string): Promise<{ state: string; missing: boolean }> {
  const r = await evo<{ instance?: { state?: string }; state?: string; connectionState?: string }>(cfg, "GET", `instance/connectionState/${encodeURIComponent(name)}`);
  if (r.status === 404) return { state: "close", missing: true };
  if (r.status === 401 || r.status === 403) throw new ValidationError("A Evolution API recusou a senha (chave). Confira a senha global (AUTHENTICATION_API_KEY).");
  return { state: r.data?.instance?.state ?? r.data?.state ?? r.data?.connectionState ?? "unknown", missing: false };
}

async function numberOf(cfg: Cfg, name: string): Promise<string | null> {
  const r = await evo<Array<{ ownerJid?: string; number?: string; owner?: string }>>(cfg, "GET", `instance/fetchInstances?instanceName=${encodeURIComponent(name)}`).catch(() => null);
  const row = Array.isArray(r?.data) ? r!.data[0] : null;
  const raw = row?.number ?? row?.ownerJid ?? row?.owner ?? null;
  return raw ? raw.split("@")[0].replace(/\D/g, "") || null : null;
}

async function fetchQr(cfg: Cfg, name: string): Promise<{ view: Pick<WhatsAppConnectView, "qr" | "qrText" | "pairingCode">; missing: boolean; expired: boolean }> {
  const r = await evo<unknown>(cfg, "GET", `instance/connect/${encodeURIComponent(name)}`);
  if (r.status === 401 || r.status === 403) throw new ValidationError("A Evolution API recusou a senha (chave). Confira a senha global (AUTHENTICATION_API_KEY).");
  if (r.status >= 500) throw new ValidationError("A Evolution API falhou ao gerar o QR Code. Tente novamente.");
  return { view: qrFrom(r.data), missing: r.status === 404, expired: r.status === 410 };
}

async function reservePendingInstance(name: string): Promise<boolean> {
  try {
    // `create`, em vez de upsert, torna a reserva atômica entre requests/processos.
    await prisma.integrationConfig.create({ data: { key: "whatsapp.pendingInstance", value: name, secret: false } });
    return true;
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && error.code === "P2002") return false;
    throw error;
  }
}

async function clearPendingReservation(name: string): Promise<void> {
  await prisma.integrationConfig.deleteMany({ where: { key: "whatsapp.pendingInstance", value: name } });
}

async function createInstance(cfg: Cfg, name: string): Promise<{ name: string; view: Pick<WhatsAppConnectView, "qr" | "qrText" | "pairingCode"> }> {
  const r = await evo<unknown>(cfg, "POST", "instance/create", { instanceName: name, qrcode: true, integration: "WHATSAPP-BAILEYS" });
  if (r.status === 401 || r.status === 403) throw new ValidationError("A Evolution API recusou a senha (chave). Use a senha GLOBAL (AUTHENTICATION_API_KEY), não a de uma instância.");
  if (r.status >= 400) throw new ValidationError(`A Evolution API não criou a instância (HTTP ${r.status}).`);
  let view = qrFrom(r.data);
  if (!view.qr && !view.qrText && !view.pairingCode) view = (await fetchQr(cfg, name)).view; // algumas versões só devolvem o QR em /instance/connect
  return { name, view };
}

/** Passo 1: prepara a conexão. Se já está conectado, só informa; senão cria a instância (se preciso) e devolve o QR. */
export async function startWhatsAppConnection(): Promise<WhatsAppConnectView> {
  const cfg = await loadCfg();
  // Já há instância ativa: se está conectada, nada a fazer; se caiu, pede um QR novo para ELA.
  if (cfg.instance) {
    const s = await stateOf(cfg, cfg.instance);
    if (s.state === "open") return { state: "connected", instance: cfg.instance, number: await numberOf(cfg, cfg.instance) };
    if (!s.missing) {
      const q = await fetchQr(cfg, cfg.instance);
      return { state: q.expired ? "qr_expired" : q.view.qr || q.view.qrText || q.view.pairingCode ? "awaiting_scan" : "generating_qr", instance: cfg.instance, ...q.view };
    }
  }
  // Instância pendente de uma tentativa anterior: reaproveita se ainda existe.
  if (cfg.pending) {
    const q = await fetchQr(cfg, cfg.pending);
    if (!q.missing) return { state: q.expired ? "qr_expired" : q.view.qr || q.view.qrText || q.view.pairingCode ? "awaiting_scan" : "generating_qr", instance: cfg.pending, ...q.view };
    await setConfig("whatsapp.pendingInstance", "");
  }
  const name = `universe-${randomBytes(4).toString("hex")}`;
  if (!(await reservePendingInstance(name))) {
    // Outra requisição venceu a reserva; recarrega a configuração e reutiliza a mesma instância.
    return startWhatsAppConnection();
  }
  try {
    const created = await createInstance(cfg, name);
    return { state: created.view.qr || created.view.qrText || created.view.pairingCode ? "awaiting_scan" : "generating_qr", instance: created.name, ...created.view };
  } catch (error) {
    await clearPendingReservation(name);
    throw error;
  }
}

/**
 * Passo 2 (a tela chama a cada poucos segundos): consulta o estado. `refreshQr` busca um QR novo (o QR expira em ~30 s).
 * Quando a Evolution diz "open", a instância vira a oficial do Universe.
 */
export async function pollWhatsAppConnection(opts: { refreshQr?: boolean; actor?: { userId: string; ip?: string; userAgent?: string } } = {}): Promise<WhatsAppConnectView> {
  const cfg = await loadCfg();
  const name = cfg.pending ?? cfg.instance;
  if (!name) return { state: "disconnected" };
  const s = await stateOf(cfg, name);
  if (s.missing) {
    if (cfg.pending) await setConfig("whatsapp.pendingInstance", "");
    return { state: "disconnected", detail: "A instância não existe mais na Evolution API. Conecte de novo." };
  }
  if (s.state === "open") {
    if (cfg.pending) {
      await setConfig("whatsapp.instance", cfg.pending);
      await setConfig("whatsapp.pendingInstance", "");
      // A instância antiga (se havia outra) é desligada: um só número por Universe.
      if (cfg.instance && cfg.instance !== cfg.pending) {
        await evo(cfg, "DELETE", `instance/logout/${encodeURIComponent(cfg.instance)}`).catch(() => undefined);
        await evo(cfg, "DELETE", `instance/delete/${encodeURIComponent(cfg.instance)}`).catch(() => undefined);
      }
      await recordAuditEvent({ userId: opts.actor?.userId, action: "WHATSAPP_CONFIG_UPDATED", status: "SUCCESS", entityType: "WhatsApp", metadata: { connected: true, instance: cfg.pending }, ipAddress: opts.actor?.ip, userAgent: opts.actor?.userAgent });
    }
    return { state: "connected", instance: cfg.pending ?? cfg.instance ?? name, number: await numberOf(cfg, name) };
  }
  const view: WhatsAppConnectView = { state: s.state === "connecting" ? "connecting" : "generating_qr", instance: name };
  if (opts.refreshQr) {
    const q = await fetchQr(cfg, name);
    Object.assign(view, q.view);
    view.state = q.expired ? "qr_expired" : q.view.qr || q.view.qrText || q.view.pairingCode ? "awaiting_scan" : "generating_qr";
  }
  return view;
}

/** Desconecta o número e apaga a instância (a URL e a senha ficam). */
export async function disconnectWhatsApp(actor: { userId: string; ip?: string; userAgent?: string }): Promise<void> {
  const cfg = await loadCfg();
  for (const name of [cfg.instance, cfg.pending]) {
    if (!name) continue;
    await evo(cfg, "DELETE", `instance/logout/${encodeURIComponent(name)}`).catch(() => undefined);
    await evo(cfg, "DELETE", `instance/delete/${encodeURIComponent(name)}`).catch(() => undefined);
  }
  await setConfig("whatsapp.instance", "");
  await setConfig("whatsapp.pendingInstance", "");
  await recordAuditEvent({ userId: actor.userId, action: "WHATSAPP_CONFIG_UPDATED", status: "SUCCESS", entityType: "WhatsApp", metadata: { disconnected: true }, ipAddress: actor.ip, userAgent: actor.userAgent });
}
