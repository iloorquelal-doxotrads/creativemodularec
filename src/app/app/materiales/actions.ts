"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { materialCategories, materialUnits } from "@/config/quotes";
import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseDateInput } from "@/lib/dates";
import { parseDecimal } from "@/lib/quotes/calc";
import { dbErrorMessage, FormError, isUuid, oneOf, requiredText, text, toFormState, uuidOrNull, type FormState } from "@/lib/forms";

function decimal(form: FormData, name: string, label: string, { min = 0, max = 1e7 } = {}): number | null {
  const raw = text(form, name, 40);
  if (raw === null) return null;
  const n = parseDecimal(raw);
  if (n === null || n < min || n > max) throw new FormError(`${label}: número no válido.`);
  return n;
}

/** Si se eligió un proveedor de la lista, su nombre también queda en supplier_name. */
async function withSupplier(values: ReturnType<typeof readMaterial>) {
  if (!values.supplier_id) return values;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("suppliers").select("name").eq("id", values.supplier_id).maybeSingle();
  return { ...values, supplier_name: (data?.name as string | undefined) ?? values.supplier_name };
}

function readMaterial(form: FormData) {
  const int = (name: string, label: string) => {
    const n = decimal(form, name, label, { min: 1, max: 20000 });
    return n === null ? null : Math.round(n);
  };
  return {
    name: requiredText(form, "name", "Nombre", 200),
    category: oneOf(form, "category", materialCategories.values, "otro"),
    unit: oneOf(form, "unit", materialUnits.values, "unidad"),
    brand: text(form, "brand", 100),
    color: text(form, "color", 100),
    thickness_mm: decimal(form, "thickness_mm", "Espesor", { min: 0.1, max: 200 }),
    width_mm: int("width_mm", "Ancho"),
    length_mm: int("length_mm", "Largo"),
    ...(form.has("supplier_id") ? { supplier_id: uuidOrNull(form, "supplier_id") } : {}),
    ...(form.has("supplier_name") ? { supplier_name: text(form, "supplier_name", 150) } : {}),
    supplier_code: text(form, "supplier_code", 60),
    notes: text(form, "notes", 2000),
  };
}

function readPrice(form: FormData, required: boolean) {
  const price = decimal(form, "price", "Precio sin IVA", { max: 1_000_000 });
  if (price === null) {
    if (required) throw new FormError("Escribe el precio sin IVA.");
    return null;
  }
  const vat = decimal(form, "vat_pct", "IVA %", { max: 30 }) ?? 15;
  return {
    price,
    vat_pct: vat,
    valid_from: parseDateInput(text(form, "valid_from", 10)) ?? undefined,
    supplier_name: text(form, "price_supplier", 150),
    source: text(form, "source", 200),
    notes: text(form, "price_notes", 1000),
  };
}

const uniqueName = (msg: string) => (msg.includes("materials_name_unique") ? "Ya existe un material con ese nombre." : null);

export async function createMaterial(_prev: FormState, form: FormData): Promise<FormState> {
  let id: string;
  try {
    await requireOwner();
    const values = await withSupplier(readMaterial(form));
    const price = readPrice(form, false);
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("materials").insert(values).select("id").single();
    if (error) throw new FormError(uniqueName(error.message) ?? dbErrorMessage(error));
    id = data.id as string;
    if (price) {
      const { error: e2 } = await supabase.from("material_prices").insert({ ...price, material_id: id, supplier_name: price.supplier_name ?? values.supplier_name ?? null });
      if (e2) throw new FormError(dbErrorMessage(e2));
    }
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/app/materiales/${id}`);
}

export async function updateMaterial(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Material no válido.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("materials").update(await withSupplier(readMaterial(form))).eq("id", id);
    if (error) throw new FormError(uniqueName(error.message) ?? dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Cambios guardados." };
}

export async function addPrice(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Material no válido.");
    const price = readPrice(form, true)!;
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("material_prices").insert({ ...price, material_id: id });
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Precio nuevo guardado. Los anteriores quedan en el historial." };
}

export async function setMaterialArchived(id: string, archived: boolean) {
  await requireOwner();
  if (!isUuid(id)) return;
  const supabase = await createSupabaseServerClient();
  await supabase.from("materials").update({ archived_at: archived ? new Date().toISOString() : null }).eq("id", id);
  refresh();
}
