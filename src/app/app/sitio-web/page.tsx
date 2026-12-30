import { Suspense } from "react";
import Link from "next/link";
import { ActionForm } from "@/components/ui/ActionForm";
import { buttonClasses } from "@/components/ui/Button";
import { Badge, Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { Field, FormGrid, Select, TextArea } from "@/components/ui/Fields";
import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/dates";
import { getOpenProjectOptions, type ProjectOption } from "@/lib/data";
import { isUuid } from "@/lib/forms";
import { redirect } from "next/navigation";
import { portfolioPhotoUrl } from "@/lib/public/data";
import { createPortfolioItem, createReview, setReviewPublished } from "./actions";
import { ItemFields } from "./ItemFields";

export const metadata = { title: "Sitio web y portafolio" };

export default function Page({ searchParams }: PageProps<"/app/sitio-web">) {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Sitio web y portafolio" subtitle="Lo que se publica en www.creativemodularec.com: fotos de trabajos reales, reseñas con permiso y las solicitudes que llegan."
        actions={<a href="/" target="_blank" className={buttonClasses("secondary")}>Ver el sitio ↗</a>} />
      <Suspense fallback={<PageLoading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/app/sitio-web">["searchParams"] }) {
  await requireOwner();
  const supabase = await createSupabaseServerClient();
  // Desde un proyecto: si ya tiene trabajo en el portafolio, ir directo a él.
  const sp = await searchParams;
  const fromProject = typeof sp.proyecto === "string" && isUuid(sp.proyecto) ? sp.proyecto : null;
  let fromProjectOption: ProjectOption | null = null;
  if (fromProject) {
    const { data: existing } = await supabase.from("portfolio_items").select("id").eq("project_id", fromProject).limit(1).maybeSingle();
    if (existing) redirect(`/app/sitio-web/${existing.id}`);
    const { data: proj } = await supabase.from("projects").select("id, code, name, status").eq("id", fromProject).maybeSingle();
    fromProjectOption = (proj as ProjectOption | null) ?? null;
  }
  const [{ data: items }, { data: reviews }, { data: requests }, projects, { count: drafts }] = await Promise.all([
    supabase.from("portfolio_items").select("id, title, category, city, published, portfolio_photos(path, sort)").order("sort").order("created_at", { ascending: false }),
    supabase.from("reviews").select("id, client_name, body, rating, consent, published, created_at").order("created_at", { ascending: false }),
    supabase.from("web_quote_requests").select("id, full_name, phone, service, created_at, lead_id").order("created_at", { ascending: false }).limit(15),
    getOpenProjectOptions(),
    supabase.from("articles").select("id", { count: "exact", head: true }).eq("status", "borrador"),
  ]);
  const projectOptions = fromProjectOption && !projects.some((p) => p.id === fromProjectOption.id) ? [fromProjectOption, ...projects] : projects;

  return (
    <div className="space-y-4">
      <Card>
        <CardTitle>Solicitudes desde el sitio ({requests?.length ?? 0})</CardTitle>
        {requests?.length ? (
          <ul className="divide-y divide-line">
            {requests.map((r) => (
              <li key={r.id}>
                <Link href={r.lead_id ? `/app/prospectos/${r.lead_id}` : "/app/prospectos"} className="flex justify-between gap-3 py-2.5 text-sm hover:bg-blue-50/50">
                  <span><strong>{r.full_name}</strong> · {r.service ?? "Sin especificar"}</span>
                  <span className="text-ink-muted">{formatDateTime(r.created_at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-ink-muted">Cuando alguien llene “Cotiza tu proyecto”, aparece aquí y en Prospectos, con aviso para ti y Kitim.</p>}
      </Card>

      <Card>
        <CardTitle>Tendencias y artículos</CardTitle>
        <p className="mb-3 text-sm text-ink-muted">{drafts ? `Tienes ${drafts} ${drafts === 1 ? "borrador" : "borradores"} por revisar.` : "No hay borradores por revisar."}</p>
        <Link href="/app/sitio-web/articulos" className={buttonClasses(drafts ? "primary" : "secondary")}>{drafts ? "Revisar borradores" : "Ver artículos"}</Link>
      </Card>

      <Card>
        <CardTitle>Portafolio ({items?.length ?? 0})</CardTitle>
        {items?.length ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {items.map((i) => {
              const cover = [...((i.portfolio_photos ?? []) as { path: string; sort: number }[])].sort((a, b) => a.sort - b.sort)[0];
              return (
                <li key={i.id}>
                  <Link href={`/app/sitio-web/${i.id}`} className="flex gap-3 rounded-xl border border-line p-2 hover:border-brand-blue">
                    {cover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={portfolioPhotoUrl(cover.path)} alt="" className="h-16 w-20 shrink-0 rounded-lg object-cover" />
                    ) : <span className="flex h-16 w-20 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs text-ink-muted">Sin fotos</span>}
                    <span className="min-w-0">
                      <span className="block font-semibold text-brand-deep">{i.title}</span>
                      <span className="block text-xs text-ink-muted">{[i.category, i.city].filter(Boolean).join(" · ")}</span>
                      <Badge tone={i.published ? "green" : "neutral"}>{i.published ? "Publicado" : "Borrador"}</Badge>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : null}
        <details id="nuevo" className="mt-4 border-t border-line pt-4" open={!items?.length || !!fromProjectOption}>
          <summary className="cursor-pointer font-heading font-bold text-brand-deep">+ Agregar trabajo al portafolio</summary>
          <div className="mt-4">
            <ActionForm action={createPortfolioItem} submitLabel="Crear y subir fotos">
              {fromProjectOption ? <p className="mb-3 rounded-lg bg-blue-50 px-3 py-2 text-sm">Escribe un título para el público (sin datos privados del cliente) y luego sube las fotos.</p> : null}
              <ItemFields projects={projectOptions} v={fromProjectOption ? { project_id: fromProjectOption.id } : undefined} />
            </ActionForm>
          </div>
        </details>
      </Card>

      <Card>
        <CardTitle>Reseñas de clientes ({reviews?.length ?? 0})</CardTitle>
        <p className="mb-3 text-sm text-ink-muted">Solo reseñas reales y con permiso del cliente. Sin reseñas publicadas, la sección no aparece en el sitio.</p>
        {reviews?.length ? (
          <ul className="mb-4 divide-y divide-line">
            {reviews.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                <span>
                  <strong>{r.client_name}</strong>{r.rating ? ` · ${"★".repeat(r.rating)}` : ""}
                  <span className="block text-ink-muted">“{r.body}”</span>
                  {!r.consent ? <span className="text-xs text-warning">Sin permiso: no se puede publicar.</span> : null}
                </span>
                {r.consent ? (
                  <form action={setReviewPublished.bind(null, r.id, !r.published)}>
                    <button className={buttonClasses(r.published ? "ghost" : "secondary", "shrink-0 text-xs")}>{r.published ? "Quitar del sitio" : "Publicar"}</button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-brand-blue">+ Agregar reseña</summary>
          <div className="mt-3">
            <ActionForm action={createReview} submitLabel="Guardar reseña" resetOnSuccess>
              <FormGrid>
                <Field label="Nombre del cliente (como quiere aparecer)" name="client_name" required maxLength={120} placeholder="Karla B." />
                <Field label="Ciudad" name="city" maxLength={80} defaultValue="Manta" />
                <Select label="Estrellas" name="rating" placeholder="—" options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: "★".repeat(n) }))} />
              </FormGrid>
              <TextArea label="Lo que dijo (textual)" name="body" required maxLength={1500} />
              <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="consent" value="1" className="h-5 w-5" /> El cliente dio permiso para publicarla</label>
              <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="published" value="1" className="h-5 w-5" /> Publicar ya en el sitio</label>
            </ActionForm>
          </div>
        </details>
      </Card>
    </div>
  );
}
