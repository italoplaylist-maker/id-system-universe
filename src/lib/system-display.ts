import type { UniverseApplication } from "@/types/domain";

export function systemUrl(fqdn: string | null | undefined) {
  const value = fqdn?.split(",")[0]?.trim();
  if (!value) return null;
  try {
    const url = new URL(value.includes("://") ? value : `https://${value}`);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export function latestDeployment(resources: UniverseApplication[]) {
  return resources.reduce<string | null>((latest, item) => item.lastDeployedAt && (!latest || item.lastDeployedAt > latest) ? item.lastDeployedAt : latest, null);
}

export function normalizeSearch(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR").trim();
}
