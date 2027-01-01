"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { costKindForCategory, costKinds } from "@/config/quotes";
import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseDateInput } from "@/lib/dates";
import { parseDecimal } from "@/lib/quotes/calc";
import { estimateFromLayout } from "@/lib/quotes/fromStudio";
import { costOf, getMaterials, getQuoteSettings, toCatalog } from "@/lib/quotes/load";
import { dbErrorMessage, FormError, isUuid, oneOf, requiredText, text, toFormState, uuidOrNull, type FormState } from "@/lib/forms";
import { loadSpace } from "../modular-studio/load";

function decimal(form: FormData, name: string, label: string, { min = 0, max = 1e7 } = {}): number | null {
  const raw = text(form, name, 40);
  if (raw === null) return null;
  const n = parseDecimal(raw);
  if (n === null || n < min || n > max) throw new FormError(`${label}: número no válido.`);
  return n;
}

const done = (message: string): FormState => {
  refresh();
  return { ok: true, message };
};

/** Crea la cotización (versión 1). Si viene de un diseño, carga los costos estimados. */
export async function createQuote(_prev: FormState, form: FormData): Promise<FormState> {
  let id: string;
  try {
    await requireOwner();
    const supabase = await createSupabaseServerClient();
    const spaceId = uuidOrNull(form, "studio_space_id");
    const { data, error } = await supabase.rpc("create_quotation", {
      p_client: uuidOrNull(form, "client_id"),
      p_title: requiredText(form, "title", "Qué se cotiza", 200),
      p_category: text(form, "category", 100),
      p_lead: uuidOrNull(form, "lead_id"),
      p_project: uuidOrNull(form, "project_id"),
      p_space: spaceId,
    });
    if (error) throw new FormError(dbErrorMessage(error));
    id = data as string;

    if (spaceId && form.get("load_costs") === "on") {
      await addDesignCosts(id, spaceId, requiredText(form, "title", "Qué se cotiza", 200));
    }
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/app/cotizaciones/${id}`);
}

async function addDesignCosts(quotationId: string, spaceId: string, title: string) {
  const supabase = await createSupabaseServerClient();
  const space = await loadSpace(spaceId);
  if (!space || !space.layout.modules.length) return;
  const [settings, materials] = await Promise.all([getQuoteSettings(), getMaterials()]);
  const withVat = settings?.cost_includes_vat ?? true;
  const byId = new Map(materials.map((m) => [m.id, m]));
  const est = estimateFromLayout(space.layout, {
    board: toCatalog(byId.get(settings?.default_board_material_id ?? ""), withVat),
    edge: toCatalog(byId.get(settings?.default_edge_material_id ?? ""), withVat),
    hardware: materials.filter((m) => m.category === "herraje").map((m) => toCatalog(m, withVat)!),
  });
  const { data: v } = await supabase.from("quotation_versions").select("id").eq("quotation_id", quotationId).eq("status", "borrador").single();
  if (!v) return;
  await supabase.from("quotation_versions").update({
    measurements: est.measurements,
    // El cliente ve un solo precio final por proyecto; la lista de muebles queda solo para el equipo.
    internal_notes: `Muebles del diseño:\n${est.description}`.slice(0, 4000),
  }).eq("id", v.id);
  const { data: item, error } = await supabase
    .from("quotation_items")
    .insert({ version_id: v.id, sort: 0, name: (/^proyecto\b/i.test(title) ? title : `Proyecto ${title}`).slice(0, 200), qty: 1 })
    .select("id")
    .single();
  if (error || !item) throw new FormError(dbErrorMessage(error));
  const { error: e2 } = await supabase.from("quotation_costs").insert(est.costs.map((c, i) => ({
    item_id: item.id, sort: i, kind: c.kind, description: c.description.slice(0, 300), unit: c.unit, qty: c.qty,
    unit_cost: c.unitCost, material_id: c.materialId, material_price_id: c.materialPriceId,
  })));
  if (e2) throw new FormError(dbErrorMessage(e2));
}

export async function updateVersion(versionId: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(versionId)) throw new FormError("Versión no válida.");
    const validity = decimal(form, "validity_days", "Validez (días)", { min: 1, max: 365 });
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("quotation_versions").update({
      margin_pct: decimal(form, "margin_pct", "Margen", { max: 89.99 }),
      waste_pct: decimal(form, "waste_pct", "Desperdicio", { max: 100 }) ?? 0,
      indirect_pct: decimal(form, "indirect_pct", "Costos indirectos", { max: 100 }) ?? 0,
      vat_pct: decimal(form, "vat_pct", "IVA", { max: 30 }) ?? 0,
      quote_date: parseDateInput(text(form, "quote_date", 10)) ?? undefined,
      validity_days: validity === null ? null : Math.round(validity),
      delivery_estimate: text(form, "delivery_estimate", 300),
      payment_terms: text(form, "payment_terms", 2000),
      conditions: text(form, "conditions", 4000),
      warranty: text(form, "warranty", 2000),
      measurements: text(form, "measurements", 2000),
      scope: text(form, "scope", 4000),
      internal_notes: text(form, "internal_notes", 4000),
      show_render: form.get("show_render") === "on",
    }).eq("id", versionId);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  return done("Guardado.");
}

export async function updateQuoteHeader(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Cotización no válida.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("quotations").update({
      title: requiredText(form, "title", "Título", 200),
      category: text(form, "category", 100),
    }).eq("id", id);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  return done("Guardado.");
}

function readItem(form: FormData) {
  const manual = decimal(form, "manual_unit_price", "Precio manual", { max: 10_000_000 });
  const reason = text(form, "manual_reason", 500);
  if (manual !== null && !reason) throw new FormError("Para poner el precio a mano, escribe el motivo (por ejemplo: descuento acordado).");
  return {
    name: requiredText(form, "name", "Artículo", 200),
    description: text(form, "description", 3000),
    qty: decimal(form, "qty", "Cantidad", { min: 0.01, max: 10000 }) ?? 1,
    manual_unit_price: manual,
    manual_reason: manual === null ? null : reason,
  };
}

export async function addItem(versionId: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(versionId)) throw new FormError("Versión no válida.");
    const supabase = await createSupabaseServerClient();
    const { count } = await supabase.from("quotation_items").select("id", { count: "exact", head: true }).eq("version_id", versionId);
    const { error } = await supabase.from("quotation_items").insert({ ...readItem(form), version_id: versionId, sort: count ?? 0 });
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  return done("Artículo agregado.");
}

export async function updateItem(itemId: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(itemId)) throw new FormError("Artículo no válido.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("quotation_items").update(readItem(form)).eq("id", itemId);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  return done("Artículo guardado.");
}

export async function deleteItem(itemId: string) {
  await requireOwner();
  if (!isUuid(itemId)) return;
  const supabase = await createSupabaseServerClient();
  await supabase.from("quotation_items").delete().eq("id", itemId);
  refresh();
}

/** Lee una línea de costo. Si se eligió un material y no se escribió costo, usa el precio vigente. */
async function readCost(form: FormData) {
  const materialId = uuidOrNull(form, "material_id");
  let unitCost = decimal(form, "unit_cost", "Costo unitario", { max: 10_000_000 });
  let description = text(form, "description", 300);
  let unit = text(form, "unit", 30);
  let material_price_id: string | null = null;
  const rawKind = text(form, "kind", 40);
  let kind: string | null = rawKind ? oneOf(form, "kind", costKinds.values, "otro") : null;
  if (materialId) {
    const [settings, materials] = await Promise.all([getQuoteSettings(), getMaterials({ includeArchived: true })]);
    const m = materials.find((x) => x.id === materialId);
    if (!m) throw new FormError("No se encontró el material.");
    if (unitCost === null) {
      const c = costOf(m, settings?.cost_includes_vat ?? true);
      if (c === null) throw new FormError(`“${m.name}” no tiene precio. Escribe el costo o registra su precio en Materiales.`);
      unitCost = c;
      material_price_id = m.price?.price_id ?? null;
    }
    description ??= m.name;
    unit ??= m.unit === "metro_cuadrado" ? "m²" : m.unit;
    kind ??= costKindForCategory(m.category);
    // Editar sin cambiar material ni costo conserva la referencia al precio usado.
    if (!material_price_id && text(form, "orig_material_id", 64) === materialId
        && unitCost === parseDecimal(text(form, "orig_unit_cost", 40))) material_price_id = uuidOrNull(form, "orig_price_id");
  }
  if (!description) throw new FormError("Escribe qué es (o elige un material del catálogo).");
  return {
    kind: kind ?? "otro", material_id: materialId, material_price_id, description, unit,
    qty: decimal(form, "qty", "Cantidad", { max: 1_000_000 }) ?? 1,
    unit_cost: unitCost ?? 0,
  };
}

export async function addCost(itemId: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(itemId)) throw new FormError("Artículo no válido.");
    const values = await readCost(form);
    const supabase = await createSupabaseServerClient();
    const { count } = await supabase.from("quotation_costs").select("id", { count: "exact", head: true }).eq("item_id", itemId);
    const { error } = await supabase.from("quotation_costs").insert({ ...values, item_id: itemId, sort: count ?? 0 });
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  return done("Costo agregado.");
}

export async function updateCost(costId: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(costId)) throw new FormError("Costo no válido.");
    const values = await readCost(form);
    const supabase = await createSupabaseServerClient();
    // Si no se cambió el costo y no se eligió material nuevo, conservar el precio congelado.
    const { error } = await supabase.from("quotation_costs").update(values).eq("id", costId);
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  return done("Costo guardado.");
}

export async function deleteCost(costId: string) {
  await requireOwner();
  if (!isUuid(costId)) return;
  const supabase = await createSupabaseServerClient();
  await supabase.from("quotation_costs").delete().eq("id", costId);
  refresh();
}

export async function refreshPrices(versionId: string): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(versionId)) throw new FormError("Versión no válida.");
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("refresh_quotation_prices", { p_version: versionId });
    if (error) throw new FormError(dbErrorMessage(error));
    return done(data ? `Se actualizaron ${data} costos al precio de hoy.` : "Todos los costos ya tenían el precio de hoy.");
  } catch (e) {
    return toFormState(e);
  }
}

export async function sendVersion(quoteId: string, versionId: string): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(versionId)) throw new FormError("Versión no válida.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("send_quotation_version", { p_version: versionId });
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/app/cotizaciones/${quoteId}/pdf?v=${versionId}`);
}

export async function newVersion(quoteId: string): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(quoteId)) throw new FormError("Cotización no válida.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("new_quotation_version", { p_quotation: quoteId });
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/app/cotizaciones/${quoteId}`);
}

export async function approveVersion(quoteId: string, versionId: string): Promise<FormState> {
  let projectId: string;
  try {
    await requireOwner();
    if (!isUuid(versionId)) throw new FormError("Versión no válida.");
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("approve_quotation_version", { p_version: versionId });
    if (error) throw new FormError(dbErrorMessage(error));
    projectId = data as string;
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/app/proyectos/${projectId}`);
}

export async function closeQuote(quoteId: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(quoteId)) throw new FormError("Cotización no válida.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("close_quotation", {
      p_quotation: quoteId,
      p_status: oneOf(form, "status", ["rechazada", "anulada"] as const),
      p_reason: requiredText(form, "reason", "Motivo", 1000),
    });
    if (error) throw new FormError(dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  return done("Listo.");
}
