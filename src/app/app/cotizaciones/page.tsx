import { Suspense } from "react";
import Link from "next/link";
import { quoteStatuses } from "@/config/quotes";
import { ButtonLink } from "@/components/ui/Button";
import { Badge, PageHeader, PageLoading } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { quoteStatusTone } from "@/components/ui/tones";
import { requireOwner } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/quotes/calc";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Cotizaciones" };

type Row = {
  id: string; number: number; title: string; status: string; created_at: string;
  clients: { full_name: string } | null;
  quotation_versions: { id: string; version: number; status: string; quote_date: string }[];
};

export default function Page({ searchParams }: PageProps<"/app/cotizaciones">) {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Cotizaciones"
        subtitle="Precio = costo ÷ (1 − margen). Cada versión enviada al cliente queda guardada tal cual."
        actions={<>
          <ButtonLink href="/app/configuracion/cotizaciones" variant="secondary">Márgenes y datos</ButtonLink>
          <ButtonLink href="/app/cotizaciones/nueva">+ Nueva cotización</ButtonLink>
        </>}
      />
      <Suspense fallback={<PageLoading />}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const filters = [
  { value: "", label: "En curso" },
  { value: "aprobada", label: "Aprobadas" },
  { value: "cerradas", label: "No aceptadas / anuladas" },
  { value: "todas", label: "Todas" },
];

async function List({ searchParams }: { searchParams: PageProps<"/app/cotizaciones">["searchParams"] }) {
  await requireOwner();
  const sp = await searchParams;
  const f = typeof sp.ver === "string" ? sp.ver : "";
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("quotations")
    .select("id, number, title, status, created_at, clients(full_name), quotation_versions!quotation_versions_quotation_id_fkey(id, version, status, quote_date)")
    .is("archived_at", null)
    .order("number", { ascending: false })
    .limit(300);
  if (f === "") query = query.in("status", ["borrador", "enviada"]);
  else if (f === "aprobada") query = query.eq("status", "aprobada");
  else if (f === "cerradas") query = query.in("status", ["rechazada", "anulada"]);
  const { data, error } = await query;
  if (error) return <p className="text-sm text-danger">No se pudieron cargar las cotizaciones. Intenta de nuevo.</p>;
  const rows = (data ?? []) as unknown as Row[];
  const latest = rows.map((r) => [...r.quotation_versions].sort((a, b) => b.version - a.version)[0]).filter(Boolean);
  const { data: tots } = latest.length
    ? await supabase.from("quotation_version_totals").select("version_id, total").in("version_id", latest.map((v) => v.id))
    : { data: [] };
  const totalOf = new Map((tots ?? []).map((t) => [t.version_id as string, Number(t.total)]));

  return (
    <div className="space-y-4">
      <nav className="flex flex-wrap gap-2" aria-label="Filtro">
        {filters.map((x) => (
          <Link key={x.value} href={x.value ? `/app/cotizaciones?ver=${x.value}` : "/app/cotizaciones"}
            className={`rounded-full border px-3 py-1.5 text-sm ${f === x.value ? "border-brand-blue bg-blue-50 font-semibold text-brand-deep" : "border-line bg-white"}`}>
            {x.label}
          </Link>
        ))}
      </nav>
      {!rows.length ? (
        <EmptyState title="No hay cotizaciones aquí" body="Crea una desde un prospecto, desde un diseño de Modular Studio o con el botón “Nueva cotización”." />
      ) : (
        <ul className="divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white">
          {rows.map((r) => {
            const v = [...r.quotation_versions].sort((a, b) => b.version - a.version)[0];
            return (
              <li key={r.id}>
                <Link href={`/app/cotizaciones/${r.id}`} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-blue-50/50">
                  <span className="min-w-0">
                    <span className="block font-semibold text-brand-deep">N.º {r.number} · {r.title}</span>
                    <span className="text-xs text-ink-muted">
                      {r.clients?.full_name} · {formatDate(v?.quote_date ?? r.created_at)}{v && v.version > 1 ? ` · versión ${v.version}` : ""}
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="font-semibold">{v ? formatMoney(totalOf.get(v.id) ?? 0) : "—"}</span>
                    <Badge tone={quoteStatusTone(r.status)}>{quoteStatuses.label(r.status)}</Badge>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
