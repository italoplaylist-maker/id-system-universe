import { NextResponse } from "next/server";
import type { DeploymentRunStatus, Prisma } from "@prisma/client";
import { apiError, authorize } from "@/server/http/api-helpers";
import { applicationWhere, getProjectScope } from "@/server/auth/project-access";
import { prisma } from "@/server/db/client";

const statuses = new Set(["QUEUED", "RUNNING", "SUCCESS", "FAILED", "CANCELLED", "SUPERSEDED"]);

const runSelect = {
  id: true, applicationId: true, status: true, triggerSource: true, commitSha: true, deployedCommitSha: true,
          commitMessage: true, commitAuthor: true, branch: true, createdAt: true, startedAt: true, finishedAt: true,
  coolifyDeploymentId: true, error: true,
  application: { select: { name: true, project: { select: { name: true, id: true } }, provider: { select: { name: true } } } },
} satisfies Prisma.DeploymentRunSelect;

export async function GET(request: Request) {
  try {
    const user = await authorize("application:read");
    const scope = await getProjectScope(user);
    const params = new URL(request.url).searchParams;
    const application = { ...applicationWhere(scope), AND: [{ projectId: params.get("project") ?? undefined }] };
    const status = params.get("status");
    const page = Math.min(1000, Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1));
    const take = 30;
    const where: Prisma.DeploymentRunWhereInput = { application, status: status && statuses.has(status) ? status as DeploymentRunStatus : undefined };
    const [runs, openIncidents, incidents, activeCount, selected] = await Promise.all([
      prisma.deploymentRun.findMany({
        where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * take, take: take + 1,
        select: runSelect,
      }),
      prisma.deployIncident.count({ where: { application, resolvedAt: null } }),
      prisma.deployIncident.findMany({
        where: { application }, orderBy: { createdAt: "desc" }, take: 30,
        select: {
          id: true, applicationId: true, deploymentExternalId: true, status: true, summary: true, createdAt: true, attempts: true,
  application: { select: { name: true, project: { select: { name: true, id: true } } } },
        },
      }),
      prisma.deploymentRun.count({ where: { application, status: { in: ["QUEUED", "RUNNING"] } } }),
      params.get("run") ? prisma.deploymentRun.findFirst({ where: { application, id: params.get("run")! }, select: runSelect }) : null,
    ]);
    return NextResponse.json({ runs: runs.slice(0, take), hasMore: runs.length > take, incidents, openIncidents, activeCount, selected });
  } catch (error) {
    return apiError(error);
  }
}
