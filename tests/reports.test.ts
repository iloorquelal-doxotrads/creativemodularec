import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { countBy, deliveryStats, periodRange, salesFunnel, summarizeMoney } from "@/lib/reports/calc";
import { caseKinds, caseStatuses, followupKinds, postChannels, postStatuses } from "@/config/growth";

describe("periodos", () => {
  it("este mes, mes anterior (cambio de año), trimestre y año", () => {
    expect(periodRange(undefined, "2026-12-30")).toMatchObject({ from: "2026-12-01", to: "2026-12-30", label: "diciembre 2026" });
    expect(periodRange("mes_anterior", "2027-01-05")).toMatchObject({ from: "2026-12-01", to: "2026-12-31" });
    expect(periodRange("mes_anterior", "2026-03-10")).toMatchObject({ from: "2026-02-01", to: "2026-02-28" });
    expect(periodRange("trimestre", "2027-02-10")).toMatchObject({ from: "2026-12-01", to: "2027-02-10" });
    expect(periodRange("anio", "2026-12-30")).toMatchObject({ from: "2026-01-01" });
    expect(periodRange("cualquiera", "2026-12-30").key).toBe("mes");
  });
});

describe("dinero", () => {
  it("suma cobros y gastos, descuenta reversos y no cuenta retiros como gasto", () => {
    const s = summarizeMoney([
      { kind: "cobro", category: null, amount: "563.50", reverses_id: null },
      { kind: "gasto", category: "materiales", amount: 428, reverses_id: null },
      { kind: "gasto", category: "materiales", amount: 75, reverses_id: null },
      { kind: "gasto", category: "materiales", amount: 75, reverses_id: "x" },
      { kind: "gasto", category: "transporte", amount: 25, reverses_id: null },
      { kind: "retiro", category: null, amount: 100, reverses_id: null },
      { kind: "saldo_inicial", category: null, amount: 1000, reverses_id: null },
    ]);
    expect(s.collected).toBe(563.5);
    expect(s.expenses).toBe(453);
    expect(s.withdrawals).toBe(100);
    expect(s.result).toBe(110.5);
    expect(s.byCategory).toEqual([{ category: "materiales", amount: 428 }, { category: "transporte", amount: 25 }]);
  });
});

describe("ventas y entregas", () => {
  it("embudo por origen y tasa de cierre", () => {
    const f = salesFunnel([
      { stage: "ganado", source: "instagram", estimated_value: 1000 },
      { stage: "perdido", source: "instagram", estimated_value: null },
      { stage: "nuevo", source: "sitio_web", estimated_value: null },
      { stage: "ganado", source: "referido", estimated_value: null },
    ]);
    expect(f).toMatchObject({ total: 4, won: 2, lost: 1, open: 1, winRate: 67 });
    expect(f.bySource[0]).toEqual({ source: "instagram", leads: 2, won: 1 });
    expect(salesFunnel([]).winRate).toBeNull();
  });
  it("entregas a tiempo y atrasadas", () => {
    expect(deliveryStats([
      { planned_delivery: "2026-12-10", actual_delivery: "2026-12-09" },
      { planned_delivery: "2026-12-10", actual_delivery: "2026-12-12" },
      { planned_delivery: null, actual_delivery: "2026-12-12" },
      { planned_delivery: "2026-12-20", actual_delivery: null },
    ])).toEqual({ delivered: 3, onTime: 1, late: 1, noPlan: 1 });
    expect(countBy(["a", "b", "a"], (x) => x)).toEqual([{ key: "a", count: 2 }, { key: "b", count: 1 }]);
  });
});

const sql = readFileSync(new URL("../supabase/migrations/20261230300000_posventa_marketing.sql", import.meta.url), "utf8");
const listAfter = (marker: string) => {
  const i = sql.indexOf(marker);
  expect(i, marker).toBeGreaterThan(-1);
  const open = sql.indexOf("(", sql.indexOf(" in", i) + 3);
  const close = sql.indexOf(")", open);
  return [...sql.slice(open, close).matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
};

describe("Posventa y marketing: valores iguales a la base de datos", () => {
  it("tipos y estados", () => {
    expect(listAfter("kind         text not null default 'reclamo'")).toEqual(caseKinds.values);
    expect(listAfter("status       text not null default 'abierto'")).toEqual(caseStatuses.values);
    expect(listAfter("kind        text not null check (kind in ('llamada'")).toEqual(followupKinds.values);
    expect(listAfter("channel            text not null default 'instagram_feed'")).toEqual(postChannels.values);
    expect(listAfter("status             text not null default 'idea'")).toEqual(postStatuses.values);
  });
});
