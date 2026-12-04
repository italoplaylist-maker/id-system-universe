"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";

export interface DeploymentRow {
  id: string;
  applicationId: string;
  status: string;
  triggerSource: string;
  commitSha: string | null;
  deployedCommitSha: string | null;
  commitMessage: string | null;
  commitAuthor: string | null;
  branch: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  coolifyDeploymentId: string | null;
  error: string | null;
  application: { name: string; project: { name: string; id: string } | null; provider: { name: string } };
}

interface IncidentRow {
  id: string;
  applicationId: string;
  deploymentExternalId: string;
  status: string;
  summary: string | null;
  createdAt: string;
  attempts: number;
  application: Omit<DeploymentRow["application"], "provider">;
}

export function useOperations({ status = "", page = 1, project = "", run = "" } = {}, enabled = true) {
  const params = new URLSearchParams({ page: String(page) });
  if (status) params.set("status", status);
  if (run) params.set("run", run);
  if (project) params.set("project", project);
  return useQuery({
    queryKey: ["operations", status, page, project, run],
    queryFn: () => apiFetch<{ runs: DeploymentRow[]; hasMore: boolean; incidents: IncidentRow[]; openIncidents: number; activeCount: number; selected: DeploymentRow | null }>(`/api/operations?${params}`),
    enabled,
    placeholderData: keepPreviousData,
    refetchInterval: (query) => query.state.data?.activeCount ? 5_000 : 25_000,
  });
}
