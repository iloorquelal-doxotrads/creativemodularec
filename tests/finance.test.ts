import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { accountKinds, expenseCategories, paymentMethods, paymentStages, transactionKinds } from "@/config/finance";

const sql = readFileSync(new URL("../supabase/migrations/20261210090000_finanzas.sql", import.meta.url), "utf8");
const listAfter = (marker: string) => {
  const i = sql.indexOf(marker);
  expect(i, marker).toBeGreaterThan(-1);
  const open = sql.indexOf("(", sql.indexOf(" in", i) + 3);
  const close = sql.indexOf(")", open);
  return [...sql.slice(open, close).matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
};

describe("Finanzas: valores iguales a la base de datos", () => {
  it("tipos, etapas, categorías, formas de pago y cuentas", () => {
    expect(listAfter("kind           text not null check (kind")).toEqual(transactionKinds.values);
    expect(listAfter("payment_stage  text check")).toEqual(paymentStages.values);
    expect(listAfter("category       text check")).toEqual(expenseCategories.values);
    expect(listAfter("method         text not null")).toEqual(paymentMethods.values);
    expect(listAfter("kind        text not null default 'efectivo'")).toEqual(accountKinds.values);
  });
});
