import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArticleBody } from "@/components/site/ArticleBody";
import { ArticleCover, coverPhoto } from "@/components/site/ArticleCover";
import { ActionForm } from "@/components/ui/ActionForm";
import { buttonClasses } from "@/components/ui/Button";
import { Badge, Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { TextArea } from "@/components/ui/Fields";
import { parseSources } from "@/lib/articles";
import { requireOwner } from "@/lib/auth";
import { isUuid } from "@/lib/forms";
import { portfolioPhotoUrl } from "@/lib/public/data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requestChanges, setArticleStatus, updateArticle } from "../actions";
import { ArticleFields } from "../ArticleFields";
import { CoverUploader } from "../CoverUploader";

export const metadata = { title: "Artículo" };

export default function Page({ params }: PageProps<"/app/sitio-web/articulos/[id]">) {
  return <div className="mx-auto max-w-4xl"><Suspense fallback={<PageLoading />}><Content params={params} /></Suspense></div>;
}

async function Content({ params }: { params: PageProps<"/app/sitio-web/articulos/[id]">["params"] }) {
  await requireOwner();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createSupabaseServerClient();
  const { data: a } = await supabase.from("articles").select("*").eq("id", id).maybeSingle();
  if (!a) notFound();
  const published = a.status === "publicado";
  const sources = parseSources(a.sources);

  return (
    <>
      <PageHeader back={{ href: "/app/sitio-web/articulos", label: "Tendencias y artículos" }} title={a.title as string}
        actions={<>
          <Badge tone={published ? "green" : "neutral"}>{published ? "Publicado" : a.status === "descartado" ? "Descartado" : "Borrador"}</Badge>
          {published ? <a href={`/tendencias/${a.slug}`} target="_blank" className={buttonClasses("secondary")}>Ver en el sitio ↗</a> : null}
        </>} />
      <div className="space-y-4">
        <Card>
          {a.agent_note ? <p className="mb-4 whitespace-pre-line rounded-lg bg-blue-50 px-3 py-2 text-sm"><strong>Nota del agente:</strong> {a.agent_note}</p> : null}
          <form action={setArticleStatus.bind(null, id, published ? "borrador" : "publicado")}>
            <button className={buttonClasses(published ? "secondary" : "primary", "w-full py-3 text-base")}>{published ? "Quitar del sitio (volver a borrador)" : "Publicar en el sitio"}</button>
          </form>
          {a.status === "borrador" ? (
            <form action={setArticleStatus.bind(null, id, "descartado")} className="mt-2"><button className={buttonClasses("ghost", "w-full")}>Descartar</button></form>
          ) : null}
        </Card>
        {a.status === "borrador" ? (
          <Card>
            <CardTitle>Pedir cambios al agente</CardTitle>
            <ActionForm action={requestChanges.bind(null, id)} submitLabel="Pedir cambios" variant="secondary">
              <TextArea label="Qué quieres cambiar" name="feedback" required maxLength={2000} defaultValue={(a.feedback as string | null) ?? ""} placeholder="Más corto, y habla también de closets pequeños." />
            </ActionForm>
          </Card>
        ) : null}
        <Card>
          <CardTitle>Así se verá</CardTitle>
          <p className="mb-4 text-ink-muted">{a.excerpt}</p>
          <ArticleCover article={{ cover_url: a.cover_path ? portfolioPhotoUrl(a.cover_path as string) : null, cover_key: a.cover_key, service_slug: a.service_slug }}
            sizes="(min-width: 768px) 720px, 100vw" className={`${!a.cover_path && coverPhoto(a.cover_key)?.isSamples ? "aspect-[4/3]" : "aspect-[16/9]"} w-full rounded-2xl`} />
          <CoverUploader articleId={id} hasPhoto={!!a.cover_path} />
          <ArticleBody body={a.body as string} />
          {sources.length ? (
            <div className="mt-6 border-t border-line pt-4 text-sm">
              <p className="font-bold">Fuentes</p>
              <ul className="mt-1 space-y-1">{sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="text-brand-blue hover:underline">{s.title}</a></li>)}</ul>
            </div>
          ) : null}
        </Card>
        <Card>
          <details>
            <summary className="cursor-pointer font-heading font-bold text-brand-deep">Cambiar el texto yo misma</summary>
            <div className="mt-4"><ActionForm action={updateArticle.bind(null, id)} submitLabel="Guardar cambios"><ArticleFields v={a} /></ActionForm></div>
          </details>
        </Card>
      </div>
    </>
  );
}
