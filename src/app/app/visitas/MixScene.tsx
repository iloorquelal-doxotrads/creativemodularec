import { useId } from "react";
import type { RoomType } from "@/lib/studio/types";
import { handleOptions, mixText, sampleColors, sampleImage, type Mix } from "@/lib/visits/ideas";

/**
 * Dibujo de referencia de un mueble con una combinación de colores.
 * Partes: [tipo, x, y, ancho, alto] sobre un cuadro de 400 × 260 (piso en 232).
 * p = puerta · c = cajón · a = abierto (cuerpo) · t = cubierta · s = listones
 * l = luz LED debajo · v = pantalla · e = espejo · g = barra de colgar
 */
type Part = [kind: "p" | "c" | "a" | "t" | "s" | "l" | "v" | "e" | "g", x: number, y: number, w: number, h: number];

const kitchen: Part[] = [
  ["p", 40, 36, 53, 62], ["p", 93, 36, 53, 62], ["a", 146, 36, 54, 62], ["p", 200, 36, 53, 62], ["p", 253, 36, 53, 62], ["l", 40, 98, 266, 40],
  ["p", 306, 36, 54, 96], ["p", 306, 132, 54, 94],
  ["t", 36, 146, 270, 7], ["c", 40, 153, 66, 24], ["c", 40, 177, 66, 24], ["c", 40, 201, 66, 25], ["p", 106, 153, 50, 73], ["p", 156, 153, 50, 73], ["p", 206, 153, 50, 73], ["p", 256, 153, 50, 73],
];
const closet: Part[] = [
  ["p", 50, 24, 100, 34], ["p", 150, 24, 100, 34], ["p", 250, 24, 100, 34],
  ["a", 50, 58, 100, 168], ["g", 58, 74, 84, 80], ["a", 150, 58, 100, 30], ["a", 150, 88, 100, 30], ["a", 150, 118, 100, 28],
  ["c", 150, 146, 100, 27], ["c", 150, 173, 100, 27], ["c", 150, 200, 100, 26], ["a", 250, 58, 100, 90], ["g", 258, 72, 84, 46], ["a", 250, 148, 100, 78], ["g", 258, 160, 84, 42], ["l", 50, 58, 300, 24],
];
const living: Part[] = [
  ["s", 60, 30, 210, 128], ["v", 88, 52, 154, 86], ["a", 290, 30, 56, 44], ["a", 290, 74, 56, 44], ["a", 290, 118, 56, 46],
  ["t", 48, 166, 304, 6], ["p", 52, 172, 74, 34], ["p", 126, 172, 74, 34], ["p", 200, 172, 74, 34], ["p", 274, 172, 74, 34], ["l", 52, 206, 296, 24],
];
const office: Part[] = [
  ["a", 60, 34, 90, 44], ["a", 150, 34, 100, 44], ["p", 250, 34, 90, 44], ["l", 60, 78, 280, 34], ["v", 168, 98, 84, 48],
  ["t", 52, 152, 296, 8], ["c", 60, 160, 72, 22], ["c", 60, 182, 72, 22], ["c", 60, 204, 72, 22], ["p", 272, 160, 68, 66],
];
const bath: Part[] = [
  ["l", 110, 124, 180, 30], ["e", 118, 34, 164, 92], ["a", 312, 40, 46, 32], ["a", 312, 72, 46, 32], ["a", 312, 104, 46, 32],
  ["t", 84, 150, 232, 8], ["c", 90, 158, 73, 26], ["c", 90, 184, 73, 26], ["p", 163, 158, 74, 52], ["c", 237, 158, 73, 26], ["c", 237, 184, 73, 26],
];
const bedroom: Part[] = [
  ["s", 84, 74, 232, 92], ["l", 84, 74, 232, 26], ["t", 36, 158, 48, 5], ["c", 38, 163, 44, 28], ["c", 38, 191, 44, 28], ["t", 316, 158, 48, 5], ["c", 318, 163, 44, 28], ["c", 318, 191, 44, 28],
  ["a", 92, 186, 216, 14], ["c", 92, 200, 108, 26], ["c", 200, 200, 108, 26],
];
const shop: Part[] = [
  ["a", 36, 34, 74, 40], ["a", 36, 74, 74, 40], ["a", 36, 114, 74, 40], ["p", 36, 154, 37, 72], ["p", 73, 154, 37, 72], ["a", 290, 34, 74, 40], ["a", 290, 74, 74, 40], ["a", 290, 114, 74, 40], ["p", 290, 154, 37, 72], ["p", 327, 154, 37, 72],
  ["l", 36, 34, 74, 24], ["l", 290, 34, 74, 24], ["t", 126, 142, 148, 8], ["s", 132, 150, 136, 76],
];
const scenes: Record<RoomType, Part[]> = { cocina: kitchen, closet, sala: living, oficina: office, bano: bath, dormitorio: bedroom, comercial: shop, otro: living };

