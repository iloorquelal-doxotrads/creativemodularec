import Link from "next/link";
import { expenseCategories, incomeKinds, paymentStages, transactionKinds } from "@/config/finance";
import { ActionForm } from "@/components/ui/ActionForm";
import { Badge } from "@/components/ui/Card";
import { Field } from "@/components/ui/Fields";
import { formatDate } from "@/lib/dates";
import type { Movement } from "@/lib/finance/load";
import { formatMoney } from "@/lib/quotes/calc";
import { reverseTransaction } from "./actions";

export function MovementList({ rows, accounts, projects, names }: {
  rows: Movement[];
  accounts: Map<string, string>;
  projects: Map<string, string>;
  names: Map<string, string>;
}) {
  if (!rows.length) return <p className="text-sm text-ink-muted">Sin movimientos.</p>;
  return (
    <ul className="divide-y divide-line">
      {rows.map((m) => {
        const label = m.kind === "cobro" ? `Cobro · ${paymentStages.label(m.payment_stage)}`
          : m.kind === "gasto" ? `Gasto · ${expenseCategories.label(m.category)}` : transactionKinds.label(m.kind);
        const sign = m.signed_amount >= 0 ? "+" : "−";
        return (
          <li key={m.id} className={`py-3 text-sm ${m.is_reversed ? "opacity-60" : ""}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold">
                  {label}
                  {m.is_reversal ? <> <Badge tone="amber">Corrección</Badge></> : null}
                  {m.is_reversed ? <> <Badge tone="neutral">Corregido</Badge></> : null}
                </p>
                <p className="text-xs text-ink-muted">
                  N.º {m.number} · {formatDate(m.occurred_on)} · {accounts.get(m.account_id) ?? ""}
                  {m.project_id ? <> · <Link href={`/app/proyectos/${m.project_id}`} className="text-brand-blue hover:underline">{projects.get(m.project_id) ?? "proyecto"}</Link></> : null}
                  {m.supplier_name ? ` · ${m.supplier_name}` : ""}{m.document_ref ? ` · ${m.document_ref}` : ""}
                  {m.created_by ? ` · ${names.get(m.created_by) ?? ""}` : ""}
                </p>
                {m.description ? <p className="text-xs">{m.description}</p> : null}
                {m.reason ? <p className="text-xs text-warning">Motivo: {m.reason}</p> : null}
              </div>
              <p className={`whitespace-nowrap font-heading text-base font-bold ${m.signed_amount >= 0 ? "text-success" : "text-ink"}`}>
                {sign} {formatMoney(Math.abs(m.signed_amount))}
              </p>
            </div>
            {!m.is_reversal && !m.is_reversed ? (
              <details className="mt-1">
                <summary className="cursor-pointer text-xs text-brand-blue">Corregir (anular)</summary>
                <div className="mt-2 max-w-md">
                  <ActionForm action={reverseTransaction.bind(null, m.id)} submitLabel="Anular este movimiento" variant="secondary">
                    <p className="text-xs text-ink-muted">
                      Se registra un movimiento contrario por {formatMoney(m.amount)} ({incomeKinds.includes(m.kind) ? "sale" : "vuelve"} de la cuenta). Luego registra el correcto.
                    </p>
                    <Field label="Motivo" name="reason" required maxLength={500} placeholder="Monto mal escrito, era de otro proyecto…" />
                  </ActionForm>
                </div>
              </details>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
