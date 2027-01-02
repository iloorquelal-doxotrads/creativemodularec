import Link from "next/link";
import { formatDate, todayInEcuador } from "@/lib/dates";
import { cutList } from "@/lib/studio/pieces";
import { DEFAULT_KERF_MM, DEFAULT_TRIM_MM, nestPieces, type GrainMode, type SheetGroup, type SheetLayout } from "@/lib/studio/sheets";
import { cm } from "@/lib/studio/units";
import type { SpaceData } from "./load";
import { PrintButton } from "./views/PrintButton";

export type SheetSettings = { sheetLength: number; sheetWidth: number; kerf: number; trim: number; grain: GrainMode };

type Params = Record<string, string | string[] | undefined>;

/** Lee las opciones del formulario (en la dirección de la página), con límites sanos. */
export function parseSheetParams(sp: Params, board: { length: number; width: number }): SheetSettings {
  const one = (k: string) => { const v = sp[k]; return Array.isArray(v) ? v[0] : v; };
  const numIn = (k: string, def: number, min: number, max: number, scale = 1) => {
    const raw = one(k);
    if (raw === undefined || raw.trim() === "") return def;
    const n = Number(raw.replace(",", ".")) * scale;
    return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : def;
  };
  // Largo y ancho se escriben en cm; corte y refilado en mm.
  const a = numIn("largo", board.length, 300, 4000, 10);
  const b = numIn("ancho", board.width, 300, 4000, 10);
  const g = one("veta");
  return {
    sheetLength: Math.max(a, b), sheetWidth: Math.min(a, b),
    kerf: numIn("corte", DEFAULT_KERF_MM, 0, 10), trim: numIn("refilado", DEFAULT_TRIM_MM, 0, 50),
    grain: g === "si" || g === "no" ? g : "auto",
  };
}

const num = (n: number) => n.toLocaleString("es-EC", { maximumFractionDigits: 2 });

/** Colores suaves para distinguir los módulos en el dibujo. */
const FILLS = ["#dbeafe", "#dcfce7", "#fef3c7", "#fce7f3", "#e0e7ff", "#ccfbf1", "#fee2e2", "#ede9fe", "#ffedd5", "#e2e8f0"];

function SheetDrawing({ sheet, g, index }: { sheet: SheetLayout; g: SheetGroup; index: number }) {
  const { sheetLength: L, sheetWidth: W, trim } = g.options;
  return (
    <svg viewBox={`-20 -60 ${L + 40} ${W + 80}`} className="h-auto w-full" role="img" aria-label={`Plancha ${index + 1}`}>
      <rect x={0} y={0} width={L} height={W} fill="#f8fafc" stroke="#334155" strokeWidth={6} />
      {/* Sobrante: rayado */}
      <defs>
        <pattern id={`waste-${index}`} width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="40" stroke="#cbd5e1" strokeWidth="6" />
        </pattern>
      </defs>
      <rect x={trim} y={trim} width={L - 2 * trim} height={W - 2 * trim} fill={`url(#waste-${index})`} />
      {sheet.pieces.map((p) => {
        const x = trim + p.x, y = trim + p.y;
        const small = Math.min(p.w, p.h);
        const font = Math.max(28, Math.min(90, small / 3.2));
        const showSize = p.w > 260 && p.h > 140;
        return (
          <g key={p.label}>
            <rect x={x} y={y} width={p.w} height={p.h} fill={FILLS[p.moduleNumber % FILLS.length]} stroke="#1e3a8a" strokeWidth={4} />
            <text x={x + p.w / 2} y={y + p.h / 2 + (showSize ? -font * 0.15 : font * 0.35)} textAnchor="middle" fontSize={font} fontWeight={700} fill="#0f172a">{p.label}</text>
            {showSize ? (
              <text x={x + p.w / 2} y={y + p.h / 2 + font * 0.9} textAnchor="middle" fontSize={Math.max(24, font * 0.55)} fill="#334155">
                {cm(p.w)} × {cm(p.h)}
              </text>
            ) : null}
          </g>
        );
      })}
      {/* Flecha de la veta / largo de la plancha */}
      <text x={L / 2} y={-16} textAnchor="middle" fontSize={36} fill="#475569">largo {cm(L)} cm{g.options.grain ? " · veta en este sentido" : ""} →</text>
    </svg>
  );
}

