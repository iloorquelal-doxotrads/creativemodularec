import { Suspense } from "react";
import { GENERAL_MARGIN } from "@/config/quotes";
import { serviceCategories } from "@/config/services";
import { ActionForm } from "@/components/ui/ActionForm";
import { Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { Field, FormGrid, Select, TextArea } from "@/components/ui/Fields";
import { requireOwner } from "@/lib/auth";
import { formatMoney } from "@/lib/quotes/calc";
import { getMargins, getMaterials, getQuoteSettings } from "@/lib/quotes/load";
import { deleteMargin, saveMargin, updateQuoteSettings } from "./actions";

export const metadata = { title: "Márgenes y datos de cotización" };

export default function Page() {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Márgenes y datos de cotización" back={{ href: "/app/cotizaciones", label: "Cotizaciones" }}
        subtitle="Lo que se usa al crear cada cotización nueva. Cambiar algo aquí no altera cotizaciones ya hechas." />
      <Suspense fallback={<PageLoading />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const user = await requireOwner();
  const [s, margins, materials] = await Promise.all([getQuoteSettings(), getMargins(), getMaterials()]);
  const admin = user.isAdmin;
  const boards = materials.filter((m) => m.unit === "plancha").map((m) => ({ value: m.id, label: `${m.name}${m.price ? ` — ${formatMoney(m.price.price_with_vat)}` : " — sin precio"}${m.width_mm && m.length_mm ? "" : " (sin medidas)"}` }));
  const edges = materials.filter((m) => m.category === "canto").map((m) => ({ value: m.id, label: m.name }));
  const free = [GENERAL_MARGIN, ...serviceCategories].filter((c) => !margins.some((m) => m.category === c));

  return (
    <div className="space-y-4">
      <Card>
        <CardTitle>Márgenes objetivo</CardTitle>
        <p className="mb-3 text-sm text-ink-muted">
          Precio = costo ÷ (1 − margen). “{GENERAL_MARGIN}” se usa cuando el tipo de servicio no tiene un margen propio. En cada cotización se puede cambiar.
        </p>
        {margins.length ? (
          <ul className="mb-4 divide-y divide-line rounded-lg border border-line">
            {margins.map((m) => (
              <li key={m.category} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span>{m.category}</span>
                <span className="flex items-center gap-3">
                  <strong>{m.margin_pct} %</strong>
                  {admin ? <form action={deleteMargin.bind(null, m.category)}><button className="text-xs text-danger hover:underline">Quitar</button></form> : null}
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-warning">Todavía no hay márgenes. Empieza por “{GENERAL_MARGIN}”.</p>}
        {admin ? (
          <ActionForm action={saveMargin} submitLabel="Guardar margen" variant="secondary" resetOnSuccess>
            <FormGrid>
              <Select label="Tipo de servicio" name="category" options={[...margins.map((m) => m.category), ...free].map((c) => ({ value: c, label: c }))} defaultValue={free[0] ?? GENERAL_MARGIN} />
              <Field label="Margen bruto (%)" name="margin_pct" inputMode="decimal" required />
            </FormGrid>
          </ActionForm>
        ) : <p className="text-sm text-ink-muted">Solo Ivanna (administradora) cambia los márgenes.</p>}
      </Card>

      {admin && s ? (
        <Card>
          <CardTitle>Datos de la cotización</CardTitle>
          <ActionForm action={updateQuoteSettings} submitLabel="Guardar">
            <fieldset className="space-y-3">
              <legend className="font-heading font-bold text-brand-deep">Empresa (encabezado del PDF)</legend>
              <FormGrid>
                <Field label="Nombre" name="business_name" required maxLength={150} defaultValue={s.business_name} />
                <Field label="Teléfono" name="phone" maxLength={40} defaultValue={s.phone ?? ""} />
                <Field label="Correo" name="email" maxLength={150} defaultValue={s.email ?? ""} />
                <Field label="RUC" name="ruc" maxLength={20} defaultValue={s.ruc ?? ""} />
                <Field label="Redes" name="social" maxLength={100} defaultValue={s.social ?? ""} />
                <Field label="Régimen / nota tributaria" name="tax_note" maxLength={200} defaultValue={s.tax_note ?? ""} placeholder="Contribuyente régimen RIMPE" />
              </FormGrid>
              <Field label="Dirección" name="address" maxLength={300} defaultValue={s.address ?? ""} />
            </fieldset>
            <fieldset className="space-y-3">
              <legend className="font-heading font-bold text-brand-deep">Cálculo</legend>
              <FormGrid>
                <Field label="IVA que se cobra al cliente (%)" name="vat_pct" inputMode="decimal" defaultValue={s.vat_pct} hint="0 = no se cobra IVA. Confírmalo con tu contador." />
                <Field label="Próximo número de cotización" name="next_number" inputMode="numeric" required defaultValue={s.next_number} />
                <Field label="Desperdicio por defecto (%)" name="default_waste_pct" inputMode="decimal" defaultValue={s.default_waste_pct} hint="Sobre material y canto." />
                <Field label="Costos indirectos por defecto (%)" name="default_indirect_pct" inputMode="decimal" defaultValue={s.default_indirect_pct} />
              </FormGrid>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" name="cost_includes_vat" defaultChecked={s.cost_includes_vat} className="mt-0.5 h-4 w-4 accent-[var(--color-brand-blue)]" />
                <span>El IVA que pago al comprar materiales es parte de mi costo <span className="block text-xs text-ink-muted">Márcalo si no recuperas ese IVA (lo normal en RIMPE). Así el costo usa el precio con IVA.</span></span>
              </label>
            </fieldset>
            <fieldset className="space-y-3">
              <legend className="font-heading font-bold text-brand-deep">Textos que se copian a cada cotización nueva</legend>
              <Field label="Válida por (días)" name="validity_days" inputMode="numeric" defaultValue={s.validity_days ?? ""} />
              <TextArea label="Forma de pago" name="payment_terms" maxLength={2000} defaultValue={s.payment_terms ?? ""} />
              <TextArea label="Condiciones" name="conditions" maxLength={4000} defaultValue={s.conditions ?? ""} />
              <TextArea label="Garantía" name="warranty" maxLength={2000} defaultValue={s.warranty ?? ""} />
            </fieldset>
            <fieldset className="space-y-3">
              <legend className="font-heading font-bold text-brand-deep">Para cotizar diseños de Modular Studio</legend>
              <FormGrid>
                <Select label="Tablero por defecto" name="default_board_material_id" placeholder="— Ninguno —" defaultValue={s.default_board_material_id ?? ""} options={boards}
                  hint="Necesita ancho y largo para calcular planchas." />
                <Select label="Canto por defecto" name="default_edge_material_id" placeholder="— Ninguno —" defaultValue={s.default_edge_material_id ?? ""} options={edges} />
              </FormGrid>
            </fieldset>
          </ActionForm>
        </Card>
      ) : null}
    </div>
  );
}
