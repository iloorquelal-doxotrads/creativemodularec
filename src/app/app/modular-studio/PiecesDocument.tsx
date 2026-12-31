import Link from "next/link";
import { formatDate, todayInEcuador } from "@/lib/dates";
import { describeModule, moduleSize } from "@/lib/studio/describe";
import { isMade } from "@/lib/studio/library";
import { cutList } from "@/lib/studio/pieces";
import { cm } from "@/lib/studio/units";
import { moduleNumbers, validateLayout } from "@/lib/studio/validate";
import type { SpaceData } from "./load";
import { PrintButton } from "./views/PrintButton";

const num = (n: number) => n.toLocaleString("es-EC", { maximumFractionDigits: 2 });

export function PiecesDocument({ s, backHref }: { s: SpaceData; backHref?: string }) {
  const list = cutList(s.layout);
  const nums = moduleNumbers(s.layout);
  const errors = validateLayout(s.layout).filter((i) => i.level === "error");
  const modules = s.layout.modules.filter(isMade).sort((a, b) => (nums.get(a.id) ?? 0) - (nums.get(b.id) ?? 0));

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={backHref ?? `/app/modular-studio/${s.id}`} className="text-sm text-brand-blue hover:underline">← Volver al diseño</Link>
        <div className="flex flex-wrap items-center gap-3"><Link href={`/app/modular-studio/${s.id}/planchas`} className="text-sm font-semibold text-brand-blue hover:underline">Planchas y cortes →</Link><PrintButton label="Imprimir para el taller" /></div>
      </div>

      <header>
        <h1 className="text-2xl font-bold sm:text-3xl">Lista de piezas: {s.name}</h1>
        <p className="text-sm text-ink-muted">{[s.client?.full_name, formatDate(todayInEcuador())].filter(Boolean).join(" · ")}</p>
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-warning">
          <strong>Estimado.</strong> Medidas calculadas con reglas generales (tablero de {modules[0]?.board ?? 18} mm, fondo sobrepuesto, puertas con 3 mm de luz).
          Kitim debe revisarlas antes de cortar. No incluye canto. Para saber cuántas planchas comprar y cómo cortarlas, mira <Link href={`/app/modular-studio/${s.id}/planchas`} className="font-semibold underline">Planchas y cortes</Link>.
        </p>
        {errors.length ? (
          <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger">
            El diseño tiene {errors.length} problema(s) de medidas sin corregir. Corrígelos antes de fabricar.
          </p>
        ) : null}
      </header>

      {!modules.length ? <p className="text-sm text-ink-muted">Este diseño aún no tiene muebles.</p> : (
        <>
          <section>
            <h2 className="text-lg font-bold">Resumen de material</h2>
            <table className="mt-2 w-full text-left text-sm">
              <thead className="border-b-2 border-brand-deep text-xs uppercase text-brand-deep"><tr><th className="py-2">Material</th><th>Espesor</th><th>Piezas</th><th>Área (m²)</th></tr></thead>
              <tbody>
                {list.materials.map((m) => (
                  <tr key={`${m.material}-${m.thickness}`} className="border-b border-line"><td className="py-2">{m.material}</td><td>{m.thickness} mm</td><td>{m.pieces}</td><td>{num(m.areaM2)}</td></tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-xs text-ink-muted">El área es la suma de las piezas, sin desperdicio. Las planchas a comprar (con el acomodo de cortes) están en <Link href={`/app/modular-studio/${s.id}/planchas`} className="text-brand-blue hover:underline">Planchas y cortes</Link>.</p>
          </section>

          <section>
            <h2 className="text-lg font-bold">Herrajes</h2>
            <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
              {list.hardwareTotals.map((h) => <li key={h.name} className="rounded-md bg-slate-50 px-3 py-1.5"><strong>{num(h.qty)}</strong> · {h.name}</li>)}
            </ul>
            {list.metalModules.length ? <p className="mt-2 text-sm text-ink-muted">Estructuras metálicas (módulos {list.metalModules.join(", ")}): definir perfiles con Luisao.</p> : null}
          </section>

          <section>
            <h2 className="text-lg font-bold">Lista de corte (piezas iguales juntas)</h2>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b-2 border-brand-deep text-xs uppercase text-brand-deep">
                  <tr><th className="py-2 pr-2">Cant.</th><th className="pr-2">Pieza</th><th className="pr-2">Largo (cm)</th><th className="pr-2">Ancho (cm)</th><th className="pr-2">Espesor</th><th className="pr-2">Material</th><th>Módulos</th></tr>
                </thead>
                <tbody>
                  {list.consolidated.map((p, i) => (
                    <tr key={i} className="border-b border-line">
                      <td className="py-1.5 pr-2 font-bold">{p.qty}</td><td className="pr-2">{p.name}</td><td className="pr-2">{cm(p.length)}</td><td className="pr-2">{cm(p.width)}</td>
                      <td className="pr-2">{p.thickness} mm</td><td className="pr-2">{p.material}</td><td>{p.modules.join(", ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="print:break-before-page">
            <h2 className="text-lg font-bold">Detalle por módulo</h2>
            <div className="mt-2 space-y-4">
              {modules.map((m) => {
                const n = nums.get(m.id) ?? 0;
                const pieces = list.pieces.filter((p) => p.moduleId === m.id);
                const hw = list.hardware.filter((h) => h.moduleId === m.id);
                return (
                  <div key={m.id} className="rounded-xl border border-line bg-white p-3 print:break-inside-avoid">
                    <p className="font-semibold"><span className="text-brand-blue">#{n}</span> {m.label} · {moduleSize(m)}</p>
                    <p className="text-xs text-ink-muted">{[describeModule(m), m.material, m.hardwareNotes, m.notes].filter(Boolean).join(" · ")}</p>
                    {pieces.length ? (
                      <ul className="mt-2 grid gap-x-4 text-sm sm:grid-cols-2">
                        {pieces.map((p, i) => <li key={i}>{p.qty} × {p.name}: {cm(p.length)} × {cm(p.width)} cm ({p.thickness} mm)</li>)}
                      </ul>
                    ) : <p className="mt-1 text-sm text-ink-muted">Sin piezas de tablero.</p>}
                    {hw.length ? <p className="mt-1 text-xs text-ink-muted">Herrajes: {hw.map((h) => `${num(h.qty)} ${h.name.toLowerCase()}${h.detail ? ` (${h.detail})` : ""}`).join(" · ")}</p> : null}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
