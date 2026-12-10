import { Suspense } from "react";
import { displayCode } from "@/config/domain";
import { serviceCategories } from "@/config/services";
import { ActionForm } from "@/components/ui/ActionForm";
import { Card, PageHeader, PageLoading } from "@/components/ui/Card";
import { Field, Select } from "@/components/ui/Fields";
import { requireOwner } from "@/lib/auth";
import { getClientOptions } from "@/lib/data";
import { isUuid } from "@/lib/forms";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createQuote } from "../actions";

export const metadata = { title: "Nueva cotización" };

export default function Page({ searchParams }: PageProps<"/app/cotizaciones/nueva">) {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Nueva cotización" back={{ href: "/app/cotizaciones", label: "Cotizaciones" }} />
      <Suspense fallback={<PageLoading />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const param = (v: string | string[] | undefined) => (typeof v === "string" && isUuid(v) ? v : null);

async function Form({ searchParams }: { searchParams: PageProps<"/app/cotizaciones/nueva">["searchParams"] }) {
  await requireOwner();
  const sp = await searchParams;
  const supabase = await createSupabaseServerClient();
  const spaceId = param(sp.diseno);
  const { data: space } = spaceId
    ? await supabase.from("studio_spaces").select("id, name, client_id, lead_id, project_id").eq("id", spaceId).maybeSingle()
    : { data: null };
  const leadId = param(sp.prospecto) ?? space?.lead_id ?? null;
  const { data: lead } = leadId
    ? await supabase.from("leads").select("id, title, client_id, service_category, clients(full_name)").eq("id", leadId).maybeSingle()
    : { data: null };
  const projectId = param(sp.proyecto) ?? space?.project_id ?? null;
  const { data: project } = projectId
    ? await supabase.from("projects").select("id, code, name, client_id, furniture_type").eq("id", projectId).maybeSingle()
    : { data: null };
  const clientId = (lead?.client_id ?? project?.client_id ?? space?.client_id ?? param(sp.cliente)) as string | null;
  const clients = await getClientOptions();
  const { count: modules } = space
    ? await supabase.from("studio_modules").select("id, studio_walls!inner(space_id)", { count: "exact", head: true }).eq("studio_walls.space_id", space.id)
    : { count: 0 };

  const category = (lead?.service_category ?? project?.furniture_type ?? "") as string;
  const categoryOptions = [...new Set([...serviceCategories, ...(category ? [category] : [])])].map((s) => ({ value: s, label: s }));

  return (
    <Card>
      <ActionForm action={createQuote} submitLabel="Crear cotización">
        {lead ? <input type="hidden" name="lead_id" value={lead.id} /> : null}
        {project ? <input type="hidden" name="project_id" value={project.id} /> : null}
        {space ? <input type="hidden" name="studio_space_id" value={space.id} /> : null}
        {lead || project || space ? (
          <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-brand-deep">
            {[lead ? `Prospecto: ${lead.title}` : null, project ? `Proyecto: ${project.code}` : null, space ? `Diseño: ${space.name}` : null].filter(Boolean).join(" · ")}
          </p>
        ) : null}
        {clientId ? (
          <>
            <input type="hidden" name="client_id" value={clientId} />
            <p className="text-sm">Cliente: <strong>{clients.find((c) => c.id === clientId)?.full_name ?? "—"}</strong></p>
          </>
        ) : (
          <Select label="Cliente" name="client_id" required placeholder="— Elegir —"
            hint="Si es un cliente nuevo, primero regístralo en Clientes o Prospectos."
            options={clients.map((c) => ({ value: c.id, label: `${c.full_name} (${displayCode.client(c.number)})` }))} />
        )}
        <Field label="Qué se cotiza" name="title" required maxLength={200} defaultValue={(space?.name ?? lead?.title ?? project?.name ?? "") as string} placeholder="Mueble de TV" hint="Así aparece en la cotización." />
        <Select label="Tipo de servicio" name="category" placeholder="— Elegir —" defaultValue={category} options={categoryOptions}
          hint="Define el margen objetivo que se propone (lo pones en Márgenes y datos)." />
        {space ? (
          <label className="flex items-start gap-2 rounded-lg border border-line p-3 text-sm">
            <input type="checkbox" name="load_costs" defaultChecked={(modules ?? 0) > 0} className="mt-0.5 h-4 w-4 accent-[var(--color-brand-blue)]" />
            <span>
              <strong>Cargar los costos estimados del diseño</strong> ({modules ?? 0} muebles): planchas, canto, herrajes, mano de obra, transporte e instalación.
              <span className="block text-xs text-ink-muted">Son estimados de la lista de piezas: revisa cantidades y pon los costos que falten antes de enviar.</span>
            </span>
          </label>
        ) : null}
      </ActionForm>
    </Card>
  );
}
