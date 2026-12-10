import { eventKinds } from "@/config/domain";
import { CheckboxGroup, Field, FormGrid, Select, TextArea } from "@/components/ui/Fields";
import { toDateTimeInput } from "@/lib/dates";

type Opt = { value: string; label: string };
export type EventValues = { title?: string; kind?: string; project_id?: string | null; starts_at?: string | null; ends_at?: string | null; location?: string | null; notes?: string | null };

export function EventFields({ v = {}, projects, team, attendees = [], defaultStart = "" }: { v?: EventValues; projects: Opt[]; team: Opt[]; attendees?: string[]; defaultStart?: string }) {
  return (
    <>
      <FormGrid>
        <Field label="Título" name="title" defaultValue={v.title} required maxLength={200} placeholder="Entrega de tableros del proveedor" />
        <Select label="Tipo" name="kind" options={eventKinds.list} defaultValue={v.kind ?? "otro"} />
        <Field label="Inicio" name="starts_at" type="datetime-local" required defaultValue={v.starts_at ? toDateTimeInput(v.starts_at) : defaultStart} />
        <Field label="Fin" name="ends_at" type="datetime-local" required defaultValue={toDateTimeInput(v.ends_at)} />
        <Select label="Proyecto" name="project_id" defaultValue={v.project_id ?? ""} placeholder="— Ninguno —" options={projects} />
        <Field label="Lugar" name="location" defaultValue={v.location ?? ""} maxLength={300} />
      </FormGrid>
      <CheckboxGroup label="Personas que participan" name="attendees" options={team} defaultChecked={attendees} hint="Se usan para detectar choques de horario." />
      <TextArea label="Notas" name="notes" defaultValue={v.notes ?? ""} maxLength={3000} />
    </>
  );
}
