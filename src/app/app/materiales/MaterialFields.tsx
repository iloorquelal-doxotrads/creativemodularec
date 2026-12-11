import { materialCategories, materialUnits } from "@/config/quotes";
import { Field, FormGrid, Select, TextArea } from "@/components/ui/Fields";
import type { MaterialRow } from "@/lib/quotes/load";

export function MaterialFields({ m, suppliers = [] }: { m?: MaterialRow; suppliers?: { id: string; name: string }[] }) {
  return (
    <>
      <Field label="Nombre" name="name" required maxLength={200} defaultValue={m?.name} placeholder="Tablero melamina 15 mm blanco 2,14 × 2,44 m" />
      <FormGrid>
        <Select label="Categoría" name="category" options={materialCategories.list} defaultValue={m?.category ?? "tablero"} />
        <Select label="Se compra por" name="unit" options={materialUnits.list} defaultValue={m?.unit ?? "plancha"} />
        <Field label="Marca" name="brand" maxLength={100} defaultValue={m?.brand ?? ""} />
        <Field label="Color" name="color" maxLength={100} defaultValue={m?.color ?? ""} />
        <Field label="Espesor (mm)" name="thickness_mm" inputMode="decimal" defaultValue={m?.thickness_mm ?? ""} />
        <div className="grid grid-cols-2 gap-2">
          <Field label="Ancho (mm)" name="width_mm" inputMode="numeric" defaultValue={m?.width_mm ?? ""} hint="Para planchas." />
          <Field label="Largo (mm)" name="length_mm" inputMode="numeric" defaultValue={m?.length_mm ?? ""} />
        </div>
        {suppliers.length ? (
          <Select label="Proveedor habitual" name="supplier_id" placeholder="— Ninguno —" options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
            defaultValue={m?.supplier_id ?? (m ? "" : suppliers.find((s) => /novocentro/i.test(s.name))?.id ?? "")} />
        ) : (
          <Field label="Proveedor" name="supplier_name" maxLength={150} defaultValue={m?.supplier_name ?? ""} placeholder="Novocentro Zurita" />
        )}
        <Field label="Código del proveedor" name="supplier_code" maxLength={60} defaultValue={m?.supplier_code ?? ""} />
      </FormGrid>
      <TextArea label="Notas" name="notes" maxLength={2000} defaultValue={m?.notes ?? ""} />
    </>
  );
}

export function PriceFields({ withSupplier = true }: { withSupplier?: boolean }) {
  return (
    <FormGrid>
      <Field label="Precio por unidad SIN IVA (USD)" name="price" inputMode="decimal" placeholder="39,13" hint="Como sale en la factura, ya con descuento." />
      <Field label="IVA de la compra (%)" name="vat_pct" inputMode="decimal" defaultValue="15" />
      <Field label="Fecha del precio" name="valid_from" type="date" hint="Vacío = hoy" />
      <Field label="Factura o fuente" name="source" maxLength={200} placeholder="Factura 008-001-28291" />
      {withSupplier ? <Field label="Proveedor (si es otro)" name="price_supplier" maxLength={150} /> : null}
    </FormGrid>
  );
}
