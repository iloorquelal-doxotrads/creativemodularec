import { qualityChecklists, qualityResults } from "@/config/operations";
import { ActionForm } from "@/components/ui/ActionForm";
import { Badge } from "@/components/ui/Card";
import { Field, Select, TextArea } from "@/components/ui/Fields";
import { formatDateTime } from "@/lib/dates";
import type { QualityCheckRow } from "@/lib/operations/load";
import { saveQualityCheck } from "../../quality-actions";

/** Lista de revisión obligatoria (calidad en el taller o acta de entrega). */
export function QualityPanel({ taskId, stage, checks, names, canCheck }: {
  taskId: string; stage: "taller" | "entrega"; checks: QualityCheckRow[]; names: Map<string, string>; canCheck: boolean;
}) {
  const list = qualityChecklists[stage];
  return (
    <div className="space-y-4">
      {canCheck ? (
        <ActionForm action={saveQualityCheck.bind(null, taskId, stage)} submitLabel={stage === "taller" ? "Guardar revisión" : "Guardar acta de entrega"}>
          <ul className="space-y-2">
            {list.map((label, i) => (
              <li key={label}>
                <input type="hidden" name="item_label" value={label} />
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line px-3 py-3 text-base has-[:checked]:border-emerald-400 has-[:checked]:bg-emerald-50">
                  <input type="checkbox" name={`item_${i}`} value="1" className="h-6 w-6 shrink-0 accent-[var(--color-success,#059669)]" />
                  {label}
                </label>
              </li>
            ))}
          </ul>
          {stage === "entrega" ? <Field label="Nombre de quien recibe" name="received_by" maxLength={150} /> : null}
          <details className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
            <summary className="cursor-pointer text-sm font-semibold text-warning">Si algo no está bien</summary>
            <div className="mt-3 space-y-3">
              <Select label="Resultado" name="fail_result" options={qualityResults.list.filter((r) => r.value !== "aprobado")} />
              <TextArea label="¿Qué falta o qué hay que corregir?" name="notes" maxLength={2000} />
            </div>
          </details>
          <p className="text-xs text-ink-muted">Si marcas todo, la tarea queda terminada sola. Sube fotos abajo como evidencia.</p>
        </ActionForm>
      ) : null}
      {checks.length ? (
        <ul className="space-y-2 border-t border-line pt-3">
          {checks.map((c) => (
            <li key={c.id} className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-ink-muted">{names.get(c.checked_by ?? "") ?? ""} · {formatDateTime(c.created_at)}</span>
                <Badge tone={c.result === "aprobado" ? "green" : c.result === "rechazado" ? "red" : "amber"}>{qualityResults.label(c.result)}</Badge>
              </div>
              {c.result !== "aprobado" ? (
                <p className="mt-1">Falta: {c.items.filter((i) => !i.ok).map((i) => i.label).join("; ")}</p>
              ) : null}
              {c.notes ? <p className="mt-1">📝 {c.notes}</p> : null}
              {c.received_by ? <p className="mt-1">Recibió: {c.received_by}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
