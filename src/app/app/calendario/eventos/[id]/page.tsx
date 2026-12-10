import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eventKinds } from "@/config/domain";
import { ActionForm } from "@/components/ui/ActionForm";
import { Card, PageHeader, PageLoading } from "@/components/ui/Card";
import { requireStaff } from "@/lib/auth";
import { getAssignableTeam, getOpenProjectOptions, getTeam, nameMap } from "@/lib/data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatRange } from "@/lib/dates";
import { isUuid } from "@/lib/forms";
import { deleteEvent, updateEvent } from "../../actions";
import { EventFields } from "../../EventFields";

export const metadata = { title: "Evento" };

type Event = {
  id: string; title: string; kind: string; project_id: string | null; starts_at: string; ends_at: string; location: string | null;
  notes: string | null; projects: { id: string; code: string; name: string } | null; calendar_event_attendees: { profile_id: string }[];
};

export default function Page({ params }: PageProps<"/app/calendario/eventos/[id]">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<PageLoading />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: { params: PageProps<"/app/calendario/eventos/[id]">["params"] }) {
  const user = await requireStaff();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("calendar_events").select("*, projects(id, code, name), calendar_event_attendees(profile_id)").eq("id", id).maybeSingle();
  if (!data) notFound();
  const e = data as unknown as Event;
  const names = nameMap(await getTeam());
  const attendees = e.calendar_event_attendees.map((a) => a.profile_id);

  return (
    <>
      <PageHeader back={{ href: "/app/calendario", label: "Calendario" }} title={e.title} subtitle={`${eventKinds.label(e.kind)} · ${formatRange(e.starts_at, e.ends_at)}`} />
      <Card>
        <dl className="space-y-2 text-sm">
          <div><dt className="text-xs uppercase text-ink-muted">Personas</dt><dd>{attendees.map((a) => names.get(a)).join(", ") || "—"}</dd></div>
          <div><dt className="text-xs uppercase text-ink-muted">Lugar</dt><dd>{e.location ?? "—"}</dd></div>
          {e.projects ? <div><dt className="text-xs uppercase text-ink-muted">Proyecto</dt><dd><Link className="text-brand-blue hover:underline" href={`/app/proyectos/${e.projects.id}`}>{e.projects.code} · {e.projects.name}</Link></dd></div> : null}
          {e.notes ? <div><dt className="text-xs uppercase text-ink-muted">Notas</dt><dd className="whitespace-pre-line">{e.notes}</dd></div> : null}
        </dl>
      </Card>
      {user.isOwner ? <OwnerEdit e={e} attendees={attendees} /> : null}
    </>
  );
}

async function OwnerEdit({ e, attendees }: { e: Event; attendees: string[] }) {
  const [projects, team] = await Promise.all([getOpenProjectOptions(), getAssignableTeam()]);
  return (
    <Card className="mt-4">
      <details>
        <summary className="cursor-pointer font-heading font-bold text-brand-deep">Editar evento</summary>
        <div className="mt-4">
          <ActionForm action={updateEvent.bind(null, e.id)} submitLabel="Guardar cambios">
            <EventFields
              v={e}
              attendees={attendees}
              projects={projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))}
              team={team.map((m) => ({ value: m.id, label: m.full_name }))}
            />
          </ActionForm>
        </div>
      </details>
      <form action={deleteEvent.bind(null, e.id)} className="mt-4 border-t border-line pt-4">
        <button className="text-sm text-ink-muted hover:text-danger">Eliminar evento</button>
      </form>
    </Card>
  );
}
