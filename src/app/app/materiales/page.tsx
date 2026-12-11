import { Suspense } from "react";
import Link from "next/link";
import { materialCategories, materialUnits } from "@/config/quotes";
import { ActionForm } from "@/components/ui/ActionForm";
import { Card, PageHeader, PageLoading } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireOwner } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/quotes/calc";
import { getMaterials } from "@/lib/quotes/load";
import { getSuppliers } from "@/lib/operations/load";
import { createMaterial } from "./actions";
import { MaterialFields, PriceFields } from "./MaterialFields";

export const metadata = { title: "Materiales" };

export default function Page({ searchParams }: PageProps<"/app/materiales">) {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Materiales" subtitle="Catálogo con precios reales. Cada precio nuevo se guarda con su fecha; las cotizaciones viejas no cambian." />
      <Suspense fallback={<PageLoading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/app/materiales">["searchParams"] }) {
  await requireOwner();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const [all, suppliers] = await Promise.all([getMaterials(), getSuppliers()]);
  const rows = q ? all.filter((m) => [m.name, m.color, m.brand, m.supplier_code].some((v) => v?.toLowerCase().includes(q))) : all;

  return (
    <div className="space-y-4">
      <Card>
        <details open={!all.length}>
          <summary className="cursor-pointer font-heading font-bold text-brand-deep">+ Agregar material</summary>
          <div className="mt-4">
            <ActionForm action={createMaterial} submitLabel="Guardar material">
              <MaterialFields suppliers={suppliers} />
              <fieldset className="space-y-3 rounded-lg border border-line p-3">
                <legend className="px-1 text-sm font-semibold">Precio (opcional, se puede poner después)</legend>
                <PriceFields withSupplier={false} />
              </fieldset>
            </ActionForm>
          </div>
        </details>
      </Card>

      <form className="flex gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="Buscar por nombre, color o código" aria-label="Buscar material"
          className="block w-full rounded-[var(--radius-control)] border border-line bg-white px-3 py-2.5 text-base sm:text-sm" />
        <button className="rounded-[var(--radius-control)] border border-brand-deep px-4 text-sm font-semibold text-brand-deep">Buscar</button>
      </form>

      {!rows.length ? (
        <EmptyState title={q ? "No hay materiales con esa búsqueda" : "Aún no hay materiales"} body="Agrega los materiales que compras con el precio de la factura." />
      ) : (
        materialCategories.list.filter((c) => rows.some((m) => m.category === c.value)).map((c) => (
          <Card key={c.value}>
            <h2 className="mb-2 font-heading text-lg font-bold">{c.label}</h2>
            <ul className="divide-y divide-line">
              {rows.filter((m) => m.category === c.value).map((m) => (
                <li key={m.id}>
                  <Link href={`/app/materiales/${m.id}`} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 hover:bg-blue-50/50">
                    <span className="min-w-0">
                      <span className="block font-semibold text-brand-deep">{m.name}</span>
                      <span className="text-xs text-ink-muted">
                        {[m.supplier_name, m.supplier_code ? `cód. ${m.supplier_code}` : null].filter(Boolean).join(" · ") || "Sin proveedor"}
                      </span>
                    </span>
                    <span className="text-right text-sm">
                      {m.price ? (
                        <>
                          <span className="font-semibold">{formatMoney(m.price.price_with_vat)}</span>
                          <span className="text-ink-muted"> / {materialUnits.label(m.unit)} con IVA</span>
                          <span className="block text-xs text-ink-muted">{formatMoney(m.price.price)} sin IVA · {formatDate(m.price.valid_from)}</span>
                        </>
                      ) : <span className="text-warning">Sin precio</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        ))
      )}
    </div>
  );
}
