import { Suspense } from "react";
import { ActionForm } from "@/components/ui/ActionForm";
import { Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { Field, Select } from "@/components/ui/Fields";
import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { startVisit } from "../actions";

export const metadata = { title: "Empezar visita" };

export default function Page() {
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="¿A quién visitas?" back={{ href: "/app/visitas", label: "Visitas" }} />
      <Suspense fallback={<PageLoading />}><Content /></Suspense>
    </div>
  );
}

async function Content() {
  await requireOwner();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("leads").select("id, title, clients(full_name)").is("archived_at", null)
    .not("stage", "in", "(ganado,perdido)").order("next_action_at").limit(300);
  const leads = (data ?? []) as unknown as { id: string; title: string; clients: { full_name: string } | null }[];
  return (
    <div className="space-y-4">
      {leads.length ? (
        <Card>
          <CardTitle>Ya está en prospectos</CardTitle>
          <ActionForm action={startVisit} submitLabel="Empezar visita" pendingLabel="Abriendo…">
            <Select label="Cliente" name="lead_id" required defaultValue="" placeholder="— Elegir —"
              options={leads.map((l) => ({ value: l.id, label: `${l.clients?.full_name ?? "Cliente"} · ${l.title}` }))} />
          </ActionForm>
        </Card>
      ) : null}
      <Card>
        <CardTitle>Es un cliente nuevo</CardTitle>
        <ActionForm action={startVisit} submitLabel="Guardar cliente y empezar" pendingLabel="Abriendo…">
          <Field label="Nombre" name="full_name" required maxLength={200} autoComplete="off" />
          <Field label="WhatsApp" name="whatsapp" required inputMode="tel" placeholder="099 123 4567" maxLength={40} autoComplete="off" />
          <Field label="¿Qué quiere hacer?" name="title" required maxLength={200} placeholder="Ej.: cocina en L" />
          <Field label="Dirección (opcional)" name="address" maxLength={300} autoComplete="off" />
          <label className="flex min-h-11 items-center gap-2 text-sm text-ink-muted">
            <input type="checkbox" name="confirm_duplicate" className="h-5 w-5" /> Es otra persona aunque el número ya exista
          </label>
        </ActionForm>
      </Card>
    </div>
  );
}
