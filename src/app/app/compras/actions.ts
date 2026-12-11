"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { materialUnits } from "@/config/quotes";
import { paymentMethods } from "@/config/finance";
import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseDateInput } from "@/lib/dates";
import { parseDecimal } from "@/lib/quotes/calc";
import { dbErrorMessage, FormError, isUuid, oneOf, requiredText, text, toFormState, uuidOrNull, type FormState } from "@/lib/forms";

type ItemInput = { material_id: string | null; description: string; quantity: number; unit: string; position: number };

/** Lee las filas del editor de lo pedido (filas vacías se ignoran). */
function readItems(form: FormData): ItemInput[] {
  const mats = form.getAll("item_material").map(String);
  const descs = form.getAll("item_desc").map(String);
  const qtys = form.getAll("item_qty").map(String);
  const units = form.getAll("item_unit").map(String);
  const items: ItemInput[] = [];
  for (let i = 0; i < descs.length; i++) {
    const description = descs[i]?.trim().slice(0, 200) ?? "";
    if (!description) continue;
    const quantity = parseDecimal(qtys[i]);
    if (quantity === null || quantity <= 0 || quantity > 1_000_000) throw new FormError(`Fila ${i + 1}: escribe una cantidad válida.`);
    const unit = (materialUnits.values as string[]).includes(units[i]) ? units[i] : "unidad";
    items.push({ material_id: isUuid(mats[i] ?? "") ? mats[i] : null, description, quantity, unit, position: items.length });
  }
  if (!items.length) throw new FormError("Anota al menos una cosa que haga falta.");
  return items;
}

/** Costo de referencia de cada material (precio vigente con IVA). */
async function withCosts(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, items: ItemInput[]) {
  const ids = items.map((i) => i.material_id).filter((v): v is string => !!v);
  const { data } = ids.length ? await supabase.from("material_current_prices").select("material_id, price_with_vat").in("material_id", ids) : { data: [] };
  const cost = new Map((data ?? []).map((p) => [p.material_id as string, Number(p.price_with_vat)]));
  return items.map((i) => ({ ...i, unit_cost: i.material_id ? (cost.get(i.material_id) ?? null) : null }));
}

function readHeader(form: FormData) {
  return {
    supplier_id: uuidOrNull(form, "supplier_id"),
    project_id: uuidOrNull(form, "project_id"),
    needed_by: parseDateInput(text(form, "needed_by", 10)),
    notes: text(form, "notes", 1000),
  };
}

export async function createPurchase(_prev: FormState, form: FormData): Promise<FormState> {
  let id: string;
  try {
    await requireOwner();
    const items = readItems(form);
    const approve = form.get("approve") === "1";
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("purchases").insert({ ...readHeader(form), status: approve ? "aprobada" : "pedida" })
      .select("id").single();
    if (error) throw new FormError(dbErrorMessage(error));
    id = data.id as string;
    const rows = (await withCosts(supabase, items)).map((i) => ({ ...i, purchase_id: id }));
    const { error: e2 } = await supabase.from("purchase_items").insert(rows);
    if (e2) throw new FormError(dbErrorMessage(e2));
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/app/compras/${id}`);
}

export async function updatePurchase(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Compra no válida.");
    const items = readItems(form);
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("purchases").update(readHeader(form)).eq("id", id);
    if (error) throw new FormError(dbErrorMessage(error));
    const { error: e1 } = await supabase.from("purchase_items").delete().eq("purchase_id", id);
    if (e1) throw new FormError(dbErrorMessage(e1));
    const rows = (await withCosts(supabase, items)).map((i) => ({ ...i, purchase_id: id }));
    const { error: e2 } = await supabase.from("purchase_items").insert(rows);
    if (e2) throw new FormError(dbErrorMessage(e2));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Cambios guardados." };
}

export async function approvePurchase(id: string) {
  await requireOwner();
  if (!isUuid(id)) return;
  const supabase = await createSupabaseServerClient();
  await supabase.from("purchases").update({ status: "aprobada" }).eq("id", id).eq("status", "pedida");
  refresh();
}

export async function closePurchase(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Compra no válida.");
    const status = oneOf(form, "status", ["rechazada", "anulada"] as const);
    const reason = requiredText(form, "reason", "Motivo", 500);
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("purchases").update({ status, closed_reason: reason }).eq("id", id);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Listo." };
}

export async function receivePurchase(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Compra no válida.");
    const amountRaw = text(form, "amount", 30);
    const amount = amountRaw === null ? null : parseDecimal(amountRaw);
    if (amountRaw !== null && (amount === null || amount <= 0)) throw new FormError("Escribe el monto pagado (por ejemplo 91,07).");
    const account = amount === null ? null : uuidOrNull(form, "account_id");
    if (amount !== null && !account) throw new FormError("Elige de qué cuenta salió el dinero.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("receive_purchase", {
      p_purchase: id,
      p_received_on: parseDateInput(text(form, "received_on", 10)),
      p_to_stock: form.get("to_stock") === "1",
      p_amount: amount,
      p_account: account,
      p_method: oneOf(form, "method", paymentMethods.values, "efectivo"),
      p_document_ref: text(form, "document_ref", 100),
    });
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Compra recibida." };
}
