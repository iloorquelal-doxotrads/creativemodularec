import { Suspense } from "react";
import Link from "next/link";
import { reportIcons, reportKinds } from "@/config/reports";
import { ActionForm } from "@/components/ui/ActionForm";
import { buttonClasses, ButtonLink } from "@/components/ui/Button";
import { Badge, Card, PageHeader, PageLoading } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormGrid, Select, TextArea } from "@/components/ui/Fields";
import { requireOwner } from "@/lib/auth";
import { getOpenProjectOptions, getTeam, nameMap } from "@/lib/data";
import { formatDateTime } from "@/lib/dates";
import { getReports, signReportFiles, type ReportRow } from "@/lib/reports/load";
import { FiledLinks, PlanCard } from "@/components/app/PlanCard";
import { ReportMedia } from "./ReportMedia";
import { saveReport, setReportStatus } from "./actions";

export const metadata = { title: "Audios del equipo" };

export default function Page({ searchParams }: PageProps<"/app/registros">) {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Audios del equipo" subtitle="Lo que el equipo cuenta con audios, fotos o texto. Revísalo, pásalo a donde va y márcalo como listo." />
      <Suspense fallback={<PageLoading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** A dónde pasar cada tipo de registro, con los datos ya puestos. */
function nextStep(r: ReportRow): { href: string; label: string } | null {
  const project = r.project_id ? `&proyecto=${r.project_id}` : "";
  if (r.kind === "compra") return { href: `/app/finanzas/nuevo?tipo=gasto${project}&detalle=${encodeURIComponent((r.body ?? "").slice(0, 300))}`, label: "Registrar el gasto" };
  if (r.kind === "material") return { href: `/app/compras/nueva?de=audio${project}`, label: "Pedir el material" };
  if (r.project_id) return { href: `/app/proyectos/${r.project_id}`, label: "Abrir el proyecto" };
  if (r.kind === "terminado") return { href: "/app/tareas", label: "Ver tareas" };
  return null;
}

async function Content({ searchParams }: { searchParams: PageProps<"/app/registros">["searchParams"] }) {
  await requireOwner();
  const reviewed = (await searchParams).vista === "revisados";
  const [reports, projects, team] = await Promise.all([getReports({ reviewed }), getOpenProjectOptions(), getTeam()]);
  const names = nameMap(team);
  const { audios, photos } = await signReportFiles(reports);
  const projectOptions = projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }));

  return (
    <>
      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Vista">
        {[{ href: "/app/registros", label: "Por revisar", on: !reviewed }, { href: "/app/registros?vista=revisados", label: "Ya revisados", on: reviewed }].map((v) => (
          <Link key={v.href} href={v.href} className={`rounded-full border px-4 py-2 text-sm ${v.on ? "border-brand-blue bg-blue-50 font-semibold text-brand-deep" : "border-line bg-white"}`}>{v.label}</Link>
        ))}
      </nav>
      {!reports.length ? (
        <EmptyState title={reviewed ? "Todavía no has revisado ninguno" : "Nada por revisar"} body="Cuando alguien mande un audio, una foto o un texto desde su inicio, aparecerá aquí." />
      ) : null}
      <div className="space-y-4">
        {reports.map((r) => {
          const next = nextStep(r);
          return (
            <Card key={r.id}>
              <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
                <strong className="text-base">{reportIcons[r.kind]} {names.get(r.profile_id) ?? "Equipo"}</strong>
                <span className="text-ink-muted">{formatDateTime(r.created_at)}</span>
                {r.status === "descartado" ? <Badge>Descartado</Badge> : null}
              </div>
              <ReportMedia report={r} audios={audios} photos={photos} />
              {reviewed ? (
                <>
                  <p className="whitespace-pre-line text-base">{r.body ?? "Sin texto."}</p>
                  {r.filed?.length ? <div className="mt-3"><FiledLinks filed={r.filed} /></div> : null}
                  {r.filed?.length ? null : (
                    <form action={setReportStatus.bind(null, r.id, "nuevo")} className="mt-3">
                      <button className={buttonClasses("ghost")}>Volver a “Por revisar”</button>
                    </form>
                  )}
                </>
              ) : (
                <>
                  {r.body ? <div className="mb-4"><PlanCard key={r.body} reportId={r.id} /></div> : null}
                  <ActionForm action={saveReport.bind(null, r.id, "revisado")} submitLabel="✓ Ya está, marcar como listo">
                    <TextArea label="Lo que dijo" name="body" defaultValue={r.body ?? ""} maxLength={5000}
                      hint={r.audio_paths.length ? "El texto sale solo del audio. Escúchalo si algo no se entiende." : undefined} />
                    <FormGrid>
                      <Select label="Es" name="kind" options={reportKinds.list} defaultValue={r.kind} />
                      <Select label="Proyecto" name="project_id" options={projectOptions} placeholder="— Sin proyecto —" defaultValue={r.project_id ?? ""} />
                    </FormGrid>
                  </ActionForm>
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                    {next ? <ButtonLink href={next.href} variant="secondary">{next.label}</ButtonLink> : null}
                    <form action={setReportStatus.bind(null, r.id, "descartado")}><button className={buttonClasses("ghost")}>Descartar</button></form>
                  </div>
                </>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}
