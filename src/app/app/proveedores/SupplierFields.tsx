import { supplierKinds } from "@/config/operations";
import { Field, FormGrid, Select, TextArea } from "@/components/ui/Fields";
import type { SupplierRow } from "@/lib/operations/load";

export function SupplierFields({ s }: { s?: SupplierRow }) {
  return (
    <>
      <Field label="Nombre" name="name" required maxLength={150} defaultValue={s?.name} placeholder="Novocentro Zurita" />
      <FormGrid>
        <Select label="Qué nos da" name="kind" options={supplierKinds.list} defaultValue={s?.kind ?? "materiales"} />
        <Field label="Ciudad" name="city" maxLength={80} defaultValue={s?.city ?? ""} placeholder="Manta" />
        <Field label="Persona de contacto" name="contact_name" maxLength={120} defaultValue={s?.contact_name ?? ""} />
        <Field label="WhatsApp" name="whatsapp" type="tel" maxLength={40} defaultValue={s?.whatsapp ?? ""} placeholder="099 123 4567" />
        <Field label="Teléfono" name="phone" type="tel" maxLength={40} defaultValue={s?.phone ?? ""} />
        <Field label="Correo" name="email" type="email" maxLength={150} defaultValue={s?.email ?? ""} />
        <Field label="RUC" name="ruc" maxLength={20} defaultValue={s?.ruc ?? ""} />
        <Field label="Dirección" name="address" maxLength={300} defaultValue={s?.address ?? ""} />
      </FormGrid>
      <Field label="Forma de pago" name="payment_terms" maxLength={500} defaultValue={s?.payment_terms ?? ""} placeholder="Contado, transferencia, crédito 30 días…" />
      <TextArea label="Notas" name="notes" maxLength={2000} defaultValue={s?.notes ?? ""} />
    </>
  );
}
