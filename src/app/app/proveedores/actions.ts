"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { supplierKinds } from "@/config/operations";
import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { dbErrorMessage, FormError, isUuid, oneOf, requiredText, text, toFormState, type FormState } from "@/lib/forms";

function readSupplier(form: FormData) {
  return {
    name: requiredText(form, "name", "Nombre", 150),
    kind: oneOf(form, "kind", supplierKinds.values, "materiales"),
    contact_name: text(form, "contact_name", 120),
    phone: text(form, "phone", 40),
    whatsapp: text(form, "whatsapp", 40),
    email: text(form, "email", 150),
    address: text(form, "address", 300),
    city: text(form, "city", 80),
    ruc: text(form, "ruc", 20),
    payment_terms: text(form, "payment_terms", 500),
    notes: text(form, "notes", 2000),
  };
}

const msg = (e: { message?: string; code?: string } | null) =>
  e?.message?.includes("suppliers_name_unique") ? "Ya existe un proveedor con ese nombre." : dbErrorMessage(e);

export async function createSupplier(_prev: FormState, form: FormData): Promise<FormState> {
  let id: string;
  try {
    await requireOwner();
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("suppliers").insert(readSupplier(form)).select("id").single();
    if (error) throw new FormError(msg(error));
    id = data.id as string;
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/app/proveedores/${id}`);
}

export async function updateSupplier(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Proveedor no válido.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("suppliers").update(readSupplier(form)).eq("id", id);
    if (error) throw new FormError(msg(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Cambios guardados." };
}

export async function setSupplierArchived(id: string, archived: boolean) {
  await requireOwner();
  if (!isUuid(id)) return;
  const supabase = await createSupabaseServerClient();
  await supabase.from("suppliers").update({ archived_at: archived ? new Date().toISOString() : null }).eq("id", id);
  refresh();
}