export function MixScene({ mix, room, className = "" }: { mix: Mix; room: RoomType; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const parts = scenes[room];
  const fill = (part: "front" | "body" | "top") => `url(#${uid}${part})`;
  const handle = handleOptions.find((h) => h.key === mix.handle)!.hex;
  return (
    <svg viewBox="0 0 400 260" role="img" aria-label={`Dibujo de referencia: ${mixText(mix)}`} className={`h-auto w-full ${className}`}>
      <defs>
        {(["front", "body", "top"] as const).map((p) => (
          <pattern key={p} id={`${uid}${p}`} width="120" height="120" patternUnits="userSpaceOnUse">
            <rect width="120" height="120" fill={sampleColors.find((c) => c.key === mix[p])!.hex} />
            <image href={sampleImage(mix[p])} width="120" height="120" preserveAspectRatio="none" />
          </pattern>
        ))}
        <linearGradient id={`${uid}led`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd58a" stopOpacity="0.95" /><stop offset="1" stopColor="#ffe6b8" stopOpacity="0" /></linearGradient>
      </defs>
      <rect width="400" height="232" fill="#eef1f5" />
      <rect y="232" width="400" height="28" fill="#cfd6df" />
      {parts.map(([kind, x, y, w, h], i) => {
        const edge = { stroke: "#0b1b33", strokeOpacity: 0.35, strokeWidth: 0.8 };
        if (kind === "p" || kind === "c") {
          const upper = y + h < 140;
          return (
            <g key={i}>
              <rect x={x} y={y} width={w} height={h} fill={fill("front")} {...edge} />
              {handle ? (kind === "c"
                ? <rect x={x + w / 2 - 9} y={y + 6} width={18} height={2.6} rx={1.3} fill={handle} stroke="#0b1b33" strokeOpacity={0.4} strokeWidth={0.4} />
                : <rect x={i % 2 ? x + 5 : x + w - 8} y={upper ? y + h - Math.min(24, h * 0.6) : y + 8} width={2.6} height={Math.min(18, h * 0.45)} rx={1.3} fill={handle} stroke="#0b1b33" strokeOpacity={0.4} strokeWidth={0.4} />) : null}
            </g>
          );
        }
        if (kind === "a") return (
          <g key={i}>
            <rect x={x} y={y} width={w} height={h} fill={fill("body")} {...edge} />
            <rect x={x + 3} y={y + 3} width={w - 6} height={Math.max(0, h - 6)} fill="#0b1b33" opacity={0.16} />
          </g>
        );
        if (kind === "t") return <rect key={i} x={x} y={y} width={w} height={h} fill={fill("top")} {...edge} />;
        if (kind === "s") return (
          <g key={i}>
            <rect x={x} y={y} width={w} height={h} fill={fill("body")} {...edge} />
            {Array.from({ length: Math.floor(w / 7) }, (_, k) => <rect key={k} x={x + k * 7 + 5} y={y} width={1.6} height={h} fill="#0b1b33" opacity={0.35} />)}
          </g>
        );
        if (kind === "l") return mix.led ? <rect key={i} x={x} y={y} width={w} height={h} fill={`url(#${uid}led)`} /> : null;
        if (kind === "v") return <rect key={i} x={x} y={y} width={w} height={h} rx={2} fill="#161b22" />;
        if (kind === "e") return <rect key={i} x={x} y={y} width={w} height={h} rx={4} fill="#dcebf3" stroke={mix.led ? "#ffd58a" : "#94a3b8"} strokeWidth={mix.led ? 4 : 1.5} />;
        return (
          <g key={i}>
            <line x1={x} x2={x + w} y1={y} y2={y} stroke="#64748b" strokeWidth={2} />
            {["#7b8fa6", "#c9d3de", "#4b5f78", "#a9b8c6", "#dfe5ec"].map((c, k) => <rect key={k} x={x + 6 + k * (w / 5.4)} y={y + 2} width={w / 7} height={h - (k % 3) * 8} rx={2} fill={c} />)}
          </g>
        );
      })}
    </svg>
  );
}
