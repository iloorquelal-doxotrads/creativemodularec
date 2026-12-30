import { postChannels, postStatuses } from "@/config/growth";
import { Field, FormGrid, Select, TextArea } from "@/components/ui/Fields";

export type PostValues = {
  title?: string; channel?: string; status?: string; planned_on?: string | null; published_on?: string | null;
  portfolio_item_id?: string | null; caption?: string | null; link?: string | null; notes?: string | null;
};

export function PostFields({ v, items, full = false }: { v?: PostValues; items: { id: string; title: string }[]; full?: boolean }) {
  return (
    <>
      <Field label="Tema de la publicación" name="title" required maxLength={200} defaultValue={v?.title} placeholder="Antes y después: cocina en L" />
      <FormGrid>
        <Select label="Dónde" name="channel" defaultValue={v?.channel ?? "instagram_feed"} options={postChannels.list} />
        <Field label="Fecha planeada" name="planned_on" type="date" defaultValue={v?.planned_on ?? ""} />
        <Select label="Trabajo del portafolio (fotos)" name="portfolio_item_id" placeholder="— Ninguno —" defaultValue={v?.portfolio_item_id ?? ""}
          options={items.map((i) => ({ value: i.id, label: i.title }))} />
        {full ? <Select label="Estado" name="status" defaultValue={v?.status ?? "idea"} options={postStatuses.list} /> : null}
      </FormGrid>
      <TextArea label="Texto (caption)" name="caption" rows={full ? 8 : 3} maxLength={2200} defaultValue={v?.caption ?? ""} />
      {full ? (
        <FormGrid>
          <Field label="Fecha en que se publicó" name="published_on" type="date" defaultValue={v?.published_on ?? ""} hint="Si la marcas como Publicada sin fecha, se pone hoy." />
          <Field label="Enlace de la publicación" name="link" type="url" maxLength={500} defaultValue={v?.link ?? ""} placeholder="https://www.instagram.com/p/…" />
        </FormGrid>
      ) : null}
      <TextArea label="Notas" name="notes" rows={2} maxLength={2000} defaultValue={v?.notes ?? ""} placeholder="Ideas, música, a quién etiquetar…" />
    </>
  );
}
