"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { clientCategories, leadSources } from "@/config/domain";
import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { normalizePhone } from "@/lib/phone";
import { dbErrorMessage, FormError, isUuid, oneOf, requiredText, text, toFormState, type FormState } from "@/lib/forms";

function readClient(form: FormData) {
  const values = {
    full_name: requiredText(form, "full_name", "Nombre completo", 200),
    phone: text(form, "phone", 40),
    whatsapp: text(form, "whatsapp", 40),
    email: text(form, "email", 200)?.toLowerCase() ?? null,
    city: text(form, "city", 100),
    address: text(form, "address", 300),
    category: oneOf(form, "category", clientCategories.values, "residencial"),
    source: oneOf(form, "source", leadSources.values, "otro"),
    notes: text(form, "notes", 5000),
  };
  if (!values.phone && !values.whatsapp && !values.email) {
    throw new FormError("Escribe al menos un medio de contacto: teléfono, WhatsApp o correo.");
  }
  return values;
}

/** Busca un cliente activo que ya tenga ese teléfono o WhatsApp. */
async function findDuplicate(phones: (string | null)[], exceptId?: string) {
  const nums = [...new Set(phones.map(normalizePhone).filter((n): n is string => !!n))];
  if (!nums.length) return null;
  const supabase = await createSupabaseServerClient();
  const list = nums.join(",");
  let q = supabase
    .from("clients")
    .select("id, full_name, number")
    .is("archived_at", null)
    .or(`phone_normalized.in.(${list}),whatsapp_normalized.in.(${list})`)
    .limit(1);
  if (exceptId) q = q.neq("id", exceptId);
  const { data } = await q;
  return data?.[0] ?? null;
}

/** Crea un cliente. Usado también desde el formulario de prospecto. */
export async function insertClient(form: FormData): Promise<string> {
  const values = readClient(form);
  if (form.get("confirm_duplicate") !== "on") {
    const dup = await findDuplicate([values.phone, values.whatsapp]);
    if (dup) {
      throw new FormError(
        `Ya existe un cliente con ese número: ${dup.full_name} (CL-${String(dup.number).padStart(4, "0")}). ` +
          "Si de verdad es otra persona, marca la casilla “Es otra persona” y guarda de nuevo.",
      );
    }
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("clients").insert(values).select("id").single();
  if (error) throw new FormError(dbErrorMessage(error));
  return data.id as string;
}

export async function createClient(_prev: FormState, form: FormData): Promise<FormState> {
  let id: string;
  try {
    await requireOwner();
    id = await insertClient(form);
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/app/clientes/${id}`);
}

export async function updateClient(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Cliente no válido.");
    const values = readClient(form);
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("clients").update(values).eq("id", id);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Cambios guardados." };
}

export async function setClientArchived(id: string, archived: boolean) {
  await requireOwner();
  if (!isUuid(id)) return;
  const supabase = await createSupabaseServerClient();
  await supabase.from("clients").update({ archived_at: archived ? new Date().toISOString() : null }).eq("id", id);
  refresh();
}
