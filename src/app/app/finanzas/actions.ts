"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { accountKinds, expenseCategories, paymentMethods, paymentStages, transactionKinds } from "@/config/finance";
import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseDateInput } from "@/lib/dates";
import { parseDecimal } from "@/lib/quotes/calc";
import { dbErrorMessage, FormError, isUuid, oneOf, requiredText, text, toFormState, uuidOrNull, type FormState } from "@/lib/forms";

const messages: Record<string, string> = {
  transactions_cobro_needs_project: "Elige el proyecto del cobro.",
  transactions_gasto_needs_category: "Elige en qué se gastó.",
  accounts_name_unique: "Ya existe una cuenta con ese nombre.",
};
const dbMsg = (e: { message?: string; code?: string } | null) => {
  const hit = Object.keys(messages).find((k) => e?.message?.includes(k));
  return hit ? messages[hit] : dbErrorMessage(e);
};

export async function createTransaction(_prev: FormState, form: FormData): Promise<FormState> {
  let back: string;
  try {
    const user = await requireOwner();
    const kind = oneOf(form, "kind", transactionKinds.values);
    const amount = parseDecimal(text(form, "amount", 30));
    if (amount === null || amount <= 0) throw new FormError("Escribe el monto (por ejemplo 563,50).");
    const account_id = uuidOrNull(form, "account_id");
    if (!account_id) throw new FormError("Elige la cuenta (dónde entró o de dónde salió el dinero).");
    const project_id = uuidOrNull(form, "project_id");
    if (kind === "cobro" && !project_id) throw new FormError("Elige el proyecto del cobro.");
    const values = {
      kind,
      amount: Math.round(amount * 100) / 100,
      account_id,
      project_id: kind === "retiro" || kind === "aporte" || kind === "saldo_inicial" ? null : project_id,
      occurred_on: parseDateInput(text(form, "occurred_on", 10)) ?? undefined,
      payment_stage: kind === "cobro" ? oneOf(form, "payment_stage", paymentStages.values, "abono") : null,
      category: kind === "gasto" ? oneOf(form, "category", expenseCategories.values) : null,
      method: oneOf(form, "method", paymentMethods.values, "efectivo"),
      description: text(form, "description", 500),
      supplier_name: kind === "gasto" ? text(form, "supplier_name", 150) : null,
      document_ref: text(form, "document_ref", 100),
      created_by: user.id,
    };
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("transactions").insert(values);
    if (error) throw new FormError(dbMsg(error));
    back = text(form, "back", 200)?.startsWith("/app/") ? text(form, "back", 200)! : "/app/finanzas";
  } catch (e) {
    return toFormState(e);
  }
  redirect(`${back}${back.includes("?") ? "&" : "?"}guardado=1`);
}

export async function reverseTransaction(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Movimiento no válido.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("reverse_transaction", { p_id: id, p_reason: requiredText(form, "reason", "Motivo", 500) });
    if (error) throw new FormError(dbMsg(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Corregido. El movimiento y su corrección quedan en el historial." };
}

export async function createAccount(_prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("accounts").insert({
      name: requiredText(form, "name", "Nombre", 100),
      kind: oneOf(form, "kind", accountKinds.values, "otro"),
    });
    if (error) throw new FormError(dbMsg(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Cuenta creada." };
}

export async function setAccountArchived(id: string, archived: boolean) {
  await requireOwner();
  if (!isUuid(id)) return;
  const supabase = await createSupabaseServerClient();
  await supabase.from("accounts").update({ archived_at: archived ? new Date().toISOString() : null }).eq("id", id);
  refresh();
}
