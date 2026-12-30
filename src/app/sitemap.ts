import type { MetadataRoute } from "next";
import { site } from "@/config/site";
import { works } from "@/config/site-photos";
import { getPublishedArticles, getPublishedPortfolio } from "@/lib/public/data";

/** Solo páginas públicas (CreativeOS es privado y no se indexa). */
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [items, articles] = await Promise.all([getPublishedPortfolio(500), getPublishedArticles(500)]);
  return [
    { url: site.url, changeFrequency: "weekly", priority: 1 },
    { url: `${site.url}/servicios`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${site.url}/portafolio`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${site.url}/tendencias`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${site.url}/cotizar`, changeFrequency: "yearly", priority: 0.9 },
    ...works.filter((w) => !items.some((i) => i.slug === w.slug)).map((w) => ({ url: `${site.url}/portafolio/${w.slug}`, changeFrequency: "yearly" as const, priority: 0.6 })),
    ...items.map((i) => ({ url: `${site.url}/portafolio/${i.slug}`, changeFrequency: "yearly" as const, priority: 0.6 })),
    ...articles.map((a) => ({ url: `${site.url}/tendencias/${a.slug}`, lastModified: a.updated_at, changeFrequency: "yearly" as const, priority: 0.6 })),
  ];
}
