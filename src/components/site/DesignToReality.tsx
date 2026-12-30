import { SitePicture } from "@/components/site/SitePicture";
import { sitePhotos } from "@/config/site-photos";

const sides = [
  { photo: sitePhotos.montecristiDesign, label: "El diseño 3D" },
  { photo: sitePhotos.montecristiDone, label: "La barra terminada e instalada" },
];

/** Un mismo proyecto en diseño y ya construido. Va siempre sobre fondo negro. */
export function DesignToReality() {
  return (
    <div>
      <h3 className="text-2xl">Del diseño a la realidad</h3>
      <p className="mt-2 text-lg text-white/65">Montecristi Pádel Bar: primero la diseñamos en 3D y después la construimos.</p>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {sides.map((s) => (
          <figure key={s.label} className="reveal">
            <SitePicture photo={s.photo} sizes="(min-width: 1280px) 600px, (min-width: 768px) 50vw, 100vw" className="aspect-video w-full rounded-2xl object-cover" />
            <figcaption className="mt-3 text-white/65">{s.label}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
