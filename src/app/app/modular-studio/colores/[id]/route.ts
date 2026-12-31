import { isUuid } from "@/lib/forms";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Foto de una plancha (solo para el equipo: la base de datos revisa el permiso). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return new Response("No encontrado", { status: 404 });
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("studio_color_images").select("image_data").eq("id", id).maybeSingle();
  const b64 = (data?.image_data as string | undefined)?.split(",")[1];
  if (!b64) return new Response("No encontrado", { status: 404 });
  return new Response(Buffer.from(b64, "base64"), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
