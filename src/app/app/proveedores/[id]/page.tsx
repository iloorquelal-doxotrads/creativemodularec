import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { purchaseStatuses, purchaseStatusTone, supplierKinds } from "@/config/operations";
import { ActionForm } from "@/components/ui/ActionForm";
import { buttonClasses, ButtonLink } from "@/components/ui/Button";
import { Badge, Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { requireOwner } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { isUuid } from "@/lib/forms";
import { getPurchases, getSuppliers } from "@/lib/operations/load";
import { whatsappLink } from "@/lib/phone";
import { formatMoney } from "@/lib/quotes/calc";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { setSupplierArchived, updateSupplier } from "../actions";
import { SupplierFields } from "../SupplierFields";

export const metadata = { title: "Proveedor" };

export default function Page({ params }: PageProps<"/app/proveedores/[id]">) {
  return (
    <div className="mx-auto max-w-4xl">
      <Suspense fallback={<PageLoading />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: { params: PageProps<"/app/proveedores/[id]">["params"] }) {
  await requireOwner();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const s = (await getSuppliers({ includeArchived: true })).find((x) => x.id === id);
  if (!s) notFound();
  const supabase = await createSupabaseServerClient();
  const [purchases, { data: materials }] = await Promise.all([
    getPurchases({ supplierId: id, limit: 50 }),
    supabase.from("materials").select("id, name").eq("supplier_id", id).is("archived_at", null).order("name"),
  ]);
  const wa = whatsappLink(s.whatsapp ?? s.phone);

  return (
    <>
      <PageHeader
        back={{ href: "/app/proveedores", label: "Proveedores" }}
        title={s.name}
        subtitle={[supplierKinds.label(s.kind), s.city].filter(Boolean).join(" · ")}
        actions={<>
          {s.archived_at ? <Badge>Archivado</Badge> : null}
          {wa ? <a href={wa} target="_blank" rel="noreferrer" className={buttonClasses("secondary")}>WhatsApp</a> : null}
          <ButtonLink href={`/app/compras/nueva?proveedor=${s.id}`}>Pedir material</ButtonLink>
        </>}
      />
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          <Card>
            <CardTitle>Compras ({purchases.length})</CardTitle>
            {purchases.length ? (
              <ul className="divide-y divide-line">
                {purchases.map((p) => (
                  <li key={p.id}>
                    <Link href={`/app/compras/${p.id}`} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <span>N.º {p.number} · {formatDate(p.received_on ?? p.created_at)}{p.projects ? ` · ${p.projects.code}` : ""}</span>
                      <span className="flex items-center gap-2">
                        {p.amount_paid !== null ? formatMoney(p.amount_paid) : null}
                        <Badge tone={purchaseStatusTone[p.status]}>{purchaseStatuses.label(p.status)}</Badge>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-ink-muted">Todavía no hay compras a este proveedor.</p>}
          </Card>
          <Card>
            <CardTitle>Materiales que le compran ({materials?.length ?? 0})</CardTitle>
            {materials?.length ? (
              <ul className="flex flex-wrap gap-2">
                {materials.map((m) => (
                  <li key={m.id}><Link href={`/app/materiales/${m.id}`} className="inline-block rounded-full border border-line px-3 py-1 text-sm hover:bg-blue-50">{m.name}</Link></li>
                ))}
              </ul>
            ) : <p className="text-sm text-ink-muted">En cada material puedes elegir su proveedor habitual.</p>}
          </Card>
        </div>
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardTitle>Contacto</CardTitle>
            <dl className="space-y-1 text-sm">
              {[["Contacto", s.contact_name], ["WhatsApp", s.whatsapp], ["Teléfono", s.phone], ["Correo", s.email], ["RUC", s.ruc],
                ["Dirección", s.address], ["Forma de pago", s.payment_terms]].filter(([, v]) => v).map(([k, v]) => (
                <div key={k}><dt className="inline text-ink-muted">{k}: </dt><dd className="inline">{v}</dd></div>
              ))}
            </dl>
            {s.notes ? <p className="mt-2 whitespace-pre-line text-sm text-ink-muted">{s.notes}</p> : null}
          </Card>
          <Card>
            <details>
              <summary className="cursor-pointer font-heading font-bold text-brand-deep">Cambiar datos</summary>
              <div className="mt-4">
                <ActionForm action={updateSupplier.bind(null, s.id)} submitLabel="Guardar cambios">
                  <SupplierFields s={s} />
                </ActionForm>
              </div>
            </details>
          </Card>
          <form action={setSupplierArchived.bind(null, s.id, !s.archived_at)}>
            <button className={buttonClasses("ghost")}>{s.archived_at ? "Volver a usar este proveedor" : "Archivar (ya no le compramos)"}</button>
          </form>
        </div>
      </div>
    </>
  );
}
