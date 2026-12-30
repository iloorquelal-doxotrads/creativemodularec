import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { caseKinds, caseStatuses, caseStatusTone } from "@/config/growth";
import { priorities } from "@/config/domain";
import { ActionForm } from "@/components/ui/ActionForm";
import { buttonClasses } from "@/components/ui/Button";
import { Badge, Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { Select, TextArea } from "@/components/ui/Fields";
import { requireOwner } from "@/lib/auth";
import { formatDate, formatDateTime } from "@/lib/dates";
import { isUuid } from "@/lib/forms";
import { whatsappLink } from "@/lib/phone";
import { getCase } from "@/lib/growth/load";
import { createRepairTask, updateCaseStatus } from "../actions";

export const metadata = { title: "Caso de posventa" };

export default function Page({ params }: PageProps<"/app/posventa/[id]">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<PageLoading />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: { params: PageProps<"/app/posventa/[id]">["params"] }) {
  await requireOwner();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const c = await getCase(id);
  if (!c) notFound();
  const wa = whatsappLink(c.clients?.whatsapp ?? c.clients?.phone);

  return (
    <>
      <PageHeader back={{ href: "/app/posventa", label: "Posventa" }} title={`n.º ${c.number} · ${c.title}`}
        actions={<>
          <Badge tone={caseStatusTone[c.status]}>{caseStatuses.label(c.status)}</Badge>
          {wa ? <a href={wa} target="_blank" rel="noreferrer" className={buttonClasses("secondary")}>WhatsApp cliente</a> : null}
        </>} />
      <div className="space-y-4">
        <Card>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-ink-muted">Tipo</dt><dd className="font-semibold">{caseKinds.label(c.kind)}</dd></div>
            <div><dt className="text-ink-muted">Prioridad</dt><dd className="font-semibold">{priorities.label(c.priority)}</dd></div>
            <div><dt className="text-ink-muted">Proyecto</dt><dd><Link href={`/app/proyectos/${c.project_id}`} className="font-semibold text-brand-blue">{c.projects?.code} · {c.projects?.name}</Link></dd></div>
            <div><dt className="text-ink-muted">Cliente</dt><dd>{c.client_id ? <Link href={`/app/clientes/${c.client_id}`} className="font-semibold text-brand-blue">{c.clients?.full_name}</Link> : "—"}</dd></div>
            <div><dt className="text-ink-muted">Reportado</dt><dd>{formatDate(c.reported_on)}</dd></div>
            {c.resolved_at ? <div><dt className="text-ink-muted">Resuelto</dt><dd>{formatDateTime(c.resolved_at)}</dd></div> : null}
          </dl>
          {c.description ? <p className="mt-4 whitespace-pre-wrap text-sm">{c.description}</p> : null}
        </Card>

        <Card>
          <CardTitle>Arreglo en el taller o en casa del cliente</CardTitle>
          {c.task_id ? (
            <Link href={`/app/tareas/${c.task_id}`} className={buttonClasses("secondary", "w-full py-3")}>Ver la tarea de reparación →</Link>
          ) : (
            <form action={createRepairTask.bind(null, c.id)}>
              <button className={buttonClasses("primary", "w-full py-3 text-base")}>🔧 Crear tarea de reparación</button>
              <p className="mt-2 text-xs text-ink-muted">Se crea una tarea de Posventa en el proyecto. Ahí asignas a quién va y cuándo, y Luisao o Kitim suben fotos del arreglo.</p>
            </form>
          )}
        </Card>

        <Card>
          <CardTitle>Estado</CardTitle>
          <ActionForm action={updateCaseStatus.bind(null, c.id)} submitLabel="Guardar">
            <Select label="Estado" name="status" defaultValue={c.status} options={caseStatuses.list} />
            <TextArea label="Qué se hizo (obligatorio para Resuelto o Cerrado)" name="resolution" rows={3} maxLength={3000} defaultValue={c.resolution ?? ""} />
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
