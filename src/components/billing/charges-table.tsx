"use client";

import { formatBRL } from "@/lib/money";
import { formatCivilBR } from "@/lib/civil-date";
import { Card } from "@/components/ui/card";
import { ChargeStatusPill, formatDateTimeBR } from "@/components/billing/status";
import type { ChargeListItem } from "@/server/billing/charge-service";

export function ChargesTable({ items, onOpen, emptyText = "Nenhuma cobrança encontrada." }: { items: ChargeListItem[]; onOpen: (id: string) => void; emptyText?: string }) {
  if (items.length === 0) return <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted">{emptyText}</p>;
  return (
    <Card className="overflow-x-auto">
      <table className="hidden lg:table w-full min-w-[820px] text-left text-sm">
        <thead className="border-b border-border text-[11px] uppercase tracking-wider text-muted">
          <tr>
            <th className="px-4 py-2 font-medium">Cliente</th>
            <th className="px-4 py-2 font-medium">Motivo</th>
            <th className="px-4 py-2 font-medium">Projeto</th>
            <th className="px-4 py-2 text-right font-medium">Valor</th>
            <th className="px-4 py-2 font-medium">Vencimento</th>
            <th className="px-4 py-2 font-medium">Status</th>
            <th className="px-4 py-2 font-medium">Recorrência</th>
            <th className="px-4 py-2 font-medium">Último aviso</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((item) => (
            <tr key={item.id} className="hover:bg-surface-raised">
              <td className="px-4 py-2.5 font-medium"><button className="text-left hover:text-accent" onClick={() => onOpen(item.id)}>{item.clientName}</button></td>
              <td className="max-w-[220px] truncate px-4 py-2.5 text-muted">{item.description}</td>
              <td className="px-4 py-2.5 text-muted">{item.projectName ?? "—"}</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{formatBRL(item.amountCents)}</td>
              <td className="px-4 py-2.5 tabular-nums">{formatCivilBR(item.dueDate)}</td>
              <td className="px-4 py-2.5">
                <ChargeStatusPill status={item.status} daysOverdue={item.daysOverdue} />
              </td>
              <td className="px-4 py-2.5 text-muted">{item.recurrenceId ? "Sim" : "—"}</td>
              <td className="px-4 py-2.5 text-xs text-muted">{item.lastReminderAt ? formatDateTimeBR(item.lastReminderAt) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="divide-y divide-border lg:hidden">
        {items.map((item) => <li key={item.id}>
          <button onClick={() => onOpen(item.id)} className="flex w-full flex-wrap items-center justify-between gap-2 px-3 py-3 text-left hover:bg-surface-raised">
            <span className="min-w-0 flex-1 text-sm"><span className="block break-words font-medium">{item.clientName}</span><span className="block truncate text-xs text-muted">{item.projectName ?? item.description}</span></span>
            <span className="text-right text-sm font-medium">{formatBRL(item.amountCents)}<span className="block text-xs font-normal text-muted">{formatCivilBR(item.dueDate)}</span></span>
            <ChargeStatusPill status={item.status} daysOverdue={item.daysOverdue} />
          </button>
        </li>)}
      </ul>
    </Card>
  );
}
