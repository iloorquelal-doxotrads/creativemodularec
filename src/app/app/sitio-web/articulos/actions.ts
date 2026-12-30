"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { services } from "@/config/services";
import { requireOwner } from "@/lib/auth";
import { dbErrorMessage, FormError, isUuid, oneOf, requiredText, text, toFormState, type FormState } from "@/lib/forms";
import { slugify } from "@/lib/slug";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function readArticle(form: FormData) {
  const service = text(form, "service_slug", 40);
  if (service && !services.some((s) => s.slug === service)) throw new FormError("Tema no válido.");
  const body = requiredText(form, "body", "Texto", 20000);
  if (body.length < 100) throw new FormError("El texto es muy corto: escribe al menos un par de párrafos.");
  const excerpt = requiredText(form, "excerpt", "Resumen", 300);
  if (excerpt.length < 20) throw new FormError("El resumen es muy corto.");
  const title = requiredText(form, "title", "Título", 150);
  if (title.length < 5) throw new FormError("El título es muy corto.");
  return { title, excerpt, body, kind: oneOf(form, "kind", ["tendencia", "consejo"] as const), service_slug: service };
}

export async function createArticle(_prev: FormState, form: FormData): Promise<FormState> {
  let id: string;
  try {
    await requireOwner();
    const v = readArticle(form);
    const supabase = await createSupabaseServerClient();
    const base = slugify(v.title);
    let slug = base;
    for (let n = 2; n < 50; n++) {
      const { data } = await supabase.from("articles").select("id").eq("slug", slug).maybeSingle();
      if (!data) break;
      slug = `${base}-${n}`;
    }
    const { data, error } = await supabase.from("articles").insert({ ...v, slug }).select("id").single();
    if (error) throw new FormError(dbErrorMessage(error));
    id = data.id as string;
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/app/sitio-web/articulos/${id}`);
}

export async function updateArticle(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Artículo no válido.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("articles").update(readArticle(form)).eq("id", id);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Cambios guardados." };
}

export async function setArticleStatus(id: string, status: "borrador" | "publicado" | "descartado") {
  await requireOwner();
  if (!isUuid(id) || !["borrador", "publicado", "descartado"].includes(status)) return;
  const supabase = await createSupabaseServerClient();
  await supabase.from("articles").update({ status }).eq("id", id);
  refresh();
}

/** Lo que la dueña le pide cambiar al agente. */
export async function requestChanges(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Artículo no válido.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("articles").update({ feedback: requiredText(form, "feedback", "Qué cambiar", 2000) }).eq("id", id).eq("status", "borrador");
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Guardado. El agente lo corrige en su próxima revisión semanal." };
}

export async function setArticleCover(id: string, path: string | null): Promise<{ error?: string }> {
  await requireOwner();
  if (!isUuid(id) || (path !== null && (!path.startsWith(`articulos/${id}/`) || path.includes("..")))) return { error: "Foto no válida." };
  const supabase = await createSupabaseServerClient();
  const { data: old } = await supabase.from("articles").select("cover_path").eq("id", id).maybeSingle();
  const { error } = await supabase.from("articles").update({ cover_path: path }).eq("id", id);
  const unused = error ? path : (old?.cover_path as string | null);
  if (unused) await supabase.storage.from("portafolio").remove([unused]);
  if (error) return { error: "No se pudo guardar la foto." };
  refresh();
  return {};
}
