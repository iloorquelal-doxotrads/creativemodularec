import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { postStatuses, postStatusTone } from "@/config/growth";
import { ActionForm } from "@/components/ui/ActionForm";
import { Badge, Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { InstagramKit } from "@/app/app/sitio-web/InstagramKit";
import { requireOwner } from "@/lib/auth";
import { isUuid } from "@/lib/forms";
import { getPostMedia } from "@/lib/growth/media-load";
import { portfolioPhotoUrl } from "@/lib/public/data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { deletePost, updatePost } from "../actions";
import { MediaBox } from "../MediaBox";
import { PostFields } from "../PostFields";

export const metadata = { title: "Publicación" };

export default function Page({ params }: PageProps<"/app/marketing/[id]">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<PageLoading />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: { params: PageProps<"/app/marketing/[id]">["params"] }) {
  await requireOwner();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createSupabaseServerClient();
  const [{ data: post }, { data: items }] = await Promise.all([
    supabase.from("marketing_posts").select("*").eq("id", id).maybeSingle(),
    supabase.from("portfolio_items").select("id, title").order("created_at", { ascending: false }),
  ]);
  if (!post) notFound();
  const media = await getPostMedia(id);
  const item = post.portfolio_item_id
    ? (await supabase.from("portfolio_items").select("id, slug, title, description, category, city, portfolio_photos(path, sort)").eq("id", post.portfolio_item_id).maybeSingle()).data
    : null;
  const photos = item ? [...((item.portfolio_photos ?? []) as { path: string; sort: number }[])].sort((a, b) => a.sort - b.sort) : [];

  return (
    <>
      <PageHeader back={{ href: post.planned_on ? `/app/marketing?dia=${post.planned_on}` : "/app/marketing", label: "Calendario" }} title={post.title as string}
        actions={<>
          <Badge tone={postStatusTone[post.status as string]}>{postStatuses.label(post.status as string)}</Badge>
          {post.link ? <a href={post.link as string} target="_blank" rel="noreferrer" className="text-sm font-semibold text-brand-blue">Ver publicación ↗</a> : null}
        </>} />
      <div className="space-y-4">
        <Card>
          <CardTitle>Fotos y videos para subir</CardTitle>
          <MediaBox postId={id} media={media} />
        </Card>
        {item ? (
          <Card>
            <CardTitle action={<Link href={`/app/sitio-web/${item.id}`} className="text-sm font-semibold text-brand-blue">Editar fotos →</Link>}>Fotos: {item.title as string}</CardTitle>
            {photos.length ? (
              <>
                <ul className="mb-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {photos.map((p) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <li key={p.path}><img src={portfolioPhotoUrl(p.path)} alt="" className="aspect-square w-full rounded-lg object-cover" /></li>
                  ))}
                </ul>
                <InstagramKit slug={item.slug as string}
                  item={{ title: item.title as string, description: item.description as string | null, category: item.category as string | null, city: item.city as string | null }}
                  photos={photos.map((p) => ({ url: portfolioPhotoUrl(p.path) }))} />
              </>
            ) : <p className="text-sm text-ink-muted">Ese trabajo aún no tiene fotos.</p>}
          </Card>
        ) : null}
        <Card>
          <ActionForm action={updatePost.bind(null, id)} submitLabel="Guardar cambios">
            <PostFields full v={post} items={(items ?? []) as { id: string; title: string }[]} />
          </ActionForm>
          <form action={deletePost.bind(null, id)} className="mt-3 text-right">
            <button className="text-xs text-ink-muted hover:text-danger">Borrar esta idea</button>
          </form>
        </Card>
      </div>
    </>
  );
}
