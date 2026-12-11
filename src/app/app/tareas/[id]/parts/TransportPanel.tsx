import Link from "next/link";
import { paymentMethods } from "@/config/finance";
import { ActionForm } from "@/components/ui/ActionForm";
import { buttonClasses } from "@/components/ui/Button";
import { Field, FormGrid, Select } from "@/components/ui/Fields";
import { formatDate, formatRange, todayInEcuador } from "@/lib/dates";
import { getAccountBalances } from "@/lib/finance/load";
import { getSuppliers } from "@/lib/operations/load";
import { whatsappWithText } from "@/lib/operations/message";
import { formatMoney } from "@/lib/quotes/calc";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { payTransport, saveTransport } from "../../transport-actions";

/** Transporte de la tarea (solo dueños): transportista externo, ruta, costo y pago. */
export async function TransportPanel({ task }: {
  task: { id: string; title: string; starts_at: string | null; ends_at: string | null; due_date: string | null; project_id: string | null };
}) {
  const supabase = await createSupabaseServerClient();
  const [{ data: booking }, suppliers, accounts, { data: project }] = await Promise.all([
    supabase.from("transport_bookings").select("*").eq("task_id", task.id).maybeSingle(),
    getSuppliers(),
    getAccountBalances(),
    task.project_id ? supabase.from("projects").select("location, clients(full_name, address, city, whatsapp, phone)").eq("id", task.project_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const transporters = suppliers.filter((s) => s.kind === "transporte");
  const client = (project as unknown as { location: string | null; clients: { full_name: string; address: string | null; city: string | null } | null } | null);
  const defaultDrop = client?.location ?? [client?.clients?.address, client?.clients?.city].filter(Boolean).join(", ");
  const chosen = suppliers.find((s) => s.id === booking?.supplier_id);
  const when = task.starts_at && task.ends_at ? formatRange(task.starts_at, task.ends_at) : task.due_date ? formatDate(task.due_date) : "fecha por confirmar";
  const msg = [
    `Hola${chosen?.contact_name ? ` ${chosen.contact_name}` : ""}, le escribe CreativeModularEC. Necesitamos un transporte:`,
    `📅 ${when}`,
    `📍 Recoger: ${booking?.pickup ?? "nuestro taller"}`,
    `🏠 Llevar a: ${booking?.dropoff ?? defaultDrop ?? "por confirmar"}`,
    booking?.notes ? `📝 ${booking.notes}` : null,
    "¿Nos confirma disponibilidad y valor? Gracias.",
  ].filter(Boolean).join("\n");
  const defaultAccount = (accounts.find((a) => /guayaquil/i.test(a.name)) ?? accounts.find((a) => a.kind === "efectivo") ?? accounts[0])?.account_id;

  return (
    <div className="space-y-4">
      {!transporters.length ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-warning">
          Agrega a Don Gato (u otro) en <Link href="/app/proveedores" className="underline">Proveedores</Link> con tipo “Transporte”.
        </p>
      ) : null}
      <ActionForm action={saveTransport.bind(null, task.id)} submitLabel="Guardar transporte">
        <FormGrid>
          <Select label="Transportista" name="supplier_id" placeholder="— Elegir —" defaultValue={booking?.supplier_id ?? transporters[0]?.id ?? ""}
            options={transporters.map((s) => ({ value: s.id, label: s.name }))} />
          <Field label="Costo (USD)" name="cost" inputMode="decimal" defaultValue={booking?.cost ?? ""} placeholder="25" />
          <Field label="Recoger en" name="pickup" maxLength={300} defaultValue={booking?.pickup ?? "Taller"} />
          <Field label="Llevar a" name="dropoff" maxLength={300} defaultValue={booking?.dropoff ?? defaultDrop ?? ""} />
        </FormGrid>
        <Field label="Nota (opcional)" name="notes" maxLength={1000} defaultValue={booking?.notes ?? ""} placeholder="Mueble de 2,40 m, necesita 2 ayudantes" />
      </ActionForm>
      {booking ? (
        <a href={whatsappWithText(chosen?.whatsapp ?? chosen?.phone, msg)} target="_blank" rel="noreferrer"
          className={buttonClasses("secondary", "w-full border-emerald-400 text-success hover:bg-emerald-50")}>
          💬 Pedir el transporte por WhatsApp{chosen ? ` a ${chosen.name}` : ""}
        </a>
      ) : null}
      {booking?.transaction_id ? (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-success">Pagado: {formatMoney(booking.cost)} (está en Finanzas).</p>
      ) : booking?.cost ? (
        <details className="rounded-xl border border-line p-3">
          <summary className="cursor-pointer text-sm font-semibold text-brand-blue">Registrar el pago de {formatMoney(booking.cost)}</summary>
          <div className="mt-3">
            <ActionForm action={payTransport.bind(null, task.id)} submitLabel="Registrar pago">
              <FormGrid>
                <Select label="Salió de" name="account_id" defaultValue={defaultAccount} options={accounts.map((a) => ({ value: a.account_id, label: a.name }))} />
                <Select label="Forma de pago" name="method" options={paymentMethods.list} defaultValue="efectivo" />
                <Field label="Fecha" name="paid_on" type="date" defaultValue={todayInEcuador()} />
              </FormGrid>
            </ActionForm>
          </div>
        </details>
      ) : null}
    </div>
  );
}
