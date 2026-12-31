import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { site } from "@/config/site";
import { formatDate, todayInEcuador } from "@/lib/dates";
import { describeModule, moduleSize } from "@/lib/studio/describe";
import { findImage } from "@/lib/studio/colorImages";
import { isMade } from "@/lib/studio/library";
import { isAgainstWall } from "@/lib/studio/surroundings";
import type { ColorImage } from "@/lib/studio/types";
import { roomOf } from "@/lib/studio/plan";
import { cm } from "@/lib/studio/units";
import { moduleNumbers } from "@/lib/studio/validate";
import type { SpaceData } from "./load";
import { Elevation } from "./views/Elevation";
import { PlanView } from "./views/PlanView";
import { PrintButton } from "./views/PrintButton";
import { Proposal3D } from "./views/Proposal3D";

export function ProposalDocument({ s, backHref }: { s: SpaceData; backHref?: string }) {
  const { layout } = s;
  const nums = moduleNumbers(layout);
  const room = roomOf(layout);
  const height = Math.max(...layout.walls.map((w) => Math.min(w.height, w.heightRight ?? Infinity)));
  const modules = layout.modules.filter(isMade).sort((a, b) => (nums.get(a.id) ?? 0) - (nums.get(b.id) ?? 0));
  const wallById = new Map(layout.walls.map((w) => [w.id, w]));
  const wallsWithModules = layout.walls.filter((w) => layout.modules.some((m) => m.wallId === w.id && isMade(m) && isAgainstWall(layout, m)));
  const decor = [...new Set(layout.modules.filter((m) => !isMade(m)).map((m) => m.label))];
  // Muebles apoyados en un muro interior: no son islas
  const shown = (m: (typeof modules)[number]) => (isAgainstWall(layout, m) ? { ...m, offset: 0 } : m);
  // Muebles iguales en una sola fila (cantidad y números)
  const groups: { m: (typeof modules)[number]; nums: number[]; walls: string[] }[] = [];
  for (const m of modules.map(shown)) {
    const key = (x: typeof m) => [x.label, x.width, x.height, x.depth, describeModule(x).replace(/separado .*/, ""), x.color, x.frontColor, x.topColor, x.material, x.finish].join("|");
    const g = groups.find((gr) => key(gr.m) === key(m) && m.offset === 0 && gr.m.offset === 0);
    const wallLabel = wallById.get(m.wallId)?.label ?? "";
    if (g) {
      g.nums.push(nums.get(m.id) ?? 0);
      if (!g.walls.includes(wallLabel)) g.walls.push(wallLabel);
    } else groups.push({ m, nums: [nums.get(m.id) ?? 0], walls: [wallLabel] });
  }
  const clientName = s.client?.full_name;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={backHref ?? `/app/modular-studio/${s.id}`} className="text-sm text-brand-blue hover:underline">← Volver al diseño</Link>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs text-ink-muted">En el cuadro de imprimir elige “Guardar como PDF”.</p>
          <PrintButton />
        </div>
      </div>

      <article className="space-y-8 rounded-[var(--radius-card)] bg-white p-5 shadow-[var(--shadow-card)] sm:p-10 print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b-4 border-brand-blue pb-5">
          <div className="flex items-center gap-4">
            <Logo height={72} />
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-blue">Propuesta de diseño</p>
              <h1 className="font-heading text-3xl font-extrabold text-brand-deep">{s.name}</h1>
              {clientName ? <p className="text-base text-ink">Para: <strong>{clientName}</strong>{s.client?.city ? ` · ${s.client.city}` : ""}</p> : null}
            </div>
          </div>
          <div className="text-right text-sm text-ink-muted">
            <p>{formatDate(todayInEcuador())}</p>
            <p className="mt-1 italic text-brand-deep">“{site.slogan}”</p>
          </div>
        </header>

        <section>
          <Proposal3D layout={layout} style={s.style} />
          <p className="mt-2 text-xs text-ink-muted">Imagen de referencia con las medidas reales del espacio. Colores y texturas finales según el material elegido.</p>
        </section>

        <section className="grid gap-6 sm:grid-cols-[1fr_1.2fr] print:break-inside-avoid">
          <div>
            <h2 className="font-heading text-xl font-bold text-brand-deep">El espacio</h2>
            <dl className="mt-3 grid grid-cols-3 gap-3 text-center">
              <Measure label="Ancho" value={room.width} />
              <Measure label="Profundidad" value={room.depth} />
              <Measure label="Alto" value={height} />
            </dl>
            {s.notes ? <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-ink">{s.notes}</p> : null}
          </div>
          <div>
            <h2 className="font-heading text-xl font-bold text-brand-deep">Planta (vista desde arriba)</h2>
            <PlanView layout={layout} numbers={nums} floorColor={s.style.floorColor} className="mt-2 max-h-[420px]" />
          </div>
        </section>

        {wallsWithModules.length ? (
          <section>
            <h2 className="font-heading text-xl font-bold text-brand-deep">Vistas de frente con medidas</h2>
            <p className="text-sm text-ink-muted">Cada pared vista desde adentro. Medidas en centímetros. Los muebles del centro se ven en la planta.</p>
            <div className="mt-3 space-y-6">
              {wallsWithModules.map((w) => (
                <div key={w.id} className="print:break-inside-avoid">
                  <Elevation wall={w} layout={layout} numbers={nums} wallColor={s.style.wallColor} logo={s.style.logo} images={s.style.images} onlyOnWall className="mx-auto print:h-[115mm] print:w-auto" />
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {modules.length ? (
          <section className="print:break-inside-avoid">
            <h2 className="font-heading text-xl font-bold text-brand-deep">Muebles incluidos</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b-2 border-brand-deep text-xs uppercase tracking-wide text-brand-deep">
                  <tr><th className="py-2 pr-2">N.º</th><th className="pr-2">Cant.</th><th className="pr-2">Mueble</th><th className="pr-2">Medidas (ancho × alto × fondo)</th><th className="pr-2">Detalle</th><th>Colores</th></tr>
                </thead>
                <tbody>
                  {groups.map(({ m, nums: ns, walls }) => (
                    <tr key={m.id} className="border-b border-line align-top">
                      <td className="py-2 pr-2 font-bold text-brand-deep">{ns.join(", ")}</td>
                      <td className="py-2 pr-2 font-semibold">{ns.length}</td>
                      <td className="py-2 pr-2">
                        <p className="font-semibold">{m.label}</p>
                        <p className="text-xs text-ink-muted">{walls.join(", ")}</p>
                      </td>
                      <td className="whitespace-nowrap py-2 pr-2">{moduleSize(m)}</td>
                      <td className="py-2 pr-2">
                        {describeModule(m)}
                        {m.material || m.finish ? <p className="text-xs text-ink-muted">{[m.material, m.finish].filter(Boolean).join(", ")}</p> : null}
                      </td>
                      <td className="py-2">
                        <span className="inline-flex gap-1">
                          <Swatch c={m.color} images={s.style.images} />
                          {m.frontColor !== m.color ? <Swatch c={m.frontColor} images={s.style.images} /> : null}
                          {m.topColor && m.topColor !== m.frontColor ? <Swatch c={m.topColor} images={s.style.images} /> : null}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {decor.length ? (
          <p className="text-sm text-ink-muted"><strong className="text-ink">Se muestra solo como referencia, no está incluido:</strong> {decor.join(", ")}.</p>
        ) : null}

        <footer className="border-t border-line pt-4 text-xs leading-relaxed text-ink-muted">
          <p><strong className="text-brand-deep">Propuesta preliminar de diseño.</strong> Las medidas se confirman en sitio antes de fabricar. Los colores en pantalla pueden variar respecto al material real. El precio y las condiciones se envían en la cotización.</p>
          <p className="mt-2 font-semibold text-brand-deep">{site.name} · {site.city}, {site.province}, {site.country}{site.whatsapp ? ` · WhatsApp ${site.whatsapp}` : ""}{site.email ? ` · ${site.email}` : ""}</p>
        </footer>
      </article>
    </div>
  );
}

function Measure({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-blue-50 px-2 py-3">
      <dt className="text-xs font-semibold uppercase tracking-wide text-brand-blue">{label}</dt>
      <dd className="whitespace-nowrap font-heading text-lg font-bold text-brand-deep sm:text-xl">{cm(value)}<span className="text-sm font-semibold"> cm</span></dd>
    </div>
  );
}

function Swatch({ c, images }: { c: string; images?: ColorImage[] }) {
  const img = findImage(images, c);
  return <span className="inline-block h-6 w-6 rounded-md border border-line" style={{ backgroundColor: c, backgroundImage: img ? `url(${img.url})` : undefined, backgroundSize: "cover", printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }} title={img?.name ?? c} />;
}
