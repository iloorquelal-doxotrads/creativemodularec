import type { PointerEvent as ReactPointerEvent } from "react";
import { GOLD_HEX, GOLD_TRIM_MM, hasGoldTrim, hasHorizontalTrim, isLogoPanel, isPvcPanel, pvcGrid } from "@/lib/studio/pvc";
import { cornerRuns } from "@/lib/studio/corner";
import { isCounter, isMade, templateOf } from "@/lib/studio/library";
import { findImage } from "@/lib/studio/colorImages";
import { COUNTER_BASE_MM, slattedWidth } from "@/lib/studio/counter";
import { SLAT_GAP_MM, SLAT_WIDTH_MM, slatCount } from "@/lib/studio/pieces";
import { isAgainstWall, SOLID_MM } from "@/lib/studio/surroundings";
import { handleColors, type ColorImage, type Layout, type Obstacle, type StudioModule, type Wall, type WallPart } from "@/lib/studio/types";
import { cm, usableHeight, usableWidth } from "@/lib/studio/units";

/**
 * Vista de frente (alzado) de una pared con medidas, en SVG.
 * Funciona en el servidor (propuesta/PDF) y en el editor (con clic y arrastre).
 */

type Props = {
  wall: Wall;
  layout: Layout;
  numbers: Map<string, number>;
  wallColor?: string;
  selectedId?: string | null;
  errorIds?: Set<string>;
  onSelect?: (kind: "module" | "obstacle" | "part", id: string) => void;
  onPointerDownItem?: (e: ReactPointerEvent<SVGGElement>, kind: "module" | "obstacle" | "part", id: string, svg: SVGSVGElement) => void;
  className?: string;
  /** Más espacio para cotas (propuesta). */
  showDimensions?: boolean;
  /** No dibujar lo que está separado de la pared (islas, mostradores al centro). */
  onlyOnWall?: boolean;
  /** Logo del cliente (se dibuja en los paneles marcados con logo). */
  logo?: string | null;
  /** Fotos de planchas usadas como color. */
  images?: ColorImage[];
};

/** Relleno de un color: liso o con la foto de la plancha. */
const patternId = (color: string) => `foto-${color.slice(1).toLowerCase()}`;
type Paint = (color: string) => string;

const pointLetters: Partial<Record<Obstacle["kind"], string>> = {
  enchufe: "E", interruptor: "I", punto_agua: "A", desague: "D", gas: "G", otro: "?",
};

