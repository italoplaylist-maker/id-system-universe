import { NextResponse } from "next/server";
import { authorize, apiError } from "@/server/http/api-helpers";
import { getProjectScope } from "@/server/auth/project-access";
import { canUser } from "@/server/auth/rbac";
import { listRecentUniverseEvents, type UniverseEventType } from "@/server/events/universe-events";
import { universeEventToNotification } from "@/server/notifications/from-events";
import { prisma } from "@/server/db/client";

export async function GET() {
  try {
    const user = await authorize("activity:read");
    const scope = await getProjectScope(user);
    const canReadAgents = scope.all && canUser(user, "provider:read");
    const canApprove = scope.all && canUser(user, "provider:write");
    const [events, tasks, approvals] = await Promise.all([
      listRecentUniverseEvents(150, { scope, user }),
      canReadAgents ? prisma.agentTask.findMany({
        where: { status: { in: ["COMPLETED", "FAILED", "INTERRUPTED"] }, finishedAt: { not: null } },
        select: { id: true, status: true, finishedAt: true, agent: { select: { name: true } } },
        orderBy: { finishedAt: "desc" }, take: 30,
      }) : [],
      canApprove ? prisma.agentTask.findMany({
        where: { status: "WAITING_APPROVAL" },
        select: { id: true, createdAt: true, agent: { select: { name: true } } },
        orderBy: { createdAt: "desc" }, take: 30,
      }) : [],
    ]);
    const items = events.flatMap((event) => {
      const notification = universeEventToNotification({ ...event, type: event.type as UniverseEventType, applicationId: event.applicationId ?? undefined, applicationName: event.applicationName ?? undefined, providerId: event.providerId ?? undefined, permission: event.permission ?? undefined }, true);
      if (!notification || (notification.audience.requireGlobal && !scope.all)) return [];
      if (notification.kind === "billing" && !canUser(user, "billing:view")) return [];
      return [{ id: event.id, title: notification.title, message: event.message, href: notification.url ?? "/", at: event.createdAt.toISOString() }];
    });

    for (const task of tasks) {
      if (!task.finishedAt) continue;
      items.push({ id: `task:${task.id}`, title: `${task.agent.name} ${task.status === "COMPLETED" ? "concluiu a tarefa" : task.status === "FAILED" ? "falhou na execução" : "teve a execução interrompida"}`, message: "", href: `/tasks?task=${task.id}`, at: task.finishedAt.toISOString() });
    }
    for (const task of approvals) {
      items.push({ id: `approval:${task.id}`, title: `${task.agent.name} aguarda aprovação`, message: "", href: `/tasks?task=${task.id}`, at: task.createdAt.toISOString() });
    }
    return NextResponse.json({ items: items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100) });
  } catch (error) {
    return apiError(error);
  }
}
