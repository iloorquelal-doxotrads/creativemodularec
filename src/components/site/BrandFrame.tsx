import type { ReactNode } from "react";

/**
 * Marco de marca: corta una esquina de la foto con el mismo ángulo del cubo del logo (30°)
 * y deja ver sus tres azules. Para fotos con proporción 4:3.
 */
export function BrandFrame({ children }: { children: ReactNode }) {
  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-2xl">
      <div aria-hidden className="absolute inset-0 bg-brand-deep" />
      <div aria-hidden className="absolute inset-0 bg-brand-blue [clip-path:polygon(0_69.2%,40%_100%,0_100%)]" />
      <div aria-hidden className="absolute inset-0 bg-brand-cyan [clip-path:polygon(0_84.6%,20%_100%,0_100%)]" />
      <div className="absolute inset-0 [clip-path:polygon(0_0,100%_0,100%_100%,32%_100%,0_75.4%)]">{children}</div>
    </div>
  );
}