export function Elevation({
  wall, layout, numbers, wallColor = "#f1f5f9", logo = null, images, selectedId, errorIds, onSelect, onPointerDownItem, className = "", showDimensions = true, onlyOnWall = false,
}: Props) {
  const W = usableWidth(wall);
  const H = usableHeight(wall);
  const s = Math.max(W, H);
  const fs = Math.max(45, s / 38); // tamaño de letra en mm
  const pad = fs * 4.2;
  // Lo más cerca de la pared se dibuja primero; lo separado (islas) encima y transparente.
  const mods = layout.modules.filter((m) => m.wallId === wall.id && (!onlyOnWall || isAgainstWall(layout, m))).sort((a, b) => a.offset - b.offset);
  const obs = layout.obstacles.filter((o) => o.wallId === wall.id);
  const vbX = -pad, vbY = -pad * 1.3, vbW = W + pad * 2, vbH = H + pad * 2.6;
  // y del SVG crece hacia abajo; el piso está en y = H
  const Y = (y: number) => H - y;
  const onWall = mods.filter((m) => isAgainstWall(layout, m) && isMade(m));
  const parts = (layout.parts ?? []).filter((p) => p.wallId === wall.id).sort((a, b) => a.offset + a.depth - b.offset - b.depth);
  const base = wall.color ?? wallColor;
  const photos = [...new Set([base, ...parts.map((p) => p.color), ...mods.flatMap((m) => [m.color, m.frontColor, m.topColor ?? m.frontColor])])]
    .flatMap((c) => { const img = findImage(images, c); return img ? [img] : []; });
  const paint: Paint = (c) => (photos.some((p) => p.color === c.toLowerCase()) ? `url(#${patternId(c)})` : c);
  // Cadena de medidas sin cruces: si dos módulos se encuentran, se mide solo el primero.
  const dedupe = (list: StudioModule[]) => {
    const out: StudioModule[] = [];
    for (const m of [...list].sort((a, b) => a.x - b.x)) {
      if (!out.some((o) => m.x < o.x + o.width && o.x < m.x + m.width)) out.push(m);
    }
    return out;
  };
  const lows = dedupe(onWall.filter((m) => m.y < 1000));
  const highs = dedupe(onWall.filter((m) => m.y >= 1000 && !lows.some((l) => l.x === m.x && l.width === m.width)));
  const interactive = Boolean(onSelect || onPointerDownItem);

  return (
    <svg
      viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
      className={`h-auto w-full select-none ${className}`}
      role="img"
      aria-label={`Vista de frente de ${wall.label}: ${cm(W)} cm de ancho por ${cm(H)} cm de alto`}
      style={{ touchAction: interactive ? "none" : undefined }}
    >
      <defs>
        <pattern id={`hatch-${wall.id}`} width={fs * 0.8} height={fs * 0.8} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2={fs * 0.8} stroke="#94a3b8" strokeWidth={fs * 0.12} />
        </pattern>
        {photos.map((p) => (
          <pattern key={p.color} id={patternId(p.color)} width={p.width} height={p.height} patternUnits="userSpaceOnUse">
            <image href={p.url} width={p.width} height={p.height} preserveAspectRatio="none" />
          </pattern>
        ))}
      </defs>

      {/* Pared y piso */}
      <rect x={0} y={0} width={W} height={H} fill={paint(base)} stroke="#64748b" strokeWidth={fs * 0.08} />
      <line x1={-pad * 0.3} y1={H} x2={W + pad * 0.3} y2={H} stroke="#0b1b33" strokeWidth={fs * 0.15} />

      {/* Muros y partes con otro acabado */}
      {parts.map((p) => (
        <PartShape key={p.id} p={p} Y={Y} fs={fs} fill={paint(p.color)} selected={selectedId === p.id} interactive={interactive}
          onClick={onSelect ? () => onSelect("part", p.id) : undefined}
          onPointerDown={onPointerDownItem ? (e) => onPointerDownItem(e, "part", p.id, e.currentTarget.ownerSVGElement!) : undefined}
        />
      ))}

      {/* Obstáculos */}
      {obs.map((o) => (
        <ObstacleShape
          key={o.id} o={o} Y={Y} fs={fs} hatch={`url(#hatch-${wall.id})`} selected={selectedId === o.id}
          interactive={interactive}
          onClick={onSelect ? () => onSelect("obstacle", o.id) : undefined}
          onPointerDown={onPointerDownItem ? (e) => onPointerDownItem(e, "obstacle", o.id, e.currentTarget.ownerSVGElement!) : undefined}
        />
      ))}

      {/* Módulos (los separados de la pared se dibujan primero, detrás) */}
      {mods.map((m) => (
        <ModuleShape
          key={m.id} m={m} Y={Y} fs={fs} n={numbers.get(m.id) ?? 0} logo={logo} paint={paint} loose={!isAgainstWall(layout, m)}
          selected={selectedId === m.id} error={errorIds?.has(m.id) ?? false} interactive={interactive}
          onClick={onSelect ? () => onSelect("module", m.id) : undefined}
          onPointerDown={onPointerDownItem ? (e) => onPointerDownItem(e, "module", m.id, e.currentTarget.ownerSVGElement!) : undefined}
        />
      ))}

      {showDimensions ? (
        <g fontFamily="Inter, system-ui, sans-serif" fill="#0b1b33">
          {/* Ancho total abajo */}
          <Dim x1={0} x2={W} y={H + pad * 1.05} fs={fs} label={`${cm(W)} cm`} strong />
          {/* Módulos bajos: cadena de medidas */}
          {lows.map((m) => (
            <Dim key={m.id} x1={m.x} x2={m.x + m.width} y={H + pad * 0.45} fs={fs * 0.8} label={cm(m.width)} />
          ))}
          {/* Módulos altos: medidas arriba */}
          {highs.map((m) => (
            <Dim key={m.id} x1={m.x} x2={m.x + m.width} y={-pad * 0.4} fs={fs * 0.8} label={cm(m.width)} />
          ))}
          {/* Alto total a la izquierda */}
          <VDim x={-pad * 0.55} y1={0} y2={H} fs={fs} label={`${cm(H)} cm`} />
        </g>
      ) : null}
      <text x={0} y={-pad * 0.95} fontSize={fs * 1.05} fontWeight={700} fill="#033d90" fontFamily="Manrope, Inter, sans-serif">
        {wall.label}
      </text>
    </svg>
  );
}

