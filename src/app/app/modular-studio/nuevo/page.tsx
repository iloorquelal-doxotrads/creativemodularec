import { Suspense } from "react";
import { ActionForm } from "@/components/ui/ActionForm";
import { Card, PageHeader, PageLoading } from "@/components/ui/Card";
import { Field, FormGrid, Select, TextArea } from "@/components/ui/Fields";
import { requireOwner } from "@/lib/auth";
import { getOpenProjectOptions } from "@/lib/data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { roomTypes, wallSides } from "@/lib/studio/types";
import { createSpace } from "../actions";

export const metadata = { title: "Nuevo diseño" };

export default function Page({ searchParams }: PageProps<"/app/modular-studio/nuevo">) {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Nuevo diseño"
        subtitle="Empieza con las medidas generales. Después podrás afinar cada pared y marcar puertas, ventanas, columnas y tomacorrientes."
        back={{ href: "/app/modular-studio", label: "Modular Studio" }}
      />
      <Suspense fallback={<PageLoading />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type LeadOption = { id: string; title: string; clients: { full_name: string } | null };

async function Form({ searchParams }: { searchParams: PageProps<"/app/modular-studio/nuevo">["searchParams"] }) {
  await requireOwner();
  const sp = await searchParams;
  const supabase = await createSupabaseServerClient();
  const [{ data: leadData }, projects] = await Promise.all([
    supabase.from("leads").select("id, title, clients(full_name)").is("archived_at", null).not("stage", "in", "(ganado,perdido)").order("updated_at", { ascending: false }).limit(300),
    getOpenProjectOptions(),
  ]);
  const leads = (leadData ?? []) as unknown as LeadOption[];
  const lead = typeof sp.prospecto === "string" && leads.some((l) => l.id === sp.prospecto) ? sp.prospecto : "";
  const project = typeof sp.proyecto === "string" && projects.some((p) => p.id === sp.proyecto) ? sp.proyecto : "";

  return (
    <Card>
      <ActionForm action={createSpace} submitLabel="Crear y empezar a diseñar" pendingLabel="Creando…">
        <Field label="Nombre del diseño" name="name" required placeholder="Ej.: Local de ropa, Portoviejo" maxLength={200} />
        <FormGrid>
          <Select label="Tipo de espacio" name="room_type" options={roomTypes} defaultValue="comercial" />
          <Select
            label="Prospecto (cliente que pide el diseño)"
            name="lead_id"
            defaultValue={lead}
            placeholder="— Ninguno —"
            options={leads.map((l) => ({ value: l.id, label: `${l.title}${l.clients ? ` · ${l.clients.full_name}` : ""}` }))}
          />
          <Select
            label="O proyecto ya aprobado"
            name="project_id"
            defaultValue={project}
            placeholder="— Ninguno —"
            options={projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))}
          />
        </FormGrid>

        <fieldset className="rounded-xl border border-line p-4">
          <legend className="px-1 text-sm font-semibold text-brand-deep">Medidas del espacio (en centímetros)</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Ancho" name="width" required inputMode="decimal" placeholder="322,5" hint="De pared izquierda a derecha" />
            <Field label="Profundidad" name="depth" inputMode="decimal" placeholder="338" hint="De la pared del fondo a la entrada" />
            <Field label="Alto (piso a techo)" name="height" required inputMode="decimal" placeholder="257,5" />
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-medium text-ink">¿En qué paredes irán muebles?</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {wallSides.map((s) => (
              <label key={s.value} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 text-base has-[:checked]:border-brand-blue has-[:checked]:bg-blue-50">
                <input type="checkbox" name="sides" value={s.value} defaultChecked={s.value !== "frente"} className="h-5 w-5 accent-[var(--color-brand-blue)]" />
                {s.label}
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-ink-muted">Imagina que estás parado en la entrada mirando hacia adentro.</p>
        </fieldset>

        <TextArea label="Notas del cliente (opcional)" name="notes" placeholder="Qué quiere, colores, estilo, lo que debe respetar…" maxLength={5000} />
      </ActionForm>
    </Card>
  );
}
