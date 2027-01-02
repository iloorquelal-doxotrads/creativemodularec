import { Suspense } from "react";
import Link from "next/link";
import { caseKinds, caseStatuses, caseStatusTone, followupKinds, reviewRequestText } from "@/config/growth";
import { priorities } from "@/config/domain";
import { ActionForm } from "@/components/ui/ActionForm";
import { Badge, Card, CardTitle, PageHeader, PageLoading, Stat } from "@/components/ui/Card";
import { Field, FormGrid, Select, TextArea } from "@/components/ui/Fields";
import { requireOwner } from "@/lib/auth";
import { addDays, formatDate, todayInEcuador } from "@/lib/dates";
import { whatsappLink } from "@/lib/phone";
import { getCases, getOpenFollowups, getProjectPicks } from "@/lib/growth/load";
import { completeFollowup, createCase } from "./actions";

export const metadata = { title: "Posventa" };

export default function Page() {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Posventa" subtitle="Clientes después de entregar: llamadas de seguimiento, reseñas, garantías, reclamos y mantenimiento." />
      <Suspense fallback={<PageLoading />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await requireOwner();
  const today = todayInEcuador();
  const [cases, followups, projects] = await Promise.all([getCases(), getOpenFollowups(addDays(today, 14)), getProjectPicks()]);
  const open = cases.filter((c) => c.status === "abierto" || c.status === "en_proceso");
  const closed = cases.filter((c) => !open.includes(c));
  const late = followups.filter((f) => f.due_on < today).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Casos abiertos" value={open.length} tone={open.length ? "amber" : "neutral"} />
        <Stat label="Seguimientos atrasados" value={late} tone={late ? "red" : "neutral"} />
        <Stat label="Próximos 14 días" value={followups.length - late} />
      </div>

      <Card>
        <CardTitle>Seguimiento a clientes</CardTitle>
        <p className="mb-3 text-sm text-ink-muted">Se crean solos cuando un proyecto pasa a “Entregado”: llamar a los 7 días, pedir reseña y fotos a los 15 días y revisión de mantenimiento a los 6 meses.</p>
        {followups.length ? (
          <ul className="divide-y divide-line">
            {followups.map((f) => {
              const client = f.projects?.clients;
              const wa = whatsappLink(client?.whatsapp ?? client?.phone, f.kind === "resena" ? reviewRequestText : undefined);
              return (
                <li key={f.id} className="space-y-2 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-brand-deep">{f.title}</p>
                      <p className="text-xs text-ink-muted">
                        <Link href={`/app/proyectos/${f.project_id}`} className="hover:underline">{f.projects?.code} · {f.projects?.name}</Link>
                        {client ? ` · ${client.full_name}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={f.due_on < today ? "red" : f.due_on === today ? "amber" : "neutral"}>
                        {f.due_on < today ? "Atrasado" : f.due_on === today ? "Hoy" : formatDate(f.due_on)}
                      </Badge>
                      <Badge>{followupKinds.label(f.kind)}</Badge>
                      {wa ? <a href={wa} target="_blank" rel="noreferrer" className="rounded-full border border-emerald-300 px-3 py-1 text-sm font-semibold text-success">{f.kind === "resena" ? "Pedir por WhatsApp" : "WhatsApp"}</a> : null}
                    </div>
                  </div>
                  <ActionForm action={completeFollowup.bind(null, f.id)} submitLabel="✓ Hecho" variant="secondary" fullWidthSubmit={false}>
                    <input name="result" maxLength={2000} placeholder="¿Qué dijo el cliente? (opcional)" className="block w-full rounded-lg border border-line px-3 py-2 text-sm" />
                  </ActionForm>
                </li>
              );
            })}
          </ul>
        ) : <p className="text-sm text-ink-muted">Nada pendiente en las próximas dos semanas.</p>}
      </Card>

      <Card>
        <details open={!cases.length}>
          <summary className="cursor-pointer font-heading font-bold text-brand-deep">+ Registrar garantía, reclamo o arreglo</summary>
          <div className="mt-4">
            <ActionForm action={createCase} submitLabel="Guardar caso">
              <Select label="Proyecto" name="project_id" required placeholder="— Elegir —"
                options={projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}${p.client ? ` (${p.client})` : ""}` }))} />
              <FormGrid>
                <Select label="Tipo" name="kind" defaultValue="reclamo" options={caseKinds.list} />
                <Select label="Prioridad" name="priority" defaultValue="media" options={priorities.list} />
              </FormGrid>
              <Field label="¿Qué pasó?" name="title" required maxLength={200} placeholder="La puerta del closet quedó descuadrada" />
              <TextArea label="Detalles" name="description" rows={3} maxLength={5000} placeholder="Qué dijo el cliente, desde cuándo pasa, fotos que mandó…" />
            </ActionForm>
          </div>
        </details>
      </Card>

      <Card>
        <CardTitle>Casos abiertos ({open.length})</CardTitle>
        <CaseList rows={open} empty="No hay casos abiertos. 🎉" />
      </Card>
      {closed.length ? (
        <Card>
          <details>
            <summary className="cursor-pointer font-heading font-bold text-brand-deep">Casos resueltos ({closed.length})</summary>
            <div className="mt-3"><CaseList rows={closed} empty="" /></div>
          </details>
        </Card>
      ) : null}
    </div>
  );
}

function CaseList({ rows, empty }: { rows: Awaited<ReturnType<typeof getCases>>; empty: string }) {
  if (!rows.length) return <p className="text-sm text-ink-muted">{empty}</p>;
  return (
    <ul className="divide-y divide-line">
      {rows.map((c) => (
        <li key={c.id}>
          <Link href={`/app/posventa/${c.id}`} className="flex items-center justify-between gap-3 py-3 hover:bg-blue-50/50">
            <span className="min-w-0">
              <span className="block font-semibold text-brand-deep">n.º {c.number} · {c.title}</span>
              <span className="text-xs text-ink-muted">{[caseKinds.label(c.kind), c.projects?.code, c.clients?.full_name, formatDate(c.reported_on)].filter(Boolean).join(" · ")}</span>
            </span>
            <Badge tone={caseStatusTone[c.status]}>{caseStatuses.label(c.status)}</Badge>
          </Link>
        </li>
      ))}
    </ul>
  );
}
