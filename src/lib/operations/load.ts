import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SupplierRow = {
  id: string; name: string; kind: string; contact_name: string | null; phone: string | null; whatsapp: string | null;
  email: string | null; address: string | null; city: string | null; ruc: string | null; payment_terms: string | null;
  notes: string | null; archived_at: string | null;
};

export async function getSuppliers({ includeArchived = false } = {}): Promise<SupplierRow[]> {
  const supabase = await createSupabaseServerClient();
  let q = supabase.from("suppliers").select("*").order("name").limit(1000);
  if (!includeArchived) q = q.is("archived_at", null);
  const { data } = await q;
  return (data ?? []) as SupplierRow[];
}

export type PurchaseItem = {
  id: string; position: number; material_id: string | null; description: string; quantity: number; unit: string; unit_cost: number | null;
};

export type PurchaseRow = {
  id: string; number: number; status: string; supplier_id: string | null; project_id: string | null; needed_by: string | null;
  notes: string | null; approved_at: string | null; received_on: string | null; amount_paid: number | null;
  document_ref: string | null; transaction_id: string | null; to_stock: boolean | null; closed_reason: string | null;
  created_by: string | null; created_at: string;
  suppliers: { id: string; name: string; whatsapp: string | null; phone: string | null } | null;
  projects: { id: string; code: string; name: string } | null;
  purchase_items: PurchaseItem[];
};

const purchaseSelect =
  "*, suppliers(id, name, whatsapp, phone), projects(id, code, name), purchase_items(id, position, material_id, description, quantity, unit, unit_cost)";

function normalize(p: Record<string, unknown>): PurchaseRow {
  const row = p as unknown as PurchaseRow;
  return {
    ...row,
    amount_paid: row.amount_paid === null ? null : Number(row.amount_paid),
    purchase_items: [...(row.purchase_items ?? [])]
      .map((i) => ({ ...i, quantity: Number(i.quantity), unit_cost: i.unit_cost === null ? null : Number(i.unit_cost) }))
      .sort((a, b) => a.position - b.position),
  };
}

export async function getPurchases(filter: { projectId?: string; supplierId?: string; limit?: number } = {}): Promise<PurchaseRow[]> {
  const supabase = await createSupabaseServerClient();
  let q = supabase.from("purchases").select(purchaseSelect).order("created_at", { ascending: false }).limit(filter.limit ?? 200);
  if (filter.projectId) q = q.eq("project_id", filter.projectId);
  if (filter.supplierId) q = q.eq("supplier_id", filter.supplierId);
  const { data } = await q;
  return (data ?? []).map(normalize);
}

export async function getPurchase(id: string): Promise<PurchaseRow | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("purchases").select(purchaseSelect).eq("id", id).maybeSingle();
  return data ? normalize(data) : null;
}

export type StockRow = {
  material_id: string; name: string; category: string; unit: string; color: string | null; min_stock: number | null;
  supplier_id: string | null; stock: number; below_min: boolean; last_movement_on: string | null; movements: number;
};

export async function getStock(): Promise<StockRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("inventory_stock").select("*").order("category").order("name").limit(3000);
  return (data ?? []).map((r) => ({
    ...(r as StockRow), stock: Number(r.stock), min_stock: r.min_stock === null ? null : Number(r.min_stock), movements: Number(r.movements),
  }));
}

export type MovementRow = {
  id: string; number: number; occurred_on: string; material_id: string; kind: string; quantity: number;
  project_id: string | null; purchase_id: string | null; notes: string | null; created_by: string | null;
  materials: { name: string; unit: string } | null; projects: { code: string; name: string } | null;
  purchases: { number: number } | null;
};

export async function getMovements(filter: { materialId?: string; projectId?: string; limit?: number } = {}): Promise<MovementRow[]> {
  const supabase = await createSupabaseServerClient();
  let q = supabase.from("inventory_movements")
    .select("*, materials(name, unit), projects(code, name), purchases(number)")
    .order("occurred_on", { ascending: false }).order("number", { ascending: false }).limit(filter.limit ?? 100);
  if (filter.materialId) q = q.eq("material_id", filter.materialId);
  if (filter.projectId) q = q.eq("project_id", filter.projectId);
  const { data } = await q;
  return (data ?? []).map((r) => ({ ...(r as unknown as MovementRow), quantity: Number(r.quantity) }));
}
