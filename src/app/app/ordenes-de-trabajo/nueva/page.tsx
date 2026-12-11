import { Suspense } from "react";
import { workOrderSteps } from "@/config/operations";
import { ActionForm } from "@/components/ui/ActionForm";
import { Card, PageHeader, PageLoading } from "@/components/ui/Card";
import { CheckboxGroup, Select } from "@/components/ui/Fields";
import { requireOwner } from "@/lib/auth";
import { getAssignableTeam, getOpenProjectOptions } from "@/lib/data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createWorkOrder } from "../actions";
import { SpecsFields } from "../SpecsFields";

export const metadata = { title: "Nueva orden de trabajo" };

export default function Page({ searchParams }: PageProps<"/app/ordenes-de-trabajo/nueva">) {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Nueva orden de trabajo" back={{ href: "/app/ordenes-de-trabajo", label: "Órdenes de trabajo" }}
        subtitle="La hoja para el taller: qué se fabrica, con qué y quién hace cada paso. No lleva precios." />
      <Suspense fallback={<PageLoading />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/app/ordenes-de-trabajo/nueva">["searchParams"] }) {
  await requireOwner();
  const sp = await searchParams;
  const projectId = typeof sp.proyecto === "string" ? sp.proyecto : "";
  const supabase = await createSupabaseServerClient();
  const [projects, team, { data: spaces }, { data: project }] = await Promise.all([
    getOpenProjectOptions(),
    getAssignableTeam(),
    supabase.from("studio_spaces").select("id, number, name, project_id").is("archived_at", null).order("number", { ascending: false }).limit(200),
    projectId ? supabase.from("projects").select("name, planned_delivery").eq("id", projectId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const designs = (spaces ?? [])
    .sort((a, b) => Number(b.project_id === projectId) - Number(a.project_id === projectId))
    .map((s) => ({ id: s.id as string, label: `N.º ${s.number} · ${s.name}` }));
  const people = team.map((m) => ({ value: m.id, label: m.full_name }));

  return (
    <Card>
      <ActionForm action={createWorkOrder} submitLabel="Crear orden de trabajo">
        <Select label="Proyecto" name="project_id" required placeholder="— Elegir —" defaultValue={projectId}
          options={projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))} />
        <SpecsFields designs={designs} v={{ title: (project?.name as string | undefined) ?? "", due_date: (project?.planned_delivery as string | null) ?? null,
          studio_space_id: (spaces ?? []).find((s) => s.project_id === projectId)?.id as string | undefined }} />
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium text-ink">Pasos (cada uno será una tarea, en este orden)</legend>
          {workOrderSteps.map((s) => (
            <div key={s.kind} className="rounded-xl border border-line p-3 has-[input[name^=step_]:checked]:border-brand-blue has-[input[name^=step_]:checked]:bg-blue-50/40">
              <label className="flex items-center gap-3 text-base font-semibold">
                <input type="checkbox" name={`step_${s.kind}`} value="1" defaultChecked={s.default} className="h-5 w-5 accent-[var(--color-brand-blue)]" />
                <input name={`title_${s.kind}`} defaultValue={s.title} maxLength={120} aria-label="Nombre del paso"
                  className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-1 py-1 hover:border-line focus:border-brand-blue focus:outline-none" />
              </label>
              <div className="mt-2 grid gap-3 pl-8 sm:grid-cols-[1fr_auto]">
                <CheckboxGroup label="Quién" name={`people_${s.kind}`} options={people} />
                <label className="block text-sm font-medium">Fecha
                  <input type="date" name={`date_${s.kind}`} className="mt-1 block rounded-[var(--radius-control)] border border-line bg-white px-3 py-2 text-base sm:text-sm" />
                </label>
              </div>
            </div>
          ))}
        </fieldset>
      </ActionForm>
    </Card>
  );
}
