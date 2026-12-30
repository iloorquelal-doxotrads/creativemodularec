import { SitePicture } from "@/components/site/SitePicture";
import { sitePhotos } from "@/config/site-photos";

const sides = [
  { photo: sitePhotos.montecristiDesign, label: "El diseño 3D" },
  { photo: sitePhotos.montecristiDone, label: "La barra terminada e instalada" },
];

/** Un mismo proyecto en diseño y ya construido. */
export function DesignToReality() {
  return (
    <section className="bg-blue-50">
      <div className="mx-auto w-full max-w-6xl px-6 py-16 md:py-20">
        <h2 className="text-3xl font-bold md:text-4xl">Del diseño a la realidad</h2>
        <p className="mt-3 max-w-2xl text-lg text-ink-muted">Montecristi Pádel Bar: primero la diseñamos en 3D y después la construimos.</p>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {sides.map((s) => (
            <figure key={s.label}>
              <SitePicture photo={s.photo} sizes="(min-width: 768px) 540px, 100vw" className="aspect-video w-full rounded-2xl object-cover" />
              <figcaption className="mt-3 font-heading font-bold text-brand-deep">{s.label}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
