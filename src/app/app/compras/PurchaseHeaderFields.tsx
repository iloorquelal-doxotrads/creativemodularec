import { Field, FormGrid, Select } from "@/components/ui/Fields";
import type { ProjectOption } from "@/lib/data";
import type { SupplierRow } from "@/lib/operations/load";

export function PurchaseHeaderFields({ suppliers, projects, values }: {
  suppliers: SupplierRow[]; projects: ProjectOption[];
  values?: { supplier_id?: string | null; project_id?: string | null; needed_by?: string | null; notes?: string | null };
}) {
  return (
    <>
      <FormGrid>
        <Select label="¿Para qué proyecto?" name="project_id" placeholder="— Para bodega / general —" defaultValue={values?.project_id ?? ""}
          options={projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))} />
        <Select label="¿A quién se compra?" name="supplier_id" placeholder="— Todavía no sé —" defaultValue={values?.supplier_id ?? ""}
          options={suppliers.map((s) => ({ value: s.id, label: s.name }))} />
        <Field label="¿Para cuándo hace falta?" name="needed_by" type="date" defaultValue={values?.needed_by ?? ""} />
      </FormGrid>
      <Field label="Nota (opcional)" name="notes" maxLength={1000} defaultValue={values?.notes ?? ""} placeholder="Color exacto, medida, urgencia…" />
    </>
  );
}