function Dim({ x1, x2, y, fs, label, strong }: { x1: number; x2: number; y: number; fs: number; label: string; strong?: boolean }) {
  const t = fs * 0.3;
  const w = strong ? fs * 0.09 : fs * 0.06;
  return (
    <g>
      <line x1={x1} y1={y} x2={x2} y2={y} stroke="#334155" strokeWidth={w} />
      <line x1={x1} y1={y - t} x2={x1} y2={y + t} stroke="#334155" strokeWidth={w} />
      <line x1={x2} y1={y - t} x2={x2} y2={y + t} stroke="#334155" strokeWidth={w} />
      <text x={(x1 + x2) / 2} y={y - fs * 0.25} fontSize={fs} textAnchor="middle" fontWeight={strong ? 700 : 500}>
        {label}
      </text>
    </g>
  );
}

function VDim({ x, y1, y2, fs, label }: { x: number; y1: number; y2: number; fs: number; label: string }) {
  const t = fs * 0.3;
  return (
    <g>
      <line x1={x} y1={y1} x2={x} y2={y2} stroke="#334155" strokeWidth={fs * 0.09} />
      <line x1={x - t} y1={y1} x2={x + t} y2={y1} stroke="#334155" strokeWidth={fs * 0.09} />
      <line x1={x - t} y1={y2} x2={x + t} y2={y2} stroke="#334155" strokeWidth={fs * 0.09} />
      <text x={x - fs * 0.35} y={(y1 + y2) / 2} fontSize={fs} textAnchor="middle" fontWeight={700} transform={`rotate(-90 ${x - fs * 0.35} ${(y1 + y2) / 2})`}>
        {label}
      </text>
    </g>
  );
}

type ShapeEvents = {
  interactive: boolean;
  onClick?: () => void;
  onPointerDown?: (e: ReactPointerEvent<SVGGElement>) => void;
};

function PartShape({ p, Y, fs, fill, selected, interactive, onClick, onPointerDown }: { p: WallPart; Y: (y: number) => number; fs: number; fill: string; selected: boolean } & ShapeEvents) {
  const solid = p.depth >= SOLID_MM;
  return (
    <g onClick={onClick} onPointerDown={onPointerDown} style={{ cursor: interactive ? "pointer" : undefined }}>
      <rect x={p.x} y={Y(p.y + p.height)} width={p.width} height={p.height} fill={fill}
        stroke={selected ? "#006ebd" : solid ? "#475569" : "#94a3b8"} strokeWidth={selected ? fs * 0.25 : solid ? fs * 0.1 : fs * 0.04} />
      {solid ? <text x={p.x + p.width / 2} y={Y(p.y + p.height) + fs * 1.2} fontSize={fs * 0.7} textAnchor="middle" fill="#334155" stroke="#ffffff" strokeWidth={fs * 0.15} paintOrder="stroke">{p.label}</text> : null}
    </g>
  );
}

