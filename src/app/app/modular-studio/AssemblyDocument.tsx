import Link from "next/link";
import { formatDate, todayInEcuador } from "@/lib/dates";
import { assemblyGroups, generalTools, installOrder } from "@/lib/studio/assembly";
import { describeModule, moduleSize } from "@/lib/studio/describe";
import { templateOf } from "@/lib/studio/library";
import type { StudioModule } from "@/lib/studio/types";
import { cm } from "@/lib/studio/units";
import type { SpaceData } from "./load";
import { PrintButton } from "./views/PrintButton";

const num = (n: number) => n.toLocaleString("es-EC", { maximumFractionDigits: 2 });

/** Dibujo de frente sencillo del mueble, con medidas. */
function Sketch({ m }: { m: StudioModule }) {
  const tpl = templateOf(m.template);
  const box = tpl.construction === "caja" || tpl.construction === "caja_baja";
  const W = 140, H = Math.max(30, Math.min(170, (m.height / m.width) * W));
  const pad = 22;
  const drawerZone = m.drawers ? (m.doors ? Math.min(m.drawers * 180, m.height - 200) : m.height) / m.height * H : 0;
  const lines: React.ReactNode[] = [];
  if (box) {
    for (let i = 1; i < m.drawers; i++) lines.push(<line key={`d${i}`} x1={pad} x2={pad + W} y1={pad + (drawerZone * i) / m.drawers} y2={pad + (drawerZone * i) / m.drawers} />);
    if (m.drawers && m.doors) lines.push(<line key="dz" x1={pad} x2={pad + W} y1={pad + drawerZone} y2={pad + drawerZone} />);
    for (let i = 1; i < m.doors; i++) lines.push(<line key={`p${i}`} x1={pad + (W * i) / m.doors} x2={pad + (W * i) / m.doors} y1={pad + drawerZone} y2={pad + H} />);
    if (!m.doors && !m.drawers) {
      for (let s = 1; s <= m.shelves; s++) lines.push(<line key={`s${s}`} x1={pad} x2={pad + W} y1={pad + (H * s) / (m.shelves + 1)} y2={pad + (H * s) / (m.shelves + 1)} strokeDasharray="3 2" />);
      for (let i = 1; i <= m.divisions; i++) lines.push(<line key={`v${i}`} x1={pad + (W * i) / (m.divisions + 1)} x2={pad + (W * i) / (m.divisions + 1)} y1={pad} y2={pad + H} />);
    }
  }
  if (m.slats) {
    const n = Math.min(24, Math.max(3, Math.round(W / 9)));
    for (let i = 1; i < n; i++) lines.push(<line key={`l${i}`} x1={pad + (W * i) / n} x2={pad + (W * i) / n} y1={pad} y2={pad + H} strokeOpacity={0.5} />);
  }
  return (
    <svg viewBox={`0 0 ${W + pad * 2} ${H + pad * 2}`} className="h-auto w-40 shrink-0" aria-hidden>
      <g stroke="#033D90" strokeWidth={1} fill="none">
        <rect x={pad} y={pad} width={W} height={H} fill={m.frontColor} fillOpacity={0.35} />
        {lines}
      </g>
      <text x={pad + W / 2} y={pad - 7} textAnchor="middle" fontSize={10} fill="#334155">{cm(m.width)} cm</text>
      <text x={pad - 7} y={pad + H / 2} textAnchor="middle" fontSize={10} fill="#334155" transform={`rotate(-90 ${pad - 7} ${pad + H / 2})`}>{cm(m.height)} cm</text>
    </svg>
  );
}

export function AssemblyDocument({ s, backHref }: { s: SpaceData; backHref?: string }) {
  const groups = assemblyGroups(s.layout);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={backHref ?? `/app/modular-studio/${s.id}`} className="text-sm text-brand-blue hover:underline">← Volver al diseño</Link>
        <PrintButton label="Imprimir manual" />
      </div>

      <header>
        <h1 className="text-2xl font-bold sm:text-3xl">Manual de armado: {s.name}</h1>
        <p className="text-sm text-ink-muted">{[s.client?.full_name, formatDate(todayInEcuador())].filter(Boolean).join(" · ")}</p>
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-warning">
          <strong>Guía general.</strong> Los pasos salen del diseño y de la lista de piezas (estimada). Revisa las medidas antes de cortar.
          Si el taller arma de otra forma, manda el método del taller.
        </p>
      </header>

      {!groups.length ? <p className="text-sm text-ink-muted">Este diseño aún no tiene muebles.</p> : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 print:grid-cols-2">
            <div>
              <h2 className="text-lg font-bold">Herramientas</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{generalTools.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
            <div>
              <h2 className="text-lg font-bold">Orden de instalación en el local</h2>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">{installOrder.map((t) => <li key={t}>{t}</li>)}</ol>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-bold">Paso a paso de cada mueble</h2>
            {groups.map((g) => {
              const m = g.module;
              return (
                <article key={m.id} className="rounded-xl border border-line bg-white p-4 print:break-inside-avoid print:p-3">
                  <div className="flex flex-wrap items-start gap-4">
                    <Sketch m={m} />
                    <div className="min-w-0 flex-1">
                      <p className="text-base font-bold">
                        <span className="text-brand-blue">{g.numbers.length > 1 ? `Muebles ${g.numbers.join(", ")}` : `Mueble ${g.numbers[0]}`}</span> · {m.label}
                      </p>
                      <p className="text-sm">{moduleSize(m)}{g.numbers.length > 1 ? ` · se arman ${g.numbers.length} iguales` : ""}</p>
                      <p className="text-xs text-ink-muted">{[describeModule(m), m.material].filter(Boolean).join(" · ")}</p>
                      {g.pieces.length ? (
                        <p className="mt-2 text-xs"><strong>Piezas (por mueble):</strong> {g.pieces.map((p) => `${p.qty} ${p.name.toLowerCase()} ${cm(p.length)} × ${cm(p.width)}`).join(" · ")}</p>
                      ) : null}
                      {g.hardware.length ? (
                        <p className="mt-1 text-xs"><strong>Herrajes:</strong> {g.hardware.map((h) => `${num(h.qty)} ${h.name.toLowerCase()}${h.detail ? ` (${h.detail})` : ""}`).join(" · ")}</p>
                      ) : null}
                    </div>
                  </div>
                  <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm print:space-y-0.5 print:text-xs">{g.steps.map((t, i) => <li key={i}>{t}</li>)}</ol>
                  {g.warnings.length ? (
                    <ul className="mt-3 space-y-1 text-sm">{g.warnings.map((w) => <li key={w} className="rounded-md bg-red-50 px-3 py-1.5 text-danger">⚠ {w}</li>)}</ul>
                  ) : null}
                </article>
              );
            })}
          </section>
        </>
      )}
    </div>
  );
}
