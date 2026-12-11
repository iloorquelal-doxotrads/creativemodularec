"use server";

import { refresh } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseDateInput } from "@/lib/dates";
import { parseDecimal } from "@/lib/quotes/calc";
import { dbErrorMessage, FormError, isUuid, oneOf, text, toFormState, uuidOrNull, type FormState } from "@/lib/forms";

const messages: Record<string, string> = {
  inventory_movements_adjust_reason: "Escribe el motivo del ajuste (por ejemplo: conteo del sábado).",
  inventory_movements_sign: "La cantidad no es válida para este tipo de movimiento.",
};
const msg = (e: { message?: string; code?: string } | null) => {
  const hit = Object.keys(messages).find((k) => e?.message?.includes(k));
  return hit ? messages[hit] : dbErrorMessage(e);
};

/**
 * Registra un movimiento de bodega.
 *  - salida: sale para un proyecto (se guarda en negativo)
 *  - sobrante: vuelve de un proyecto
 *  - ajuste: se escribe CUÁNTO HAY de verdad; el sistema calcula la diferencia
 */
export async function createMovement(_prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    const kind = oneOf(form, "kind", ["salida", "sobrante", "ajuste", "compra"] as const);
    const material_id = uuidOrNull(form, "material_id");
    if (!material_id) throw new FormError("Elige el material.");
    const qty = parseDecimal(text(form, "quantity", 30));
    if (qty === null || qty < 0 || (kind !== "ajuste" && qty === 0)) throw new FormError("Escribe una cantidad válida.");
    const project_id = kind === "salida" || kind === "sobrante" ? uuidOrNull(form, "project_id") : null;
    if (kind === "salida" && !project_id) throw new FormError("Elige para qué proyecto sale.");
    const supabase = await createSupabaseServerClient();
    let quantity = kind === "salida" ? -qty : qty;
    if (kind === "ajuste") {
      const { data } = await supabase.from("inventory_stock").select("stock").eq("material_id", material_id).maybeSingle();
      quantity = Math.round((qty - Number(data?.stock ?? 0)) * 100) / 100;
      if (quantity === 0) return { ok: true, message: "El conteo coincide con el sistema. No hacía falta ajustar." };
    }
    const { error } = await supabase.from("inventory_movements").insert({
      kind, material_id, quantity, project_id,
      occurred_on: parseDateInput(text(form, "occurred_on", 10)) ?? undefined,
      notes: text(form, "notes", 500),
    });
    if (error) throw new FormError(msg(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Guardado en la bodega." };
}

export async function setMinStock(materialId: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(materialId)) throw new FormError("Material no válido.");
    const raw = text(form, "min_stock", 30);
    const min = raw === null ? null : parseDecimal(raw);
    if (raw !== null && (min === null || min < 0)) throw new FormError("Mínimo no válido.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("materials").update({ min_stock: min }).eq("id", materialId);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Mínimo guardado." };
}