function ObstacleShape({ o, Y, fs, hatch, selected, interactive, onClick, onPointerDown }: { o: Obstacle; Y: (y: number) => number; fs: number; hatch: string; selected: boolean } & ShapeEvents) {
  const x = o.x, y = Y(o.y + o.height), w = o.width, h = o.height;
  const stroke = selected ? "#006ebd" : "#64748b";
  const sw = selected ? fs * 0.25 : fs * 0.07;
  const letter = pointLetters[o.kind];
  let body;
  if (o.kind === "puerta") {
    body = (
      <>
        <rect x={x} y={y} width={w} height={h} fill="#e2e8f0" stroke={stroke} strokeWidth={sw} />
        <rect x={x + w * 0.06} y={y + h * 0.04} width={w * 0.88} height={h * 0.96} fill="none" stroke="#94a3b8" strokeWidth={fs * 0.05} />
        <circle cx={x + w * 0.85} cy={y + h * 0.52} r={fs * 0.25} fill="#64748b" />
        <text x={x + w / 2} y={y + h * 0.3} fontSize={fs * 0.9} textAnchor="middle" fill="#475569">Puerta</text>
      </>
    );
  } else if (o.kind === "ventana") {
    body = (
      <>
        <rect x={x} y={y} width={w} height={h} fill="#e0f2fe" stroke={stroke} strokeWidth={sw} />
        <line x1={x + w / 2} y1={y} x2={x + w / 2} y2={y + h} stroke="#7dd3fc" strokeWidth={fs * 0.08} />
        <line x1={x} y1={y + h / 2} x2={x + w} y2={y + h / 2} stroke="#7dd3fc" strokeWidth={fs * 0.08} />
        <text x={x + w / 2} y={y + h * 0.3} fontSize={fs * 0.9} textAnchor="middle" fill="#0369a1">Ventana</text>
      </>
    );
  } else if (o.kind === "columna" || o.kind === "viga") {
    body = (
      <>
        <rect x={x} y={y} width={w} height={h} fill={hatch} stroke={stroke} strokeWidth={sw} />
        <text x={x + w / 2} y={y + Math.min(h / 2, fs * 2)} fontSize={fs * 0.8} textAnchor="middle" fill="#334155">
          {o.kind === "columna" ? "Columna" : "Viga"}
        </text>
      </>
    );
  } else {
    const r = Math.max(fs * 0.55, Math.min(w, h) / 2);
    const cx = x + w / 2, cy = y + h / 2;
    const color = o.kind === "punto_agua" || o.kind === "desague" ? "#0284c7" : o.kind === "gas" ? "#c2410c" : "#7c3aed";
    body = (
      <>
        <circle cx={cx} cy={cy} r={r} fill="#fff" stroke={selected ? "#006ebd" : color} strokeWidth={selected ? fs * 0.2 : fs * 0.1} />
        <text x={cx} y={cy + fs * 0.32} fontSize={fs * 0.9} textAnchor="middle" fontWeight={700} fill={color}>{letter}</text>
      </>
    );
  }
  return (
    <g onClick={onClick} onPointerDown={onPointerDown} style={{ cursor: interactive ? "pointer" : undefined }}>
      {body}
    </g>
  );
}

