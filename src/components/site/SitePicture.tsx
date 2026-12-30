import type { SitePhoto } from "@/config/site-photos";

/** Foto fija del sitio en dos tamaños (celular y computadora). */
export function SitePicture({ photo, sizes, className, priority }: { photo: SitePhoto; sizes: string; className?: string; priority?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`${photo.base}-1400.webp`} srcSet={`${photo.base}-700.webp 700w, ${photo.base}-1400.webp ${photo.width}w${photo.fullWidth ? `, ${photo.base}-2000.webp ${photo.fullWidth}w` : ""}`} sizes={sizes}
      width={photo.width} height={photo.height} alt={photo.alt} className={className}
      loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} />
  );
}
