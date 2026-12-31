import "server-only";

import { works } from "@/config/site-photos";
import { getPublishedArticles, getPublishedPortfolio, getPublishedReviews } from "@/lib/public/data";
import type { ShowContent } from "@/lib/visits/ideas";

/** Lo mismo que ya está publicado en el sitio: solo trabajos reales y reseñas con permiso. */
export async function getShowContent(): Promise<ShowContent> {
  const [items, reviews, articles] = await Promise.all([getPublishedPortfolio(), getPublishedReviews(), getPublishedArticles(12)]);
  return {
    works: [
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
