import { Suspense } from "react";
import { ActionForm } from "@/components/ui/ActionForm";
import { Card, PageHeader, PageLoading } from "@/components/ui/Card";
import { requireOwner } from "@/lib/auth";
import { createClient } from "../actions";
import { ClientFields } from "../ClientFields";

export const metadata = { title: "Nuevo cliente" };

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Nuevo cliente" back={{ href: "/app/clientes", label: "Clientes" }} />
      <Suspense fallback={<PageLoading />}>
        <Form />
      </Suspense>
    </div>
  );
}

async function Form() {
  await requireOwner();
  return (
    <Card>
      <ActionForm action={createClient} submitLabel="Guardar cliente">
        <ClientFields />
      </ActionForm>
    </Card>
  );
}
