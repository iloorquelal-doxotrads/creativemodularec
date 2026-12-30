import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/ui/ActionForm";
import { Badge, Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { requireOwner } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createArticle } from "./actions";
import { ArticleFields } from "./ArticleFields";

export const metadata = { title: "Tendencias y artículos" };

type Row = { id: string; title: string; status: string; origin: string; feedback: string | null; created_at: string; published_at: string | null };

export default function Page() {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader back={{ href: "/app/sitio-web", label: "Sitio web y portafolio" }} title="Tendencias y artículos"
        subtitle="Cada semana el agente deja un borrador. Nada sale en el sitio hasta que tú lo publicas." />
      <Suspense fallback={<PageLoading />}><Content /></Suspense>
    </div>
  );
}

function List({ title, rows, empty }: { title: string; rows: Row[]; empty: string }) {
  return (
    <Card>
      <CardTitle>{title} ({rows.length})</CardTitle>
      {rows.length ? (
        <ul className="divide-y divide-line">
          {rows.map((a) => (
            <li key={a.id}>
              <Link href={`/app/sitio-web/articulos/${a.id}`} className="block py-3 hover:bg-blue-50/50">
                <span className="block font-semibold text-brand-deep">{a.title}</span>
                <span className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  {a.published_at && a.status === "publicado" ? `Publicado el ${formatDate(a.published_at)}` : `Creado el ${formatDate(a.created_at)}`}
                  {a.origin === "agente" ? <Badge tone="blue">Del agente</Badge> : null}
                  {a.feedback && a.status === "borrador" ? <Badge tone="neutral">Con cambios pedidos</Badge> : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-ink-muted">{empty}</p>}
    </Card>
  );
}

async function Content() {
  await requireOwner();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("articles").select("id, title, status, origin, feedback, created_at, published_at").order("created_at", { ascending: false });
  const rows = (data ?? []) as Row[];
  const by = (s: string) => rows.filter((r) => r.status === s);
  return (
    <div className="space-y-4">
      <List title="Por revisar" rows={by("borrador")} empty="No hay borradores. El próximo llega con la revisión semanal del agente." />
      <List title="Publicados" rows={by("publicado")} empty="Todavía no hay artículos en el sitio." />
      {by("descartado").length ? <List title="Descartados" rows={by("descartado")} empty="" /> : null}
      <Card>
        <details>
          <summary className="cursor-pointer font-heading font-bold text-brand-deep">+ Escribir uno yo misma</summary>
          <div className="mt-4"><ActionForm action={createArticle} submitLabel="Guardar borrador"><ArticleFields /></ActionForm></div>
        </details>
      </Card>
    </div>
  );
}
