import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { CatalogMaterial } from "./fromStudio";

export type QuoteSettings = {
  business_name: string; phone: string | null; email: string | null; ruc: string | null; social: string | null;
  tax_note: string | null; address: string | null; vat_pct: number; cost_includes_vat: boolean;
  default_waste_pct: number; default_indirect_pct: number; validity_days: number | null;
  payment_terms: string | null; conditions: string | null; warranty: string | null;
  default_board_material_id: string | null; default_edge_material_id: string | null; next_number: number;
};

export async function getQuoteSettings(): Promise<QuoteSettings | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("quote_settings").select("*").maybeSingle();
  if (!data) return null;
  const n = (v: unknown) => Number(v ?? 0);
  return {
    ...(data as QuoteSettings),
    vat_pct: n(data.vat_pct), default_waste_pct: n(data.default_waste_pct), default_indirect_pct: n(data.default_indirect_pct),
  };
}

export type MaterialRow = {
  id: string; number: number; name: string; category: string; unit: string; brand: string | null; color: string | null;
  thickness_mm: number | null; width_mm: number | null; length_mm: number | null; supplier_name: string | null;
  supplier_code: string | null; notes: string | null; archived_at: string | null; updated_at: string;
  supplier_id: string | null; min_stock: number | null;
  price: { price_id: string; price: number; vat_pct: number; price_with_vat: number; valid_from: string; supplier_name: string | null; source: string | null } | null;
};

/** Materiales con su precio vigente. */
export async function getMaterials({ includeArchived = false } = {}): Promise<MaterialRow[]> {
  const supabase = await createSupabaseServerClient();
  let q = supabase.from("materials").select("*").order("category").order("name").limit(2000);
  if (!includeArchived) q = q.is("archived_at", null);
  const [{ data: mats }, { data: prices }] = await Promise.all([
    q,
    supabase.from("material_current_prices").select("*").limit(5000),
  ]);
  const byMat = new Map((prices ?? []).map((p) => [p.material_id as string, p]));
  return (mats ?? []).map((m) => {
    const p = byMat.get(m.id as string);
    return {
      ...(m as Omit<MaterialRow, "price">),
      supplier_id: (m.supplier_id as string | null | undefined) ?? null,
      min_stock: m.min_stock === null || m.min_stock === undefined ? null : Number(m.min_stock),
      price: p ? {
        price_id: p.price_id, price: Number(p.price), vat_pct: Number(p.vat_pct), price_with_vat: Number(p.price_with_vat),
        valid_from: p.valid_from, supplier_name: p.supplier_name, source: p.source,
      } : null,
    };
  });
}

/** Costo por unidad que se usa al cotizar (con IVA si el IVA de compras no se recupera). */
export function costOf(m: MaterialRow, costIncludesVat: boolean): number | null {
  if (!m.price) return null;
  return costIncludesVat ? m.price.price_with_vat : m.price.price;
}

export function toCatalog(m: MaterialRow | undefined, costIncludesVat: boolean): CatalogMaterial | null {
  if (!m) return null;
  return {
    id: m.id, name: m.name, color: m.color, unit: m.unit, thicknessMm: m.thickness_mm === null ? null : Number(m.thickness_mm),
    widthMm: m.width_mm, lengthMm: m.length_mm, priceId: m.price?.price_id ?? null, unitCost: costOf(m, costIncludesVat),
  };
}

export type MarginRow = { category: string; margin_pct: number };

export async function getMargins(): Promise<MarginRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("quote_margins").select("category, margin_pct").order("category");
  return (data ?? []).map((r) => ({ category: r.category as string, margin_pct: Number(r.margin_pct) }));
}
