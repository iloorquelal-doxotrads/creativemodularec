import { priorities, taskKinds, taskRecurrences } from "@/config/domain";
import { CheckboxGroup, Field, FormGrid, Select, TextArea } from "@/components/ui/Fields";
import { toDateTimeInput } from "@/lib/dates";

export type TaskValues = {
  project_id?: string | null; title?: string; description?: string | null; kind?: string; priority?: string;
  starts_at?: string | null; ends_at?: string | null; due_date?: string | null; estimated_hours?: number | null; recurrence?: string;
};

type Opt = { value: string; label: string };

export function TaskFields({
  v = {}, projects, team, assignees = [], openTasks, dependsOn = [],
}: { v?: TaskValues; projects: Opt[]; team: Opt[]; assignees?: string[]; openTasks: Opt[]; dependsOn?: string[] }) {
  return (
    <>
      <Field label="Qué hay que hacer" name="title" defaultValue={v.title} required maxLength={200} placeholder="Instalar cocina" />
      <FormGrid>
        <Select label="Proyecto" name="project_id" defaultValue={v.project_id ?? ""} placeholder="— Sin proyecto (tarea general) —" options={projects} />
        <Select label="Tipo" name="kind" options={taskKinds.list} defaultValue={v.kind ?? "general"} />
      </FormGrid>
      <CheckboxGroup label="¿Quién la hace?" name="assignees" options={team} defaultChecked={assignees} hint="Puedes elegir a varias personas. Si alguien ya está ocupado a esa hora, el sistema te avisa." />
      <FormGrid>
        <Field label="Inicio" name="starts_at" type="datetime-local" defaultValue={toDateTimeInput(v.starts_at)} hint="Con inicio y fin aparece en el calendario." />
        <Field label="Fin" name="ends_at" type="datetime-local" defaultValue={toDateTimeInput(v.ends_at)} />
        <Field label="Fecha límite" name="due_date" type="date" defaultValue={v.due_date ?? ""} />
        <Field label="Horas estimadas" name="estimated_hours" inputMode="decimal" defaultValue={v.estimated_hours ?? ""} />
        <Select label="Prioridad" name="priority" options={priorities.list} defaultValue={v.priority ?? "media"} />
        <Select label="¿Se repite?" name="recurrence" options={taskRecurrences.list} defaultValue={v.recurrence ?? "ninguna"} hint="Útil para mantenimiento de equipos." />
      </FormGrid>
      {openTasks.length ? (
        <label className="block text-sm font-medium">
          Depende de (debe terminarse antes)
          <select name="depends_on" multiple defaultValue={dependsOn} className="mt-1 block h-28 w-full rounded-[var(--radius-control)] border border-line bg-white px-2 py-1 text-sm">
            {openTasks.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          <span className="mt-1 block text-xs font-normal text-ink-muted">Mantén presionado Ctrl (o el dedo en el teléfono) para elegir varias.</span>
        </label>
      ) : null}
      <TextArea label="Detalles" name="description" defaultValue={v.description ?? ""} maxLength={5000} placeholder="Medidas, materiales, dirección, contacto…" />
    </>
  );
}
