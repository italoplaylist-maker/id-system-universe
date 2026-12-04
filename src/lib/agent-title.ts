import type { AgentSessionView } from "@/server/claude/agent-service";

export function agentTitle(s: Pick<AgentSessionView, "repo" | "id"> & { profile?: AgentSessionView["profile"] }): string {
  if (s.profile) return s.profile.title;
  if (s.repo) return s.repo.split("/").filter(Boolean).pop() ?? s.repo;
  return `Agente ${s.id.slice(-4)}`;
}
