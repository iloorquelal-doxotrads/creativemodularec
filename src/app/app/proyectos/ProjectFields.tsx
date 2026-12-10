import { serviceCategories } from "@/config/services";
import { priorities, projectWorkflows } from "@/config/domain";
import { CheckboxGroup, Field, FormGrid, Select, TextArea } from "@/components/ui/Fields";

export type ProjectValues = {
  name?: string; furniture_type?: string | null; location?: string | null; description?: string | null; priority?: string;
  workflow?: string; start_date?: string | null; planned_delivery?: string | null; delivery_confirmed?: boolean;
  actual_delivery?: string | null; notes?: string | null;
};

export function ProjectFields({
  v = {}, team, members = [], showActual = false,
}: { v?: ProjectValues; team: { value: string; label: string }[]; members?: string[]; showActual?: boolean }) {
  return (
    <>
      <FormGrid>
        <Field label="Nombre del proyecto" name="name" defaultValue={v.name} required maxLength={200} placeholder="Cocina casa Pérez" />
        <Select label="Tipo de mueble" name="furniture_type" placeholder="— Elegir —" defaultValue={v.furniture_type ?? ""} options={serviceCategories.map((s) => ({ value: s, label: s }))} />
        <Field label="Lugar (dirección o sector)" name="location" defaultValue={v.location ?? ""} maxLength={300} />
        <Select label="Prioridad" name="priority" options={priorities.list} defaultValue={v.priority ?? "media"} />
        <Select label="Forma de trabajo" name="workflow" options={projectWorkflows.list} defaultValue={v.workflow ?? "estandar"} />
        <Field label="Inicio" name="start_date" type="date" defaultValue={v.start_date ?? ""} />
        <Field label="Entrega planificada" name="planned_delivery" type="date" defaultValue={v.planned_delivery ?? ""} />
        {showActual ? <Field label="Entrega real" name="actual_delivery" type="date" defaultValue={v.actual_delivery ?? ""} /> : null}
      </FormGrid>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="delivery_confirmed" defaultChecked={v.delivery_confirmed} className="mt-0.5 h-4 w-4" />
        <span>
          <strong>Fecha confirmada al cliente.</strong>{" "}
          <span className="text-ink-muted">Márcalo solo cuando tú apruebes prometer esa fecha. El sistema nunca la promete por su cuenta.</span>
        </span>
      </label>
      <CheckboxGroup label="Equipo del proyecto" name="members" options={team} defaultChecked={members} hint="Pueden ver el proyecto y su cliente. Quien tenga tareas en el proyecto también lo ve." />
      <TextArea label="Descripción" name="description" defaultValue={v.description ?? ""} maxLength={5000} placeholder="Medidas generales, materiales, acabados…" />
      <TextArea label="Notas internas" name="notes" defaultValue={v.notes ?? ""} maxLength={5000} />
    </>
  );
}
