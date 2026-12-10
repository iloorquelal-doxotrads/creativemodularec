import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { site } from "@/config/site";
import { addDays, formatDate } from "@/lib/dates";
import { formatMoney, formatQty } from "@/lib/quotes/calc";
import type { QuoteSettings } from "@/lib/quotes/load";
import type { SpaceData } from "../modular-studio/load";
import { PrintButton } from "../modular-studio/views/PrintButton";
import { Proposal3D } from "../modular-studio/views/Proposal3D";
import type { QuoteData } from "./load";

/** Cotización para el cliente (se guarda como PDF desde el navegador). */
export function QuoteDocument({ q, settings, space }: { q: QuoteData; settings: QuoteSettings | null; space: SpaceData | null }) {
  const v = q.current;
  const t = v.totals;
  const draft = v.status === "borrador";
  const company = settings?.business_name ?? site.name;
  const validUntil = v.validity_days ? addDays(v.quote_date, v.validity_days) : null;
  const sections: { title: string; body: string | null }[] = [
    { title: "Medidas", body: v.measurements },
    { title: "Alcance", body: v.scope },
    { title: "Tiempo de entrega", body: v.delivery_estimate },
    { title: "Forma de pago", body: v.payment_terms },
    { title: "Condiciones", body: v.conditions },
    { title: "Garantía", body: v.warranty },
  ];

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/app/cotizaciones/${q.id}?v=${v.id}`} className="text-sm text-brand-blue hover:underline">← Volver a la cotización</Link>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs text-ink-muted">En el cuadro de imprimir elige “Guardar como PDF”.</p>
          <PrintButton />
        </div>
      </div>
      {draft ? (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-warning print:hidden">
          Esta versión todavía es un borrador. Cuando la envíes, márcala como enviada para que quede guardada tal cual.
        </p>
      ) : null}

      <article className="relative space-y-6 rounded-[var(--radius-card)] bg-white p-5 text-[13px] text-ink shadow-[var(--shadow-card)] sm:p-10 print:p-0 print:shadow-none">
        {draft ? (
          <p aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center text-7xl font-black uppercase tracking-widest text-slate-200/70 [transform:rotate(-20deg)]">Borrador</p>
        ) : null}
        <header className="relative flex flex-wrap items-start justify-between gap-6 border-b-4 border-brand-blue pb-5">
          <Logo height={80} />
          <div className="text-right">
            <h1 className="font-heading text-4xl font-light text-brand-deep">Cotización</h1>
            <p className="mt-1 font-semibold">{company}</p>
            {settings?.phone ? <p>{settings.phone}</p> : null}
            {settings?.email ? <p>{settings.email}</p> : null}
            {settings?.ruc ? <p>RUC: {settings.ruc}</p> : null}
            {settings?.address ? <p>{settings.address}</p> : null}
            {settings?.social || settings?.tax_note ? (
              <p>{[settings.social, settings.tax_note ? `(${settings.tax_note})` : null].filter(Boolean).join(" ")}</p>
            ) : null}
          </div>
        </header>

        <section className="relative grid gap-4 sm:grid-cols-2">
          <div>
            <p className="font-semibold">Para</p>
            <p className="text-base">{q.client?.full_name}</p>
            {q.client?.city || q.client?.address ? <p className="text-ink-muted">{[q.client.address, q.client.city].filter(Boolean).join(", ")}</p> : null}
            <p className="mt-2 font-semibold text-brand-deep">{q.title}</p>
          </div>
          <dl className="grid grid-cols-[auto_auto] justify-end gap-x-8 gap-y-1 text-right">
            <dt className="font-semibold">Cotización #</dt><dd>{q.number}{q.versions.length > 1 ? `-${v.version}` : ""}</dd>
            <dt className="font-semibold">Fecha</dt><dd>{formatDate(v.quote_date)}</dd>
            {validUntil ? <><dt className="font-semibold">Válida hasta</dt><dd>{formatDate(validUntil)}</dd></> : null}
          </dl>
        </section>

        {space && v.show_render && space.layout.modules.length ? (
          <section className="relative print:break-inside-avoid">
            <Proposal3D layout={space.layout} style={space.style} />
            <p className="mt-1 text-xs text-ink-muted">Imagen de referencia del diseño. Colores y texturas finales según el material elegido.</p>
          </section>
        ) : null}

        <table className="relative w-full text-left">
          <thead>
            <tr className="bg-brand-deep text-white" style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}>
              <th className="px-3 py-2 font-normal">Artículo</th>
              <th className="px-3 py-2 text-center font-normal">Cantidad</th>
              <th className="px-3 py-2 text-right font-normal">Precio</th>
              <th className="px-3 py-2 text-right font-normal">Importe</th>
            </tr>
          </thead>
          <tbody>
            {q.items.map((it) => (
              <tr key={it.id} className="border-b border-line align-top print:break-inside-avoid">
                <td className="px-3 py-3">
                  <p className="font-semibold">{it.name}</p>
                  {it.description ? <p className="mt-1 whitespace-pre-line leading-relaxed text-ink-muted">{it.description}</p> : null}
                </td>
                <td className="px-3 py-3 text-center">{formatQty(it.qty)}</td>
                <td className="whitespace-nowrap px-3 py-3 text-right">{formatMoney(it.t.unit_price)}</td>
                <td className="whitespace-nowrap px-3 py-3 text-right">{formatMoney(it.t.line_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <section className="relative ml-auto w-full max-w-xs space-y-1">
          <div className="flex justify-between px-3 py-1"><span>Total parcial</span><span>{formatMoney(t.subtotal)}</span></div>
          {v.vat_pct > 0 ? <div className="flex justify-between px-3 py-1"><span>IVA {v.vat_pct} %</span><span>{formatMoney(t.vat_amount)}</span></div> : null}
          <div className="flex justify-between bg-blue-50 px-3 py-2 text-base font-bold" style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}>
            <span>Total general</span><span className="text-brand-deep">{formatMoney(t.total)}</span>
          </div>
        </section>

        <section className="relative space-y-3 print:break-inside-avoid">
          {sections.filter((s) => s.body).map((s) => (
            <div key={s.title}>
              <p className="font-semibold text-brand-deep">{s.title}</p>
              <p className="whitespace-pre-line leading-relaxed">{s.body}</p>
            </div>
          ))}
          {v.validity_days ? <p className="text-ink-muted">Esta cotización es válida por {v.validity_days} días desde su fecha.</p> : null}
        </section>

        <section className="relative grid gap-10 pt-10 sm:grid-cols-2 print:break-inside-avoid">
          <div>
            <div className="border-t border-ink pt-1">{company}</div>
            <p className="text-xs text-ink-muted">{formatDate(v.quote_date)}</p>
          </div>
          <div>
            <div className="border-t border-ink pt-1">Aceptación del cliente</div>
            <p className="text-xs text-ink-muted">Nombre, firma y fecha</p>
          </div>
        </section>

        <footer className="relative border-t border-line pt-3 text-center text-xs italic text-brand-deep">“{site.slogan}”</footer>
      </article>
    </div>
  );
}
