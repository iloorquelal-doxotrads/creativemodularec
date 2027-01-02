"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { postChannels, postStatuses } from "@/config/growth";
import { requireOwner } from "@/lib/auth";
import { parseDateInput, todayInEcuador } from "@/lib/dates";
import { MEDIA_BUCKET, mediaKind } from "@/lib/growth/media";
import { instagramCaption } from "@/lib/instagram";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { dbErrorMessage, FormError, isUuid, oneOf, requiredText, text, toFormState, type FormState } from "@/lib/forms";

function readPost(form: FormData) {
  const status = oneOf(form, "status", postStatuses.values, "idea");
  const link = text(form, "link", 500);
  if (link && !/^https?:\/\//i.test(link)) throw new FormError("El enlace debe empezar con https://");
  const item = String(form.get("portfolio_item_id") ?? "");
  let published = parseDateInput(String(form.get("published_on") ?? ""));
  if (status === "publicada" && !published) published = todayInEcuador();
  return {
    title: requiredText(form, "title", "Tema", 200),
    channel: oneOf(form, "channel", postChannels.values, "instagram_feed"),
    status,
    planned_on: parseDateInput(String(form.get("planned_on") ?? "")),
    published_on: published,
    portfolio_item_id: isUuid(item) ? item : null,
    caption: text(form, "caption", 2200),
    link,
    notes: text(form, "notes", 2000),
  };
}

export async function createPost(_prev: FormState, form: FormData): Promise<FormState> {
  let id: string;
  try {
    await requireOwner();
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("marketing_posts").insert(readPost(form)).select("id").single();
    if (error) throw new FormError(dbErrorMessage(error));
    id = data.id as string;
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/app/marketing/${id}`);
}

export async function updatePost(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Publicación no válida.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("marketing_posts").update(readPost(form)).eq("id", id);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Guardado." };
}

/** Idea de publicación a partir de un trabajo del portafolio, con su texto sugerido. */
export async function planFromPortfolio(itemId: string) {
  await requireOwner();
  if (!isUuid(itemId)) return;
  const supabase = await createSupabaseServerClient();
  const { data: item } = await supabase.from("portfolio_items").select("id, title, description, category, city, project_id").eq("id", itemId).maybeSingle();
  if (!item) return;
  const { data, error } = await supabase.from("marketing_posts").insert({
    title: item.title as string,
    channel: "instagram_feed",
    status: "preparando",
    portfolio_item_id: item.id,
    project_id: item.project_id,
    caption: instagramCaption({ title: item.title as string, description: item.description as string | null, category: item.category as string | null, city: item.city as string | null }),
  }).select("id").single();
  if (error || !data) throw new Error(dbErrorMessage(error));
  redirect(`/app/marketing/${data.id}`);
}

export async function deletePost(id: string) {
  await requireOwner();
  if (!isUuid(id)) return;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("marketing_posts").delete().eq("id", id);
  if (!error) {
    const bucket = supabase.storage.from(MEDIA_BUCKET);
    const { data: files } = await bucket.list(id);
    if (files?.length) await bucket.remove(files.map((f) => `${id}/${f.name}`));
  }
  redirect("/app/marketing");
}

/** "Ya la subí": queda publicada con la fecha de hoy, y se abre ese día. */
export async function markPublished(id: string) {
  await requireOwner();
  if (!isUuid(id)) return;
  const today = todayInEcuador();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("marketing_posts").update({ status: "publicada", published_on: today }).eq("id", id).neq("status", "publicada");
  if (error) throw new Error(dbErrorMessage(error));
  redirect(`/app/marketing?dia=${today}`);
}

/** El archivo sube directo del teléfono a la carpeta privada; aquí solo se actualiza la pantalla. */
export async function mediaUploaded() {
  await requireOwner();
  refresh();
}

export async function deleteMedia(postId: string, path: string): Promise<{ error?: string }> {
  await requireOwner();
  const [folder, name, ...rest] = path.split("/");
  if (!isUuid(postId) || folder !== postId || rest.length || !mediaKind(name ?? "")) return { error: "Archivo no válido." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.storage.from(MEDIA_BUCKET).remove([path]);
  if (error || !data?.length) return { error: "No se pudo quitar. Intenta otra vez." };
  refresh();
  return {};
}
