import { Suspense } from "react";
import { ActionForm } from "@/components/ui/ActionForm";
import { Card, PageHeader, PageLoading } from "@/components/ui/Card";
import { requireOwner } from "@/lib/auth";
import { getAssignableTeam, getOpenProjectOptions } from "@/lib/data";
import { parseDateInput } from "@/lib/dates";
import { createEvent } from "../actions";
import { EventFields } from "../EventFields";

export const metadata = { title: "Nuevo evento" };

export default function Page({ searchParams }: PageProps<"/app/calendario/nuevo">) {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Nuevo evento" subtitle="Citas, entregas de proveedores, transporte y otros compromisos que no son tareas." back={{ href: "/app/calendario", label: "Calendario" }} />
      <Suspense fallback={<PageLoading />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/app/calendario/nuevo">["searchParams"] }) {
  await requireOwner();
  const sp = await searchParams;
  const day = parseDateInput(typeof sp.dia === "string" ? sp.dia : null);
  const [projects, team] = await Promise.all([getOpenProjectOptions(), getAssignableTeam()]);
  return (
    <Card>
      <ActionForm action={createEvent} submitLabel="Guardar evento">
        <EventFields
          defaultStart={day ? `${day}T09:00` : ""}
          projects={projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))}
          team={team.map((m) => ({ value: m.id, label: m.full_name }))}
        />
      </ActionForm>
    </Card>
  );
}
