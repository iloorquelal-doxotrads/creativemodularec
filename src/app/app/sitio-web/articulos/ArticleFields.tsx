import { Field, FormGrid, Select, TextArea } from "@/components/ui/Fields";
import { services } from "@/config/services";
import { articleKinds } from "@/lib/articles";

export type ArticleValues = { title?: string; excerpt?: string; body?: string; kind?: string; service_slug?: string | null };

export function ArticleFields({ v }: { v?: ArticleValues }) {
  return (
    <>
      <Field label="Título" name="title" required maxLength={150} defaultValue={v?.title} />
      <FormGrid>
        <Select label="Sección" name="kind" defaultValue={v?.kind ?? "tendencia"} options={Object.entries(articleKinds).map(([value, label]) => ({ value, label }))} />
        <Select label="Tema" name="service_slug" placeholder="— General —" defaultValue={v?.service_slug ?? ""} options={services.map((s) => ({ value: s.slug, label: s.name }))} />
      </FormGrid>
      <TextArea label="Resumen (una o dos frases)" name="excerpt" required maxLength={300} rows={2} defaultValue={v?.excerpt} />
      <TextArea label="Texto" name="body" required maxLength={20000} rows={18} defaultValue={v?.body}
        hint="Deja una línea en blanco entre párrafos. Empieza con ## para un subtítulo, con - para una lista, y usa **así** para negrita." />
    </>
  );
}
