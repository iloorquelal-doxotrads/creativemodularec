import { modulePlanRect, obstaclePlanRect, roomOf, planRectOnWall } from "@/lib/studio/plan";
import { footprint } from "@/lib/studio/corner";
import { isMade, templateOf } from "@/lib/studio/library";
import { isClosedRoom, SOLID_MM } from "@/lib/studio/surroundings";
import type { Layout } from "@/lib/studio/types";
import { cm } from "@/lib/studio/units";

/** Planta del cuarto (vista desde arriba) con los módulos y medidas. */
export function PlanView({
  layout, numbers, floorColor = "#e5e7eb", selectedId, errorIds, onSelect, className = "",
}: {
  layout: Layout;
  numbers: Map<string, number>;
  floorColor?: string;
  selectedId?: string | null;
  errorIds?: Set<string>;
  onSelect?: (kind: "module" | "obstacle" | "part", id: string) => void;
  className?: string;
}) {
  const room = roomOf(layout);
  const W = room.width, D = room.depth;
  const fs = Math.max(45, Math.max(W, D) / 30);
  const pad = fs * 3.5;
  const wallT = fs * 0.5;
  const walls = new Map(layout.walls.map((w) => [w.id, w]));
  const has = (side: string) => layout.walls.some((w) => w.side === side);
  // Los altos (colgados) se dibujan con línea punteada encima
  const mods = [...layout.modules].sort((a, b) => Number(Boolean(templateOf(b.template).flat)) - Number(Boolean(templateOf(a.template).flat)) || a.y - b.y);

  return (
    <svg viewBox={`${-pad} ${-pad} ${W + pad * 2} ${D + pad * 2}`} className={`h-auto w-full select-none ${className}`} role="img" aria-label={`Planta del espacio: ${cm(W)} por ${cm(D)} cm`}>
      <rect x={0} y={0} width={W} height={D} fill={floorColor} />
      {/* Paredes */}
      {has("fondo") ? <rect x={-wallT} y={-wallT} width={W + 2 * wallT} height={wallT} fill="#334155" /> : null}
      {has("izquierda") ? <rect x={-wallT} y={-wallT} width={wallT} height={D + 2 * wallT} fill="#334155" /> : null}
      {has("derecha") ? <rect x={W} y={-wallT} width={wallT} height={D + 2 * wallT} fill="#334155" /> : null}
      {has("frente") ? <rect x={-wallT} y={D} width={W + 2 * wallT} height={wallT} fill="#334155" /> : (
        <text x={W / 2} y={D + fs * 1.4} fontSize={fs} textAnchor="middle" fill="#475569">Entrada</text>
      )}

      {/* Puertas, ventanas y columnas */}
      {layout.obstacles.map((o) => {
        const w = walls.get(o.wallId);
        if (!w) return null;
        const r = obstaclePlanRect(o, w, room);
        if (r) {
          return <rect key={o.id} x={r.x} y={r.z} width={r.w} height={r.d} fill="#94a3b8" stroke={selectedId === o.id ? "#006ebd" : "#334155"} strokeWidth={fs * 0.1} onClick={onSelect ? () => onSelect("obstacle", o.id) : undefined} />;
        }
        if (o.kind !== "puerta" && o.kind !== "ventana") return null;
        const line = planRectOnWall(w, room, o.x, o.width, 0, 1);
        const color = o.kind === "puerta" ? "#f8fafc" : "#7dd3fc";
        const horiz = w.side === "fondo" || w.side === "frente";
        return horiz
          ? <rect key={o.id} x={line.x} y={w.side === "fondo" ? -wallT : D} width={line.w} height={wallT} fill={color} stroke="#334155" strokeWidth={fs * 0.05} />
          : <rect key={o.id} x={w.side === "izquierda" ? -wallT : W} y={line.z} width={wallT} height={line.d} fill={color} stroke="#334155" strokeWidth={fs * 0.05} />;
      })}

      {/* Muros interiores */}
      {(layout.parts ?? []).filter((p) => p.depth >= SOLID_MM && p.height >= 1000).map((p) => {
        const w = walls.get(p.wallId);
        if (!w) return null;
        const r = planRectOnWall(w, room, p.x, p.width, p.offset, p.depth);
        const closed = isClosedRoom(p);
        return <g key={p.id}><rect x={r.x} y={r.z} width={r.w} height={r.d} fill={closed ? "#cbd5e1" : "#475569"} stroke={selectedId === p.id ? "#006ebd" : "#334155"} strokeWidth={fs * (selectedId === p.id ? 0.2 : 0.05)} onClick={onSelect ? () => onSelect("part", p.id) : undefined} />
          {closed ? <text x={r.x + r.w / 2} y={r.z + r.d / 2 + fs * 0.35} fontSize={fs} textAnchor="middle" fontWeight={700} fill="#334155" pointerEvents="none">{p.label}</text> : null}
        </g>;
      })}

      {/* Módulos */}
      {mods.map((m) => {
        const w = walls.get(m.wallId);
        if (!w) return null;
        const rects = footprint(m).map((f) => modulePlanRect(f, w, room));
        const r = rects[0];
        const high = m.y >= 1000;
        const err = errorIds?.has(m.id);
        const sel = selectedId === m.id;
        const rad = Math.min(fs * 0.8, r.w / 2.5, r.d / 2.5);
        return (
          <g key={m.id} onClick={onSelect ? () => onSelect("module", m.id) : undefined} style={{ cursor: onSelect ? "pointer" : undefined }}>
            {rects.map((q, i) => <rect key={i}
              x={q.x} y={q.z} width={q.w} height={q.d}
              fill={high ? "none" : isMade(m) ? m.color : m.frontColor} fillOpacity={0.95}
              stroke={err ? "#c62828" : sel ? "#006ebd" : "#0b1b33"} strokeWidth={err || sel ? fs * 0.2 : fs * 0.07}
              strokeDasharray={high ? `${fs * 0.4} ${fs * 0.25}` : undefined}
            />)}
            <circle cx={r.x + r.w / 2} cy={r.z + r.d / 2} r={rad} fill={err ? "#c62828" : high ? "#64748b" : "#033d90"} />
            <text x={r.x + r.w / 2} y={r.z + r.d / 2 + rad * 0.38} fontSize={rad * 1.1} textAnchor="middle" fill="#fff" fontWeight={700}>
              {numbers.get(m.id)}
            </text>
          </g>
        );
      })}

      {/* Medidas */}
      <g fill="#0b1b33" fontFamily="Inter, sans-serif">
        <line x1={0} y1={-pad * 0.55} x2={W} y2={-pad * 0.55} stroke="#334155" strokeWidth={fs * 0.07} />
        <text x={W / 2} y={-pad * 0.7} fontSize={fs} textAnchor="middle" fontWeight={700}>{cm(W)} cm</text>
        <line x1={-pad * 0.55} y1={0} x2={-pad * 0.55} y2={D} stroke="#334155" strokeWidth={fs * 0.07} />
        <text x={-pad * 0.7} y={D / 2} fontSize={fs} textAnchor="middle" fontWeight={700} transform={`rotate(-90 ${-pad * 0.7} ${D / 2})`}>{cm(D)} cm</text>
      </g>
    </svg>
  );
}
