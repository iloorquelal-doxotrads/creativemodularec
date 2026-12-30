import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ui/ActionForm";
import { buttonClasses } from "@/components/ui/Button";
import { Badge, Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { requireOwner } from "@/lib/auth";
import { getOpenProjectOptions } from "@/lib/data";
import { isUuid } from "@/lib/forms";
import { portfolioPhotoUrl } from "@/lib/public/data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { deletePortfolioPhoto, makeCover, setPublished, updatePhotoCaption, updatePortfolioItem } from "../actions";
import { ItemFields } from "../ItemFields";
import { PortfolioUploader } from "../PortfolioUploader";
import { InstagramKit } from "../InstagramKit";

export const metadata = { title: "Trabajo del portafolio" };

export default function Page({ params }: PageProps<"/app/sitio-web/[id]">) {
  return (
    <div className="mx-auto max-w-4xl">
      <Suspense fallback={<PageLoading />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: { params: PageProps<"/app/sitio-web/[id]">["params"] }) {
  await requireOwner();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createSupabaseServerClient();
  const [{ data: item }, { data: photos }, projects] = await Promise.all([
    supabase.from("portfolio_items").select("*").eq("id", id).maybeSingle(),
    supabase.from("portfolio_photos").select("id, path, caption, sort").eq("item_id", id).order("sort").order("created_at"),
    getOpenProjectOptions(),
  ]);
  if (!item) notFound();
  const list = photos ?? [];

  return (
    <>
      <PageHeader back={{ href: "/app/sitio-web", label: "Sitio web y portafolio" }} title={item.title as string}
        actions={<>
          <Badge tone={item.published ? "green" : "neutral"}>{item.published ? "Publicado" : "Borrador"}</Badge>
          {item.published ? <a href={`/portafolio/${item.slug}`} target="_blank" className={buttonClasses("secondary")}>Ver en el sitio ↗</a> : null}
        </>} />
      <div className="space-y-4">
        <Card>
          {list.length ? (
            <form action={setPublished.bind(null, id, !item.published)}>
              <button className={buttonClasses(item.published ? "secondary" : "primary", "w-full py-3 text-base")}>
                {item.published ? "Quitar del sitio (volver a borrador)" : "🌐 Publicar en el sitio"}
              </button>
            </form>
          ) : <p className="text-sm text-warning">Sube al menos una foto para poder publicarlo.</p>}
        </Card>
        <Card>
          <CardTitle>Fotos ({list.length})</CardTitle>
          <PortfolioUploader itemId={id} />
          {list.length ? (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {list.map((p, i) => (
                <li key={p.id} className="overflow-hidden rounded-xl border border-line">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={portfolioPhotoUrl(p.path as string)} alt="" className="aspect-[4/3] w-full object-cover" />
                  <div className="space-y-2 p-2">
                    {i === 0 ? <Badge tone="blue">Portada</Badge> : (
                      <form action={makeCover.bind(null, id, p.id as string)}><button className="text-xs font-semibold text-brand-blue">Usar como portada</button></form>
                    )}
                    <ActionForm action={updatePhotoCaption.bind(null, p.id as string)} submitLabel="Guardar texto" variant="ghost" fullWidthSubmit={false}>
                      <input name="caption" defaultValue={(p.caption as string | null) ?? ""} maxLength={200} placeholder="Texto de la foto (opcional)"
                        className="block w-full rounded-lg border border-line px-2 py-1.5 text-sm" />
                    </ActionForm>
                    <form action={deletePortfolioPhoto.bind(null, p.id as string)}><button className="text-xs text-ink-muted hover:text-danger">Quitar foto</button></form>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </Card>
        {list.length ? (
          <Card>
            <CardTitle>Carpeta para Instagram</CardTitle>
            <InstagramKit slug={item.slug as string}
              item={{ title: item.title as string, description: item.description as string | null, category: item.category as string | null, city: item.city as string | null }}
              photos={list.map((p) => ({ url: portfolioPhotoUrl(p.path as string) }))} />
          </Card>
        ) : null}
        <Card>
          <details>
            <summary className="cursor-pointer font-heading font-bold text-brand-deep">Cambiar textos</summary>
            <div className="mt-4">
              <ActionForm action={updatePortfolioItem.bind(null, id)} submitLabel="Guardar cambios">
                <ItemFields v={item} projects={projects} />
              </ActionForm>
            </div>
          </details>
        </Card>
      </div>
    </>
  );
}
