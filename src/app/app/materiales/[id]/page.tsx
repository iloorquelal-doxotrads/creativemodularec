import { Suspense } from "react";
import { notFound } from "next/navigation";
import { materialCategories, materialUnits } from "@/config/quotes";
import { ActionForm } from "@/components/ui/ActionForm";
import { buttonClasses } from "@/components/ui/Button";
import { Badge, Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { requireOwner } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { isUuid } from "@/lib/forms";
import { formatMoney } from "@/lib/quotes/calc";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getMaterials } from "@/lib/quotes/load";
import { getMovements, getStock, getSuppliers } from "@/lib/operations/load";
import { getOpenProjectOptions } from "@/lib/data";
import { Field } from "@/components/ui/Fields";
import { formatQty } from "@/lib/quotes/calc";
import { setMinStock } from "../../inventario/actions";
import { MovementForm } from "../../inventario/MovementForm";
import { MovementTable } from "../../inventario/MovementTable";
import { addPrice, setMaterialArchived, updateMaterial } from "../actions";
import { MaterialFields, PriceFields } from "../MaterialFields";

export const metadata = { title: "Material" };

export default function Page({ params }: PageProps<"/app/materiales/[id]">) {
  return (
    <div className="mx-auto max-w-4xl">
      <Suspense fallback={<PageLoading />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: { params: PageProps<"/app/materiales/[id]">["params"] }) {
  await requireOwner();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const m = (await getMaterials({ includeArchived: true })).find((x) => x.id === id);
  if (!m) notFound();
  const supabase = await createSupabaseServerClient();
  const [suppliers, stockRows, movements, projects] = await Promise.all([
    getSuppliers(), getStock(), getMovements({ materialId: id, limit: 30 }), getOpenProjectOptions(),
  ]);
  const stock = stockRows.find((s) => s.material_id === id);
  const { data: history } = await supabase
    .from("material_prices")
    .select("id, price, vat_pct, price_with_vat, valid_from, supplier_name, source, created_at")
    .eq("material_id", id)
    .order("valid_from", { ascending: false })
    .order("created_at", { ascending: false });

  return (
    <>
      <PageHeader
        back={{ href: "/app/materiales", label: "Materiales" }}
        title={m.name}
        subtitle={`${materialCategories.label(m.category)} · se compra por ${materialUnits.label(m.unit)}`}
        actions={m.archived_at ? <Badge tone="neutral">Archivado</Badge> : null}
      />
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          <Card>
            <CardTitle>Precio vigente</CardTitle>
            {m.price ? (
              <p className="text-sm">
                <span className="font-heading text-3xl font-bold text-brand-deep">{formatMoney(m.price.price_with_vat)}</span>{" "}
                con IVA por {materialUnits.label(m.unit)} · {formatMoney(m.price.price)} sin IVA ({m.price.vat_pct} % IVA)
                <span className="block text-ink-muted">Desde {formatDate(m.price.valid_from)}{m.price.source ? ` · ${m.price.source}` : ""}</span>
              </p>
            ) : <p className="text-sm text-warning">Todavía no tiene precio.</p>}
            <details className="mt-4 border-t border-line pt-4" open={!m.price}>
              <summary className="cursor-pointer text-sm font-semibold text-brand-blue">Registrar precio nuevo</summary>
              <div className="mt-3">
                <ActionForm action={addPrice.bind(null, m.id)} submitLabel="Guardar precio" resetOnSuccess>
                  <PriceFields />
                </ActionForm>
              </div>
            </details>
          </Card>
          <Card>
            <CardTitle>Historial de precios</CardTitle>
            {history?.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-ink-muted">
                    <tr><th className="py-1 pr-3">Fecha</th><th className="pr-3 text-right">Sin IVA</th><th className="pr-3 text-right">Con IVA</th><th>Fuente</th></tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {history.map((h) => (
                      <tr key={h.id}>
                        <td className="py-2 pr-3">{formatDate(h.valid_from)}</td>
                        <td className="pr-3 text-right">{formatMoney(h.price)}</td>
                        <td className="pr-3 text-right">{formatMoney(h.price_with_vat)}</td>
                        <td className="text-ink-muted">{[h.supplier_name, h.source].filter(Boolean).join(" · ")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="text-sm text-ink-muted">Sin precios todavía.</p>}
          </Card>
        </div>
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardTitle>En bodega</CardTitle>
            <p className={`font-heading text-3xl font-bold ${stock?.below_min ? "text-warning" : "text-brand-deep"}`}>
              {formatQty(stock?.stock ?? 0)} <span className="text-base font-normal text-ink-muted">{materialUnits.label(m.unit)}</span>
            </p>
            {stock?.below_min ? <p className="text-sm text-warning">⚠️ Está por debajo del mínimo ({formatQty(m.min_stock ?? 0)}).</p> : null}
            <details className="mt-3 border-t border-line pt-3">
              <summary className="cursor-pointer text-sm font-semibold text-brand-blue">Contar lo que hay</summary>
              <div className="mt-3"><MovementForm kind="ajuste" materialId={m.id} materials={[]} projects={projects} /></div>
            </details>
            <details className="mt-3 border-t border-line pt-3">
              <summary className="cursor-pointer text-sm font-semibold text-brand-blue">Mínimo para avisar “por reponer”</summary>
              <div className="mt-3">
                <ActionForm action={setMinStock.bind(null, m.id)} submitLabel="Guardar mínimo">
                  <Field label={`Mínimo (${materialUnits.label(m.unit)})`} name="min_stock" inputMode="decimal" defaultValue={m.min_stock ?? ""} hint="Vacío = sin aviso." />
                </ActionForm>
              </div>
            </details>
            {movements.length ? (
              <details className="mt-3 border-t border-line pt-3">
                <summary className="cursor-pointer text-sm font-semibold text-brand-blue">Movimientos ({movements.length})</summary>
                <div className="mt-2"><MovementTable rows={movements} showMaterial={false} /></div>
              </details>
            ) : null}
          </Card>
          <Card>
            <details>
              <summary className="cursor-pointer font-heading font-bold text-brand-deep">Datos del material</summary>
              <div className="mt-4">
                <ActionForm action={updateMaterial.bind(null, m.id)} submitLabel="Guardar cambios">
                  <MaterialFields m={m} suppliers={suppliers} />
                </ActionForm>
              </div>
            </details>
          </Card>
          <form action={setMaterialArchived.bind(null, m.id, !m.archived_at)}>
            <button className={buttonClasses("ghost")}>{m.archived_at ? "Volver a usar este material" : "Archivar (ya no se usa)"}</button>
          </form>
        </div>
      </div>
    </>
  );
}
