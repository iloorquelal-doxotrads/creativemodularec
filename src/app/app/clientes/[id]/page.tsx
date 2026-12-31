import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { clientCategories, displayCode, leadSources, leadStages, projectStatuses } from "@/config/domain";
import { ActionForm } from "@/components/ui/ActionForm";
import { ButtonLink, buttonClasses } from "@/components/ui/Button";
import { Badge, Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { leadStageTone, projectStatusTone } from "@/components/ui/tones";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime } from "@/lib/dates";
import { isUuid } from "@/lib/forms";
import { whatsappLink } from "@/lib/phone";
import { getVisits } from "../../visitas/load";
import { VisitList } from "../../visitas/VisitList";
import { setClientArchived, updateClient } from "../actions";
import { ClientFields } from "../ClientFields";

export const metadata = { title: "Cliente" };

export default function Page({ params }: PageProps<"/app/clientes/[id]">) {
  return (
    <div className="mx-auto max-w-5xl">
      <Suspense fallback={<PageLoading />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

type Client = {
  id: string; number: number; full_name: string; phone: string | null; whatsapp: string | null; email: string | null;
  city: string | null; address: string | null; category: string; source: string; notes: string | null;
  created_at: string; archived_at: string | null;
};

async function Content({ params }: { params: PageProps<"/app/clientes/[id]">["params"] }) {
  const user = await requireStaff();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createSupabaseServerClient();

  const { data } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const c = data as Client;

  const [{ data: projects }, { data: leads }] = await Promise.all([
    supabase.from("projects").select("id, code, name, status, planned_delivery").eq("client_id", id).order("created_at", { ascending: false }),
    user.isOwner
      ? supabase.from("leads").select("id, number, title, stage, next_action, next_action_at").eq("client_id", id).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);
  const visits = user.isOwner ? await getVisits({ leadIds: (leads ?? []).map((l) => l.id as string) }) : [];
  const wa = whatsappLink(c.whatsapp ?? c.phone);

  return (
    <>
      <PageHeader
        back={{ href: user.isOwner ? "/app/clientes" : "/app/proyectos", label: user.isOwner ? "Clientes" : "Proyectos" }}
        title={c.full_name}
        subtitle={`${displayCode.client(c.number)} · ${clientCategories.label(c.category)} · Registrado ${formatDate(c.created_at)}`}
        actions={
          <>
            {wa ? <a href={wa} target="_blank" rel="noreferrer" className={buttonClasses("secondary")}>WhatsApp</a> : null}
            {user.isOwner ? <ButtonLink href={`/app/prospectos/nuevo?cliente=${c.id}`} variant="secondary">+ Prospecto</ButtonLink> : null}
            {user.isOwner ? <ButtonLink href={`/app/proyectos/nuevo?cliente=${c.id}`}>+ Proyecto</ButtonLink> : null}
          </>
        }
      />
      {c.archived_at ? <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-warning">Cliente archivado el {formatDate(c.archived_at)}.</p> : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardTitle>Contacto</CardTitle>
          <dl className="space-y-2 text-sm">
            <Info label="WhatsApp" value={c.whatsapp} />
            <Info label="Teléfono" value={c.phone} />
            <Info label="Correo" value={c.email} />
            <Info label="Ciudad" value={c.city} />
            <Info label="Dirección" value={c.address} />
            <Info label="Origen" value={leadSources.label(c.source)} />
            {c.notes ? <Info label="Notas" value={c.notes} /> : null}
          </dl>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardTitle>Proyectos</CardTitle>
            {projects?.length ? (
              <ul className="divide-y divide-line">
                {projects.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <Link href={`/app/proyectos/${p.id}`} className="font-medium text-brand-blue hover:underline">{p.code} · {p.name}</Link>
                    <span className="flex items-center gap-2 text-xs text-ink-muted">
                      Entrega: {formatDate(p.planned_delivery)}
                      <Badge tone={projectStatusTone(p.status)}>{projectStatuses.label(p.status)}</Badge>
                    </span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-ink-muted">Sin proyectos todavía.</p>}
          </Card>

          {user.isOwner ? (
            <Card>
              <CardTitle>Prospectos</CardTitle>
              {leads?.length ? (
                <ul className="divide-y divide-line">
                  {leads.map((l) => (
                    <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <Link href={`/app/prospectos/${l.id}`} className="font-medium text-brand-blue hover:underline">{displayCode.lead(l.number)} · {l.title}</Link>
                      <span className="flex items-center gap-2 text-xs text-ink-muted">
                        {l.next_action_at ? `Próxima: ${formatDateTime(l.next_action_at)}` : null}
                        <Badge tone={leadStageTone(l.stage)}>{leadStages.label(l.stage)}</Badge>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-ink-muted">Sin prospectos.</p>}
            </Card>
          ) : null}

          {visits.length ? <Card><CardTitle>Visitas, medidas y fotos</CardTitle><VisitList visits={visits} /></Card> : null}

          {user.isOwner ? (
            <Card>
              <details>
                <summary className="cursor-pointer font-heading font-bold text-brand-deep">Editar datos del cliente</summary>
                <div className="mt-4">
                  <ActionForm action={updateClient.bind(null, c.id)} submitLabel="Guardar cambios">
                    <ClientFields v={c} />
                  </ActionForm>
                </div>
              </details>
              <form action={setClientArchived.bind(null, c.id, !c.archived_at)} className="mt-4 border-t border-line pt-4">
                <button className="text-sm text-ink-muted hover:text-danger">
                  {c.archived_at ? "Reactivar cliente" : "Archivar cliente (no se borra: se oculta de la lista)"}
                </button>
              </form>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}

function Info({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-ink-muted">{label}</dt>
      <dd className="whitespace-pre-line text-ink">{value || "—"}</dd>
    </div>
  );
}
