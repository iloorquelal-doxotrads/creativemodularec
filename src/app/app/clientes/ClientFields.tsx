import { clientCategories, leadSources } from "@/config/domain";
import { Field, FormGrid, Select, TextArea } from "@/components/ui/Fields";

export type ClientValues = {
  full_name?: string; phone?: string | null; whatsapp?: string | null; email?: string | null; city?: string | null;
  address?: string | null; category?: string; source?: string; notes?: string | null;
};

/** Campos del cliente (se usan al crear y al editar). */
export function ClientFields({ v = {}, compact = false }: { v?: ClientValues; compact?: boolean }) {
  return (
    <>
      <FormGrid>
        {/* En el formulario de prospecto (compact) estos datos son opcionales si se elige un
            cliente existente; si se marcara "required", el navegador bloquearía el envío
            por un campo escondido. El servidor valida que haya cliente. */}
        <Field label="Nombre completo" name="full_name" defaultValue={v.full_name} required={!compact} maxLength={200} autoComplete="off" />
        <Field label="WhatsApp" name="whatsapp" defaultValue={v.whatsapp ?? ""} inputMode="tel" placeholder="099 123 4567" maxLength={40} />
        <Field label="Teléfono" name="phone" defaultValue={v.phone ?? ""} inputMode="tel" maxLength={40} />
        <Field label="Correo" name="email" type="email" defaultValue={v.email ?? ""} maxLength={200} />
        <Field label="Ciudad" name="city" defaultValue={v.city ?? ""} placeholder="Manta" maxLength={100} />
        {!compact ? <Field label="Dirección" name="address" defaultValue={v.address ?? ""} maxLength={300} /> : null}
        <Select label="Tipo de cliente" name="category" options={clientCategories.list} defaultValue={v.category ?? "residencial"} />
        <Select label="¿Cómo nos conoció?" name="source" options={leadSources.list} defaultValue={v.source ?? "otro"} />
      </FormGrid>
      {!compact ? <TextArea label="Notas" name="notes" defaultValue={v.notes ?? ""} maxLength={5000} /> : null}
      <p className="text-xs text-ink-muted">Escribe al menos un contacto: WhatsApp, teléfono o correo. El sistema avisa si el número ya existe.</p>
      <label className="flex items-center gap-2 text-xs text-ink-muted">
        <input type="checkbox" name="confirm_duplicate" /> Es otra persona aunque el número ya exista
      </label>
    </>
  );
}
