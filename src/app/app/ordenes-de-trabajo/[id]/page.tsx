import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { taskKinds, taskStatuses } from "@/config/domain";
import { workOrderStatuses, workOrderStatusTone } from "@/config/operations";
import { ActionForm } from "@/components/ui/ActionForm";
import { ButtonLink } from "@/components/ui/Button";
import { Badge, Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { Field } from "@/components/ui/Fields";
import { taskStatusTone } from "@/components/ui/tones";
import { requireStaff } from "@/lib/auth";
import { getTeam, nameMap } from "@/lib/data";
import { formatDate } from "@/lib/dates";
import { isUuid } from "@/lib/forms";
import { getSteps, getWorkOrder } from "@/lib/operations/load";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cancelWorkOrder, updateWorkOrder } from "../actions";
import { SpecsFields } from "../SpecsFields";

export const metadata = { title: "Orden de trabajo" };

export default function Page({ params }: PageProps<"/app/ordenes-de-trabajo/[id]">) {
  return (
    <div className="mx-auto max-w-4xl">
      <Suspense fallback={<PageLoading />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: { params: PageProps<"/app/ordenes-de-trabajo/[id]">["params"] }) {
  const user = await requireStaff();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const w = await getWorkOrder(id);
  if (!w) notFound();
  const [steps, team] = await Promise.all([getSteps(id), getTeam()]);
  const names = nameMap(team);
  const supabase = await createSupabaseServerClient();
  const { data: spaces } = user.isOwner
    ? await supabase.from("studio_spaces").select("id, number, name").is("archived_at", null).order("number", { ascending: false }).limit(200)
    : { data: [] };
  const designs = (spaces ?? []).map((s) => ({ id: s.id as string, label: `N.º ${s.number} · ${s.name}` }));
  const open = !["terminada", "cancelada"].includes(w.status);

  return (
    <>
      <PageHeader
        back={{ href: "/app/ordenes-de-trabajo", label: "Órdenes de trabajo" }}
        title={`OT-${w.number} · ${w.title}`}
        subtitle={w.projects ? <Link href={`/app/proyectos/${w.projects.id}`} className="hover:underline">{w.projects.code} · {w.projects.name}{w.projects.clients ? ` · ${w.projects.clients.full_name}` : ""}</Link> : null}
        actions={<>
          <Badge tone={workOrderStatusTone[w.status]}>{workOrderStatuses.label(w.status)}</Badge>
          <ButtonLink href={`/app/ordenes-de-trabajo/${w.id}/hoja`} variant="secondary">🖨 Hoja para el taller</ButtonLink>
        </>}
      />
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          <Card>
            <CardTitle>Pasos ({w.progress.done}/{w.progress.steps})</CardTitle>
            <ol className="space-y-2">
              {steps.map((t, i) => (
                <li key={t.id}>
                  <Link href={`/app/tareas/${t.id}`} className="flex items-start gap-3 rounded-xl border border-line p-3 hover:bg-blue-50/50">
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${t.status === "completada" ? "bg-emerald-100 text-success" : "bg-slate-100 text-ink"}`}>
                      {t.status === "completada" ? "✓" : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-semibold text-brand-deep">{t.title.split(" · ")[0]}</span>
                      <span className="block text-sm text-ink-muted">
                        {[taskKinds.label(t.kind), t.task_assignees.map((a) => names.get(a.profile_id)).filter(Boolean).join(", ") || "Sin persona",
                          t.due_date ? formatDate(t.due_date) : null].filter(Boolean).join(" · ")}
                      </span>
                      {t.status === "bloqueada" && t.blocked_reason ? <span className="block text-sm text-danger">⚠️ {t.blocked_reason}</span> : null}
                    </span>
                    <Badge tone={taskStatusTone(t.status)}>{taskStatuses.label(t.status)}</Badge>
                  </Link>
                </li>
              ))}
            </ol>
            {user.isOwner && open ? (
              <p className="mt-3 text-xs text-ink-muted">Para agregar otro paso, crea una tarea en el proyecto. Cada persona marca “Empecé” y “Terminé” en su tarea; la orden se actualiza sola.</p>
            ) : null}
          </Card>
        </div>
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardTitle>Qué se fabrica</CardTitle>
            {w.specs ? <p className="whitespace-pre-line text-base">{w.specs}</p> : null}
            <dl className="mt-2 space-y-1 text-sm">
              {[["Tablero", w.board], ["Canto", w.edge], ["Herrajes", w.hardware], ["Lista para", w.due_date ? formatDate(w.due_date) : null],
                ["Lugar", w.projects?.location ?? w.projects?.clients?.address]].filter(([, v]) => v).map(([k, v]) => (
                <div key={k}><dt className="inline text-ink-muted">{k}: </dt><dd className="inline font-medium">{v}</dd></div>
              ))}
            </dl>
            {w.notes ? <p className="mt-2 text-sm">📝 {w.notes}</p> : null}
            {w.studio_space_id ? (
              <Link href={`/app/modular-studio/${w.studio_space_id}/piezas`} className="mt-3 inline-block text-sm font-semibold text-brand-blue hover:underline">Ver lista de piezas del diseño →</Link>
            ) : null}
            {w.cancelled_reason ? <p className="mt-2 text-sm text-ink-muted">Cancelada: {w.cancelled_reason}</p> : null}
          </Card>
          {user.isOwner ? (
            <>
              <Card>
                <details>
                  <summary className="cursor-pointer font-heading font-bold text-brand-deep">Cambiar datos</summary>
                  <div className="mt-4">
                    <ActionForm action={updateWorkOrder.bind(null, w.id)} submitLabel="Guardar cambios">
                      <SpecsFields v={w} designs={designs} />
                    </ActionForm>
                  </div>
                </details>
              </Card>
              {open ? (
                <Card>
                  <details>
                    <summary className="cursor-pointer text-sm font-semibold text-ink-muted">Cancelar esta orden</summary>
                    <div className="mt-3">
                      <ActionForm action={cancelWorkOrder.bind(null, w.id)} submitLabel="Cancelar orden" variant="secondary">
                        <Field label="Motivo" name="reason" required maxLength={500} />
                      </ActionForm>
                    </div>
                  </details>
                </Card>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </>
  );
}
