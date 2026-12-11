import { inventoryKinds } from "@/config/operations";
import { materialUnits } from "@/config/quotes";
import { Badge } from "@/components/ui/Card";
import { formatDate } from "@/lib/dates";
import type { MovementRow } from "@/lib/operations/load";
import { formatQty } from "@/lib/quotes/calc";

export function MovementTable({ rows, showMaterial = true }: { rows: MovementRow[]; showMaterial?: boolean }) {
  return (
    <ul className="divide-y divide-line text-sm">
      {rows.map((m) => (
        <li key={m.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2">
          <span className="min-w-0">
            {showMaterial ? <span className="font-semibold">{m.materials?.name} · </span> : null}
            <Badge tone={m.quantity > 0 ? "green" : "amber"}>{inventoryKinds.label(m.kind)}</Badge>
            <span className="block text-xs text-ink-muted">
              {[formatDate(m.occurred_on), m.projects ? `${m.projects.code} · ${m.projects.name}` : null,
                m.purchases ? `compra N.º ${m.purchases.number}` : null, m.notes].filter(Boolean).join(" · ")}
            </span>
          </span>
          <span className={`font-bold ${m.quantity > 0 ? "text-success" : "text-warning"}`}>
            {m.quantity > 0 ? "+" : "−"}{formatQty(Math.abs(m.quantity))} {m.materials ? materialUnits.label(m.materials.unit) : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}
