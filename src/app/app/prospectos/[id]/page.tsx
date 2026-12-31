import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { serviceCategories } from "@/config/services";
import { displayCode, leadActivityKinds, leadSources, leadStages } from "@/config/domain";
import { ActionForm } from "@/components/ui/ActionForm";
import { buttonClasses } from "@/components/ui/Button";
import { Badge, Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { Field, FormGrid, Select, TextArea } from "@/components/ui/Fields";
import { leadStageTone, quoteStatusTone } from "@/components/ui/tones";
import { quoteStatuses } from "@/config/quotes";
import { requireOwner } from "@/lib/auth";
import { getTeam, nameMap } from "@/lib/data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime, toDateTimeInput, nowMs } from "@/lib/dates";
import { isUuid } from "@/lib/forms";
import { whatsappLink } from "@/lib/phone";
import { startVisit } from "../../visitas/actions";
import { getVisits } from "../../visitas/load";
import { VisitList } from "../../visitas/VisitList";
import { addLeadActivity, convertLead, updateLeadDetails, updateLeadStage } from "../actions";

export const metadata = { title: "Prospecto" };

type Lead = {
  id: string; number: number; title: string; stage: string; source: string; service_category: string | null;
  estimated_value: number | null; next_action: string | null; next_action_at: string | null; lost_reason: string | null;
  notes: string | null; closed_at: string | null; created_at: string;
  clients: { id: string; full_name: string; whatsapp: string | null; phone: string | null; city: string | null } | null;
};

export default function Page({ params }: PageProps<"/app/prospectos/[id]">) {
  return (
    <div className="mx-auto max-w-5xl">
      <Suspense fallback={<PageLoading />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: { params: PageProps<"/app/prospectos/[id]">["params"] }) {
  await requireOwner();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("leads")
    .select("*, clients(id, full_name, whatsapp, phone, city)")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const l = data as unknown as Lead;

  const [{ data: activities }, { data: project }, team, { data: quotes }, visits] = await Promise.all([
    supabase.from("lead_activities").select("id, kind, body, occurred_at, created_by").eq("lead_id", id).order("occurred_at", { ascending: false }),
    supabase.from("projects").select("id, code, name").eq("lead_id", id).maybeSingle(),
    getTeam(),
    supabase.from("quotations").select("id, number, title, status").eq("lead_id", id).order("number", { ascending: false }),
    getVisits({ leadIds: [id] }),
  ]);
  const names = nameMap(team);
  const wa = whatsappLink(l.clients?.whatsapp ?? l.clients?.phone);
  const late = l.next_action_at && Date.parse(l.next_action_at) < nowMs() && !l.closed_at;

  return (
    <>
      <PageHeader
        back={{ href: "/app/prospectos", label: "Prospectos" }}
        title={l.title}
        subtitle={<>
          {displayCode.lead(l.number)} · <Link className="text-brand-blue hover:underline" href={`/app/clientes/${l.clients?.id}`}>{l.clients?.full_name}</Link>
          {" "}· Registrado {formatDate(l.created_at)}
        </>}
        actions={<>
          <Badge tone={leadStageTone(l.stage)}>{leadStages.label(l.stage)}</Badge>
          {wa ? <a href={wa} target="_blank" rel="noreferrer" className={buttonClasses("secondary")}>WhatsApp</a> : null}
          <Link href={`/app/modular-studio/nuevo?prospecto=${l.id}`} className={buttonClasses("primary")}>Diseñar en Modular Studio</Link>
        </>}
      />

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          <Card>
            <CardTitle>Seguimiento</CardTitle>
            {!l.closed_at ? (
              <p className={`mb-4 rounded-lg px-3 py-2 text-sm ${late ? "bg-red-50 text-danger" : "bg-blue-50 text-brand-deep"}`}>
                <strong>Próxima acción{late ? " (vencida)" : ""}:</strong> {l.next_action} · {formatDateTime(l.next_action_at)}
              </p>
            ) : (
              <p className="mb-4 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                Cerrado el {formatDate(l.closed_at)}{l.lost_reason ? ` · Motivo: ${l.lost_reason}` : ""}
              </p>
            )}
            <ActionForm action={updateLeadStage.bind(null, l.id)} submitLabel="Actualizar seguimiento">
              <FormGrid>
                <Select label="Etapa" name="stage" options={leadStages.list} defaultValue={l.stage} />
                <Field label="Próxima acción" name="next_action" defaultValue={l.next_action ?? ""} maxLength={300} hint="Obligatoria si sigue activo." />
                <Field label="Fecha de la próxima acción" name="next_action_at" type="datetime-local" defaultValue={toDateTimeInput(l.next_action_at)} />
                <Field label="Motivo (solo si se perdió)" name="lost_reason" defaultValue={l.lost_reason ?? ""} maxLength={1000} />
              </FormGrid>
            </ActionForm>
          </Card>

          <Card>
            <CardTitle>Historial de contacto</CardTitle>
            <ActionForm action={addLeadActivity.bind(null, l.id)} submitLabel="Agregar al historial" variant="secondary" resetOnSuccess>
              <FormGrid>
                <Select label="Tipo" name="kind" options={leadActivityKinds.list.filter((k) => k.value !== "etapa" && k.value !== "sistema")} defaultValue="nota" />
                <Field label="Fecha" name="occurred_at" type="datetime-local" hint="Vacío = ahora" />
              </FormGrid>
              <TextArea label="Detalle" name="body" required maxLength={5000} placeholder="Qué se habló, qué pidió, medidas, etc." />
            </ActionForm>
            <ol className="mt-5 space-y-3 border-l-2 border-blue-100 pl-4">
              {(activities ?? []).map((a) => (
                <li key={a.id} className="text-sm">
                  <p className="text-xs text-ink-muted">
                    {formatDateTime(a.occurred_at)} · {leadActivityKinds.label(a.kind)}{a.created_by ? ` · ${names.get(a.created_by) ?? ""}` : ""}
                  </p>
                  <p className="whitespace-pre-line">{a.body}</p>
                </li>
              ))}
              {!activities?.length ? <li className="text-sm text-ink-muted">Sin registros todavía.</li> : null}
            </ol>
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardTitle>Visitas</CardTitle>
            {visits.length ? <div className="mb-3"><VisitList visits={visits} /></div> : null}
            {!l.closed_at && !visits.some((v) => v.status === "abierta") ? (
              <ActionForm action={startVisit} submitLabel="📐 Empezar visita" pendingLabel="Abriendo…" variant="secondary">
                <input type="hidden" name="lead_id" value={l.id} />
              </ActionForm>
            ) : null}
          </Card>
          <Card>
            <CardTitle action={<Link href={`/app/cotizaciones/nueva?prospecto=${l.id}`} className="text-sm font-semibold text-brand-blue hover:underline">+ Nueva</Link>}>Cotizaciones</CardTitle>
            {quotes?.length ? (
              <ul className="space-y-2 text-sm">
                {quotes.map((x) => (
                  <li key={x.id} className="flex items-center justify-between gap-2">
                    <Link href={`/app/cotizaciones/${x.id}`} className="text-brand-blue hover:underline">N.º {x.number} · {x.title}</Link>
                    <Badge tone={quoteStatusTone(x.status)}>{quoteStatuses.label(x.status)}</Badge>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-ink-muted">Sin cotizaciones todavía.</p>}
          </Card>
          <Card>
            <CardTitle>Proyecto</CardTitle>
            {project ? (
              <p className="text-sm">
                Este prospecto ya es el proyecto{" "}
                <Link href={`/app/proyectos/${project.id}`} className="font-semibold text-brand-blue hover:underline">{project.code} · {project.name}</Link>.
              </p>
            ) : l.stage === "perdido" ? (
              <p className="text-sm text-ink-muted">Prospecto perdido. Si vuelve, cambia la etapa para retomarlo.</p>
            ) : (
              <ActionForm action={convertLead.bind(null, l.id)} submitLabel="Convertir en proyecto">
                <p className="text-sm text-ink-muted">Cuando el cliente acepte, crea el proyecto. El prospecto pasa a “Ganado”.</p>
                <Field label="Nombre del proyecto" name="name" defaultValue={l.title} required maxLength={200} />
                <Field label="Entrega planificada (interna)" name="planned_delivery" type="date" hint="No se le promete al cliente hasta que tú la confirmes en el proyecto." />
              </ActionForm>
            )}
          </Card>

          <Card>
            <details>
              <summary className="cursor-pointer font-heading font-bold text-brand-deep">Datos del prospecto</summary>
              <div className="mt-4">
                <ActionForm action={updateLeadDetails.bind(null, l.id)} submitLabel="Guardar cambios">
                  <Field label="Qué necesita" name="title" defaultValue={l.title} required maxLength={200} />
                  <Select label="Tipo de servicio" name="service_category" placeholder="— Elegir —" defaultValue={l.service_category ?? ""} options={serviceCategories.map((s) => ({ value: s, label: s }))} />
                  <Select label="¿Cómo nos encontró?" name="lead_source" options={leadSources.list} defaultValue={l.source} />
                  <Field label="Valor estimado (USD)" name="estimated_value" inputMode="decimal" defaultValue={l.estimated_value ?? ""} />
                  <TextArea label="Notas" name="lead_notes" defaultValue={l.notes ?? ""} maxLength={5000} />
                </ActionForm>
              </div>
            </details>
          </Card>
        </div>
      </div>
    </>
  );
}
