"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { slugify } from "@/lib/slug";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { dbErrorMessage, FormError, isUuid, requiredText, text, toFormState, uuidOrNull, type FormState } from "@/lib/forms";

function readItem(form: FormData) {
  const yearRaw = text(form, "year", 4);
  const year = yearRaw ? Number(yearRaw) : null;
  if (year !== null && (!Number.isInteger(year) || year < 2000 || year > 2100)) throw new FormError("Año no válido.");
  return {
    title: requiredText(form, "title", "Título", 150),
    category: text(form, "category", 100),
    description: text(form, "description", 3000),
    city: text(form, "city", 80),
    year,
    project_id: uuidOrNull(form, "project_id"),
  };
}

export async function createPortfolioItem(_prev: FormState, form: FormData): Promise<FormState> {
  let id: string;
  try {
    await requireOwner();
    const v = readItem(form);
    const supabase = await createSupabaseServerClient();
    const base = slugify(`${v.title}${v.city ? `-${v.city}` : ""}`);
    let slug = base.length >= 3 ? base : `trabajo-${base}`;
    for (let n = 2; n < 50; n++) {
      const { data } = await supabase.from("portfolio_items").select("id").eq("slug", slug).maybeSingle();
      if (!data) break;
      slug = `${base}-${n}`;
    }
    const { data, error } = await supabase.from("portfolio_items").insert({ ...v, slug }).select("id").single();
    if (error) throw new FormError(dbErrorMessage(error));
    id = data.id as string;
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/app/sitio-web/${id}`);
}

export async function updatePortfolioItem(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Trabajo no válido.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("portfolio_items").update(readItem(form)).eq("id", id);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Cambios guardados." };
}

export async function setPublished(id: string, published: boolean) {
  await requireOwner();
  if (!isUuid(id)) return;
  const supabase = await createSupabaseServerClient();
  if (published) {
    const { count } = await supabase.from("portfolio_photos").select("id", { count: "exact", head: true }).eq("item_id", id);
    if (!count) return;
  }
  await supabase.from("portfolio_items").update({ published }).eq("id", id);
  refresh();
}

export async function registerPortfolioPhoto(itemId: string, path: string, width: number, height: number): Promise<{ error?: string }> {
  await requireOwner();
  if (!isUuid(itemId) || !path.startsWith(`${itemId}/`) || path.includes("..")) return { error: "Foto no válida." };
  const supabase = await createSupabaseServerClient();
  const { data: last } = await supabase.from("portfolio_photos").select("sort").eq("item_id", itemId).order("sort", { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase.from("portfolio_photos").insert({
    item_id: itemId, path, width: Math.round(width), height: Math.round(height), sort: Number(last?.sort ?? -1) + 1,
  });
  if (error) {
    await supabase.storage.from("portafolio").remove([path]);
    return { error: "No se pudo guardar la foto." };
  }
  refresh();
  return {};
}

export async function makeCover(itemId: string, photoId: string) {
  await requireOwner();
  if (!isUuid(itemId) || !isUuid(photoId)) return;
  const supabase = await createSupabaseServerClient();
  const { data: first } = await supabase.from("portfolio_photos").select("sort").eq("item_id", itemId).order("sort").limit(1).maybeSingle();
  await supabase.from("portfolio_photos").update({ sort: Number(first?.sort ?? 0) - 1 }).eq("id", photoId);
  refresh();
}

export async function deletePortfolioPhoto(photoId: string) {
  await requireOwner();
  if (!isUuid(photoId)) return;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("portfolio_photos").delete().eq("id", photoId).select("path").maybeSingle();
  if (data?.path) await supabase.storage.from("portafolio").remove([data.path as string]);
  refresh();
}

export async function updatePhotoCaption(photoId: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(photoId)) throw new FormError("Foto no válida.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("portfolio_photos").update({ caption: text(form, "caption", 200) }).eq("id", photoId);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Guardado." };
}

export async function createReview(_prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    const consent = form.get("consent") === "1";
    const ratingRaw = text(form, "rating", 1);
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("reviews").insert({
      client_name: requiredText(form, "client_name", "Nombre del cliente", 120),
      body: requiredText(form, "body", "Reseña", 1500),
      rating: ratingRaw ? Number(ratingRaw) : null,
      city: text(form, "city", 80),
      consent,
      published: consent && form.get("published") === "1",
    });
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Reseña guardada." };
}

export async function setReviewPublished(id: string, published: boolean) {
  await requireOwner();
  if (!isUuid(id)) return;
  const supabase = await createSupabaseServerClient();
  await supabase.from("reviews").update({ published }).eq("id", id).eq("consent", true);
  refresh();
}
