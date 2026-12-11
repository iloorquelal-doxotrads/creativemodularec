import { ActionForm } from "@/components/ui/ActionForm";
import { Field, FormGrid, Select } from "@/components/ui/Fields";
import { todayInEcuador } from "@/lib/dates";
import type { ProjectOption } from "@/lib/data";
import { createMovement } from "./actions";

export type MovementKind = "salida" | "sobrante" | "ajuste" | "compra";

const copy: Record<MovementKind, { submit: string; qty: string; qtyHint?: string; notes: string }> = {
  salida: { submit: "Guardar salida", qty: "¿Cuánto sale?", notes: "Nota (opcional)" },
  sobrante: { submit: "Guardar sobrante", qty: "¿Cuánto volvió?", notes: "Nota (opcional): medida del retazo, estado…" },
  ajuste: { submit: "Guardar conteo", qty: "¿Cuánto hay de verdad?", qtyHint: "Cuéntalo en el taller. El sistema corrige la diferencia.", notes: "Motivo" },
  compra: { submit: "Guardar entrada", qty: "¿Cuánto entró?", notes: "Nota (opcional)" },
};

export function MovementForm({ kind, materials, projects, materialId }: {
  kind: MovementKind; materials: { id: string; label: string }[]; projects: ProjectOption[]; materialId?: string;
}) {
  const c = copy[kind];
  return (
    <ActionForm action={createMovement} submitLabel={c.submit} resetOnSuccess>
      <input type="hidden" name="kind" value={kind} />
      {materialId ? <input type="hidden" name="material_id" value={materialId} /> : (
        <Select label="Material" name="material_id" required placeholder="— Elegir —" options={materials.map((m) => ({ value: m.id, label: m.label }))} />
      )}
      <FormGrid>
        <Field label={c.qty} name="quantity" inputMode="decimal" required hint={c.qtyHint} className="text-lg" />
        {kind === "salida" || kind === "sobrante" ? (
          <Select label={kind === "salida" ? "Para qué proyecto" : "De qué proyecto"} name="project_id" required={kind === "salida"}
            placeholder="— Elegir —" options={projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))} />
        ) : null}
        <Field label="Fecha" name="occurred_on" type="date" defaultValue={todayInEcuador()} />
      </FormGrid>
      <Field label={c.notes} name="notes" maxLength={500} required={kind === "ajuste"} />
    </ActionForm>
  );
}
