import { Suspense } from "react";
import Link from "next/link";
import { expenseCategories, paymentMethods, paymentStages, transactionKinds } from "@/config/finance";
import { ActionForm } from "@/components/ui/ActionForm";
import { Card, PageHeader, PageLoading } from "@/components/ui/Card";
import { Field, FormGrid, Select } from "@/components/ui/Fields";
import { requireOwner } from "@/lib/auth";
import { todayInEcuador } from "@/lib/dates";
import { getAccountBalances, getProjectFinance } from "@/lib/finance/load";
import { formatMoney } from "@/lib/quotes/calc";
import { createTransaction } from "../actions";

export const metadata = { title: "Registrar movimiento" };

const titles: Record<string, string> = {
  cobro: "Registrar un cobro",
  gasto: "Registrar un gasto",
  retiro: "Retiro de dueños",
  aporte: "Aporte de dueños",
  otro_ingreso: "Otro ingreso",
  saldo_inicial: "Saldo inicial de una cuenta",
};

export default function Page({ searchParams }: PageProps<"/app/finanzas/nuevo">) {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<PageLoading />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/app/finanzas/nuevo">["searchParams"] }) {
  await requireOwner();
  const sp = await searchParams;
  const kind = transactionKinds.is(sp.tipo) ? sp.tipo : "cobro";
  const projectId = typeof sp.proyecto === "string" ? sp.proyecto : "";
  const back = projectId ? `/app/proyectos/${projectId}` : "/app/finanzas";
  const [accounts, projects] = await Promise.all([getAccountBalances(), getProjectFinance()]);
  const open = projects
    .filter((p) => !["cerrado", "cancelado"].includes(p.status) || p.project_id === projectId)
    .sort((a, b) => b.code.localeCompare(a.code));
  const selected = open.find((p) => p.project_id === projectId);
  const defaultAccount = accounts.find((a) => a.kind === (kind === "cobro" ? "banco" : "efectivo"))?.account_id ?? accounts[0]?.account_id;

  return (
    <>
      <PageHeader title={titles[kind]} back={{ href: back, label: projectId ? "Proyecto" : "Finanzas" }} />
      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Tipo">
        {(["cobro", "gasto", "retiro"] as const).map((k) => (
          <Link key={k} href={`/app/finanzas/nuevo?tipo=${k}${projectId ? `&proyecto=${projectId}` : ""}`}
            className={`rounded-full border px-4 py-2 text-sm ${k === kind ? "border-brand-blue bg-blue-50 font-semibold text-brand-deep" : "border-line bg-white"}`}>
            {transactionKinds.label(k)}
          </Link>
        ))}
      </nav>
      <Card>
        <ActionForm action={createTransaction} submitLabel="Guardar">
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="back" value={back} />
          <Field label="Monto (USD)" name="amount" inputMode="decimal" required autoFocus placeholder="563,50" className="text-lg" />
          {kind === "cobro" || kind === "gasto" ? (
            <Select label={kind === "cobro" ? "Proyecto" : "Proyecto (si el gasto es de un trabajo)"} name="project_id" required={kind === "cobro"}
              placeholder={kind === "cobro" ? "— Elegir —" : "— Gasto general del negocio —"} defaultValue={projectId}
              options={open.map((p) => ({ value: p.project_id, label: `${p.code} · ${p.name}${kind === "cobro" && p.has_contract ? ` (por cobrar ${formatMoney(p.receivable)})` : ""}` }))} />
          ) : null}
          {kind === "cobro" && selected?.has_contract ? (
            <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-brand-deep">
              Contrato {formatMoney(selected.contract_value)} · cobrado {formatMoney(selected.collected)} · falta {formatMoney(selected.receivable)}
            </p>
          ) : null}
          <FormGrid>
            {kind === "cobro" ? (
              <Select label="Es" name="payment_stage" options={paymentStages.list} defaultValue={selected && selected.collected > 0 ? "saldo" : "anticipo"} />
            ) : null}
            {kind === "gasto" ? (
              <Select label="En qué se gastó" name="category" required placeholder="— Elegir —" options={expenseCategories.list} />
            ) : null}
            <Select label={kind === "gasto" || kind === "retiro" ? "Salió de" : "Entró a"} name="account_id" required defaultValue={defaultAccount}
              options={accounts.map((a) => ({ value: a.account_id, label: a.name }))} />
            <Select label="Forma de pago" name="method" options={paymentMethods.list} defaultValue={kind === "cobro" ? "transferencia" : "efectivo"} />
            <Field label="Fecha" name="occurred_on" type="date" defaultValue={todayInEcuador()} />
            {kind === "gasto" ? <Field label="Proveedor" name="supplier_name" maxLength={150} placeholder="Novocentro Zurita" /> : null}
            <Field label={kind === "gasto" ? "N.º de factura o recibo" : "Comprobante (opcional)"} name="document_ref" maxLength={100} />
          </FormGrid>
          <Field label="Detalle (opcional)" name="description" maxLength={500} defaultValue={typeof sp.detalle === "string" ? sp.detalle.slice(0, 500) : ""} placeholder={kind === "gasto" ? "Tableros y canto para el mueble de TV" : ""} />
        </ActionForm>
      </Card>
      <p className="mt-3 text-xs text-ink-muted">Los movimientos no se borran. Si te equivocas, en Finanzas → Movimientos usa “Corregir” y escribe el motivo.</p>
    </>
  );
}
