import { Suspense } from "react";
import { ActionForm } from "@/components/ui/ActionForm";
import { Card, PageHeader, PageLoading } from "@/components/ui/Card";
import { requireOwner } from "@/lib/auth";
import { createPurchase } from "../actions";
import { ItemsEditor } from "../ItemsEditor";
import { getPurchaseFormData } from "../load";
import { PurchaseHeaderFields } from "../PurchaseHeaderFields";

export const metadata = { title: "Pedir material" };

export default function Page({ searchParams }: PageProps<"/app/compras/nueva">) {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Pedir material" back={{ href: "/app/compras", label: "Compras" }}
        subtitle="Anota lo que hace falta. Después lo puedes mandar al proveedor por WhatsApp." />
      <Suspense fallback={<PageLoading />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/app/compras/nueva">["searchParams"] }) {
  await requireOwner();
  const sp = await searchParams;
  const { suppliers, projects, catalog } = await getPurchaseFormData();
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  return (
    <Card>
      <ActionForm action={createPurchase} submitLabel="Guardar pedido">
        <ItemsEditor catalog={catalog} />
        <PurchaseHeaderFields suppliers={suppliers} projects={projects}
          values={{ supplier_id: str(sp.proveedor) || suppliers.find((s) => /novocentro/i.test(s.name))?.id, project_id: str(sp.proyecto) }} />
        <label className="flex items-center gap-3 rounded-xl border border-line p-3 text-base">
          <input type="checkbox" name="approve" value="1" defaultChecked className="h-5 w-5 accent-[var(--color-brand-blue)]" />
          Ya está aprobado: hay que comprarlo
        </label>
      </ActionForm>
    </Card>
  );
}
