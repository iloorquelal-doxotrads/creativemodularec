import "server-only";

import { works } from "@/config/site-photos";
import { getPublishedArticles, getPublishedPortfolio, getPublishedReviews } from "@/lib/public/data";
import type { ShowContent, ShowWork } from "@/lib/visits/ideas";
import { getOwnPhotos } from "./load";

/** Lo publicado en el sitio (trabajos reales y reseñas con permiso) y las fotos agregadas desde el celular. */
export async function getShowContent(): Promise<ShowContent> {
  const [items, reviews, articles, own] = await Promise.all([getPublishedPortfolio(), getPublishedReviews(), getPublishedArticles(12), getOwnPhotos()]);
  const show = (kind: "trabajo" | "idea"): ShowWork[] => own.filter((p) => p.kind === kind).map((p) => ({
    slug: p.slug, title: p.title, category: null, room: p.room, details: [], thumb: p.url, image: p.url,
    summary: kind === "idea" ? "Foto de referencia: no es un trabajo nuestro." : null,
    alt: kind === "idea" ? `Foto de referencia: ${p.title}` : p.title,
  }));
  return {
    ideas: show("idea"),
    works: [
      ...show("trabajo"),
      ...items.map((i) => ({ slug: i.slug, title: i.title, category: i.category, summary: i.description, details: [], thumb: i.photos[0].url, image: i.photos[0].url, alt: i.photos[0].caption ?? i.title })),
      ...works.filter((w) => !items.some((i) => i.slug === w.slug)).map((w) => ({
        slug: w.slug, title: w.title, category: w.category, summary: w.summary, details: w.details,
        thumb: `${w.photo.base}-700.webp`, image: `${w.photo.base}-1400.webp`, alt: w.photo.alt,
      })),
    ],
    reviews: reviews.map((r) => ({ id: r.id, name: r.client_name, body: r.body })),
    articles: articles.map((a) => ({ slug: a.slug, title: a.title, excerpt: a.excerpt })),
  };
}
