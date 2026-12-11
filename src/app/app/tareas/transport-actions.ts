"use server";

import { refresh } from "next/cache";
import { paymentMethods } from "@/config/finance";
import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseDateInput } from "@/lib/dates";
import { parseDecimal } from "@/lib/quotes/calc";
import { dbErrorMessage, FormError, isUuid, oneOf, text, toFormState, uuidOrNull, type FormState } from "@/lib/forms";

export async function saveTransport(taskId: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(taskId)) throw new FormError("Tarea no válida.");
    const rawCost = text(form, "cost", 30);
    const cost = rawCost === null ? null : parseDecimal(rawCost);
    if (rawCost !== null && (cost === null || cost < 0)) throw new FormError("Costo no válido.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("transport_bookings").upsert({
      task_id: taskId,
      supplier_id: uuidOrNull(form, "supplier_id"),
      pickup: text(form, "pickup", 300),
      dropoff: text(form, "dropoff", 300),
      cost,
      notes: text(form, "notes", 1000),
    }, { onConflict: "task_id" });
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Transporte guardado." };
}

export async function payTransport(taskId: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(taskId)) throw new FormError("Tarea no válida.");
    const account = uuidOrNull(form, "account_id");
    if (!account) throw new FormError("Elige de qué cuenta salió el dinero.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("pay_transport", {
      p_task: taskId, p_account: account, p_method: oneOf(form, "method", paymentMethods.values, "efectivo"),
      p_paid_on: parseDateInput(text(form, "paid_on", 10)),
    });
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Pago registrado en Finanzas." };
}
