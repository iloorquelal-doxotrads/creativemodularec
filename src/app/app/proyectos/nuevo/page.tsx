import { Suspense } from "react";
import Link from "next/link";
import { displayCode, projectStatuses } from "@/config/domain";
import { ActionForm } from "@/components/ui/ActionForm";
import { Card, PageHeader, PageLoading } from "@/components/ui/Card";
import { Select } from "@/components/ui/Fields";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireOwner } from "@/lib/auth";
import { getAssignableTeam, getClientOptions } from "@/lib/data";
import { createProject } from "../actions";
import { ProjectFields } from "../ProjectFields";

export const metadata = { title: "Nuevo proyecto" };

export default function Page({ searchParams }: PageProps<"/app/proyectos/nuevo">) {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Nuevo proyecto" subtitle="El código CM-AAAA-NNNN se asigna solo al guardar." back={{ href: "/app/proyectos", label: "Proyectos" }} />
      <Suspense fallback={<PageLoading />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/app/proyectos/nuevo">["searchParams"] }) {
  await requireOwner();
  const sp = await searchParams;
  const [clients, team] = await Promise.all([getClientOptions(), getAssignableTeam()]);
  if (!clients.length) {
    return (
      <EmptyState title="Primero registra el cliente" body="Todo proyecto pertenece a un cliente. Crea el cliente y vuelve aquí." />
    );
  }
  const preselected = typeof sp.cliente === "string" && clients.some((c) => c.id === sp.cliente) ? sp.cliente : "";
  return (
    <Card>
      <ActionForm action={createProject} submitLabel="Crear proyecto">
        <Select
          label="Cliente"
          name="client_id"
          required
          defaultValue={preselected}
          placeholder="— Elegir cliente —"
          options={clients.map((c) => ({ value: c.id, label: `${c.full_name} (${displayCode.client(c.number)})` }))}
          hint={<>¿No está? <Link className="text-brand-blue hover:underline" href="/app/clientes/nuevo">Crear cliente</Link></>}
        />
        <Select label="Estado inicial" name="status" options={projectStatuses.list.filter((s) => s.value !== "cerrado" && s.value !== "cancelado")} defaultValue="diseno" />
        <ProjectFields team={team.filter((m) => m.role !== "owner").map((m) => ({ value: m.id, label: m.full_name }))} />
      </ActionForm>
    </Card>
  );
}
