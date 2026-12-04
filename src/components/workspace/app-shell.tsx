"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { NotificationsDialog } from "@/components/notifications/notifications-dialog";
import { Bell, ChevronRight, Menu, Search } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { useUiStore } from "@/store/ui-store";
import type { CurrentUser } from "@/hooks/use-session";
import { useSession } from "@/hooks/use-session";
import { AppSidebar } from "./app-sidebar";
import { navigationFor, notificationsPage } from "./navigation";
import { useApplications } from "@/hooks/use-applications";

const CommandPalette = dynamic(() => import("@/components/command-palette/command-palette").then((m) => m.CommandPalette));
const ApplicationPanel = dynamic(() => import("@/components/applications/application-panel").then((m) => m.ApplicationPanel));

function OperationsIndicator() {
  const { data } = useApplications();
  const count = data?.filter((app) => app.status === "DEPLOYING" || app.pendingOperation).length;
  if (!count) return null;
  return <Link href="/deployments" title="Operações em andamento" aria-label={`${count} operações em andamento`} className="flex items-center gap-2 text-xs text-status-deploying"><span className="size-1.5 rounded-full bg-current" />{count}</Link>;
}

export function AppShell({ user: initialUser, children }: { user: CurrentUser; children: ReactNode }) {
  const pathname = usePathname();
  const { data } = useSession();
  const user = data ?? initialUser;
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [paletteLoaded, setPaletteLoaded] = useState(false);
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const notificationsOpen = useUiStore((s) => s.notificationsOpen);
  const selected = useUiStore((s) => s.selectedApplicationId);
  const links = [...navigationFor(user).flatMap(({ items }) => items), notificationsPage];
  const page = links.find((item) => item.href === pathname)
    ?? links.find((item) => item.href !== "/" && pathname.startsWith(item.href + "/"));

  function openSearch() {
    setPaletteLoaded(true);
    setCommandPaletteOpen(true);
  }

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteLoaded(true);
        setCommandPaletteOpen(true);
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [setCommandPaletteOpen]);

  return (
    <div className="flex min-h-dvh">
      <div className="sticky top-0 hidden h-dvh shrink-0 md:block">
        <AppSidebar user={user} collapsed={collapsed} toggle={() => setCollapsed(!collapsed)} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background px-3 sm:px-5">
          <Dialog.Root open={drawer} onOpenChange={setDrawer}>
            <Dialog.Trigger asChild>
              <button className="workspace-icon md:hidden" aria-label="Abrir navegação"><Menu size={19} /></button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay" />
              <Dialog.Content className="fixed inset-y-0 left-0 z-50 w-[min(18rem,85vw)] outline-none">
                <Dialog.Title className="sr-only">Navegação</Dialog.Title>
                <Dialog.Description className="sr-only">Módulos do Universe</Dialog.Description>
                <AppSidebar user={user} onNavigate={() => setDrawer(false)} />
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <nav aria-label="Localização" className="flex min-w-0 flex-1 items-center gap-2 text-sm">
            <Link href="/" className="hidden text-muted hover:text-foreground sm:inline">Universe</Link>
            <ChevronRight size={13} className="hidden shrink-0 text-muted sm:block" />
            <span className="truncate font-medium">{page?.label ?? "Universe"}</span>
          </nav>
          <OperationsIndicator />
          <button onClick={openSearch} className="workspace-icon sm:w-auto sm:gap-2 sm:border sm:border-border sm:px-2.5" aria-label="Busca global">
            <Search size={16} /><span className="hidden text-xs sm:inline">Buscar</span>
            <kbd className="hidden rounded border border-border px-1 text-[10px] lg:inline">Ctrl K</kbd>
          </button>
          <Link href="/notifications" className="workspace-icon" aria-label="Notificações" title="Notificações"><Bell size={17} /></Link>
        </header>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
      {notificationsOpen && pathname !== "/notifications" && <div className="hidden"><NotificationsDialog /></div>}
      {selected && <ApplicationPanel />}
      {paletteLoaded && <CommandPalette user={user} />}
    </div>
  );
}
