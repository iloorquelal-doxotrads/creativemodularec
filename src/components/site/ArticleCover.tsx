import { ServiceIcon } from "@/components/site/ServiceIcon";
import { SitePicture } from "@/components/site/SitePicture";
import { site } from "@/config/site";
import { sitePhotos, type SitePhoto } from "@/config/site-photos";

/** Foto fija elegida para un artículo (solo claves que existen en site-photos). */
export function coverPhoto(key: string | null): SitePhoto | null {
  return key && Object.hasOwn(sitePhotos, key) ? sitePhotos[key as keyof typeof sitePhotos] : null;
}

/** Texto bajo la portada: qué es la imagen, para no confundir una muestra o un diseño con un trabajo. */
export function coverCaption(photo: SitePhoto): string {
  if (photo.isSamples) return "Muestras dibujadas con tonos aproximados. Mira la muestra real antes de elegir.";
  return photo.isProposal ? `Propuesta de diseño de ${site.name}.` : `Trabajo hecho por ${site.name}.`;
}

/** Forma de la portada en la página del artículo: la foto que sube el equipo se ve completa, con su propia proporción. */
export function coverShape(article: { cover_url: string | null; cover_key: string | null }): string {
  if (article.cover_url) return "h-auto";
  return coverPhoto(article.cover_key)?.isSamples ? "aspect-[4/3]" : "aspect-[16/9]";
}

/** Portada: foto subida, foto fija del sitio o, si no hay, una portada de marca con el ícono del tema. */
export function ArticleCover({ article, sizes, priority, className = "" }: {
  article: { cover_url: string | null; cover_key: string | null; service_slug: string | null }; sizes: string; priority?: boolean; className?: string;
}) {
  const photo = coverPhoto(article.cover_key);
  if (article.cover_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={article.cover_url} alt="" loading={priority ? "eager" : "lazy"} className={`object-cover ${className}`} />;
  }
  if (photo) return <SitePicture photo={photo} sizes={sizes} priority={priority} className={`object-cover ${className}`} />;
  return (
    <div aria-hidden className={`relative flex items-center justify-center overflow-hidden bg-brand-deep ${className}`}>
      <div className="absolute inset-0 bg-brand-blue [clip-path:polygon(0_55%,58%_100%,0_100%)]" />
      <div className="absolute inset-0 bg-brand-cyan [clip-path:polygon(0_80%,26%_100%,0_100%)]" />
      <ServiceIcon slug={article.service_slug ?? ""} className="relative h-2/5 w-2/5 text-white" />
    </div>
  );
}
