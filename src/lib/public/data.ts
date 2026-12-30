import "server-only";

import { createClient } from "@supabase/supabase-js";
import { parseSources, type ArticleKind, type ArticleSource } from "@/lib/articles";
import { readPublicSupabaseEnv } from "@/lib/env";

/**
 * Datos del sitio público. Usa un cliente SIN sesión (visitante anónimo):
 * la base de datos solo entrega lo publicado.
 */
function anonClient() {
  const { url, publishableKey } = readPublicSupabaseEnv();
  return createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function portfolioPhotoUrl(path: string): string {
  const { url } = readPublicSupabaseEnv();
  return `${url}/storage/v1/object/public/portafolio/${path.split("/").map(encodeURIComponent).join("/")}`;
}

export type PublicPhoto = { id: string; path: string; caption: string | null; url: string; width: number | null; height: number | null };
export type PublicItem = {
  id: string; slug: string; title: string; category: string | null; description: string | null; city: string | null;
  year: number | null; photos: PublicPhoto[];
};

function toItem(r: Record<string, unknown>): PublicItem {
  const photos = ((r.portfolio_photos as Record<string, unknown>[] | null) ?? [])
    .sort((a, b) => Number(a.sort) - Number(b.sort) || String(a.created_at).localeCompare(String(b.created_at)))
    .map((p) => ({
      id: p.id as string, path: p.path as string, caption: (p.caption as string | null) ?? null, url: portfolioPhotoUrl(p.path as string),
      width: (p.width as number | null) ?? null, height: (p.height as number | null) ?? null,
    }));
  return {
    id: r.id as string, slug: r.slug as string, title: r.title as string, category: (r.category as string | null) ?? null,
    description: (r.description as string | null) ?? null, city: (r.city as string | null) ?? null, year: (r.year as number | null) ?? null, photos,
  };
}

const itemSelect = "id, slug, title, category, description, city, year, sort, created_at, portfolio_photos(id, path, caption, sort, width, height, created_at)";

/** Trabajos publicados (si la base de datos no responde, el sitio sigue funcionando sin portafolio). */
export async function getPublishedPortfolio(limit = 60): Promise<PublicItem[]> {
  try {
    const { data } = await anonClient().from("portfolio_items").select(itemSelect).eq("published", true)
      .order("sort", { ascending: true }).order("created_at", { ascending: false }).limit(limit);
    return (data ?? []).map(toItem).filter((i) => i.photos.length > 0);
  } catch {
    return [];
  }
}

export async function getPublishedItem(slug: string): Promise<PublicItem | null> {
  if (!/^[a-z0-9-]{3,80}$/.test(slug)) return null;
  try {
    const { data } = await anonClient().from("portfolio_items").select(itemSelect).eq("published", true).eq("slug", slug).maybeSingle();
    return data ? toItem(data) : null;
  } catch {
    return null;
  }
}

export type PublicReview = { id: string; client_name: string; body: string; rating: number | null; city: string | null };

export async function getPublishedReviews(): Promise<PublicReview[]> {
  try {
    const { data } = await anonClient().from("reviews").select("id, client_name, body, rating, city").eq("published", true)
      .order("created_at", { ascending: false }).limit(12);
    return (data ?? []) as PublicReview[];
  } catch {
    return [];
  }
}

/** Envía el formulario "Cotiza tu proyecto". */
export async function submitQuoteRequest(input: { name: string; phone: string; email: string | null; city: string | null; service: string | null; message: string | null }) {
  const { error } = await anonClient().rpc("submit_quote_request", {
    p_name: input.name, p_phone: input.phone, p_email: input.email, p_city: input.city, p_service: input.service, p_message: input.message,
  });
  return error;
}

export type PublicArticle = {
  id: string; slug: string; kind: ArticleKind; title: string; excerpt: string; body: string; service_slug: string | null;
  cover_key: string | null; cover_url: string | null; sources: ArticleSource[]; published_at: string | null; updated_at: string;
};

// Solo columnas públicas: la base de datos no deja leer las notas internas.
const articleSelect = "id, slug, kind, title, excerpt, body, service_slug, cover_key, cover_path, sources, published_at, updated_at";

function toArticle(r: Record<string, unknown>): PublicArticle {
  const { cover_path, sources, ...rest } = r;
  return { ...rest, cover_url: cover_path ? portfolioPhotoUrl(cover_path as string) : null, sources: parseSources(sources) } as PublicArticle;
}

export async function getPublishedArticles(limit = 60): Promise<PublicArticle[]> {
  try {
    const { data } = await anonClient().from("articles").select(articleSelect).eq("status", "publicado")
      .order("published_at", { ascending: false }).limit(limit);
    return (data ?? []).map(toArticle);
  } catch {
    return [];
  }
}

export async function getPublishedArticle(slug: string): Promise<PublicArticle | null> {
  if (!/^[a-z0-9-]{3,80}$/.test(slug)) return null;
  try {
    const { data } = await anonClient().from("articles").select(articleSelect).eq("status", "publicado").eq("slug", slug).maybeSingle();
    return data ? toArticle(data) : null;
  } catch {
    return null;
  }
}
