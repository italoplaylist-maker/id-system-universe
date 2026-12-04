"use client";

import * as Menu from "@radix-ui/react-dropdown-menu";
import { Monitor, Moon, Sun } from "lucide-react";

const themes = [
  { value: "light", label: "Claro", icon: Sun },
  { value: "dark", label: "Escuro", icon: Moon },
  { value: "system", label: "Sistema", icon: Monitor },
] as const;

export function ThemePicker() {
  return (
    <Menu.Root>
      <Menu.Trigger className="workspace-icon" aria-label="Tema" title="Tema"><Sun size={16} /></Menu.Trigger>
      <Menu.Portal>
        <Menu.Content side="top" align="start" sideOffset={8} className="z-[60] min-w-32 rounded-lg border border-border bg-surface p-1 shadow-lg">
          {themes.map(({ value, label, icon: Icon }) => (
            <Menu.Item key={value} onSelect={() => {
              document.documentElement.dataset.theme = value;
              try { localStorage.setItem("universe-theme", value); } catch {}
            }} className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm outline-none data-highlighted:bg-surface-raised">
              <Icon size={15} />{label}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
