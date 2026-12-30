import { SitePicture } from "@/components/site/SitePicture";
import { works } from "@/config/site-photos";

/** Trabajos terminados fijos, mientras no haya trabajos publicados en el portafolio. */
export function WorksFallback() {
  return (
    <ul className="grid gap-8 md:grid-cols-2">
      {works.map((w) => (
        <li key={w.title}>
          <SitePicture photo={w.photo} sizes="(min-width: 768px) 540px, 100vw" className="aspect-[4/3] w-full rounded-2xl object-cover" />
          <p className="mt-4 font-heading text-lg font-bold text-brand-deep">{w.title}</p>
          <p className="text-sm text-ink-muted">{w.category}</p>
        </li>
      ))}
    </ul>
  );
}
