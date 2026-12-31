"use client";

import { useState } from "react";
import { isCounter, libraryGroups, MAX_BOARD_MM, MIN_BOARD_MM, moduleLibrary, templateOf, type ModuleTemplate } from "@/lib/studio/library";
import { handleColors, obstacleKinds, wallSides, type HandleColor, type Obstacle, type ObstacleKind, type SpaceStyle, type StudioModule, type Wall, type WallPart } from "@/lib/studio/types";
import { GOLD_TRIM_FINISH, GOLD_TRIM_VERTICAL_FINISH, hasGoldTrim, hasHorizontalTrim, isLogoPanel, isPvcPanel, LOGO_FINISH, PVC_COLOR, PVC_MATERIAL, pvcGrid } from "@/lib/studio/pvc";
import { builtInImages } from "@/lib/studio/colorImages";
import { leansOn, SOLID_MM } from "@/lib/studio/surroundings";
import { cm } from "@/lib/studio/units";
import { CmField, ColorPicker, Stepper, TextInput } from "./Inputs";
import { toSmallPng } from "./images";

const btn = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-40";
export const btnPrimary = `${btn} bg-brand-blue text-white hover:bg-blue-600`;
export const btnSecondary = `${btn} border border-brand-deep text-brand-deep bg-white hover:bg-blue-50`;
export const btnDanger = `${btn} border border-red-200 text-danger bg-white hover:bg-red-50`;

/** Dibujo pequeño de cada plantilla para la biblioteca. */
function TemplateIcon({ t }: { t: ModuleTemplate }) {
  if (t.icon) return <span className="flex h-12 w-12 items-center justify-center text-4xl" aria-hidden>{t.icon}</span>;
  const d = t.defaults;
  const s = 52 / Math.max(d.width, d.height);
  const w = Math.max(10, d.width * s), h = Math.max(4, d.height * s);
  const x = (60 - w) / 2, y = 56 - h;
  const doors = Array.from({ length: d.doors }, (_, i) => i);
  const drawers = Array.from({ length: d.drawers }, (_, i) => i);
  const dz = d.drawers ? (d.doors ? Math.min(h * 0.25, h) : h) : 0;
  return (
    <svg viewBox="0 0 60 60" className="h-12 w-12" aria-hidden>
      {t.construction === "metal" ? (
        <rect x={x} y={y} width={w} height={h} fill="none" stroke="#334155" strokeWidth={3} />
      ) : (
        <rect x={x} y={y} width={w} height={h} fill="#eef7fd" stroke="#033d90" strokeWidth={1.5} />
      )}
      {drawers.map((i) => <rect key={`d${i}`} x={x + 2} y={y + 2 + (i * (dz - 2)) / d.drawers} width={w - 4} height={(dz - 2) / d.drawers - 1.5} fill="#fff" stroke="#006ebd" strokeWidth={1} />)}
      {doors.map((i) => <rect key={i} x={x + 2 + (i * (w - 4)) / d.doors} y={y + dz + 2} width={(w - 4) / d.doors - 1.5} height={h - dz - 4} fill={t.glass ? "#cffafe" : "#fff"} stroke="#006ebd" strokeWidth={1} />)}
      {!d.doors && !d.drawers && d.shelves ? Array.from({ length: d.shelves }, (_, i) => (
        <line key={`s${i}`} x1={x + 2} x2={x + w - 2} y1={y + ((i + 1) * h) / (d.shelves + 1)} y2={y + ((i + 1) * h) / (d.shelves + 1)} stroke="#006ebd" strokeWidth={1.5} />
      )) : null}
    </svg>
  );
}

