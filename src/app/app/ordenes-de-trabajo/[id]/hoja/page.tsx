import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { PageLoading } from "@/components/ui/Card";
import { requireStaff } from "@/lib/auth";
import { getTeam, nameMap } from "@/lib/data";
import { formatDate } from "@/lib/dates";
import { isUuid } from "@/lib/forms";
import { getSteps, getWorkOrder } from "@/lib/operations/load";
import { PrintButton } from "../../../modular-studio/views/PrintButton";

export const metadata = { title: "Hoja de taller" };

export default function Page({ params }: PageProps<"/app/ordenes-de-trabajo/[id]/hoja">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/app/ordenes-de-trabajo/[id]/hoja">["params"] }) {
  await requireStaff();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const w = await getWorkOrder(id);
  if (!w) notFound();
  const [steps, team] = await Promise.all([getSteps(id), getTeam()]);
  const names = nameMap(team);
  const place = w.projects?.location ?? [w.projects?.clients?.address, w.projects?.clients?.city].filter(Boolean).join(", ");

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap gap-2 print:hidden">
        <Link href={`/app/ordenes-de-trabajo/${w.id}`} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 text-sm">← Volver</Link>
        <PrintButton label="Imprimir / PDF" />
      </div>
      <article className="space-y-5 rounded-2xl bg-white p-6 text-ink shadow-sm print:rounded-none print:p-0 print:shadow-none">
        <header className="flex items-start justify-between gap-4 border-b-2 border-brand-deep pb-3">
          <Logo height={44} />
          <div className="text-right">
            <p className="font-heading text-2xl font-bold text-brand-deep">ORDEN DE TRABAJO</p>
            <p className="text-lg font-bold">OT-{w.number}</p>
            <p className="text-sm">Emitida {formatDate(w.created_at)}</p>
          </div>
        </header>
        <section className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
          <p><span className="text-ink-muted">Proyecto:</span> <strong>{w.projects?.code}</strong> · {w.projects?.name}</p>
          <p><span className="text-ink-muted">Cliente:</span> <strong>{w.projects?.clients?.full_name ?? "—"}</strong></p>
          <p><span className="text-ink-muted">Lugar:</span> {place || "—"}</p>
          <p><span className="text-ink-muted">Lista para:</span> <strong className="text-base">{w.due_date ? formatDate(w.due_date) : "—"}</strong></p>
        </section>
        <section>
          <h2 className="mb-1 font-heading text-lg font-bold text-brand-deep">{w.title}</h2>
          {w.specs ? <p className="whitespace-pre-line text-base leading-relaxed">{w.specs}</p> : null}
          <table className="mt-3 w-full border-collapse text-sm">
            <tbody>
              {[["Tablero", w.board], ["Canto", w.edge], ["Herrajes y jaladeras", w.hardware], ["Nota", w.notes]].filter(([, v]) => v).map(([k, v]) => (
                <tr key={k} className="border border-line">
                  <th className="w-44 bg-slate-50 px-3 py-2 text-left font-semibold">{k}</th>
                  <td className="px-3 py-2">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {w.studio_space_id ? <p className="mt-2 text-sm">📐 Medidas de cada pieza: ver la <strong>lista de piezas</strong> del diseño (imprimirla junto a esta hoja).</p> : null}
        </section>
        <section>
          <h2 className="mb-2 font-heading text-lg font-bold text-brand-deep">Pasos</h2>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-brand-deep text-left text-white">
                <th className="px-2 py-2">✓</th><th className="px-2 py-2">Paso</th><th className="px-2 py-2">Quién</th>
                <th className="px-2 py-2">Fecha</th><th className="px-2 py-2">Firma / observaciones</th>
              </tr>
            </thead>
            <tbody>
              {steps.filter((t) => t.status !== "cancelada").map((t) => (
                <tr key={t.id} className="border border-line">
                  <td className="w-8 px-2 py-3 text-center text-lg">{t.status === "completada" ? "☑" : "☐"}</td>
                  <td className="px-2 py-3 font-semibold">{t.title.split(" · ")[0]}</td>
                  <td className="px-2 py-3">{t.task_assignees.map((a) => names.get(a.profile_id)).filter(Boolean).join(", ")}</td>
                  <td className="px-2 py-3">{t.due_date ? formatDate(t.due_date) : ""}</td>
                  <td className="w-1/3 px-2 py-3" />
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="grid grid-cols-2 gap-8 pt-8 text-center text-sm">
          <div className="border-t border-ink pt-1">Entregó (taller)</div>
          <div className="border-t border-ink pt-1">Revisó</div>
        </section>
      </article>
    </div>
  );
}
