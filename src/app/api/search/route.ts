import { NextResponse } from "next/server";
import { applicationWhere, getProjectScope, projectWhere } from "@/server/auth/project-access";
import { requireSessionUser } from "@/server/auth/session";
import { canUser } from "@/server/auth/rbac";
import { apiError } from "@/server/http/api-helpers";
import { chargeWhere, clientWhere } from "@/server/billing/billing-access";
import { prisma } from "@/server/db/client";

export async function GET(request: Request) {
  try {
    const user = await requireSessionUser();
    const scope = await getProjectScope(user);
    const term = new URL(request.url).searchParams.get("q")?.trim().slice(0, 100) ?? "";
    if (term.length < 2) return NextResponse.json({ items: [] });
    const match = { contains: term, mode: "insensitive" } as const;
    const application = applicationWhere(scope);
    const projects = projectWhere(scope);
    const billing = canUser(user, "billing:view");
    const infrastructure = scope.all && canUser(user, "provider:read");
    const canReadApplications = canUser(user, "application:read");
    const [systems, resources, servers, clients, charges, runs, agents, tasks] = await Promise.all([
      canUser(user, "project:read") ? prisma.project.findMany({ where: { ...projects, archivedAt: null, OR: [{ name: match }, { slug: match }, { description: match }] }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 6 }) : [],
      canReadApplications ? prisma.application.findMany({ where: { ...application, OR: [{ name: match }, { fqdn: match }, { repository: match }] }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 6 }) : [],
      infrastructure ? prisma.monitoredServer.findMany({ where: { OR: [{ name: match }, { hostname: match }] }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 5 }) : [],
      billing ? prisma.client.findMany({ where: { AND: [clientWhere(scope), { OR: [{ name: match }, { tradeName: match }] }] }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 5 }) : [],
      billing ? prisma.charge.findMany({
        where: { ...chargeWhere(scope), OR: [{ id: match }, { description: match }, { client: { name: match } }] },
        select: { id: true, client: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 5,
      }) : [],
      canReadApplications ? prisma.deploymentRun.findMany({
        where: { application, OR: [{ commitSha: match }, { commitMessage: match }, { branch: match }, { application: { name: match } }] },
        select: { id: true, commitSha: true, application: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 5,
      }) : [],
      infrastructure ? prisma.agentProfile.findMany({ where: { archivedAt: null, OR: [{ name: match }, { specialty: match }] }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 5 }) : [],
      infrastructure ? prisma.agentTask.findMany({ where: { OR: [{ id: match }, { prompt: match }] }, select: { id: true, prompt: true }, orderBy: { createdAt: "desc" }, take: 5 }) : [],
    ]);

    return NextResponse.json({ items: [
      ...systems.map((row) => ({ group: "Sistemas", id: row.id, label: row.name, href: `/projects/${row.id}` })),
      ...resources.map((row) => ({ group: "Recursos", id: row.id, label: row.name })),
      ...servers.map((row) => ({ group: "Servidores", id: row.id, label: row.name, href: `/monitoring?server=${row.id}` })),
      ...clients.map((row) => ({ group: "Clientes", id: row.id, label: row.name, href: `/clients/${row.id}` })),
      ...charges.map((row) => ({ group: "Cobranças", id: row.id, label: row.client.name, href: `/billing?charge=${row.id}` })),
      ...runs.map((row) => ({ group: "Implantações", id: row.id, label: [row.application.name, row.commitSha?.slice(0, 7)].filter(Boolean).join(" · "), href: `/deployments?run=${row.id}` })),
      ...agents.map((row) => ({ group: "Agentes", id: row.id, label: row.name, href: `/agents?view=commands&agent=${row.id}` })),
      ...tasks.map((row) => ({ group: "Tarefas", id: row.id, label: row.prompt.slice(0, 120), href: `/tasks?task=${row.id}` })),
    ] });
  } catch (error) {
    return apiError(error);
  }
}
