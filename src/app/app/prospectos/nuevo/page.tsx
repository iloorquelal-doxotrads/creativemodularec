import { Suspense } from "react";
import { serviceCategories } from "@/config/services";
import { leadSources } from "@/config/domain";
import { ActionForm } from "@/components/ui/ActionForm";
import { Card, PageHeader, PageLoading } from "@/components/ui/Card";
import { Field, FormGrid, Select, TextArea } from "@/components/ui/Fields";
import { requireOwner } from "@/lib/auth";
import { getClientOptions } from "@/lib/data";
import { displayCode } from "@/config/domain";
import { addDays, todayInEcuador } from "@/lib/dates";
import { ClientFields } from "../../clientes/ClientFields";
import { createLead } from "../actions";

export const metadata = { title: "Nuevo prospecto" };

export default function Page({ searchParams }: PageProps<"/app/prospectos/nuevo">) {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Nuevo prospecto" subtitle="Una persona interesada en un trabajo." back={{ href: "/app/prospectos", label: "Prospectos" }} />
      <Suspense fallback={<PageLoading />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/app/prospectos/nuevo">["searchParams"] }) {
  await requireOwner();
  const sp = await searchParams;
  const clients = await getClientOptions();
  const preselected = typeof sp.cliente === "string" && clients.some((c) => c.id === sp.cliente) ? sp.cliente : "";
  const tomorrow = `${addDays(todayInEcuador(), 1)}T09:00`;

  return (
    <Card>
      <ActionForm action={createLead} submitLabel="Guardar prospecto">
        <fieldset className="space-y-4">
          <legend className="font-heading font-bold text-brand-deep">1. Cliente</legend>
          <Select
            label="Cliente existente"
            name="client_id"
            defaultValue={preselected}
            placeholder="— Es un cliente nuevo (llenar abajo) —"
            options={clients.map((c) => ({ value: c.id, label: `${c.full_name} (${displayCode.client(c.number)})` }))}
          />
          {!preselected ? (
            <details className="rounded-lg border border-line p-3" open={!clients.length}>
              <summary className="cursor-pointer text-sm font-semibold text-brand-blue">Datos del cliente nuevo</summary>
              <div className="mt-3 space-y-4">
                <ClientFields compact />
              </div>
            </details>
          ) : null}
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="font-heading font-bold text-brand-deep">2. Qué necesita</legend>
          <FormGrid>
            <Field label="Qué necesita el cliente" name="title" required maxLength={200} placeholder="Cocina modular en L" />
            <Select label="Tipo de servicio" name="service_category" placeholder="— Elegir —" options={serviceCategories.map((s) => ({ value: s, label: s }))} />
            <Select label="¿Cómo nos encontró?" name="lead_source" options={leadSources.list} defaultValue="otro" />
            <Field label="Valor estimado (USD)" name="estimated_value" inputMode="decimal" hint="Opcional. Solo lo ves tú." />
          </FormGrid>
          <TextArea label="Notas" name="lead_notes" maxLength={5000} />
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="font-heading font-bold text-brand-deep">3. Próxima acción</legend>
          <FormGrid>
            <Field label="¿Qué sigue?" name="next_action" required maxLength={300} placeholder="Llamar para agendar medición" />
            <Field label="¿Cuándo?" name="next_action_at" type="datetime-local" required defaultValue={tomorrow} />
          </FormGrid>
        </fieldset>
      </ActionForm>
    </Card>
  );
}
