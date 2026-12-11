import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { displayCode, priorities, taskCommentKinds, taskKinds, taskRecurrences, taskStatuses, teamTaskStatuses } from "@/config/domain";
import { QuickActions } from "./QuickActions";
import { ActionForm } from "@/components/ui/ActionForm";
import { Badge, Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { Field, FormGrid, Select, TextArea } from "@/components/ui/Fields";
import { priorityTone, taskStatusTone } from "@/components/ui/tones";
import { requireStaff } from "@/lib/auth";
import { getTeam, nameMap } from "@/lib/data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime, formatRange, todayInEcuador } from "@/lib/dates";
import { isUuid } from "@/lib/forms";
import { isTaskOverdue } from "@/lib/metrics";
import { addTaskComment, deleteTask, updateTask, updateTaskProgress } from "../actions";
import { TaskFields } from "../TaskFields";
import { taskFormOptions } from "../options";
import { checklistStageFor } from "@/config/operations";
import { getPhotos, getQualityChecks } from "@/lib/operations/load";
import { PhotoGallery } from "./parts/PhotoGallery";
import { PhotoUploader } from "./parts/PhotoUploader";
import { QualityPanel } from "./parts/QualityPanel";
import { TransportPanel } from "./parts/TransportPanel";

export const metadata = { title: "Tarea" };

type Task = {
  id: string; number: number; title: string; description: string | null; kind: string; status: string; priority: string;
  starts_at: string | null; ends_at: string | null; due_date: string | null; estimated_hours: number | null; actual_hours: number | null;
  progress: number; blocked_reason: string | null; recurrence: string; completed_at: string | null; project_id: string | null;
  created_at: string; projects: { id: string; code: string; name: string } | null; work_order_id: string | null; task_assignees: { profile_id: string }[];
};

type Conflict = { profile_id: string; a_id: string; a_title: string; b_id: string; b_title: string; a_starts: string; a_ends: string; b_starts: string; b_ends: string };

export default function Page({ params, searchParams }: PageProps<"/app/tareas/[id]">) {
  return (
    <div className="mx-auto max-w-5xl">
      <Suspense fallback={<PageLoading />}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ params, searchParams }: Pick<PageProps<"/app/tareas/[id]">, "params" | "searchParams">) {
  const user = await requireStaff();
  const { id } = await params;
  const sp = await searchParams;
  if (!isUuid(id)) notFound();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("tasks")
    .select("*, projects(id, code, name), task_assignees(profile_id)")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const t = data as unknown as Task;
  const assigneeIds = t.task_assignees.map((a) => a.profile_id);
  const canUpdate = user.isOwner || assigneeIds.includes(user.id);

  const [team, { data: comments }, { data: deps }, conflicts, opts] = await Promise.all([
    getTeam(),
    supabase.from("task_comments").select("id, kind, body, created_by, created_at").eq("task_id", id).order("created_at"),
    supabase.from("task_dependencies").select("depends_on_id").eq("task_id", id),
    t.starts_at && t.ends_at
      ? supabase.rpc("schedule_conflicts", { p_from: t.starts_at, p_to: t.ends_at }).then((r) => ((r.data ?? []) as Conflict[]).filter((c) => c.a_id === id || c.b_id === id))
      : Promise.resolve([] as Conflict[]),
    user.isOwner ? taskFormOptions() : Promise.resolve(null),
  ]);
  const depIds = (deps ?? []).map((d) => d.depends_on_id as string);
  const { data: depTasks } = depIds.length
    ? await supabase.from("tasks").select("id, number, title, status").in("id", depIds)
    : { data: [] as { id: string; number: number; title: string; status: string }[] };
  const stage = checklistStageFor(t.kind);
  const [photos, checks] = await Promise.all([
    getPhotos({ taskId: id }),
    stage ? getQualityChecks({ taskId: id }) : Promise.resolve([]),
  ]);
  const pendingDeps = (depTasks ?? []).filter((d) => d.status !== "completada" && d.status !== "cancelada");
  const names = nameMap(team);
  const overdue = isTaskOverdue(t, todayInEcuador());

  return (
    <>
      <PageHeader
        back={t.projects ? { href: `/app/proyectos/${t.projects.id}`, label: `${t.projects.code} · ${t.projects.name}` } : { href: "/app/tareas", label: "Tareas" }}
        title={t.title}
        subtitle={`${displayCode.task(t.number)} · ${taskKinds.label(t.kind)}${t.recurrence !== "ninguna" ? ` · ${taskRecurrences.label(t.recurrence)}` : ""}`}
        actions={<>
          {overdue ? <Badge tone="red">Atrasada</Badge> : null}
          <Badge tone={taskStatusTone(t.status)}>{taskStatuses.label(t.status)}</Badge>
          <Badge tone={priorityTone(t.priority)}>Prioridad {priorities.label(t.priority).toLowerCase()}</Badge>
        </>}
      />

      {t.work_order_id ? (
        <Link href={`/app/ordenes-de-trabajo/${t.work_order_id}`} className="mb-4 block rounded-xl border border-brand-blue/40 bg-blue-50 px-4 py-3 text-base font-semibold text-brand-deep">
          📋 Ver la orden de trabajo (qué se fabrica, medidas y colores) →
        </Link>
      ) : null}
      {sp.nueva === "1" ? <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-success">Tarea creada.</p> : null}
      {conflicts.length ? (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-warning">
          <p className="font-semibold">⚠️ Choque de horario</p>
          <ul className="mt-1 list-disc pl-5">
            {conflicts.map((c, i) => {
              const other = c.a_id === id ? { title: c.b_title, starts: c.b_starts, ends: c.b_ends } : { title: c.a_title, starts: c.a_starts, ends: c.a_ends };
              return <li key={i}>{names.get(c.profile_id)} también tiene “{other.title}” ({formatRange(other.starts, other.ends)}).</li>;
            })}
          </ul>
          <p className="mt-1 text-xs">El sistema solo avisa. Decide si cambias el horario o las personas.</p>
        </div>
      ) : null}
      {pendingDeps.length ? (
        <p className="mb-4 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-brand-deep">
          Espera a que terminen: {pendingDeps.map((d) => `${displayCode.task(d.number)} ${d.title} (${taskStatuses.label(d.status)})`).join(", ")}.
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          {canUpdate ? (
            <Card>
              <CardTitle>¿Cómo va?</CardTitle>
              <QuickActions taskId={t.id} status={t.status} />
              <details className="mt-5 border-t border-line pt-4">
              <summary className="cursor-pointer text-sm font-semibold text-brand-blue">Más opciones (avance, horas, estado)</summary>
              <div className="mt-3">
              <ActionForm action={updateTaskProgress.bind(null, t.id)} submitLabel="Guardar avance">
                <FormGrid>
                  <Select label="Estado" name="status" options={user.isOwner ? taskStatuses.list : teamTaskStatuses} defaultValue={t.status} />
                  <Field label="Avance (%)" name="progress" type="number" min={0} max={100} step={5} defaultValue={t.progress} inputMode="numeric" />
                  <Field label="Horas trabajadas (total)" name="actual_hours" inputMode="decimal" defaultValue={t.actual_hours ?? ""} />
                  <Field label="Si está bloqueada, ¿por qué?" name="blocked_reason" defaultValue={t.blocked_reason ?? ""} maxLength={1000} />
                </FormGrid>
              </ActionForm>
              </div>
              </details>
            </Card>
          ) : null}

          <Card>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <Info label="Personas" value={assigneeIds.map((a) => names.get(a)).filter(Boolean).join(", ") || "Sin asignar"} />
              <Info label="Horario" value={t.starts_at && t.ends_at ? formatRange(t.starts_at, t.ends_at) : "Sin horario"} />
              <Info label="Fecha límite" value={formatDate(t.due_date)} />
              <Info label="Horas" value={`${t.actual_hours ?? 0} reales${t.estimated_hours ? ` de ${t.estimated_hours} estimadas` : ""}`} />
              {t.completed_at ? <Info label="Completada" value={formatDateTime(t.completed_at)} /> : null}
              {t.blocked_reason ? <Info label="Motivo de bloqueo" value={t.blocked_reason} /> : null}
            </dl>
            {t.description ? <p className="mt-4 whitespace-pre-line border-t border-line pt-3 text-sm">{t.description}</p> : null}
            {depTasks?.length ? (
              <p className="mt-3 text-xs text-ink-muted">
                Depende de: {depTasks.map((d, i) => <span key={d.id}>{i ? ", " : ""}<Link className="text-brand-blue hover:underline" href={`/app/tareas/${d.id}`}>{displayCode.task(d.number)}</Link></span>)}
              </p>
            ) : null}
          </Card>

          {stage ? (
            <Card className="border-brand-blue/40">
              <CardTitle>{stage === "taller" ? "✅ Revisión de calidad (obligatoria)" : "✅ Acta de entrega (obligatoria)"}</CardTitle>
              <QualityPanel taskId={t.id} stage={stage} checks={checks} names={names} canCheck={canUpdate && !["completada", "cancelada"].includes(t.status)} />
            </Card>
          ) : null}

          {t.kind === "transporte" && user.isOwner ? (
            <Card>
              <CardTitle>🚚 Transporte</CardTitle>
              <TransportPanel task={t} />
            </Card>
          ) : null}

          <Card>
            <CardTitle>📷 Fotos ({photos.length})</CardTitle>
            {canUpdate ? <div className="mb-3"><PhotoUploader taskId={t.id} projectId={t.project_id} /></div> : null}
            <PhotoGallery photos={photos} names={names} canDelete={(ph) => user.isOwner || ph.created_by === user.id} />
          </Card>

          <Card>
            <CardTitle>Comentarios y reportes</CardTitle>
            <ol className="space-y-3">
              {(comments ?? []).map((c) => (
                <li key={c.id} className={`rounded-lg px-3 py-2 text-sm ${c.kind === "problema" ? "bg-red-50" : c.kind === "material_necesario" ? "bg-amber-50" : "bg-slate-50"}`}>
                  <p className="text-xs text-ink-muted">{names.get(c.created_by) ?? "—"} · {formatDateTime(c.created_at)} · {taskCommentKinds.label(c.kind)}</p>
                  <p className="whitespace-pre-line">{c.body}</p>
                </li>
              ))}
              {!comments?.length ? <li className="text-sm text-ink-muted">Sin comentarios.</li> : null}
            </ol>
            <div className="mt-4 border-t border-line pt-4">
              <ActionForm action={addTaskComment.bind(null, t.id)} submitLabel="Enviar" variant="secondary" resetOnSuccess>
                <Select label="Tipo" name="kind" options={taskCommentKinds.list} defaultValue="comentario" hint="“Problema” y “Material necesario” les avisan a los dueños." />
                <TextArea label="Mensaje" name="body" required maxLength={3000} />
              </ActionForm>
            </div>
          </Card>
        </div>

        {user.isOwner && opts ? (
          <div className="space-y-4 lg:col-span-2">
            <Card>
              <details>
                <summary className="cursor-pointer font-heading font-bold text-brand-deep">Editar tarea</summary>
                <div className="mt-4">
                  <ActionForm action={updateTask.bind(null, t.id)} submitLabel="Guardar cambios">
                    <TaskFields
                      v={t}
                      {...opts}
                      openTasks={opts.openTasks.filter((o) => o.value !== t.id)}
                      assignees={assigneeIds}
                      dependsOn={depIds}
                    />
                  </ActionForm>
                </div>
              </details>
              <form action={deleteTask.bind(null, t.id)} className="mt-4 border-t border-line pt-4">
                <button className="text-sm text-ink-muted hover:text-danger">Eliminar tarea (queda registrada en la auditoría)</button>
              </form>
            </Card>
          </div>
        ) : null}
      </div>
    </>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-ink-muted">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
