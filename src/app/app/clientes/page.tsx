import { Suspense } from "react";
import Link from "next/link";
import { clientCategories, displayCode, leadSources } from "@/config/domain";
import { ButtonLink } from "@/components/ui/Button";
import { Badge, Card, PageHeader, PageLoading } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/dates";

export const metadata = { title: "Clientes" };

type Row = {
  id: string; number: number; full_name: string; phone: string | null; whatsapp: string | null; email: string | null;
  city: string | null; category: string; source: string; created_at: string; archived_at: string | null;
};

export default function Page({ searchParams }: PageProps<"/app/clientes">) {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Clientes"
        subtitle="Personas y empresas. Un cliente puede tener varios proyectos."
        actions={<ButtonLink href="/app/clientes/nuevo">+ Nuevo cliente</ButtonLink>}
      />
      <Suspense fallback={<PageLoading />}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: { searchParams: PageProps<"/app/clientes">["searchParams"] }) {
  await requireOwner();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const category = typeof sp.tipo === "string" && clientCategories.is(sp.tipo) ? sp.tipo : "";
  const archived = sp.archivados === "1";

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("clients")
    .select("id, number, full_name, phone, whatsapp, email, city, category, source, created_at, archived_at")
    .order("created_at", { ascending: false })
    .limit(200);
  query = archived ? query.not("archived_at", "is", null) : query.is("archived_at", null);
  if (category) query = query.eq("category", category);
  if (q) {
    const safe = q.replace(/[%,()*\\]/g, " ");
    const digits = q.replace(/\D/g, "");
    const ors = [`full_name.ilike.%${safe}%`, `email.ilike.%${safe}%`, `city.ilike.%${safe}%`];
    if (digits.length >= 4) ors.push(`phone_normalized.ilike.%${digits.replace(/^0/, "")}%`, `whatsapp_normalized.ilike.%${digits.replace(/^0/, "")}%`);
    query = query.or(ors.join(","));
  }
  const { data, error } = await query;
  const rows = (data ?? []) as Row[];

  return (
    <div className="space-y-4">
      <form className="flex flex-col gap-2 sm:flex-row" role="search">
        <input
          name="q"
          defaultValue={q}
          placeholder="Buscar por nombre, teléfono, correo o ciudad"
          className="flex-1 rounded-[var(--radius-control)] border border-line bg-white px-3 py-2.5 text-base sm:text-sm"
        />
        <select name="tipo" defaultValue={category} className="rounded-[var(--radius-control)] border border-line bg-white px-3 py-2.5 text-base sm:text-sm">
          <option value="">Todos los tipos</option>
          {clientCategories.list.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
        <button className="rounded-[var(--radius-control)] bg-brand-blue px-4 py-2.5 text-sm font-semibold text-white">Buscar</button>
      </form>
      <p className="text-xs text-ink-muted">
        {archived ? <Link className="text-brand-blue hover:underline" href="/app/clientes">← Ver clientes activos</Link>
          : <Link className="text-brand-blue hover:underline" href="/app/clientes?archivados=1">Ver archivados</Link>}
      </p>

      {error ? <p className="text-sm text-danger">No se pudo cargar la lista. Intenta de nuevo.</p> : null}
      {!rows.length && !error ? (
        <EmptyState
          title={q || category ? "Sin resultados" : "Aún no hay clientes"}
          body={q || category ? "Prueba con otra búsqueda." : "Registra tu primer cliente con el botón “Nuevo cliente”."}
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {rows.map((c) => (
            <li key={c.id}>
              <Link href={`/app/clientes/${c.id}`} className="block h-full">
                <Card className="h-full transition-colors hover:border-brand-blue">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-brand-deep">{c.full_name}</p>
                      <p className="text-xs text-ink-muted">{displayCode.client(c.number)} · {c.city ?? "Sin ciudad"}</p>
                    </div>
                    <Badge tone="blue">{clientCategories.label(c.category)}</Badge>
                  </div>
                  <p className="mt-2 text-sm text-ink-muted">{c.whatsapp ?? c.phone ?? c.email}</p>
                  <p className="mt-1 text-xs text-ink-muted">Origen: {leadSources.label(c.source)} · Registrado {formatDate(c.created_at)}</p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
