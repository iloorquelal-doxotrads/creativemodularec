import { services } from "@/config/services";
import { Field, FormGrid, Select, TextArea } from "@/components/ui/Fields";
import type { ProjectOption } from "@/lib/data";

export type ItemValues = { title?: string; category?: string | null; description?: string | null; city?: string | null; year?: number | null; project_id?: string | null };

export function ItemFields({ v, projects }: { v?: ItemValues; projects: ProjectOption[] }) {
  return (
    <>
      <Field label="Título (se ve en el sitio)" name="title" required maxLength={150} defaultValue={v?.title} placeholder="Mueble de TV flotante con LED" />
      <FormGrid>
        <Select label="Tipo de trabajo" name="category" placeholder="— Elegir —" defaultValue={v?.category ?? ""}
          options={[...new Set([...services.map((s) => s.name), ...(v?.category ? [v.category] : [])])].map((s) => ({ value: s, label: s }))} />
        <Field label="Ciudad" name="city" maxLength={80} defaultValue={v?.city ?? "Manta"} />
        <Field label="Año" name="year" inputMode="numeric" maxLength={4} defaultValue={v?.year ?? new Date().getFullYear()} />
        <Select label="Proyecto (interno, no se muestra)" name="project_id" placeholder="— Ninguno —" defaultValue={v?.project_id ?? ""}
          options={projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))} />
      </FormGrid>
      <TextArea label="Descripción (se ve en el sitio)" name="description" maxLength={3000} rows={4} defaultValue={v?.description ?? ""}
        placeholder="Qué se hizo, materiales y colores. Sin datos privados del cliente." />
    </>
  );
}
