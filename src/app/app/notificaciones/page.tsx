import { Suspense } from "react";
import { PageHeader, PageLoading } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/dates";
import { markAllRead, openNotification } from "./actions";

export const metadata = { title: "Avisos" };

const icons: Record<string, string> = {
  tarea_asignada: "📋", tarea_estado: "🔄", tarea_problema: "⚠️", proyecto_estado: "📁", choque_horario: "⏰", sistema: "ℹ️",
};

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<PageLoading />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await requireStaff();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, kind, title, body, link, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  const rows = data ?? [];
  const unread = rows.filter((n) => !n.read_at).length;

  return (
    <>
      <PageHeader
        title="Avisos"
        subtitle="Tareas asignadas, cambios de estado, problemas reportados y choques de horario."
        actions={unread ? (
          <form action={markAllRead}>
            <button className="rounded-[var(--radius-control)] px-4 py-2.5 text-sm font-semibold text-brand-deep ring-1 ring-line hover:bg-blue-50">Marcar todo como leído</button>
          </form>
        ) : null}
      />
      {!rows.length ? (
        <EmptyState title="Sin avisos" body="Aquí aparecerán los avisos del sistema." />
      ) : (
        <ul className="space-y-2">
          {rows.map((n) => (
            <li key={n.id}>
              <form action={openNotification.bind(null, n.id as number, n.link as string | null)}>
                <button className={`flex w-full gap-3 rounded-[var(--radius-card)] border p-3 text-left text-sm shadow-sm hover:border-brand-blue ${n.read_at ? "border-line bg-white" : "border-blue-200 bg-blue-50"}`}>
                  <span aria-hidden className="text-lg">{icons[n.kind] ?? "•"}</span>
                  <span className="min-w-0 flex-1">
                    <span className={`block ${n.read_at ? "" : "font-semibold text-brand-deep"}`}>{n.title}</span>
                    {n.body ? <span className="block text-ink-muted">{n.body}</span> : null}
                    <span className="block text-xs text-ink-muted">{formatDateTime(n.created_at)}</span>
                  </span>
                  {!n.read_at ? <span className="sr-only">Sin leer</span> : null}
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-ink-muted">Los avisos se ven dentro de CreativeOS. Envío por WhatsApp o correo: posible más adelante, sin costo, cuando lo decidas.</p>
    </>
  );
}
