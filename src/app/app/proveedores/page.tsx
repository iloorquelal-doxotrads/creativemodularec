import { Suspense } from "react";
import Link from "next/link";
import { supplierKinds } from "@/config/operations";
import { ActionForm } from "@/components/ui/ActionForm";
import { Card, PageHeader, PageLoading } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireOwner } from "@/lib/auth";
import { getSuppliers } from "@/lib/operations/load";
import { whatsappLink } from "@/lib/phone";
import { createSupplier } from "./actions";
import { SupplierFields } from "./SupplierFields";

export const metadata = { title: "Proveedores" };

export default function Page() {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Proveedores" subtitle="Dónde compran materiales, servicios externos y transporte." />
      <Suspense fallback={<PageLoading />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  await requireOwner();
  const suppliers = await getSuppliers();
  return (
    <div className="space-y-4">
      <Card>
        <details open={!suppliers.length}>
          <summary className="cursor-pointer font-heading font-bold text-brand-deep">+ Agregar proveedor</summary>
          <div className="mt-4">
            <ActionForm action={createSupplier} submitLabel="Guardar proveedor">
              <SupplierFields />
            </ActionForm>
          </div>
        </details>
      </Card>
      {!suppliers.length ? (
        <EmptyState title="Aún no hay proveedores" body="Agrega a quién le compran." />
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {suppliers.map((s) => {
              const wa = whatsappLink(s.whatsapp ?? s.phone);
              return (
                <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                  <Link href={`/app/proveedores/${s.id}`} className="min-w-0">
                    <span className="block font-semibold text-brand-deep">{s.name}</span>
                    <span className="text-xs text-ink-muted">{[supplierKinds.label(s.kind), s.city, s.contact_name].filter(Boolean).join(" · ")}</span>
                  </Link>
                  {wa ? <a href={wa} target="_blank" rel="noreferrer" className="shrink-0 rounded-full border border-emerald-300 px-3 py-1.5 text-sm font-semibold text-success">WhatsApp</a> : null}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
