"use client";

import type { ReactNode } from "react";
import { obstacleKinds, wallSides, type ObstacleKind } from "@/lib/studio/types";
import {
  kindLabel, measureProblem, obstacleFieldLabels, obstacleFields, obstacleRanges, sideLabel, toObstacle, toWall, wallRanges,
  type VisitObstacle, type VisitWall,
} from "@/lib/visits/data";
import { Elevation } from "../modular-studio/views/Elevation";
import { card, input, Measure } from "./parts";

const noNumbers = new Map<string, number>();

export function WallEditor({ wall: w, photos, onChange, onRemove }: { wall: VisitWall; photos: ReactNode; onChange: (part: Partial<VisitWall>) => void; onRemove: () => void }) {
  const drawn = toWall(w);
  const measure = (key: "width" | "widthTop" | "widthBottom" | "height" | "heightRight", label: string) => (
    <Measure label={label} value={w[key]} onChange={(v) => onChange({ [key]: v })} problem={measureProblem(w[key], key.startsWith("width") ? wallRanges.width : wallRanges.height)} />
  );
  const setObstacle = (id: string, part: Partial<VisitObstacle>) => onChange({ obstacles: w.obstacles.map((o) => (o.id === id ? { ...o, ...part } : o)) });
  const add = (kind: ObstacleKind) => onChange({
    clear: false,
    obstacles: [...w.obstacles, { id: crypto.randomUUID(), kind, x: "", y: "", width: "", height: "", depth: "" }],
  });

  return (
    <section className={card} aria-label={sideLabel(w.side)}>
      <div>
        <h2 className="text-xl font-bold">{sideLabel(w.side)}</h2>
        <p className="text-sm text-ink-muted">{wallSides.find((s) => s.value === w.side)!.hint}</p>
      </div>
      {photos}
      <div className="grid grid-cols-2 gap-3">
        {measure("width", "Ancho")}
        {measure("height", "Alto (piso a techo)")}
      </div>
      <details className="rounded-xl border border-line px-3 py-1" open={Boolean(w.widthTop || w.widthBottom || w.heightRight) || undefined}>
        <summary className="flex min-h-11 cursor-pointer items-center text-base font-semibold text-brand-blue">La pared no es recta: medir más puntos</summary>
        <div className="grid grid-cols-2 gap-3 pb-3">
          {measure("widthTop", "Ancho arriba")}
          {measure("widthBottom", "Ancho abajo")}
          {measure("heightRight", "Alto a la derecha")}
        </div>
      </details>

      <div>
        <h3 className="text-base font-bold">¿Qué hay en esta pared?</h3>
        <p className="text-sm text-ink-muted">Toca para agregar. Puedes poner varios.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {obstacleKinds.map((k) => (
            <button key={k.value} type="button" onClick={() => add(k.value)} disabled={w.obstacles.length >= 30} className="min-h-11 rounded-xl border border-line bg-white px-3 text-base">+ {kindLabel(k.value)}</button>
          ))}
        </div>
        {!w.obstacles.length ? (
          <label className="mt-3 flex min-h-12 items-center gap-3 rounded-xl border border-line px-3 text-base has-[:checked]:border-success has-[:checked]:bg-emerald-50">
            <input type="checkbox" checked={w.clear} onChange={(e) => onChange({ clear: e.target.checked })} className="h-5 w-5 accent-[var(--color-success)]" />
            No hay nada, la pared está libre
          </label>
        ) : null}
      </div>

      {w.obstacles.map((o) => (
        <fieldset key={o.id} className="rounded-xl bg-slate-50 p-3">
          <legend className="sr-only">{kindLabel(o.kind)}</legend>
          <div className="flex items-center justify-between">
            <span className="text-base font-bold text-brand-deep" aria-hidden>{kindLabel(o.kind)}</span>
            <button type="button" onClick={() => onChange({ obstacles: w.obstacles.filter((x) => x.id !== o.id) })} className="min-h-11 px-2 text-sm font-semibold text-danger">Quitar</button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {obstacleFields[o.kind].map((f) => (
              <Measure key={f} label={obstacleFieldLabels[f]} value={o[f]} onChange={(v) => setObstacle(o.id, { [f]: v })} problem={measureProblem(o[f], obstacleRanges[f])} />
            ))}
          </div>
        </fieldset>
      ))}

      {drawn ? (
        <figure>
          <Elevation wall={drawn} numbers={noNumbers} layout={{ walls: [drawn], modules: [], obstacles: w.obstacles.flatMap((o) => toObstacle(o, drawn) ?? []) }} className="max-h-80" />
          <figcaption className="text-center text-sm text-ink-muted">Así va quedando. Compáralo con la pared.</figcaption>
        </figure>
      ) : null}

      <label className="block text-sm font-semibold">
        Nota de esta pared (opcional)
        <textarea rows={2} maxLength={1000} value={w.notes} onChange={(e) => onChange({ notes: e.target.value })} placeholder="Ej.: hay humedad abajo" className={`${input} border-line font-normal`} />
      </label>
      <button type="button" onClick={onRemove} className="min-h-11 text-sm font-semibold text-danger">Quitar esta pared</button>
    </section>
  );
}
