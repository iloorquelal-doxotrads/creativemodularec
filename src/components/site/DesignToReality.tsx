import { SitePicture } from "@/components/site/SitePicture";
import { sitePhotos } from "@/config/site-photos";

const sides = [
  { photo: sitePhotos.montecristiDesign, label: "El diseño 3D" },
  { photo: sitePhotos.montecristiDone, label: "La barra terminada e instalada" },
];

/** Un mismo proyecto en diseño y ya construido. */
export function DesignToReality() {
  return (
    <section className="bg-blue-950">
      <div className="mx-auto w-full max-w-7xl px-6 py-20 md:py-32">
        <div className="grid gap-5 md:grid-cols-[7fr_5fr] md:items-end md:gap-12">
          <h2 className="text-4xl leading-[1.08] text-white md:text-6xl">Del diseño a la realidad</h2>
          <p className="max-w-lg text-lg text-blue-100">Montecristi Pádel Bar: primero la diseñamos en 3D y después la construimos.</p>
        </div>
        <div className="mt-10 grid gap-8 md:mt-16 md:grid-cols-2">
          {sides.map((s) => (
            <figure key={s.label} className="reveal">
              <SitePicture photo={s.photo} sizes="(min-width: 1280px) 600px, (min-width: 768px) 50vw, 100vw" className="aspect-video w-full rounded-md object-cover" />
              <figcaption className="mt-4 text-blue-100">{s.label}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
