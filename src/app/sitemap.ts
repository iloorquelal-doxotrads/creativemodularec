import type { MetadataRoute } from "next";
import { site } from "@/config/site";
import { getPublishedPortfolio } from "@/lib/public/data";

/** Solo páginas públicas (CreativeOS es privado y no se indexa). */
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const items = await getPublishedPortfolio(500);
  return [
    { url: site.url, changeFrequency: "weekly", priority: 1 },
    { url: `${site.url}/servicios`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${site.url}/portafolio`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${site.url}/cotizar`, changeFrequency: "yearly", priority: 0.9 },
    ...items.map((i) => ({ url: `${site.url}/portafolio/${i.slug}`, changeFrequency: "yearly" as const, priority: 0.6 })),
  ];
}