export function SheetsDocument({ s, settings, boardName, backHref }: { s: SpaceData; settings: SheetSettings; boardName: string | null; backHref?: string }) {
  const list = cutList(s.layout);
  const groups = nestPieces(list.pieces, settings, settings.grain);
  const sheetM2 = (settings.sheetLength * settings.sheetWidth) / 1_000_000;
  const total = groups.reduce((a, g) => a + g.sheets.length, 0);
  const tooBig = groups.flatMap((g) => g.tooBig.map((t) => ({ ...t, material: g.material, thickness: g.thickness })));
  const pvc = list.hardwareTotals.find((h) => /^Láminas PVC/.test(h.name));
  const glass = list.pieces.filter((p) => /vidrio|espejo/i.test(p.material));
  const glassCount = glass.reduce((a, p) => a + p.qty, 0);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap gap-4 text-sm">
          <Link href={backHref ?? `/app/modular-studio/${s.id}`} className="text-brand-blue hover:underline">← Volver al diseño</Link>
          <Link href={`/app/modular-studio/${s.id}/piezas`} className="text-brand-blue hover:underline">Lista de piezas</Link>
        </div>
        <PrintButton label="Imprimir planchas para el taller" />
      </div>

      <header>
        <h1 className="text-2xl font-bold sm:text-3xl">Planchas y cortes: {s.name}</h1>
        <p className="text-sm text-ink-muted">{[s.client?.full_name, formatDate(todayInEcuador())].filter(Boolean).join(" · ")}</p>
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-warning">
          <strong>Estimado.</strong> Sale de la lista de piezas (también estimada). Cada pieza se acomoda en la plancha con cortes
          de lado a lado, dejando {settings.kerf} mm por cada corte de sierra y {settings.trim} mm de borde que se recorta en cada lado porque viene astillado.
          Revisa con Kitim o con el servicio de corte antes de comprar.
        </p>
      </header>

      <form method="get" className="grid gap-3 rounded-xl border border-line bg-white p-3 text-sm sm:grid-cols-5 print:hidden">
        <label className="block">Largo de la plancha (cm)
          <input name="largo" inputMode="decimal" defaultValue={cm(settings.sheetLength)} className="mt-1 block w-full rounded-lg border border-line px-2 py-2" />
        </label>
        <label className="block">Ancho de la plancha (cm)
          <input name="ancho" inputMode="decimal" defaultValue={cm(settings.sheetWidth)} className="mt-1 block w-full rounded-lg border border-line px-2 py-2" />
        </label>
        <label className="block">Corte de sierra (mm)
          <input name="corte" inputMode="numeric" defaultValue={settings.kerf} className="mt-1 block w-full rounded-lg border border-line px-2 py-2" />
        </label>
        <label className="block">Veta
          <select name="veta" defaultValue={settings.grain} className="mt-1 block w-full rounded-lg border border-line bg-white px-2 py-2">
            <option value="auto">Solo en colores madera/mármol</option>
            <option value="si">Respetar en todo</option>
            <option value="no">Girar piezas libremente</option>
          </select>
        </label>
        <div className="flex items-end gap-2">
          <input type="hidden" name="refilado" value={settings.trim} />
          <button type="submit" className="min-h-10 w-full rounded-lg bg-brand-blue px-3 py-2 font-semibold text-white hover:bg-blue-600">Calcular</button>
        </div>
        <p className="text-xs text-ink-muted sm:col-span-5">
          Plancha {cm(settings.sheetLength)} × {cm(settings.sheetWidth)} cm{boardName ? ` (del tablero por defecto: ${boardName})` : ""}; útil sin los bordes: {cm(settings.sheetLength - 2 * settings.trim)} × {cm(settings.sheetWidth - 2 * settings.trim)} cm.
          Con veta, el largo de cada pieza va a lo largo de la plancha y no se gira.
        </p>
      </form>

      {!groups.length ? <p className="text-sm text-ink-muted">Este diseño aún no tiene piezas de tablero.</p> : (
        <>
          <section>
            <h2 className="text-lg font-bold">Cuántas planchas comprar</h2>
            <table className="mt-2 w-full text-left text-sm">
              <thead className="border-b-2 border-brand-deep text-xs uppercase text-brand-deep">
                <tr><th className="py-2 pr-2">Material</th><th className="pr-2">Espesor</th><th className="pr-2">Piezas</th><th className="pr-2">Planchas</th><th className="pr-2">Solo por área</th><th>Aprovechamiento</th></tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={`${g.material}-${g.thickness}`} className="border-b border-line">
                    <td className="py-2 pr-2">{g.material}{g.options.grain ? <span className="ml-1 text-xs text-ink-muted">(con veta)</span> : null}</td>
                    <td className="pr-2">{g.thickness} mm</td>
                    <td className="pr-2">{g.piecesCount}</td>
                    <td className="pr-2 text-base font-bold">{g.sheets.length}</td>
                    <td className="pr-2 text-ink-muted">{Math.ceil(g.piecesM2 / sheetM2)} ({num(g.piecesM2)} m²)</td>
                    <td>{g.usePct} %</td>
                  </tr>
                ))}
                <tr className="font-bold"><td className="py-2" colSpan={3}>Total</td><td className="text-base">{total}</td><td colSpan={2} /></tr>
              </tbody>
            </table>
            <p className="mt-1 text-xs text-ink-muted">
              &quot;Solo por área&quot; es lo que saldría sumando metros cuadrados, sin contar cómo se cortan: casi siempre se queda corto.
              Lo que sobra de la última plancha de cada color puede servir para otro trabajo.
            </p>
            {pvc ? <p className="mt-2 text-sm">Además: <strong>{num(pvc.qty)}</strong> {pvc.name.replace(" (comprar)", "")} (pared de PVC).</p> : null}
            {glass.length ? <p className="mt-1 text-sm text-ink-muted">El vidrio y el espejo no salen de plancha de tablero: se piden cortados a medida ({glassCount} {glassCount === 1 ? "pieza" : "piezas"}, ver lista de piezas).</p> : null}
          </section>

          {tooBig.length ? (
            <section className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger">
              <p className="font-semibold">Piezas más grandes que la plancha (no se pueden cortar de una sola pieza):</p>
              <ul className="mt-1 list-disc pl-5">
                {tooBig.map((t, i) => <li key={i}>{t.qty} × {t.name} (módulo {t.moduleNumber}): {cm(t.length)} × {cm(t.width)} cm, {t.material} {t.thickness} mm</li>)}
              </ul>
              <p className="mt-1">Hay que partirlas en dos con unión, o usar un tablero más grande. No están contadas en las planchas.</p>
            </section>
          ) : null}

          {groups.map((g) => (
            <section key={`${g.material}-${g.thickness}`} className="space-y-4">
              <h2 className="text-lg font-bold print:break-before-page">{g.material} · {g.thickness} mm · {g.sheets.length} {g.sheets.length === 1 ? "plancha" : "planchas"}</h2>
              {g.sheets.map((sh, i) => (
                <div key={i} className="rounded-xl border border-line bg-white p-3 print:break-inside-avoid">
                  <p className="font-semibold">Plancha {i + 1} de {g.sheets.length} <span className="font-normal text-ink-muted">· {sh.pieces.length} piezas · aprovechamiento {sh.usePct} %</span></p>
                  <div className="mt-2"><SheetDrawing sheet={sh} g={g} index={i} /></div>
                  <ol className="mt-2 grid gap-x-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
                    {sh.pieces.map((p) => (
                      <li key={p.label}><strong>{p.label}.</strong> {p.name} (mód. {p.moduleNumber}): {cm(p.length)} × {cm(p.width)} cm{p.rotated ? " · girada" : ""}</li>
                    ))}
                  </ol>
                </div>
              ))}
            </section>
          ))}
        </>
      )}
    </div>
  );
}
