"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import type { Layout, SpaceStyle } from "@/lib/studio/types";

const Room3D = dynamic(() => import("./Room3D").then((m) => m.Room3D), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-sm text-ink-muted">Cargando vista 3D…</div>,
});

/**
 * Vista 3D para la propuesta. En pantalla se puede girar; al imprimir o
 * guardar como PDF se usa la foto de la vista elegida.
 */
export function Proposal3D({ layout, style }: { layout: Layout; style: SpaceStyle }) {
  const snap = useRef<(() => string) | null>(null);
  const [img, setImg] = useState<string | null>(null);
  const chosen = useRef(false);
  const [taken, setTaken] = useState(false);

  const take = () => {
    if (!snap.current) return;
    chosen.current = true;
    setImg(snap.current());
    setTaken(true);
    window.setTimeout(() => setTaken(false), 2500);
  };

  return (
    <div>
      <div className="print:hidden">
        <Room3D
          layout={layout} style={style} className="h-[52vh] min-h-[320px] w-full"
          onSnapshotReady={(fn) => { snap.current = fn; window.setTimeout(() => { if (!chosen.current) setImg(fn()); }, 700); }}
        />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button type="button" onClick={take} className="min-h-11 rounded-xl border border-brand-deep bg-white px-4 py-2 text-sm font-semibold text-brand-deep hover:bg-blue-50">
            📷 Usar esta vista en el PDF
          </button>
          <span className="text-xs text-ink-muted">{taken ? "Listo: esta vista saldrá en el PDF." : "Elige una vista o gira el 3D hasta el ángulo que más le guste al cliente."}</span>
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {img ? <img src={img} alt="Vista 3D del diseño" className="hidden w-full rounded-xl print:block" /> : null}
    </div>
  );
}
