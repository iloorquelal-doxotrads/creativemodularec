/**
 * Cálculos de los reportes del negocio. Funciones puras (sin base de datos)
 * para poder probarlas. Todo con datos reales registrados en CreativeOS.
 */

export const periodKeys = ["mes", "mes_anterior", "trimestre", "anio"] as const;
export type PeriodKey = (typeof periodKeys)[number];

export type Period = { key: PeriodKey; from: string; to: string; label: string };

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m: 1-12

/** Rango de fechas (inclusive) de cada periodo, a partir de "hoy" en Ecuador. */
export function periodRange(key: string | undefined, today: string): Period {
  const k: PeriodKey = (periodKeys as readonly string[]).includes(key ?? "") ? (key as PeriodKey) : "mes";
  const [y, m] = today.split("-").map(Number);
  if (k === "mes_anterior") {
    const py = m === 1 ? y - 1 : y;
    const pm = m === 1 ? 12 : m - 1;
    return { key: k, from: `${py}-${pad(pm)}-01`, to: `${py}-${pad(pm)}-${pad(lastDay(py, pm))}`, label: `${MONTHS[pm - 1]} ${py}` };
  }
  if (k === "trimestre") {
    let sy = y, sm = m - 2;
    if (sm < 1) { sm += 12; sy -= 1; }
    return { key: k, from: `${sy}-${pad(sm)}-01`, to: today, label: "últimos 3 meses" };
  }
  if (k === "anio") return { key: k, from: `${y}-01-01`, to: today, label: `año ${y}` };
  return { key: k, from: `${y}-${pad(m)}-01`, to: today, label: `${MONTHS[m - 1]} ${y}` };
}

export type MoneyLine = { kind: string; category: string | null; amount: number | string; reverses_id: string | null };

export type MoneySummary = {
  collected: number; otherIncome: number; expenses: number; withdrawals: number; contributions: number;
  /** Ingresos − gastos (los retiros de los dueños no son gasto). */
  result: number;
  byCategory: { category: string; amount: number }[];
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export function summarizeMoney(lines: MoneyLine[]): MoneySummary {
  const s = { collected: 0, otherIncome: 0, expenses: 0, withdrawals: 0, contributions: 0 };
  const cats = new Map<string, number>();
  for (const l of lines) {
    const v = Number(l.amount) * (l.reverses_id ? -1 : 1);
    if (l.kind === "cobro") s.collected += v;
    else if (l.kind === "otro_ingreso") s.otherIncome += v;
    else if (l.kind === "gasto") {
      s.expenses += v;
      const c = l.category ?? "otros";
      cats.set(c, (cats.get(c) ?? 0) + v);
    } else if (l.kind === "retiro") s.withdrawals += v;
    else if (l.kind === "aporte") s.contributions += v;
  }
  return {
    collected: round2(s.collected), otherIncome: round2(s.otherIncome), expenses: round2(s.expenses),
    withdrawals: round2(s.withdrawals), contributions: round2(s.contributions),
    result: round2(s.collected + s.otherIncome - s.expenses),
    byCategory: [...cats].map(([category, amount]) => ({ category, amount: round2(amount) }))
      .filter((c) => c.amount > 0).sort((a, b) => b.amount - a.amount),
  };
}

export type LeadLine = { stage: string; source: string; estimated_value: number | string | null };

export type Funnel = {
  total: number; won: number; lost: number; open: number;
  /** Ganados ÷ (ganados + perdidos), en %. Null si aún no se cerró ninguno. */
  winRate: number | null;
  bySource: { source: string; leads: number; won: number }[];
};

export function salesFunnel(leads: LeadLine[]): Funnel {
  const won = leads.filter((l) => l.stage === "ganado").length;
  const lost = leads.filter((l) => l.stage === "perdido").length;
  const src = new Map<string, { leads: number; won: number }>();
  for (const l of leads) {
    const r = src.get(l.source) ?? { leads: 0, won: 0 };
    r.leads++;
    if (l.stage === "ganado") r.won++;
    src.set(l.source, r);
  }
  return {
    total: leads.length, won, lost, open: leads.length - won - lost,
    winRate: won + lost ? Math.round((won / (won + lost)) * 100) : null,
    bySource: [...src].map(([source, r]) => ({ source, ...r })).sort((a, b) => b.leads - a.leads),
  };
}

export type DeliveryLine = { planned_delivery: string | null; actual_delivery: string | null };

/** Entregas: a tiempo = entregado el día prometido o antes. Sin fecha prometida no cuenta. */
export function deliveryStats(rows: DeliveryLine[]) {
  const done = rows.filter((r) => r.actual_delivery);
  const withPlan = done.filter((r) => r.planned_delivery);
  const onTime = withPlan.filter((r) => r.actual_delivery! <= r.planned_delivery!).length;
  return { delivered: done.length, onTime, late: withPlan.length - onTime, noPlan: done.length - withPlan.length };
}

/** Cuenta por clave, de mayor a menor. */
export function countBy<T>(rows: T[], key: (r: T) => string): { key: string; count: number }[] {
  const m = new Map<string, number>();
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + 1);
  return [...m].map(([k, count]) => ({ key: k, count })).sort((a, b) => b.count - a.count);
}
