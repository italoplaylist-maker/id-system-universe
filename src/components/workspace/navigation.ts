import {
  Activity, Bell, Bot, Cable, ClipboardList, FileText, Gauge, LayoutDashboard,
  Layers3, Rocket, Server, Settings2, Users, Wallet, Workflow,
} from "lucide-react";
import { canUser, hasGlobalProjectScope, type Permission } from "@/server/auth/rbac";
import type { CurrentUser } from "@/hooks/use-session";
import type { LucideIcon } from "lucide-react";

interface NavigationItem {
  label: string;
  href: string;
  icon: LucideIcon;
  permission?: Permission;
  global?: boolean;
}

const groups: { label: string; items: NavigationItem[] }[] = [
  { label: "Visão geral", items: [
    { label: "Dashboard", href: "/", icon: LayoutDashboard },
  ] },
  { label: "Operações", items: [
    { label: "Sistemas", href: "/projects", icon: Layers3, permission: "project:read" },
    { label: "Implantações", href: "/deployments", icon: Rocket, permission: "application:read" },
    { label: "Servidores", href: "/servers", icon: Server, permission: "provider:read", global: true },
    { label: "Monitoramento", href: "/monitoring", icon: Gauge, permission: "provider:read", global: true },
    { label: "Logs", href: "/logs", icon: FileText, permission: "application:logs" },
    { label: "Incidentes", href: "/incidents", icon: Activity, permission: "application:read" },
  ] },
  { label: "Inteligência artificial", items: [
    { label: "Agentes", href: "/agents", icon: Bot, permission: "provider:read", global: true },
    { label: "Tarefas", href: "/tasks", icon: Workflow, permission: "provider:read", global: true },
    { label: "Sessões", href: "/sessions", icon: ClipboardList, permission: "provider:read", global: true },
  ] },
  { label: "Gestão", items: [
    { label: "Clientes", href: "/clients", icon: Users, permission: "billing:view" },
    { label: "Cobranças", href: "/billing", icon: Wallet, permission: "billing:view" },
  ] },
  { label: "Administração", items: [
    { label: "Usuários", href: "/settings/users", icon: Users, permission: "user:manage" },
    { label: "Auditoria", href: "/activity", icon: ClipboardList, permission: "activity:read" },
    { label: "Integrações", href: "/settings/integrations", icon: Cable, permission: "integration:manage" },
    { label: "Configurações", href: "/settings/infrastructure", icon: Settings2, permission: "provider:read", global: true },
  ] },
];

export function navigationFor(user: CurrentUser) {
  return groups.map((group) => ({
    ...group,
    items: group.items.filter((item) =>
      (!item.permission || canUser(user, item.permission)) && (!item.global || hasGlobalProjectScope(user.role)),
    ),
  })).filter((group) => group.items.length > 0);
}

export const notificationsPage = { href: "/notifications", label: "Notificações", icon: Bell };