function ModuleShape({ m, Y, fs, n, selected, error, interactive, onClick, onPointerDown, logo, paint, loose }: { m: StudioModule; paint: Paint; /** Isla: separada de la pared. */ loose: boolean; Y: (y: number) => number; fs: number; n: number; selected: boolean; error: boolean; logo?: string | null } & ShapeEvents) {
  const tpl = templateOf(m.template);
  const x = m.x, y = Y(m.y + m.height), w = m.width, h = m.height;
  const t = Math.max(m.board, fs * 0.15);
  const gap = Math.max(3, fs * 0.06);
  const line = fs * 0.05;
  const els = [];
  const frontStroke = "#475569";

  if (tpl.construction === "metal") {
    const bar = Math.max(30, fs * 0.5);
    els.push(
      <rect key="f" x={x} y={y} width={w} height={h} fill="none" stroke="#334155" strokeWidth={bar} />,
      <line key="m" x1={x} y1={y + h * 0.5} x2={x + w} y2={y + h * 0.5} stroke="#334155" strokeWidth={bar * 0.7} />,
    );
  } else if (tpl.construction === "esquinero") {
    // De frente: el tramo de la pared y, a un lado, el costado del tramo que sale
    const { back, armD: leg, side, low } = cornerRuns(m), right = side === "derecha", bx = right ? x : x + leg, bw = w - leg;
    els.push(<rect key="body" x={x} y={y} width={w} height={h} fill={paint(m.color)} stroke="#334155" strokeWidth={fs * 0.08} />);
    if (back.doors > 0) for (let i = 0; i < back.doors; i++) els.push(<rect key={`p${i}`} x={bx + (i * bw) / back.doors + gap} y={y + gap} width={bw / back.doors - 2 * gap} height={h - 2 * gap} fill={paint(m.frontColor)} stroke={frontStroke} strokeWidth={line} />);
    else {
      els.push(<rect key="in" x={bx + t} y={y + t} width={bw - 2 * t} height={h - 2 * t} fill={paint(m.frontColor)} />);
      for (let s = 1; s <= m.shelves; s++) els.push(<rect key={`s${s}`} x={bx + t} y={y + (h * s) / (m.shelves + 1) - t / 2} width={bw - 2 * t} height={t} fill={paint(m.color)} stroke="#64748b" strokeWidth={line} />);
    }
    els.push(<rect key="arm" x={right ? x + bw : x} y={y} width={leg} height={h} fill={paint(m.color)} stroke="#334155" strokeWidth={fs * 0.08} />);
    if (low) els.push(<rect key="top" x={x - 10} y={y - 30} width={w + 20} height={30} fill={paint(m.topColor ?? m.frontColor)} stroke="#334155" strokeWidth={line} />);
  } else if (tpl.construction === "decoracion") {
    const round = /redondo|espejo|planta|florero/.test(m.template);
    els.push(<rect key="deco" x={x} y={y} width={w} height={h} rx={round ? Math.min(w, h) * 0.35 : Math.min(w, h) * 0.08} fill={paint(m.frontColor)} fillOpacity={0.75} stroke="#334155" strokeWidth={fs * 0.06} strokeDasharray={`${fs * 0.3} ${fs * 0.2}`} />);
  } else if (isCounter(tpl.construction) || tpl.construction === "tocador") {
    const accent = handleColors.find((c) => c.value === m.handleColor)?.hex ?? GOLD_HEX;
    els.push(<rect key="body" x={x} y={y} width={w} height={h} fill={paint(tpl.construction === "tocador" ? m.color : m.frontColor)} stroke="#334155" strokeWidth={fs * 0.08} />);
    if (tpl.construction === "tocador") {
      const uh = m.drawers > 0 ? Math.min(360, 180 * m.drawers) : 30, sy = Y(m.y + 750 + uh);
      els.push(<rect key="mi" x={x + w * 0.15} y={y + 80} width={w * 0.7} height={Math.max(50, h - 750 - uh - 150)} fill="#e0f2fe" stroke="#94a3b8" strokeWidth={fs * 0.06} />);
      els.push(<rect key="dr" x={x} y={sy} width={w} height={uh} fill={paint(m.frontColor)} stroke="#334155" strokeWidth={fs * 0.06} />);
      if (m.drawers === 2) els.push(<line key="dl" x1={x + w / 2} x2={x + w / 2} y1={sy} y2={sy + uh} stroke="#334155" strokeWidth={line} />);
    } else {
      if (tpl.construction === "counter_recto") {
        const sw = slattedWidth(m), step = SLAT_WIDTH_MM + SLAT_GAP_MM;
        if (m.slats) {
          for (let i = 0; i < slatCount(sw); i++) els.push(<line key={`s${i}`} x1={x + i * step + SLAT_WIDTH_MM} x2={x + i * step + SLAT_WIDTH_MM} y1={y + 30} y2={y + h - COUNTER_BASE_MM} stroke="#94a3b8" strokeWidth={fs * 0.12} />);
          els.push(<rect key="g" x={x + sw} y={y + 30} width={18} height={h - 30 - COUNTER_BASE_MM} fill={accent} />);
        }
        els.push(<rect key="b" x={x + 40} y={y + h - COUNTER_BASE_MM} width={w - 80} height={COUNTER_BASE_MM} fill={accent} />);
        if (logo && isLogoPanel(m)) {
          const lx = m.slats ? sw + 18 : 0, lw = w - lx, bh = h - 30 - COUNTER_BASE_MM;
          els.push(<image key="logo" href={logo} x={x + lx + lw * 0.1} y={y + 30 + bh * 0.14} width={lw * 0.8} height={bh * 0.72} preserveAspectRatio="xMidYMid meet" />);
        }
      } else if (m.slats) {
        for (let i = 0; i < 3; i++) els.push(<rect key={`g${i}`} x={x + 50 + i * 75} y={y + 30} width={40} height={h - 30} fill={accent} />);
      }
      els.push(<rect key="top" x={x - 20} y={y} width={w + 40} height={30} fill={paint(m.topColor ?? m.frontColor)} stroke="#334155" strokeWidth={line} />);
    }
  } else {
    if (tpl.construction === "panel" && isLogoPanel(m) && logo) {
      els.push(<image key="logo" href={logo} x={x} y={y} width={w} height={h} preserveAspectRatio="xMidYMid meet" />);
      els.push(<rect key="logo-box" x={x} y={y} width={w} height={h} fill="none" stroke="#94a3b8" strokeWidth={fs * 0.03} strokeDasharray={`${fs * 0.2} ${fs * 0.15}`} />);
    } else
    els.push(<rect key="body" x={x} y={y} width={w} height={h} fill={paint(m.color)} stroke="#334155" strokeWidth={fs * 0.08} />);
    if (tpl.construction === "panel" && isPvcPanel(m)) {
      const g = pvcGrid(m.width, m.height);
      const color = hasGoldTrim(m) ? GOLD_HEX : "#94a3b8";
      const sw = hasGoldTrim(m) ? Math.max(GOLD_TRIM_MM, fs * 0.1) : fs * 0.05;
      g.xJoints.forEach((jx, i) => els.push(<line key={`pj${i}`} x1={x + jx} x2={x + jx} y1={y} y2={y + h} stroke={color} strokeWidth={sw} />));
      const hColor = hasHorizontalTrim(m) || !hasGoldTrim(m) ? color : "#cbd5e1";
      const hSw = hasHorizontalTrim(m) || !hasGoldTrim(m) ? sw : fs * 0.04;
      g.yJoints.forEach((jy, i) => els.push(<line key={`ph${i}`} x1={x} x2={x + w} y1={y + h - jy} y2={y + h - jy} stroke={hColor} strokeWidth={hSw} />));
    }
    if (tpl.construction === "caja" || tpl.construction === "caja_baja") {
      // Interior visible cuando no hay puertas: repisas y divisiones
      const innerX = x + t, innerW = w - 2 * t;
      const comp = m.divisions + 1;
      const compW = (innerW - m.divisions * t) / comp;
      let drawerZone = 0;
      if (m.drawers > 0) drawerZone = m.doors > 0 ? Math.min(m.drawers * 180, h - 200) : h;
      if (m.doors === 0) {
        els.push(<rect key="in" x={innerX} y={y + t} width={innerW} height={h - 2 * t} fill={tpl.backColor ? paint(m.frontColor) : "#000"} opacity={tpl.backColor ? 1 : 0.06} />);
        for (let d = 1; d <= m.divisions; d++) {
          const dx = innerX + d * compW + (d - 1) * t;
          els.push(<rect key={`d${d}`} x={dx} y={y + t + drawerZone} width={t} height={h - 2 * t - drawerZone} fill={paint(m.color)} stroke="#64748b" strokeWidth={line} />);
        }
        const openH = h - drawerZone;
        for (let s = 1; s <= m.shelves; s++) {
          const sy = y + drawerZone + (openH * s) / (m.shelves + 1);
          els.push(<rect key={`s${s}`} x={innerX} y={sy - t / 2} width={innerW} height={t} fill={paint(m.color)} stroke="#64748b" strokeWidth={line} />);
        }
        if (tpl.rod) {
          for (let c = 0; c < comp; c++) {
            const cx = innerX + c * (compW + t);
            const ry = y + drawerZone + (m.shelves > 0 ? openH / (m.shelves + 1) : 0) + fs * 1.2;
            els.push(<line key={`r${c}`} x1={cx + fs * 0.3} y1={ry} x2={cx + compW - fs * 0.3} y2={ry} stroke="#64748b" strokeWidth={fs * 0.22} strokeLinecap="round" />);
          }
        }
      }
      if (tpl.top) {
        els.push(<rect key="top" x={x - 10} y={y - 30} width={w + 20} height={30} fill={paint(m.topColor ?? m.frontColor)} stroke="#334155" strokeWidth={line} />);
      }
      // Cajones arriba
      if (m.drawers > 0) {
        const fh = (drawerZone - gap * m.drawers) / m.drawers;
        for (let i = 0; i < m.drawers; i++) {
          const fy = y + gap / 2 + i * (fh + gap);
          els.push(
            <rect key={`dr${i}`} x={x + gap / 2} y={fy} width={w - gap} height={fh} fill={paint(m.frontColor)} stroke={frontStroke} strokeWidth={line} />,
            <line key={`drh${i}`} x1={x + w / 2 - Math.min(w * 0.15, fs * 2)} y1={fy + Math.min(fh * 0.25, fs)} x2={x + w / 2 + Math.min(w * 0.15, fs * 2)} y2={fy + Math.min(fh * 0.25, fs)} stroke="#334155" strokeWidth={fs * 0.18} strokeLinecap="round" />,
          );
        }
      }
      // Puertas abajo
      if (m.doors > 0) {
        const dz = h - drawerZone;
        const dw = (w - gap * m.doors) / m.doors;
        for (let i = 0; i < m.doors; i++) {
          const dx = x + gap / 2 + i * (dw + gap);
          const dy = y + drawerZone + gap / 2;
          const handleLeft = m.doors === 1 ? false : i % 2 === 1;
          const hx = handleLeft ? dx + fs * 0.6 : dx + dw - fs * 0.6;
          const hy = m.y >= 1000 ? dy + (dz - gap) - Math.min(fs * 2.2, dz * 0.3) : dy + Math.min(fs * 0.8, dz * 0.1);
          els.push(
            <rect key={`do${i}`} x={dx} y={dy} width={dw} height={dz - gap} fill={tpl.glass ? "#cffafe" : paint(m.frontColor)} fillOpacity={tpl.glass ? 0.55 : 1} stroke={frontStroke} strokeWidth={line} />,
            <line key={`doh${i}`} x1={hx} y1={hy} x2={hx} y2={hy + Math.min(fs * 1.6, dz * 0.25)} stroke="#334155" strokeWidth={fs * 0.18} strokeLinecap="round" />,
          );
          if (tpl.glass) {
            els.push(<line key={`gl${i}`} x1={dx + dw * 0.2} y1={dy + dz * 0.15} x2={dx + dw * 0.45} y2={dy + dz * 0.05} stroke="#fff" strokeWidth={fs * 0.12} />);
          }
        }
      }
    } else if (tpl.construction === "escritorio") {
      // Tablero y costados (el cuerpo es "aire")
      els.length = 0;
      els.push(
        <rect key="top" x={x} y={y} width={w} height={t * 1.5} fill={paint(m.frontColor)} stroke="#334155" strokeWidth={fs * 0.08} />,
        <rect key="l" x={x} y={y} width={t * 1.5} height={h} fill={paint(m.color)} stroke="#334155" strokeWidth={fs * 0.08} />,
        <rect key="r" x={x + w - t * 1.5} y={y} width={t * 1.5} height={h} fill={paint(m.color)} stroke="#334155" strokeWidth={fs * 0.08} />,
        <rect key="fa" x={x + t * 1.5} y={y + t * 1.5} width={w - t * 3} height={Math.min(300, h * 0.4)} fill={paint(m.color)} stroke="#334155" strokeWidth={line} />,
      );
    }
  }

  const stroke = error ? "#c62828" : selected ? "#006ebd" : null;
  const r = Math.min(fs * 0.85, w / 3, h / 2 + fs);
  const labelY = h < fs * 3 ? y - r * 1.2 : y + h / 2;
  return (
    <g onClick={onClick} onPointerDown={onPointerDown} style={{ cursor: interactive ? "grab" : undefined }} opacity={loose ? 0.35 : 1}>
      {els}
      {stroke ? <rect x={x} y={y} width={w} height={h} fill={error ? "#c62828" : "none"} fillOpacity={0.12} stroke={stroke} strokeWidth={fs * 0.28} /> : null}
      {loose ? <rect x={x} y={y} width={w} height={h} fill="none" stroke="#0b1b33" strokeWidth={fs * 0.07} strokeDasharray={`${fs * 0.5} ${fs * 0.3}`} /> : null}
      <circle cx={x + w / 2} cy={labelY} r={r} fill={error ? "#c62828" : "#033d90"} />
      <text x={x + w / 2} y={labelY + r * 0.38} fontSize={r * 1.1} textAnchor="middle" fill="#fff" fontWeight={700} fontFamily="Inter, sans-serif">
        {n}
      </text>
    </g>
  );
}
