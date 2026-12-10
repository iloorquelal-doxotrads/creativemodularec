import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { costKinds, GENERAL_MARGIN, materialUnits, quoteStatuses, versionStatuses } from "@/config/quotes";
import { serviceCategories } from "@/config/services";
import { ActionForm } from "@/components/ui/ActionForm";
import { buttonClasses } from "@/components/ui/Button";
import { Badge, Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { Field, FormGrid, Select, TextArea } from "@/components/ui/Fields";
import { quoteStatusTone } from "@/components/ui/tones";
import { requireOwner } from "@/lib/auth";
import { formatDate, formatDateTime } from "@/lib/dates";
import { isUuid } from "@/lib/forms";
import { formatMoney, formatQty } from "@/lib/quotes/calc";
import { costOf, getMargins, getMaterials, getQuoteSettings, type MaterialRow } from "@/lib/quotes/load";
import {
  addCost, addItem, approveVersion, closeQuote, deleteCost, deleteItem, newVersion, refreshPrices, sendVersion,
  updateCost, updateItem, updateQuoteHeader, updateVersion,
} from "../actions";
import { loadQuote, type Cost, type Item, type QuoteData } from "../load";

export const metadata = { title: "Cotización" };

export default function Page({ params, searchParams }: PageProps<"/app/cotizaciones/[id]">) {
  return (
    <div className="mx-auto max-w-6xl">
      <Suspense fallback={<PageLoading />}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const shortKind = (k: string) => costKinds.label(k).split(" (")[0];

async function Content({ params, searchParams }: { params: PageProps<"/app/cotizaciones/[id]">["params"]; searchParams: PageProps<"/app/cotizaciones/[id]">["searchParams"] }) {
  await requireOwner();
  const { id } = await params;
  const sp = await searchParams;
  if (!isUuid(id)) notFound();
  const q = await loadQuote(id, typeof sp.v === "string" && isUuid(sp.v) ? sp.v : null);
  if (!q) notFound();
  const [settings, materials, margins] = await Promise.all([getQuoteSettings(), getMaterials(), getMargins()]);
  const v = q.current;
  const editable = v.status === "borrador" && !["aprobada", "anulada"].includes(q.status);
  const target = margins.find((m) => m.category === q.category) ?? margins.find((m) => m.category === GENERAL_MARGIN);
  const withVat = settings?.cost_includes_vat ?? true;
  const materialOptions = materials.map((m) => {
    const c = costOf(m, withVat);
    return { value: m.id, label: `${m.name} — ${c === null ? "sin precio" : `${formatMoney(c)} / ${materialUnits.label(m.unit)}`}` };
  });
  const pdfHref = `/app/cotizaciones/${q.id}/pdf?v=${v.id}`;

  return (
    <>
      <PageHeader
        back={{ href: "/app/cotizaciones", label: "Cotizaciones" }}
        title={<>Cotización N.º {q.number}</>}
        subtitle={<>
          {q.title} · <Link className="text-brand-blue hover:underline" href={`/app/clientes/${q.client?.id}`}>{q.client?.full_name}</Link>
          {q.lead ? <> · <Link className="text-brand-blue hover:underline" href={`/app/prospectos/${q.lead.id}`}>prospecto</Link></> : null}
          {q.project ? <> · <Link className="text-brand-blue hover:underline" href={`/app/proyectos/${q.project.id}`}>{q.project.code}</Link></> : null}
          {q.space ? <> · <Link className="text-brand-blue hover:underline" href={`/app/modular-studio/${q.space.id}`}>diseño</Link></> : null}
        </>}
        actions={<>
          <Badge tone={quoteStatusTone(q.status)}>{quoteStatuses.label(q.status)}</Badge>
          <Link href={pdfHref} className={buttonClasses("primary")}>📄 Ver / descargar PDF</Link>
        </>}
      />

      {q.versions.length > 1 ? (
        <nav className="mb-4 flex flex-wrap gap-2" aria-label="Versiones">
          {q.versions.map((x) => (
            <Link key={x.id} href={`/app/cotizaciones/${q.id}?v=${x.id}`}
              className={`rounded-full border px-3 py-1.5 text-sm ${x.id === v.id ? "border-brand-blue bg-blue-50 font-semibold text-brand-deep" : "border-line bg-white"}`}>
              Versión {x.version} · {versionStatuses.label(x.status)} · {formatMoney(x.totals.total)}
            </Link>
          ))}
        </nav>
      ) : null}

      {q.closed_reason ? (
        <p className="mb-4 rounded-lg bg-slate-50 px-3 py-2 text-sm">{quoteStatuses.label(q.status)}: {q.closed_reason}</p>
      ) : null}
      {!editable && v.status !== "borrador" ? (
        <p className="mb-4 rounded-lg bg-blue-50 px-3 py-2 text-sm text-brand-deep">
          Versión {v.version} {versionStatuses.label(v.status).toLowerCase()}{v.sent_at ? ` el ${formatDateTime(v.sent_at)}` : ""}. Está congelada: para cambiar algo, crea una versión nueva.
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          {q.items.map((it) => (
            <ItemCard key={it.id} it={it} editable={editable} materialOptions={materialOptions} />
          ))}
          {!q.items.length ? (
            <Card><p className="text-sm text-ink-muted">Todavía no hay artículos. Agrega lo que vas a cotizar (por ejemplo “Mueble de TV”) y luego sus costos.</p></Card>
          ) : null}
          {editable ? (
            <Card>
              <details open={!q.items.length}>
                <summary className="cursor-pointer font-heading font-bold text-brand-deep">+ Agregar artículo</summary>
                <div className="mt-4">
                  <ActionForm action={addItem.bind(null, v.id)} submitLabel="Agregar artículo" resetOnSuccess>
                    <ItemFields />
                  </ActionForm>
                </div>
              </details>
            </Card>
          ) : null}
        </div>

        <div className="space-y-4 lg:col-span-2">
          <Summary q={q} />
          <Actions q={q} editable={editable} pdfHref={pdfHref} />
          <Card>
            <CardTitle>Precio y condiciones</CardTitle>
            {editable ? (
              <ActionForm action={updateVersion.bind(null, v.id)} submitLabel="Guardar">
                <FormGrid>
                  <Field label="Margen bruto (%)" name="margin_pct" inputMode="decimal" defaultValue={v.margin_pct ?? ""}
                    hint={target ? `Objetivo para ${target.category === GENERAL_MARGIN ? "todo" : target.category}: ${target.margin_pct} %` : "No tienes márgenes configurados todavía."} />
                  <Field label="IVA que se cobra (%)" name="vat_pct" inputMode="decimal" defaultValue={v.vat_pct} hint="0 = no se cobra IVA." />
                  <Field label="Desperdicio (%)" name="waste_pct" inputMode="decimal" defaultValue={v.waste_pct} hint="Sobre material y canto." />
                  <Field label="Costos indirectos (%)" name="indirect_pct" inputMode="decimal" defaultValue={v.indirect_pct} hint="Luz, local, herramientas…" />
                  <Field label="Fecha" name="quote_date" type="date" defaultValue={v.quote_date} />
                  <Field label="Válida por (días)" name="validity_days" inputMode="numeric" defaultValue={v.validity_days ?? ""} />
                </FormGrid>
                <Field label="Tiempo de entrega estimado" name="delivery_estimate" maxLength={300} defaultValue={v.delivery_estimate ?? ""} placeholder="15 días laborables desde el anticipo" />
                <TextArea label="Medidas" name="measurements" maxLength={2000} defaultValue={v.measurements ?? ""} />
                <TextArea label="Alcance / incluye" name="scope" maxLength={4000} defaultValue={v.scope ?? ""} placeholder="Transporte e instalación incluidos…" />
                <TextArea label="Forma de pago" name="payment_terms" maxLength={2000} defaultValue={v.payment_terms ?? ""} />
                <TextArea label="Condiciones" name="conditions" maxLength={4000} defaultValue={v.conditions ?? ""} />
                <TextArea label="Garantía" name="warranty" maxLength={2000} defaultValue={v.warranty ?? ""} />
                {q.space ? (
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="show_render" defaultChecked={v.show_render} className="h-4 w-4 accent-[var(--color-brand-blue)]" />
                    Mostrar la imagen 3D del diseño en el PDF
                  </label>
                ) : <input type="hidden" name="show_render" value={v.show_render ? "on" : ""} />}
                <TextArea label="Notas internas (no salen en el PDF)" name="internal_notes" maxLength={4000} defaultValue={v.internal_notes ?? ""} />
              </ActionForm>
            ) : (
              <dl className="space-y-2 text-sm">
                <Row label="Margen" value={v.margin_pct === null ? "—" : `${v.margin_pct} %`} />
                <Row label="Desperdicio / indirectos" value={`${v.waste_pct} % / ${v.indirect_pct} %`} />
                <Row label="IVA" value={`${v.vat_pct} %`} />
                <Row label="Fecha" value={formatDate(v.quote_date)} />
                <Row label="Validez" value={v.validity_days ? `${v.validity_days} días` : "—"} />
                <Row label="Entrega" value={v.delivery_estimate ?? "—"} />
                <Row label="Forma de pago" value={v.payment_terms ?? "—"} />
                {v.internal_notes ? <Row label="Notas internas" value={v.internal_notes} /> : null}
              </dl>
            )}
          </Card>
          {editable ? (
            <Card>
              <details>
                <summary className="cursor-pointer text-sm font-semibold text-brand-blue">Cambiar título o tipo de servicio</summary>
                <div className="mt-3">
                  <ActionForm action={updateQuoteHeader.bind(null, q.id)} submitLabel="Guardar" variant="secondary">
                    <Field label="Qué se cotiza" name="title" required maxLength={200} defaultValue={q.title} />
                    <Select label="Tipo de servicio" name="category" placeholder="— Elegir —" defaultValue={q.category ?? ""}
                      options={[...new Set([...serviceCategories, ...(q.category ? [q.category] : [])])].map((s) => ({ value: s, label: s }))} />
                  </ActionForm>
                </div>
              </details>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="whitespace-pre-line text-right font-medium">{value}</dd>
    </div>
  );
}

function Summary({ q }: { q: QuoteData }) {
  const t = q.current.totals;
  return (
    <Card>
      <CardTitle>Resumen (versión {q.current.version})</CardTitle>
      <dl className="space-y-2 text-sm">
        <Row label="Costo total" value={formatMoney(t.total_cost)} />
        <Row label="Precio (sin IVA)" value={formatMoney(t.subtotal)} />
        {t.vat_amount > 0 ? <Row label={`IVA ${q.current.vat_pct} %`} value={formatMoney(t.vat_amount)} /> : null}
        <div className="flex justify-between gap-3 border-t border-line pt-2 text-base">
          <dt className="font-semibold">Total para el cliente</dt>
          <dd className="font-heading text-xl font-bold text-brand-deep">{formatMoney(t.total)}</dd>
        </div>
        <Row label="Ganancia bruta" value={`${formatMoney(t.gross_profit)}${t.gross_margin_pct === null ? "" : ` (${t.gross_margin_pct} %)`}`} />
      </dl>
      <div className="mt-3 space-y-2">
        {q.current.margin_pct === null && t.items_without_price > 0 ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-warning">Falta el margen: escríbelo en “Precio y condiciones”.</p>
        ) : null}
        {t.unpriced_costs > 0 ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-warning">
            {t.unpriced_costs === 1 ? "1 costo está" : `${t.unpriced_costs} costos están`} en 0 $. Revísalos antes de enviar.
          </p>
        ) : null}
      </div>
    </Card>
  );
}

function Actions({ q, editable, pdfHref }: { q: QuoteData; editable: boolean; pdfHref: string }) {
  const v = q.current;
  const latest = q.versions[q.versions.length - 1];
  const canNewVersion = latest.status !== "borrador" && !["aprobada", "anulada"].includes(q.status);
  return (
    <Card>
      <CardTitle>¿Qué sigue?</CardTitle>
      <div className="space-y-4 text-sm">
        {editable ? (
          <>
            <ActionForm action={sendVersion.bind(null, q.id, v.id)} submitLabel="Lista: marcar como enviada al cliente" pendingLabel="Guardando…">
              <p className="text-ink-muted">Revisa el <Link href={pdfHref} className="text-brand-blue hover:underline">PDF</Link>. Al marcarla como enviada queda congelada y el prospecto pasa a “Cotización enviada”.</p>
            </ActionForm>
            <ActionForm action={refreshPrices.bind(null, v.id)} submitLabel="Actualizar costos al precio de hoy" variant="secondary">
              <p className="text-ink-muted">Usa el precio más reciente del catálogo de Materiales en los costos que vienen de él.</p>
            </ActionForm>
          </>
        ) : null}
        {v.status === "enviada" && !["aprobada", "anulada"].includes(q.status) ? (
          <ActionForm action={approveVersion.bind(null, q.id, v.id)} submitLabel="✓ El cliente aprobó esta versión" pendingLabel="Creando proyecto…">
            <p className="text-ink-muted">Se crea (o se actualiza) el proyecto con el valor contratado de {formatMoney(v.totals.total)} y queda “Esperando anticipo”.</p>
          </ActionForm>
        ) : null}
        {canNewVersion ? (
          <ActionForm action={newVersion.bind(null, q.id)} submitLabel="Hacer cambios (nueva versión)" variant="secondary">
            <p className="text-ink-muted">Copia la última versión con sus precios para que la ajustes. La anterior queda guardada tal cual.</p>
          </ActionForm>
        ) : null}
        {q.status === "aprobada" && q.project ? (
          <p>Aprobada el {formatDate(v.decided_at)}. Proyecto: <Link href={`/app/proyectos/${q.project.id}`} className="font-semibold text-brand-blue hover:underline">{q.project.code} · {q.project.name}</Link></p>
        ) : null}
        {!["aprobada", "anulada", "rechazada"].includes(q.status) ? (
          <details className="border-t border-line pt-3">
            <summary className="cursor-pointer text-ink-muted">El cliente no aceptó / anular</summary>
            <div className="mt-3">
              <ActionForm action={closeQuote.bind(null, q.id)} submitLabel="Guardar" variant="secondary">
                <Select label="Qué pasó" name="status" options={[{ value: "rechazada", label: "El cliente no aceptó" }, { value: "anulada", label: "Anular (error o duplicada)" }]} />
                <Field label="Motivo" name="reason" required maxLength={1000} placeholder="Le pareció caro, eligió otro proveedor…" />
              </ActionForm>
            </div>
          </details>
        ) : null}
      </div>
    </Card>
  );
}

function ItemFields({ it }: { it?: Item }) {
  return (
    <>
      <FormGrid>
        <Field label="Artículo" name="name" required maxLength={200} defaultValue={it?.name} placeholder="Mueble de TV" />
        <Field label="Cantidad" name="qty" inputMode="decimal" defaultValue={it?.qty ?? 1} />
      </FormGrid>
      <TextArea label="Descripción para el cliente" name="description" maxLength={3000} defaultValue={it?.description ?? ""}
        placeholder={"Mueble de medidas 1700 × 2700 mm\nMelamina 15 mm del color a elección\nIncluye luces LED e interruptor"} hint="Una línea por detalle." />
      <details className="rounded-lg border border-line p-3">
        <summary className="cursor-pointer text-sm font-semibold">Precio a mano (ajuste autorizado)</summary>
        <div className="mt-3">
          <FormGrid>
            <Field label="Precio unitario a mano (USD)" name="manual_unit_price" inputMode="decimal" defaultValue={it?.manual_unit_price ?? ""} hint="Vacío = se calcula con el margen." />
            <Field label="Motivo" name="manual_reason" maxLength={500} defaultValue={it?.manual_reason ?? ""} placeholder="Descuento acordado" />
          </FormGrid>
        </div>
      </details>
    </>
  );
}

function CostFields({ c, materialOptions }: { c?: Cost; materialOptions: { value: string; label: string }[] }) {
  return (
    <>
      <Select label="Del catálogo de materiales" name="material_id" placeholder="— No es del catálogo —" defaultValue={c?.material_id ?? ""} options={materialOptions}
        hint="Si eliges un material y dejas el costo vacío, se usa su precio de hoy." />
      {c ? (
        <>
          <input type="hidden" name="orig_material_id" value={c.material_id ?? ""} />
          <input type="hidden" name="orig_price_id" value={c.material_price_id ?? ""} />
          <input type="hidden" name="orig_unit_cost" value={c.unit_cost} />
        </>
      ) : null}
      <FormGrid>
        <Select label="Tipo de costo" name="kind" placeholder={c ? undefined : "— Según el material —"} defaultValue={c?.kind ?? ""} options={costKinds.list} />
        <Field label="Descripción" name="description" maxLength={300} defaultValue={c?.description ?? ""} hint={c ? undefined : "Vacío = nombre del material."} />
        <Field label="Cantidad (por unidad del artículo)" name="qty" inputMode="decimal" defaultValue={c?.qty ?? 1} />
        <Field label="Unidad" name="unit" maxLength={30} defaultValue={c?.unit ?? ""} placeholder="plancha, metro, día…" />
        <Field label="Costo unitario (USD)" name="unit_cost" inputMode="decimal" defaultValue={c ? c.unit_cost : ""} />
      </FormGrid>
    </>
  );
}

function ItemCard({ it, editable, materialOptions }: { it: Item; editable: boolean; materialOptions: { value: string; label: string }[] }) {
  const t = it.t;
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-heading text-lg font-bold">{it.name}{it.qty !== 1 ? <span className="text-ink-muted"> × {formatQty(it.qty)}</span> : null}</h2>
          {it.description ? <p className="mt-1 whitespace-pre-line text-sm text-ink-muted">{it.description}</p> : null}
        </div>
        <div className="text-right">
          <p className="font-heading text-xl font-bold text-brand-deep">{t.line_total === null ? "—" : formatMoney(t.line_total)}</p>
          <p className="text-xs text-ink-muted">{t.unit_price === null ? "Falta margen" : `${formatMoney(t.unit_price)} c/u`}</p>
          {it.manual_unit_price !== null ? <Badge tone="amber">Precio a mano: {it.manual_reason}</Badge> : null}
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[520px] text-sm">
          <thead className="text-left text-xs text-ink-muted">
            <tr><th className="py-1 pr-2">Costo (por unidad)</th><th className="pr-2 text-right">Cant.</th><th className="pr-2 text-right">C. unit.</th><th className="text-right">Total</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {it.costs.map((c) => (
              <tr key={c.id} className={c.unit_cost === 0 && c.qty > 0 ? "bg-amber-50" : ""}>
                <td className="py-2 pr-2">
                  <span className="block">{c.description}</span>
                  <span className="text-xs text-ink-muted">{shortKind(c.kind)}{c.material_id ? " · catálogo" : ""}</span>
                  {editable ? (
                    <details className="mt-1">
                      <summary className="cursor-pointer text-xs text-brand-blue">Editar</summary>
                      <div className="mt-2 rounded-lg border border-line bg-white p-3">
                        <ActionForm action={updateCost.bind(null, c.id)} submitLabel="Guardar costo" variant="secondary">
                          <CostFields c={c} materialOptions={materialOptions} />
                        </ActionForm>
                        <form action={deleteCost.bind(null, c.id)} className="mt-2">
                          <button className="text-xs text-danger hover:underline">Quitar este costo</button>
                        </form>
                      </div>
                    </details>
                  ) : null}
                </td>
                <td className="pr-2 text-right align-top">{formatQty(c.qty)} {c.unit ?? ""}</td>
                <td className="pr-2 text-right align-top">{formatMoney(c.unit_cost)}</td>
                <td className="text-right align-top">{formatMoney(c.total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="text-sm">
            {t.waste_cost > 0 ? <tr><td colSpan={3} className="pt-2 text-right text-ink-muted">Desperdicio</td><td className="pt-2 text-right">{formatMoney(t.waste_cost)}</td></tr> : null}
            {t.indirect_cost > 0 ? <tr><td colSpan={3} className="text-right text-ink-muted">Indirectos</td><td className="text-right">{formatMoney(t.indirect_cost)}</td></tr> : null}
            <tr className="font-semibold"><td colSpan={3} className="pt-1 text-right">Costo por unidad</td><td className="pt-1 text-right">{formatMoney(t.unit_cost)}</td></tr>
          </tfoot>
        </table>
      </div>

      {editable ? (
        <div className="mt-4 space-y-2 border-t border-line pt-3">
          <details>
            <summary className="cursor-pointer text-sm font-semibold text-brand-blue">+ Agregar costo</summary>
            <div className="mt-3">
              <ActionForm action={addCost.bind(null, it.id)} submitLabel="Agregar costo" resetOnSuccess>
                <CostFields materialOptions={materialOptions} />
              </ActionForm>
            </div>
          </details>
          <details>
            <summary className="cursor-pointer text-sm text-ink-muted">Editar artículo</summary>
            <div className="mt-3">
              <ActionForm action={updateItem.bind(null, it.id)} submitLabel="Guardar artículo" variant="secondary">
                <ItemFields it={it} />
              </ActionForm>
              <form action={deleteItem.bind(null, it.id)} className="mt-3">
                <button className="text-sm text-danger hover:underline">Quitar este artículo (y sus costos)</button>
              </form>
            </div>
          </details>
        </div>
      ) : null}
    </Card>
  );
}

export type { MaterialRow };
