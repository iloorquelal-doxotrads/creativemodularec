import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MEDIA_BUCKET, MEDIA_MAX_FILES, mediaKind, type PostMedia } from "./media";

/** Fotos y videos de una publicación, en el orden en que se subieron. Los enlaces duran 6 horas. */
export async function getPostMedia(postId: string): Promise<PostMedia[]> {
  const supabase = await createSupabaseServerClient();
  const bucket = supabase.storage.from(MEDIA_BUCKET);
  const { data } = await bucket.list(postId, { limit: MEDIA_MAX_FILES, sortBy: { column: "name", order: "asc" } });
  const files = (data ?? []).flatMap((f) => { const kind = mediaKind(f.name); return kind ? [{ path: `${postId}/${f.name}`, name: f.name, kind }] : []; });
  if (!files.length) return [];
  const { data: signed } = await bucket.createSignedUrls(files.map((f) => f.path), 6 * 3600);
  const urls = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  return files.flatMap((f) => { const url = urls.get(f.path); return url ? [{ ...f, url }] : []; });
}
