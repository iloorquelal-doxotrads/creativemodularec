"use server";

import { refresh } from "next/cache";
import { GENERAL_MARGIN } from "@/config/quotes";
import { serviceCategories } from "@/config/services";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseDecimal } from "@/lib/quotes/calc";
import { dbErrorMessage, FormError, oneOf, requiredText, text, toFormState, uuidOrNull, type FormState } from "@/lib/forms";

function pct(form: FormData, name: string, label: string, max: number): number {
  const raw = text(form, name, 20);
  if (raw === null) return 0;
  const n = parseDecimal(raw);
  if (n === null || n < 0 || n > max) throw new FormError(`${label}: número no válido.`);
  return n;
}

export async function updateQuoteSettings(_prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireAdmin();
    const days = text(form, "validity_days", 10);
    const validity = days === null ? null : Math.round(parseDecimal(days) ?? NaN);
    if (validity !== null && !(validity >= 1 && validity <= 365)) throw new FormError("Validez: entre 1 y 365 días.");
    const next = Math.round(parseDecimal(text(form, "next_number", 12)) ?? NaN);
    if (!(next >= 1)) throw new FormError("Próximo número: escribe un número.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("quote_settings").update({
      business_name: requiredText(form, "business_name", "Nombre de la empresa", 150),
      phone: text(form, "phone", 40),
      email: text(form, "email", 150),
      ruc: text(form, "ruc", 20),
      social: text(form, "social", 100),
      tax_note: text(form, "tax_note", 200),
      address: text(form, "address", 300),
      vat_pct: pct(form, "vat_pct", "IVA", 30),
      cost_includes_vat: form.get("cost_includes_vat") === "on",
      default_waste_pct: pct(form, "default_waste_pct", "Desperdicio", 100),
      default_indirect_pct: pct(form, "default_indirect_pct", "Indirectos", 100),
      validity_days: validity,
      payment_terms: text(form, "payment_terms", 2000),
      conditions: text(form, "conditions", 4000),
      warranty: text(form, "warranty", 2000),
      default_board_material_id: uuidOrNull(form, "default_board_material_id"),
      default_edge_material_id: uuidOrNull(form, "default_edge_material_id"),
      next_number: next,
    }).eq("id", true);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Guardado. Se usa en las cotizaciones NUEVAS (las existentes no cambian)." };
}

const categories = [GENERAL_MARGIN, ...serviceCategories] as const;

export async function saveMargin(_prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireAdmin();
    const category = oneOf(form, "category", categories);
    const raw = parseDecimal(text(form, "margin_pct", 20));
    if (raw === null || raw < 0 || raw >= 90) throw new FormError("Margen: un número entre 0 y 89.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("quote_margins").upsert({ category, margin_pct: raw });
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Margen guardado." };
}

export async function deleteMargin(category: string) {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();
  await supabase.from("quote_margins").delete().eq("category", category);
  refresh();
}
