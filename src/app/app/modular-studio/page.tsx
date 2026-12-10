import { Suspense } from "react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { PageHeader, PageLoading } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/dates";
import { roomTypes } from "@/lib/studio/types";

export const metadata = { title: "Modular Studio" };

type Row = {
  id: string; name: string; room_type: string; updated_at: string;
  clients: { full_name: string } | null; projects: { code: string } | null; leads: { title: string } | null;
};

export default function Page() {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Modular Studio"
        subtitle="Diseña muebles con las medidas reales del espacio del cliente y envíale la propuesta."
        actions={<ButtonLink href="/app/modular-studio/nuevo" className="px-6 py-3 text-base">+ Nuevo diseño</ButtonLink>}
      />
      <Suspense fallback={<PageLoading />}>
        <List />
      </Suspense>
    </div>
  );
}

async function List() {
  await requireOwner();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("studio_spaces")
    .select("id, name, room_type, updated_at, clients(full_name), projects(code), leads(title)")
    .is("archived_at", null)
    .order("updated_at", { ascending: false })
    .limit(200);
  const rows = (data ?? []) as unknown as Row[];
  if (error) return <p className="text-sm text-danger">No se pudieron cargar los diseños.</p>;
  if (!rows.length) {
    return <EmptyState title="Aún no hay diseños" body="Crea el primero con las medidas del espacio del cliente: ancho, profundidad y alto." />;
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {rows.map((r) => (
        <li key={r.id}>
          <Link href={`/app/modular-studio/${r.id}`} className="block rounded-[var(--radius-card)] border border-line bg-white p-4 shadow-[var(--shadow-card)] transition-colors hover:border-brand-blue">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-blue">{roomTypes.find((t) => t.value === r.room_type)?.label ?? "Espacio"}</p>
            <p className="mt-0.5 font-heading text-lg font-bold text-brand-deep">{r.name}</p>
            <p className="text-sm text-ink-muted">
              {[r.clients?.full_name, r.leads?.title, r.projects?.code].filter(Boolean).join(" · ") || "Sin cliente"}
            </p>
            <p className="mt-2 text-xs text-ink-muted">Último cambio: {formatDateTime(r.updated_at)}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