export function LibraryPanel({ walls, targetWallId, onTargetWall, onAdd }: { walls: Wall[]; targetWallId: string; onTargetWall: (id: string) => void; onAdd: (t: ModuleTemplate) => void }) {
  const [group, setGroup] = useState<(typeof libraryGroups)[number]>("Comercial");
  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium">
        Agregar en
        <select value={targetWallId} onChange={(e) => onTargetWall(e.target.value)} className="mt-1 block w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base">
          {walls.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap gap-1.5">
        {libraryGroups.map((g) => (
          <button key={g} type="button" onClick={() => setGroup(g)}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${group === g ? "bg-brand-deep text-white" : "bg-blue-50 text-brand-deep hover:bg-blue-100"}`}>
            {g}
          </button>
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-2">
        {moduleLibrary.filter((t) => t.group === group).map((t) => (
          <li key={t.code}>
            <button type="button" onClick={() => onAdd(t)} title={t.hint}
              className="flex h-full w-full flex-col items-center gap-1 rounded-xl border border-line bg-white p-2 text-center text-sm font-semibold text-brand-deep shadow-sm hover:border-brand-blue hover:bg-blue-50">
              <TemplateIcon t={t} />
              <span>{t.label}</span>
              <span className="text-xs font-normal text-ink-muted">{cm(t.defaults.width)} × {cm(t.defaults.height)} cm</span>
            </button>
          </li>
        ))}
      </ul>
      {group === "Decoración" || group === "Peluquería y uñas" ? <p className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-brand-deep">La decoración y los equipos (lavacabezas, sillas) solo se ven en el diseño: no entran en piezas, planchas ni cotización.</p> : null}
      <p className="text-xs text-ink-muted">Las medidas iniciales son de referencia. Ajusta cada mueble a lo que necesita el cliente.</p>
    </div>
  );
}

export function ModulePanel({
  m, n, walls, parts = [], usedColors, onChange, onDuplicate, onDelete, onFill, onSnap, onAllHandles,
}: {
  m: StudioModule; n: number; walls: Wall[]; parts?: WallPart[]; usedColors: string[];
  onChange: (patch: Partial<StudioModule>) => void;
  onDuplicate: () => void; onDelete: () => void; onFill: () => void; onSnap: (dir: "left" | "right") => void;
  /** Pone este color de jaladeras en todos los muebles del diseño. */
  onAllHandles?: (c: HandleColor) => void;
}) {
  const tpl = templateOf(m.template);
  const corner = tpl.construction === "esquinero";
  const box = tpl.construction === "caja" || tpl.construction === "caja_baja" || corner;
  const deco = tpl.construction === "decoracion";
  const counter = isCounter(tpl.construction);
  const withDrawers = counter || tpl.construction === "tocador";
  const solid = parts.filter((p) => p.wallId === m.wallId && p.depth >= SOLID_MM);
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-deep font-bold text-white">{n}</span>
        <div className="min-w-0 flex-1"><TextInput label="Nombre" value={m.label} onChange={(v) => onChange({ label: v ?? tpl.label })} maxLength={100} /></div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <CmField label="Ancho" value={m.width} min={50} onChange={(v) => v !== null && onChange({ width: v })} />
        <CmField label="Alto" value={m.height} min={10} onChange={(v) => v !== null && onChange({ height: v })} />
        <CmField label="Fondo" value={m.depth} min={10} onChange={(v) => v !== null && onChange({ depth: v })} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <CmField label="Desde la izquierda" value={m.x} onChange={(v) => v !== null && onChange({ x: v })} />
        <CmField label="Desde el piso" value={m.y} onChange={(v) => v !== null && onChange({ y: v })} />
        <CmField label="Separado de la pared" value={m.offset} onChange={(v) => onChange({ offset: v ?? 0 })} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btnSecondary} onClick={() => onSnap("left")}>⇤ Pegar a la izquierda</button>
        <button type="button" className={btnSecondary} onClick={() => onSnap("right")}>Pegar a la derecha ⇥</button>
        <button type="button" className={btnSecondary} onClick={onFill}>↔ Llenar el espacio libre</button>
      </div>

      {solid.length ? (
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Apoyar en</legend>
          <div className="flex flex-wrap gap-1.5">
            <Choice on={m.offset === 0} onClick={() => onChange({ offset: 0 })}>La pared</Choice>
            {solid.map((p) => (
              <Choice key={p.id} on={leansOn(m, p)} onClick={() => onChange({ offset: p.offset + p.depth, x: Math.max(p.x, Math.min(m.x, p.x + p.width - m.width)) })}>{p.label}</Choice>
            ))}
          </div>
        </fieldset>
      ) : null}

      {withDrawers ? <Stepper label="Cajones" value={m.drawers} max={6} onChange={(v) => onChange({ drawers: v })} /> : null}
      {box ? (
        <div className="grid grid-cols-2 gap-3">
          <Stepper label="Puertas" value={m.doors} onChange={(v) => onChange({ doors: v })} />
          {corner ? null : <Stepper label="Cajones" value={m.drawers} onChange={(v) => onChange({ drawers: v })} />}
          <Stepper label="Repisas" value={m.shelves} max={20} onChange={(v) => onChange({ shelves: v })} />
          <Stepper label="Divisiones" value={m.divisions} onChange={(v) => onChange({ divisions: v })} />
        </div>
      ) : null}

      <ColorPicker label={deco ? "Color de detalles" : "Color del mueble"} value={m.color} used={usedColors} onChange={(c) => onChange({ color: c })} />
      {tpl.construction !== "metal" ? (
        <ColorPicker label={tpl.backColor ? "Color del fondo" : box || withDrawers ? "Color de puertas y frentes" : deco ? "Color principal" : "Color de la superficie"} value={m.frontColor} used={usedColors} onChange={(c) => onChange({ frontColor: c })} />
      ) : null}

      {tpl.top || counter ? (
        <ColorPicker label="Color de la cubierta" value={m.topColor ?? m.frontColor} used={usedColors} onChange={(c) => onChange({ topColor: c })} />
      ) : null}

      {box ? <Toggle checked={m.led} onChange={(v) => onChange({ led: v })} label={tpl.ledUnder ? "Luz LED debajo, para alumbrar el mesón" : "Luz LED en repisas"} /> : null}
      {withDrawers || /^deco_(espejo|lampara)$/.test(m.template) ? <Toggle checked={m.led} onChange={(v) => onChange({ led: v })} label="Luz LED" /> : null}
      {counter ? (
        <>
          <Toggle checked={m.slats} onChange={(v) => onChange({ slats: v })} label={tpl.construction === "counter_l" ? "Tres listones de color en la esquina" : "Frente ranurado (listones)"} />
          {tpl.construction === "counter_recto" ? <Toggle checked={isLogoPanel(m)} onChange={(v) => onChange({ finish: v ? LOGO_FINISH : null })} label="Logo del cliente en la parte lisa" /> : null}
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Color de los detalles</legend>
            <div className="flex flex-wrap gap-1.5">{handleColors.map((c) => <Choice key={c.value} on={m.handleColor === c.value} onClick={() => onChange({ handleColor: c.value })}>{c.label}</Choice>)}</div>
          </fieldset>
        </>
      ) : null}
      {tpl.construction === "panel" ? (
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Material del panel</legend>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { pvc: false, label: "Melamina" },
              { pvc: true, label: "Lámina PVC mármol" },
            ].map((o) => (
              <button key={o.label} type="button" aria-pressed={isPvcPanel(m) === o.pvc}
                onClick={() => onChange(o.pvc
                  ? { material: PVC_MATERIAL, frontColor: PVC_COLOR, color: PVC_COLOR, slats: false }
                  : { material: "Melamina", finish: null })}
                className={`min-h-11 rounded-xl border px-2 text-sm font-semibold ${isPvcPanel(m) === o.pvc ? "border-brand-blue bg-blue-50 text-brand-deep" : "border-line bg-white"}`}>
                {o.label}
              </button>
            ))}
          </div>
          {isPvcPanel(m) ? (
            <p className="mt-1 text-xs text-ink-muted">Láminas de 1,20 × 2,40 m: {pvcGrid(m.width, m.height).sheets} lámina(s) para este panel.</p>
          ) : null}
        </fieldset>
      ) : null}
      {tpl.construction === "panel" && !isPvcPanel(m) ? (
        <Toggle checked={isLogoPanel(m)} onChange={(v) => onChange(v ? { finish: LOGO_FINISH, slats: false } : { finish: null })} label="Lleva el logo del cliente (letras corpóreas)" />
      ) : null}
      {tpl.construction === "panel" && isPvcPanel(m) ? (
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Apliques dorados en las uniones</legend>
          <div className="grid grid-cols-3 gap-2">
            {([
              { label: "Sin apliques", finish: null, on: !hasGoldTrim(m) },
              { label: "En todas", finish: GOLD_TRIM_FINISH, on: hasHorizontalTrim(m) },
              { label: "Solo verticales", finish: GOLD_TRIM_VERTICAL_FINISH, on: hasGoldTrim(m) && !hasHorizontalTrim(m) },
            ] as const).map((o) => (
              <button key={o.label} type="button" onClick={() => onChange({ finish: o.finish })}
                className={`min-h-11 rounded-xl border px-2 text-sm font-semibold ${o.on ? "border-brand-blue bg-blue-50 text-brand-deep" : "border-line bg-white"}`}>
                {o.label}
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}
      {(box && !corner) || (tpl.construction === "panel" && !isPvcPanel(m)) ? (
        <Toggle checked={m.slats} onChange={(v) => onChange({ slats: v })} label={box ? "Frente ranurado (listones)" : "Panel ranurado (listones)"} />
      ) : null}
      {box && (m.doors > 0 || m.drawers > 0) ? (
        <Toggle checked={m.handleless} onChange={(v) => onChange({ handleless: v })} label="Sin jaladeras (se abre con un toque)" />
      ) : null}
      {box && m.doors + m.drawers > 0 && !m.handleless && !m.slats ? (
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Color de jaladeras</legend>
          <div className="grid grid-cols-4 gap-1.5">
            {handleColors.map((c) => (
              <button key={c.value} type="button" onClick={() => onChange({ handleColor: c.value })} aria-pressed={m.handleColor === c.value}
                className={`flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl border px-1 py-1.5 text-xs font-semibold ${m.handleColor === c.value ? "border-brand-blue bg-blue-50 text-brand-deep" : "border-line bg-white"}`}>
                <span className="h-2 w-7 rounded-full border border-black/15" style={{ background: c.hex }} aria-hidden />
                {c.label}
              </button>
            ))}
          </div>
          {onAllHandles ? (
            <button type="button" onClick={() => onAllHandles(m.handleColor)} className="mt-1.5 text-xs font-semibold text-brand-blue hover:underline">
              Usar este color en todos los muebles
            </button>
          ) : null}
        </fieldset>
      ) : null}

      {deco ? <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-ink-muted">Decoración o equipo: solo se ve en el diseño. No entra en piezas ni en la cotización.</p> : <div className="grid grid-cols-2 gap-2">
        <TextInput label="Material" value={m.material} placeholder="Ej.: Melamina blanca" onChange={(v) => onChange({ material: v })} maxLength={120} />
        <TextInput label="Acabado" value={m.finish} placeholder="Ej.: Mate, brillante" onChange={(v) => onChange({ finish: v })} maxLength={120} />
      </div>}
      <details className="rounded-xl border border-line bg-white p-3 text-sm">
        <summary className="cursor-pointer font-semibold text-brand-deep">Más detalles (taller)</summary>
        <div className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <CmField label="Espesor tablero" value={m.board} min={MIN_BOARD_MM} onChange={(v) => v !== null && onChange({ board: Math.min(v, MAX_BOARD_MM) })} hint="Kitim: confirmar" />
            <CmField label="Espesor fondo" value={m.back} onChange={(v) => onChange({ back: v ?? 0 })} hint="0 = sin fondo" />
          </div>
          <TextInput label="Herrajes" value={m.hardwareNotes} placeholder="Ej.: bisagras cierre suave" onChange={(v) => onChange({ hardwareNotes: v })} maxLength={500} />
          <TextInput label="Notas" value={m.notes} multiline onChange={(v) => onChange({ notes: v })} maxLength={1000} />
          <label className="block text-sm font-medium">
            Pared
            <select value={m.wallId} onChange={(e) => onChange({ wallId: e.target.value, x: 0 })} className="mt-1 block w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base">
              {walls.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
            </select>
          </label>
        </div>
      </details>

      <div className="flex flex-wrap gap-2 border-t border-line pt-3">
        <button type="button" className={btnSecondary} onClick={onDuplicate}>Duplicar</button>
        {confirmDelete ? (
          <>
            <button type="button" className={btnDanger} onClick={onDelete}>Sí, quitar</button>
            <button type="button" className={btnSecondary} onClick={() => setConfirmDelete(false)}>No</button>
          </>
        ) : (
          <button type="button" className={btnDanger} onClick={() => setConfirmDelete(true)}>Quitar mueble</button>
        )}
      </div>
    </div>
  );
}

const obstacleDefaults: Record<ObstacleKind, { width: number; height: number; y: number; depth?: number }> = {
  puerta: { width: 900, height: 2100, y: 0 },
  ventana: { width: 1200, height: 1000, y: 1000 },
  columna: { width: 300, height: 0, y: 0, depth: 300 },
  viga: { width: 1000, height: 300, y: 0, depth: 300 },
  enchufe: { width: 100, height: 100, y: 300 },
  interruptor: { width: 100, height: 100, y: 1200 },
  punto_agua: { width: 100, height: 100, y: 500 },
  desague: { width: 100, height: 100, y: 400 },
  gas: { width: 100, height: 100, y: 600 },
  otro: { width: 200, height: 200, y: 1000 },
};

export function newObstacle(kind: ObstacleKind, wall: Wall, wallW: number, wallH: number): Obstacle {
  const d = obstacleDefaults[kind];
  const height = kind === "columna" ? wallH : d.height;
  const y = kind === "viga" ? wallH - d.height : d.y;
  const width = Math.min(d.width, wallW);
  return { id: crypto.randomUUID(), wallId: wall.id, kind, x: Math.round((wallW - width) / 2 / 10) * 10, y, width, height, depth: d.depth ?? null, notes: null };
}

export function WallPanel({
  wall, wallColor, usedColors, parts, selectedPart, onAddPart, onSelectPart, onChangePart, onDeletePart, obstacles, selectedObstacle, usedSides, canDelete, onChange, onAddObstacle, onSelectObstacle, onChangeObstacle, onDeleteObstacle, onDeleteWall,
}: {
  wall: Wall; wallColor: string; usedColors: string[]; parts: WallPart[]; selectedPart: WallPart | null;
  onAddPart: (k: PartKind) => void; onSelectPart: (id: string) => void; onChangePart: (id: string, p: Partial<WallPart>) => void; onDeletePart: (id: string) => void;
  obstacles: Obstacle[]; selectedObstacle: Obstacle | null; usedSides: string[]; canDelete: boolean;
  onChange: (patch: Partial<Wall>) => void;
  onAddObstacle: (k: ObstacleKind) => void;
  onSelectObstacle: (id: string) => void;
  onChangeObstacle: (id: string, patch: Partial<Obstacle>) => void;
  onDeleteObstacle: (id: string) => void;
  onDeleteWall: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const side = wallSides.find((s) => s.value === wall.side);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <TextInput label="Nombre de la pared" value={wall.label} onChange={(v) => onChange({ label: v ?? "Pared" })} maxLength={60} />
        <label className="block text-sm font-medium">
          Lado
          <select value={wall.side} onChange={(e) => onChange({ side: e.target.value as Wall["side"] })} className="mt-1 block w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base">
            {wallSides.map((s) => <option key={s.value} value={s.value} disabled={s.value !== wall.side && usedSides.includes(s.value)}>{s.label}</option>)}
          </select>
        </label>
      </div>
      <p className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-brand-deep">{side?.hint}</p>
      <div className="grid grid-cols-2 gap-2">
        <CmField label="Ancho" value={wall.width} min={100} onChange={(v) => v !== null && onChange({ width: v })} />
        <CmField label="Alto (piso a techo)" value={wall.height} min={100} onChange={(v) => v !== null && onChange({ height: v })} />
      </div>
      <details className="rounded-xl border border-line bg-white p-3 text-sm" open={Boolean(wall.widthTop || wall.widthBottom || wall.heightRight || wall.depth || wall.floorUnevenness)}>
        <summary className="cursor-pointer font-semibold text-brand-deep">Si la pared no es recta o hay límite de fondo</summary>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <CmField label="Ancho arriba" optional value={wall.widthTop} onChange={(v) => onChange({ widthTop: v })} />
          <CmField label="Ancho abajo" optional value={wall.widthBottom} onChange={(v) => onChange({ widthBottom: v })} />
          <CmField label="Alto lado derecho" optional value={wall.heightRight} onChange={(v) => onChange({ heightRight: v })} />
          <CmField label="Fondo disponible" optional value={wall.depth} onChange={(v) => onChange({ depth: v })} hint="Hasta dónde pueden salir los muebles" />
          <CmField label="Desnivel del piso" optional value={wall.floorUnevenness} onChange={(v) => onChange({ floorUnevenness: v })} />
        </div>
        <p className="mt-2 text-xs text-ink-muted">Se usa siempre la medida más corta para que el mueble entre.</p>
      </details>

      <div className="rounded-xl border border-line p-3">
        <ColorPicker local label="Acabado de esta pared" value={wall.color ?? wallColor} used={usedColors} onChange={(c) => onChange({ color: c })} />
        {wall.color ? <button type="button" onClick={() => onChange({ color: null })} className="mt-2 text-xs font-semibold text-brand-blue hover:underline">Dejarla igual a las demás paredes</button> : null}
      </div>

      <div>
        <p className="text-sm font-semibold text-brand-deep">Agregar otra pared o acabado</p>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {partKinds.map((k) => (
            <button key={k.value} type="button" title={k.hint} onClick={() => onAddPart(k.value)}
              className="min-h-11 rounded-xl border border-line bg-white px-2 py-2 text-xs font-semibold text-brand-deep hover:border-brand-blue hover:bg-blue-50">
              + {k.label}
            </button>
          ))}
        </div>
        {parts.length ? (
          <ul className="mt-2 space-y-1.5">
            {parts.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => onSelectPart(p.id)}
                  className={`w-full rounded-lg border px-3 py-2 text-left text-sm ${selectedPart?.id === p.id ? "border-brand-blue bg-blue-50" : "border-line bg-white"}`}>
                  <span className="font-semibold">{p.label}</span>
                  <span className="text-ink-muted"> · {cm(p.width)} × {cm(p.height)} cm, a {cm(p.x)} cm de la izquierda</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {selectedPart ? <PartEditor key={selectedPart.id} p={selectedPart} usedColors={usedColors} onChange={(c) => onChangePart(selectedPart.id, c)} onDelete={() => onDeletePart(selectedPart.id)} /> : null}
      </div>

      <div>
        <p className="text-sm font-semibold text-brand-deep">Marcar en esta pared</p>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {obstacleKinds.map((k) => (
            <button key={k.value} type="button" onClick={() => onAddObstacle(k.value)}
              className="min-h-11 rounded-xl border border-line bg-white px-2 py-2 text-xs font-semibold text-brand-deep hover:border-brand-blue hover:bg-blue-50">
              + {k.label}
            </button>
          ))}
        </div>
      </div>

      {obstacles.length ? (
        <ul className="space-y-1.5">
          {obstacles.map((o) => (
            <li key={o.id}>
              <button type="button" onClick={() => onSelectObstacle(o.id)}
                className={`w-full rounded-lg border px-3 py-2 text-left text-sm ${selectedObstacle?.id === o.id ? "border-brand-blue bg-blue-50" : "border-line bg-white"}`}>
                <span className="font-semibold">{obstacleKinds.find((k) => k.value === o.kind)?.label}</span>
                <span className="text-ink-muted"> · a {cm(o.x)} cm de la izquierda, {cm(o.y)} cm del piso</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {selectedObstacle ? (
        <ObstacleEditor o={selectedObstacle} onChange={(p) => onChangeObstacle(selectedObstacle.id, p)} onDelete={() => onDeleteObstacle(selectedObstacle.id)} />
      ) : null}

      {canDelete ? (
        <div className="border-t border-line pt-3">
          {confirm ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm">¿Quitar la pared y sus muebles?</span>
              <button type="button" className={btnDanger} onClick={onDeleteWall}>Sí, quitar</button>
              <button type="button" className={btnSecondary} onClick={() => setConfirm(false)}>No</button>
            </div>
          ) : (
            <button type="button" className={btnDanger} onClick={() => setConfirm(true)}>Quitar esta pared</button>
          )}
        </div>
      ) : null}
    </div>
  );
}

export const partKinds = [
  { value: "paralela", label: "Pared blanca", hint: "Pared extra, en el mismo sentido que esta (por ejemplo, para cerrar un rincón)." },
  { value: "saliente", label: "Pared que sale", hint: "Pared extra que sale de esta hacia el centro del local." },
  { value: "cuarto", label: "Cuarto cerrado", hint: "Un baño o una bodega: se ve tapado, con su nombre encima." },
  { value: "acabado", label: "Parte con ladrillo", hint: "Solo una parte de esta pared con ladrillo u otro acabado." },
] as const;
export type PartKind = (typeof partKinds)[number]["value"];

export function newPart(kind: PartKind, wall: Wall, wallW: number, wallH: number): WallPart {
  const base = { id: crypto.randomUUID(), wallId: wall.id, y: 0, height: wallH };
  const center = (w: number) => Math.max(0, Math.round((wallW - w) / 20) * 10);
  if (kind === "paralela") { const width = Math.min(1500, wallW); return { ...base, label: "Pared blanca", x: center(width), width, depth: 100, offset: 1000, color: "#ffffff" }; }
  if (kind === "saliente") return { ...base, label: "Pared que sale", x: center(100), width: 100, depth: 1200, offset: 0, color: "#ffffff" };
  if (kind === "cuarto") { const width = Math.min(1500, wallW); return { ...base, label: "Baño", x: wallW - width, width, depth: 1200, offset: 0, color: "#ffffff" }; }
  const width = Math.min(1000, wallW);
  return { ...base, label: "Ladrillo visto", x: 0, width, depth: 10, offset: 0, color: builtInImages[0].color };
}

function PartEditor({ p, usedColors, onChange, onDelete }: { p: WallPart; usedColors: string[]; onChange: (c: Partial<WallPart>) => void; onDelete: () => void }) {
  return (
    <div className="mt-2 space-y-3 rounded-xl border border-brand-blue bg-blue-50/40 p-3">
      <TextInput label="Nombre" value={p.label} onChange={(v) => onChange({ label: v ?? "Pared" })} maxLength={60} />
      <div className="grid grid-cols-2 gap-2">
        <CmField label="Desde la izquierda" value={p.x} onChange={(v) => v !== null && onChange({ x: v })} />
        <CmField label="Desde el piso" value={p.y} onChange={(v) => v !== null && onChange({ y: v })} />
        <CmField label="Ancho" value={p.width} min={10} onChange={(v) => v !== null && onChange({ width: v })} />
        <CmField label="Alto" value={p.height} min={10} onChange={(v) => v !== null && onChange({ height: v })} />
        <CmField label="Cuánto sale" value={p.depth} min={1} onChange={(v) => v !== null && onChange({ depth: v })} hint={`Menos de ${cm(SOLID_MM)} cm: solo acabado`} />
        <CmField label="Separada de la pared" value={p.offset} onChange={(v) => onChange({ offset: v ?? 0 })} />
      </div>
      <ColorPicker local label="Color o acabado" value={p.color} used={usedColors} onChange={(c) => onChange({ color: c })} />
      <button type="button" className={btnDanger} onClick={onDelete}>Quitar</button>
    </div>
  );
}

function ObstacleEditor({ o, onChange, onDelete }: { o: Obstacle; onChange: (p: Partial<Obstacle>) => void; onDelete: () => void }) {
  const protrudes = o.kind === "columna" || o.kind === "viga";
  return (
    <div className="space-y-3 rounded-xl border border-brand-blue bg-blue-50/40 p-3">
      <p className="text-sm font-semibold text-brand-deep">{obstacleKinds.find((k) => k.value === o.kind)?.label}</p>
      <div className="grid grid-cols-2 gap-2">
        <CmField label="Desde la izquierda" value={o.x} onChange={(v) => v !== null && onChange({ x: v })} />
        <CmField label="Desde el piso" value={o.y} onChange={(v) => v !== null && onChange({ y: v })} />
        <CmField label="Ancho" value={o.width} min={10} onChange={(v) => v !== null && onChange({ width: v })} />
        <CmField label="Alto" value={o.height} min={10} onChange={(v) => v !== null && onChange({ height: v })} />
        {protrudes ? <CmField label="Cuánto sobresale" optional value={o.depth} onChange={(v) => onChange({ depth: v })} /> : null}
      </div>
      <TextInput label="Nota" value={o.notes} onChange={(v) => onChange({ notes: v })} maxLength={500} placeholder="Ej.: no se puede mover" />
      <button type="button" className={btnDanger} onClick={onDelete}>Quitar</button>
    </div>
  );
}

export function StylePanel({ style, onChange, notes, onNotes }: { style: SpaceStyle; onChange: (s: SpaceStyle) => void; notes: string | null; onNotes: (v: string | null) => void }) {
  return (
    <div className="space-y-4">
      <ColorPicker local label="Color de las paredes" value={style.wallColor} used={["#f1f5f9", "#e2e8f0"]} onChange={(c) => onChange({ ...style, wallColor: c })} />
      <ColorPicker local label="Color del piso" value={style.floorColor} used={["#d9dee5", "#e7e5e4"]} onChange={(c) => onChange({ ...style, floorColor: c })} />
      {style.ceilingColor ? (
        <div>
          <ColorPicker local label="Color del techo" value={style.ceilingColor} onChange={(c) => onChange({ ...style, ceilingColor: c })} />
          <button type="button" onClick={() => onChange({ ...style, ceilingColor: null })} className="mt-2 text-xs font-semibold text-brand-blue hover:underline">Quitar el techo de la vista</button>
        </div>
      ) : (
        <button type="button" className={btnSecondary} onClick={() => onChange({ ...style, ceilingColor: builtInImages[2].color })}>+ Mostrar el techo</button>
      )}
      <LogoPicker logo={style.logo ?? null} onChange={(logo) => onChange({ ...style, logo })} />
      <TextInput label="Notas del diseño (salen en la propuesta)" value={notes} multiline maxLength={5000} onChange={onNotes} placeholder="Ej.: Se respetan los colores del cliente. Iluminación LED en exhibidores." />
    </div>
  );
}

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`min-h-11 rounded-xl border px-3 text-sm font-semibold ${on ? "border-brand-blue bg-blue-50 text-brand-deep" : "border-line bg-white"}`}>
      {children}
    </button>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 text-sm font-medium has-[:checked]:border-brand-blue has-[:checked]:bg-blue-50">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 accent-[var(--color-brand-blue)]" />
      {label}
    </label>
  );
}

/** Reduce la imagen a un PNG pequeño (máx. 900 px) para guardarla con el diseño. */
function LogoPicker({ logo, onChange }: { logo: string | null; onChange: (logo: string | null) => void }) {
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium">Logo del cliente</p>
      {logo ? (
        <div className="flex items-center gap-3 rounded-xl border border-line bg-white p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo} alt="Logo del cliente" className="h-12 max-w-[60%] object-contain" />
          <button type="button" onClick={() => onChange(null)} className="ml-auto min-h-11 rounded-lg px-3 text-sm font-semibold text-danger hover:bg-red-50">Quitar</button>
        </div>
      ) : null}
      <label className="mt-2 flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-dashed border-brand-blue px-4 text-sm font-semibold text-brand-blue hover:bg-blue-50">
        {logo ? "Cambiar logo" : "Subir logo (PNG o JPG)"}
        <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try { setError(null); onChange(await toSmallPng(f)); } catch (err) { setError(err instanceof Error ? err.message : "No se pudo usar la imagen."); }
          }} />
      </label>
      <p className="mt-1 text-xs text-ink-muted">Mejor en PNG con fondo transparente. Sale en los paneles marcados con &quot;Lleva el logo del cliente&quot;.</p>
      {error ? <p className="mt-1 text-xs text-danger">{error}</p> : null}
    </div>
  );
}
