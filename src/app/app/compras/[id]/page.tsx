import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { paymentMethods } from "@/config/finance";
import { purchaseStatuses, purchaseStatusTone } from "@/config/operations";
import { materialUnits } from "@/config/quotes";
import { ActionForm } from "@/components/ui/ActionForm";
import { buttonClasses } from "@/components/ui/Button";
import { Badge, Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { Field, FormGrid, Select } from "@/components/ui/Fields";
import { requireOwner } from "@/lib/auth";
import { formatDate, todayInEcuador } from "@/lib/dates";
import { getAccountBalances } from "@/lib/finance/load";
import { isUuid } from "@/lib/forms";
import { getPurchase } from "@/lib/operations/load";
import { purchaseMessage, whatsappWithText } from "@/lib/operations/message";
import { formatMoney, formatQty } from "@/lib/quotes/calc";
import { getQuoteSettings } from "@/lib/quotes/load";
import { approvePurchase, closePurchase, receivePurchase, updatePurchase } from "../actions";
import { ItemsEditor } from "../ItemsEditor";
import { getPurchaseFormData } from "../load";
import { PurchaseHeaderFields } from "../PurchaseHeaderFields";

export const metadata = { title: "Compra" };

export default function Page({ params }: PageProps<"/app/compras/[id]">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<PageLoading />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: { params: PageProps<"/app/compras/[id]">["params"] }) {
  await requireOwner();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const p = await getPurchase(id);
  if (!p) notFound();
  const open = p.status === "pedida" || p.status === "aprobada";
  const [settings, accounts, formData] = await Promise.all([
    getQuoteSettings(),
    open ? getAccountBalances() : Promise.resolve([]),
    open ? getPurchaseFormData() : Promise.resolve(null),
  ]);
  const estimated = p.purchase_items.reduce((s, i) => s + (i.unit_cost ?? 0) * i.quantity, 0);
  const missingPrice = p.purchase_items.some((i) => i.unit_cost === null);
  const message = purchaseMessage(p.purchase_items, { business: settings?.business_name, notes: p.notes });
  const wa = whatsappWithText(p.suppliers?.whatsapp ?? p.suppliers?.phone, message);
  const defaultAccount = (accounts.find((a) => /guayaquil/i.test(a.name)) ?? accounts.find((a) => a.kind === "banco") ?? accounts[0])?.account_id;

  return (
    <>
      <PageHeader
        back={{ href: "/app/compras", label: "Compras" }}
        title={`Compra N.º ${p.number}`}
        subtitle={[p.suppliers?.name ?? "Proveedor por definir", p.projects ? `${p.projects.code} · ${p.projects.name}` : "Para bodega / general"].join(" · ")}
        actions={<Badge tone={purchaseStatusTone[p.status]}>{purchaseStatuses.label(p.status)}</Badge>}
      />
      <div className="space-y-4">
        {p.status === "pedida" ? (
          <form action={approvePurchase.bind(null, p.id)}>
            <button className={buttonClasses("primary", "w-full py-4 text-lg")}>✅ Aprobar: hay que comprarlo</button>
          </form>
        ) : null}

        <Card>
          <CardTitle>Lo que se pide</CardTitle>
          <ul className="divide-y divide-line">
            {p.purchase_items.map((i) => (
              <li key={i.id} className="flex items-baseline justify-between gap-3 py-2.5">
                <span className="text-base">
                  <span className="font-bold">{formatQty(i.quantity)} {materialUnits.label(i.unit)}</span> · {i.material_id
                    ? <Link href={`/app/materiales/${i.material_id}`} className="text-brand-deep hover:underline">{i.description}</Link>
                    : i.description}
                </span>
                <span className="shrink-0 text-xs text-ink-muted">{i.unit_cost !== null ? `≈ ${formatMoney(i.unit_cost * i.quantity)}` : ""}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 border-t border-line pt-2 text-sm text-ink-muted">
            Costo estimado con precios del catálogo: <strong className="text-ink">{formatMoney(estimated)}</strong>
            {missingPrice ? " (hay cosas sin precio)" : ""}
          </p>
          {p.notes ? <p className="mt-2 text-sm">📝 {p.notes}</p> : null}
          {p.needed_by ? <p className="mt-1 text-sm">📅 Hace falta el {formatDate(p.needed_by)}</p> : null}
          {open ? (
            <a href={wa} target="_blank" rel="noreferrer" className={buttonClasses("secondary", "mt-4 w-full border-emerald-400 text-success hover:bg-emerald-50")}>
              💬 Mandar el pedido por WhatsApp{p.suppliers ? ` a ${p.suppliers.name}` : ""}
            </a>
          ) : null}
        </Card>

        {p.status === "recibida" ? (
          <Card>
            <CardTitle>Recibida el {formatDate(p.received_on)}</CardTitle>
            <ul className="space-y-1 text-sm">
              <li>{p.amount_paid !== null ? <>Se pagó <strong>{formatMoney(p.amount_paid)}</strong>{p.document_ref ? ` · factura ${p.document_ref}` : ""} (ya está en <Link className="text-brand-blue underline" href="/app/finanzas/movimientos">Finanzas</Link>)</> : "No se registró el gasto aquí."}</li>
              <li>{p.to_stock ? "Los materiales del catálogo entraron a la bodega." : p.projects ? "Fue directo al proyecto (no pasó por bodega)." : "No se guardó en bodega."}</li>
            </ul>
          </Card>
        ) : null}
        {p.closed_reason ? <Card><p className="text-sm"><strong>{purchaseStatuses.label(p.status)}:</strong> {p.closed_reason}</p></Card> : null}

        {open ? (
          <Card>
            <CardTitle>🛒 Ya lo compramos</CardTitle>
            <ActionForm action={receivePurchase.bind(null, p.id)} submitLabel="Guardar compra recibida">
              <FormGrid>
                <Field label="Cuánto se pagó en total (USD)" name="amount" inputMode="decimal" placeholder={estimated ? formatMoney(estimated).replace(" $", "") : "91,07"}
                  hint="Con IVA, como dice la factura. Vacío = no registrar el gasto ahora." />
                <Field label="Fecha" name="received_on" type="date" defaultValue={todayInEcuador()} />
                <Select label="Salió de" name="account_id" defaultValue={defaultAccount} options={accounts.map((a) => ({ value: a.account_id, label: a.name }))} />
                <Select label="Forma de pago" name="method" options={paymentMethods.list} defaultValue="transferencia" />
                <Field label="N.º de factura" name="document_ref" maxLength={100} placeholder="008-001-28291" />
              </FormGrid>
              <label className="flex items-start gap-3 rounded-xl border border-line p-3 text-base">
                <input type="checkbox" name="to_stock" value="1" defaultChecked={!p.project_id} className="mt-1 h-5 w-5 accent-[var(--color-brand-blue)]" />
                <span>Guardar en bodega
                  <span className="block text-xs text-ink-muted">Márcalo si el material se queda guardado en el taller. Si es para un proyecto y se usa enseguida, déjalo sin marcar.</span>
                </span>
              </label>
            </ActionForm>
          </Card>
        ) : null}

        {open && formData ? (
          <>
            <Card>
              <details>
                <summary className="cursor-pointer font-heading font-bold text-brand-deep">Cambiar lo pedido</summary>
                <div className="mt-4">
                  <ActionForm action={updatePurchase.bind(null, p.id)} submitLabel="Guardar cambios">
                    <ItemsEditor catalog={formData.catalog} initial={p.purchase_items.map((i) => ({ materialId: i.material_id, description: i.description, quantity: i.quantity, unit: i.unit }))} />
                    <PurchaseHeaderFields suppliers={formData.suppliers} projects={formData.projects} values={p} />
                  </ActionForm>
                </div>
              </details>
            </Card>
            <Card>
              <details>
                <summary className="cursor-pointer text-sm font-semibold text-ink-muted">No se va a comprar</summary>
                <div className="mt-3">
                  <ActionForm action={closePurchase.bind(null, p.id)} submitLabel="Guardar" variant="secondary">
                    <input type="hidden" name="status" value="rechazada" />
                    <Field label="Motivo" name="reason" required maxLength={500} placeholder="Ya había en el taller, se canceló el trabajo…" />
                  </ActionForm>
                </div>
              </details>
            </Card>
          </>
        ) : null}
      </div>
    </>
  );
}
