import { Suspense } from "react";
import Link from "next/link";
import { materialCategories, materialUnits } from "@/config/quotes";
import { ButtonLink } from "@/components/ui/Button";
import { Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireOwner } from "@/lib/auth";
import { getOpenProjectOptions } from "@/lib/data";
import { getMovements, getStock } from "@/lib/operations/load";
import { formatQty } from "@/lib/quotes/calc";
import { MovementForm, type MovementKind } from "./MovementForm";
import { MovementTable } from "./MovementTable";

export const metadata = { title: "Bodega" };

const tabs: { kind: MovementKind; icon: string; label: string }[] = [
  { kind: "salida", icon: "📤", label: "Sacar para un proyecto" },
  { kind: "sobrante", icon: "↩️", label: "Guardar sobrante" },
  { kind: "ajuste", icon: "🔢", label: "Contar lo que hay" },
];

export default function Page({ searchParams }: PageProps<"/app/inventario">) {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Bodega" subtitle="Lo que hay guardado en el taller. Entra con las compras y los sobrantes; sale para los proyectos." />
      <Suspense fallback={<PageLoading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/app/inventario">["searchParams"] }) {
  await requireOwner();
  const sp = await searchParams;
  const kind = tabs.find((t) => t.kind === sp.tipo)?.kind ?? null;
  const showAll = sp.todo === "1";
  const [stock, movements, projects] = await Promise.all([getStock(), getMovements({ limit: 40 }), getOpenProjectOptions()]);
  const low = stock.filter((s) => s.below_min);
  const visible = showAll ? stock : stock.filter((s) => s.movements > 0 || s.min_stock !== null);
  const materials = stock.map((s) => ({ id: s.material_id, label: `${s.name} (hay ${formatQty(s.stock)})` }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        {tabs.map((t) => (
          <Link key={t.kind} href={kind === t.kind ? "/app/inventario" : `/app/inventario?tipo=${t.kind}`}
            className={`flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border p-2 text-center text-sm font-bold shadow-sm sm:text-base ${kind === t.kind ? "border-brand-blue bg-blue-50 text-brand-deep" : "border-line bg-white text-brand-deep hover:bg-blue-50"}`}>
            <span aria-hidden className="text-3xl">{t.icon}</span>{t.label}
          </Link>
        ))}
      </div>

      {kind ? (
        <Card>
          <CardTitle>{tabs.find((t) => t.kind === kind)?.label}</CardTitle>
          <MovementForm kind={kind} materials={materials} projects={projects} />
        </Card>
      ) : null}

      {low.length ? (
        <Card className="border-amber-300">
          <CardTitle action={<ButtonLink href="/app/compras/nueva" variant="secondary">Pedir material</ButtonLink>}>⚠️ Por reponer ({low.length})</CardTitle>
          <ul className="divide-y divide-line">
            {low.map((s) => (
              <li key={s.material_id} className="flex justify-between gap-3 py-2 text-sm">
                <Link href={`/app/materiales/${s.material_id}`} className="font-semibold text-brand-deep">{s.name}</Link>
                <span>hay {formatQty(s.stock)} · mínimo {formatQty(s.min_stock ?? 0)} {materialUnits.label(s.unit)}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card>
        <CardTitle action={<Link href={showAll ? "/app/inventario" : "/app/inventario?todo=1"} className="text-sm text-brand-blue hover:underline">
          {showAll ? "Ver solo lo que tiene movimientos" : "Ver todos los materiales"}</Link>}>
          Qué hay
        </CardTitle>
        {!visible.length ? (
          <EmptyState title="La bodega está vacía en el sistema" body="Cuando recibas una compra marca “Guardar en bodega”, o usa “Contar lo que hay” para cargar lo que ya tienen en el taller." />
        ) : (
          materialCategories.list.filter((c) => visible.some((s) => s.category === c.value)).map((c) => (
            <div key={c.value} className="mb-3">
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">{c.label}</h3>
              <ul className="divide-y divide-line">
                {visible.filter((s) => s.category === c.value).map((s) => (
                  <li key={s.material_id}>
                    <Link href={`/app/materiales/${s.material_id}`} className="flex items-baseline justify-between gap-3 py-2 hover:bg-blue-50/50">
                      <span className="text-sm">{s.name}</span>
                      <span className={`shrink-0 text-base font-bold ${s.below_min ? "text-warning" : s.stock > 0 ? "text-brand-deep" : "text-ink-muted"}`}>
                        {formatQty(s.stock)} <span className="text-xs font-normal text-ink-muted">{materialUnits.label(s.unit)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </Card>

      <Card>
        <CardTitle>Últimos movimientos</CardTitle>
        {movements.length ? <MovementTable rows={movements} /> : <p className="text-sm text-ink-muted">Sin movimientos todavía.</p>}
      </Card>
    </div>
  );
}
