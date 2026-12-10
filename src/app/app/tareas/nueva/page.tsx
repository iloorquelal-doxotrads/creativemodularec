import { Suspense } from "react";
import { ActionForm } from "@/components/ui/ActionForm";
import { Card, PageHeader, PageLoading } from "@/components/ui/Card";
import { requireOwner } from "@/lib/auth";
import { createTask } from "../actions";
import { TaskFields } from "../TaskFields";
import { taskFormOptions } from "../options";

export const metadata = { title: "Nueva tarea" };

export default function Page({ searchParams }: PageProps<"/app/tareas/nueva">) {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Nueva tarea" back={{ href: "/app/tareas", label: "Tareas" }} />
      <Suspense fallback={<PageLoading />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/app/tareas/nueva">["searchParams"] }) {
  await requireOwner();
  const sp = await searchParams;
  const opts = await taskFormOptions();
  const project = typeof sp.proyecto === "string" && opts.projects.some((p) => p.value === sp.proyecto) ? sp.proyecto : null;
  return (
    <Card>
      <ActionForm action={createTask} submitLabel="Crear tarea">
        <TaskFields v={{ project_id: project }} {...opts} />
      </ActionForm>
    </Card>
  );
}
