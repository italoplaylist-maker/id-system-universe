"use client";

import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Orbit, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { CurrentUser } from "@/hooks/use-session";
import { ROLE_LABEL } from "@/lib/roles";
import { cn } from "@/lib/cn";
import { navigationFor } from "./navigation";
import { ThemePicker } from "./theme-picker";

export function AppSidebar({ user, collapsed = false, toggle, onNavigate }: {
  user: CurrentUser;
  collapsed?: boolean;
  toggle?: () => void;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const cache = useQueryClient();
  const [leaving, setLeaving] = useState(false);

  async function logout() {
    setLeaving(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error();
      cache.clear();
      router.replace("/login");
      router.refresh();
    } catch {
      toast.error("Não foi possível sair. Tente novamente.");
      setLeaving(false);
    }
  }

  return (
    <aside className={cn("flex h-full flex-col border-r border-border bg-surface", collapsed ? "w-16" : "w-full md:w-52 xl:w-56")}>
      <Link href="/" onClick={onNavigate} title="ID System Universe" className={cn("flex h-14 shrink-0 items-center gap-3 border-b border-border", collapsed ? "justify-center" : "px-4")}>
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-on-accent"><Orbit size={19} /></span>
        {!collapsed && <span className="leading-tight"><span className="block text-[10px] font-semibold tracking-widest text-muted">ID SYSTEM</span><span className="text-sm font-semibold">Universe</span></span>}
      </Link>
      <nav aria-label="Navegação principal" className="flex-1 overflow-y-auto px-2 py-3">
        {navigationFor(user).map(({ label, items }) => (
          <section key={label} aria-label={label} className="mb-3 last:mb-0">
            {!collapsed && <h2 className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</h2>}
            {items.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || (href !== "/" && pathname.startsWith(href + "/"));
              return <Link key={href} href={href} onClick={onNavigate} title={collapsed ? label : undefined} aria-label={label} aria-current={active ? "page" : undefined}
                className={cn("mb-0.5 flex min-h-8 items-center gap-2.5 rounded-md px-2 text-[13px] font-medium text-muted hover:bg-surface-raised hover:text-foreground", collapsed && "justify-center px-0", active && "bg-surface-raised text-foreground")}>
                <Icon size={16} className={cn("shrink-0", active && "text-accent")} />{!collapsed && label}
              </Link>;
            })}
          </section>
        ))}
      </nav>
      <div className="border-t border-border p-2">
        {!collapsed && <div className="mb-1 px-2 pt-1"><p className="truncate text-xs font-medium" title={user.email}>{user.email}</p><p className="text-[11px] text-muted">{ROLE_LABEL[user.role]}</p></div>}
        <div className={cn("flex items-center gap-1", collapsed && "flex-col")}>
          <ThemePicker />
          {toggle && <button onClick={toggle} className="workspace-icon" title={collapsed ? "Expandir menu" : "Recolher menu"} aria-label={collapsed ? "Expandir menu" : "Recolher menu"}>{collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}</button>}
          <button onClick={logout} disabled={leaving} className="workspace-icon" title="Sair" aria-label="Sair"><LogOut size={16} /></button>
        </div>
      </div>
    </aside>
  );
}
