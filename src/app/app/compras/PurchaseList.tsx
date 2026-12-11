import Link from "next/link";
import { purchaseStatuses, purchaseStatusTone } from "@/config/operations";
import { Badge } from "@/components/ui/Card";
import { formatDate } from "@/lib/dates";
import type { PurchaseRow } from "@/lib/operations/load";
import { formatMoney, formatQty } from "@/lib/quotes/calc";

export function PurchaseList({ rows }: { rows: PurchaseRow[] }) {
  return (
    <ul className="divide-y divide-line">
      {rows.map((p) => (
        <li key={p.id}>
          <Link href={`/app/compras/${p.id}`} className="block py-3 hover:bg-blue-50/50">
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-brand-deep">
                N.º {p.number}{p.suppliers ? ` · ${p.suppliers.name}` : ""}
              </span>
              <span className="flex items-center gap-2 text-sm">
                {p.amount_paid !== null ? formatMoney(p.amount_paid) : null}
                <Badge tone={purchaseStatusTone[p.status]}>{purchaseStatuses.label(p.status)}</Badge>
              </span>
            </span>
            <span className="mt-0.5 block text-sm text-ink">
              {p.purchase_items.slice(0, 4).map((i) => `${formatQty(i.quantity)} ${i.description}`).join(" · ")}
              {p.purchase_items.length > 4 ? ` · y ${p.purchase_items.length - 4} más` : ""}
            </span>
            <span className="block text-xs text-ink-muted">
              {[p.projects ? `${p.projects.code} · ${p.projects.name}` : "Para bodega / general",
                p.needed_by && ["pedida", "aprobada"].includes(p.status) ? `hace falta el ${formatDate(p.needed_by)}` : null,
                p.received_on ? `recibida el ${formatDate(p.received_on)}` : `anotada el ${formatDate(p.created_at)}`].filter(Boolean).join(" · ")}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
