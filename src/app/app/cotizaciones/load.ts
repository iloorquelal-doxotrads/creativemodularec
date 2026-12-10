import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export type Version = {
  id: string; version: number; status: string; quote_date: string; margin_pct: number | null; waste_pct: number;
  indirect_pct: number; vat_pct: number; validity_days: number | null; delivery_estimate: string | null;
  payment_terms: string | null; conditions: string | null; warranty: string | null; measurements: string | null;
  scope: string | null; show_render: boolean; internal_notes: string | null; sent_at: string | null; decided_at: string | null;
};
export type Totals = {
  total_cost: number; subtotal: number; vat_amount: number; total: number; gross_profit: number;
  gross_margin_pct: number | null; items: number; items_without_price: number; unpriced_costs: number;
};
export type Cost = {
  id: string; sort: number; kind: string; material_id: string | null; material_price_id: string | null;
  description: string; unit: string | null; qty: number; unit_cost: number; total: number;
};
export type Item = {
  id: string; sort: number; name: string; description: string | null; qty: number; manual_unit_price: number | null;
  manual_reason: string | null; costs: Cost[];
  t: { direct_cost: number; waste_cost: number; indirect_cost: number; unit_cost: number; calc_unit_price: number | null; unit_price: number | null; line_total: number | null; line_cost: number; unpriced: number };
};
export type QuoteData = {
  id: string; number: number; title: string; category: string | null; status: string; closed_reason: string | null;
  approved_version_id: string | null; created_at: string;
  client: { id: string; full_name: string; phone: string | null; whatsapp: string | null; email: string | null; city: string | null; address: string | null } | null;
  lead: { id: string; title: string } | null;
  project: { id: string; code: string; name: string } | null;
  space: { id: string; name: string } | null;
  versions: (Version & { totals: Totals })[];
  current: Version & { totals: Totals };
  items: Item[];
};

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

function toTotals(r: Record<string, unknown> | undefined): Totals {
  return {
    total_cost: Number(r?.total_cost ?? 0), subtotal: Number(r?.subtotal ?? 0), vat_amount: Number(r?.vat_amount ?? 0),
    total: Number(r?.total ?? 0), gross_profit: Number(r?.gross_profit ?? 0), gross_margin_pct: num(r?.gross_margin_pct),
    items: Number(r?.items ?? 0), items_without_price: Number(r?.items_without_price ?? 0), unpriced_costs: Number(r?.unpriced_costs ?? 0),
  };
}

function toVersion(v: Record<string, unknown>): Version {
  return {
    ...(v as unknown as Version),
    margin_pct: num(v.margin_pct), waste_pct: Number(v.waste_pct), indirect_pct: Number(v.indirect_pct), vat_pct: Number(v.vat_pct),
  };
}

/** Carga una cotización con la versión pedida (o la última). Respeta los permisos de la base de datos. */
export async function loadQuote(id: string, versionId?: string | null): Promise<QuoteData | null> {
  const supabase = await createSupabaseServerClient();
  const { data: q } = await supabase
    .from("quotations")
    .select("id, number, title, category, status, closed_reason, approved_version_id, created_at, clients(id, full_name, phone, whatsapp, email, city, address), leads(id, title), projects(id, code, name), studio_spaces(id, name)")
    .eq("id", id)
    .maybeSingle();
  if (!q) return null;
  const { data: vs } = await supabase.from("quotation_versions").select("*").eq("quotation_id", id).order("version");
  const ids = (vs ?? []).map((v) => v.id as string);
  const { data: tots } = ids.length ? await supabase.from("quotation_version_totals").select("*").in("version_id", ids) : { data: [] };
  const totById = new Map((tots ?? []).map((t) => [t.version_id as string, t]));
  const versions = (vs ?? []).map((v) => ({ ...toVersion(v), totals: toTotals(totById.get(v.id as string)) }));
  if (!versions.length) return null;
  const current = versions.find((v) => v.id === versionId) ?? versions[versions.length - 1];

  const { data: items } = await supabase.from("quotation_items").select("*").eq("version_id", current.id).order("sort").order("name");
  const itemIds = (items ?? []).map((i) => i.id as string);
  const [{ data: costs }, { data: itTots }] = itemIds.length
    ? await Promise.all([
        supabase.from("quotation_costs").select("*").in("item_id", itemIds).order("sort"),
        supabase.from("quotation_item_totals").select("*").in("item_id", itemIds),
      ])
    : [{ data: [] }, { data: [] }];
  const itTot = new Map((itTots ?? []).map((t) => [t.item_id as string, t]));

  const row = q as unknown as Record<string, unknown>;
  return {
    id: q.id, number: q.number, title: q.title, category: q.category, status: q.status, closed_reason: q.closed_reason,
    approved_version_id: q.approved_version_id, created_at: q.created_at,
    client: row.clients as QuoteData["client"], lead: row.leads as QuoteData["lead"],
    project: row.projects as QuoteData["project"], space: row.studio_spaces as QuoteData["space"],
    versions, current,
    items: (items ?? []).map((i) => {
      const t = itTot.get(i.id as string) ?? {};
      return {
        id: i.id, sort: i.sort, name: i.name, description: i.description, qty: Number(i.qty),
        manual_unit_price: num(i.manual_unit_price), manual_reason: i.manual_reason,
        costs: (costs ?? []).filter((c) => c.item_id === i.id).map((c) => ({
          id: c.id, sort: c.sort, kind: c.kind, material_id: c.material_id, material_price_id: c.material_price_id,
          description: c.description, unit: c.unit, qty: Number(c.qty), unit_cost: Number(c.unit_cost), total: Number(c.total),
        })),
        t: {
          direct_cost: Number(t.direct_cost ?? 0), waste_cost: Number(t.waste_cost ?? 0), indirect_cost: Number(t.indirect_cost ?? 0),
          unit_cost: Number(t.unit_cost ?? 0), calc_unit_price: num(t.calc_unit_price), unit_price: num(t.unit_price),
          line_total: num(t.line_total), line_cost: Number(t.line_cost ?? 0), unpriced: Number(t.unpriced ?? 0),
        },
      };
    }),
  };
}
