import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AccountBalance = { account_id: string; name: string; kind: string; archived_at: string | null; balance: number; movements: number };
export type ProjectFinance = {
  project_id: string; code: string; name: string; status: string; client_id: string; contract_value: number; collected: number;
  receivable: number; estimated_cost: number; actual_cost: number; estimated_profit: number; actual_profit: number;
  actual_margin_pct: number | null; has_contract: boolean;
};
export type Month = { month: string; collected: number; other_income: number; expenses: number; withdrawals: number; contributions: number };
export type Movement = {
  id: string; number: number; occurred_on: string; account_id: string; kind: string; payment_stage: string | null; category: string | null;
  amount: number; signed_amount: number; project_id: string | null; client_id: string | null; method: string; description: string | null;
  supplier_name: string | null; document_ref: string | null; reverses_id: string | null; reason: string | null;
  is_reversal: boolean; is_reversed: boolean; created_by: string | null; created_at: string;
};

const nums = <T extends Record<string, unknown>>(r: T, keys: (keyof T)[]): T => {
  const o = { ...r };
  for (const k of keys) if (o[k] !== null && o[k] !== undefined) (o as Record<string, unknown>)[k as string] = Number(o[k]);
  return o;
};

export async function getAccountBalances(includeArchived = false): Promise<AccountBalance[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("account_balances").select("*").order("name");
  return (data ?? []).filter((a) => includeArchived || !a.archived_at).map((a) => nums(a as AccountBalance, ["balance", "movements"]));
}

export async function getProjectFinance(projectId?: string): Promise<ProjectFinance[]> {
  const supabase = await createSupabaseServerClient();
  let q = supabase.from("project_finance").select("*");
  if (projectId) q = q.eq("project_id", projectId);
  const { data } = await q.limit(2000);
  return (data ?? []).map((r) =>
    nums(r as ProjectFinance, ["contract_value", "collected", "receivable", "estimated_cost", "actual_cost", "estimated_profit", "actual_profit", "actual_margin_pct"]),
  );
}

export async function getMonths(): Promise<Month[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("monthly_finance").select("*").order("month", { ascending: false }).limit(24);
  return (data ?? []).map((r) => nums(r as Month, ["collected", "other_income", "expenses", "withdrawals", "contributions"]));
}

export async function getMovements(opts: { from?: string; to?: string; projectId?: string; limit?: number } = {}): Promise<Movement[]> {
  const supabase = await createSupabaseServerClient();
  let q = supabase.from("transaction_lines").select("*").order("occurred_on", { ascending: false }).order("number", { ascending: false }).limit(opts.limit ?? 300);
  if (opts.from) q = q.gte("occurred_on", opts.from);
  if (opts.to) q = q.lt("occurred_on", opts.to);
  if (opts.projectId) q = q.eq("project_id", opts.projectId);
  const { data } = await q;
  return (data ?? []).map((r) => nums(r as Movement, ["amount", "signed_amount"]));
}
