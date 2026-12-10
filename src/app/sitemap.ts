import type { MetadataRoute } from "next";
import { site } from "@/config/site";

/** Solo páginas públicas. Se ampliará con las páginas del sitio en la Fase 4. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: site.url, changeFrequency: "monthly", priority: 1 }];
}
