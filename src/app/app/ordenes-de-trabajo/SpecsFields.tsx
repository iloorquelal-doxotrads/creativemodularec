import { Field, FormGrid, Select, TextArea } from "@/components/ui/Fields";

export type SpecsValues = {
  title?: string; specs?: string | null; board?: string | null; edge?: string | null; hardware?: string | null;
  studio_space_id?: string | null; due_date?: string | null; notes?: string | null;
};

export function SpecsFields({ v, designs }: { v?: SpecsValues; designs: { id: string; label: string }[] }) {
  return (
    <>
      <Field label="Qué se fabrica" name="title" required maxLength={200} defaultValue={v?.title} placeholder="Mueble de TV 2,40 m" />
      <TextArea label="Detalle para el taller (medidas, cantidades, cómo va)" name="specs" maxLength={5000} rows={4} defaultValue={v?.specs ?? ""}
        placeholder={"Ancho 2,40 m × alto 0,45 m × fondo 0,40 m\n2 puertas abatibles y 2 cajones\nLED en el panel de atrás"} />
      <FormGrid>
        <Field label="Tablero y color" name="board" maxLength={200} defaultValue={v?.board ?? ""} placeholder="Melamina 15 mm Novokor blanco" />
        <Field label="Canto" name="edge" maxLength={200} defaultValue={v?.edge ?? ""} placeholder="Canto blanco 19 mm" />
        <Field label="Herrajes y jaladeras" name="hardware" maxLength={500} defaultValue={v?.hardware ?? ""} placeholder="Bisagras cierre lento, jaladera negra 96 mm" />
        <Field label="Para cuándo debe estar lista" name="due_date" type="date" defaultValue={v?.due_date ?? ""} />
        {designs.length ? (
          <Select label="Diseño de Modular Studio (lista de piezas)" name="studio_space_id" placeholder="— Ninguno —"
            defaultValue={v?.studio_space_id ?? ""} options={designs.map((d) => ({ value: d.id, label: d.label }))} />
        ) : null}
      </FormGrid>
      <Field label="Nota (opcional)" name="notes" maxLength={2000} defaultValue={v?.notes ?? ""} />
    </>
  );
}
