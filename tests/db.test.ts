import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const dir = new URL("../supabase/migrations/", import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

describe("migraciones de base de datos", () => {
  it("siguen el formato AAAAMMDDHHMMSS_nombre.sql", () => {
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) expect(f).toMatch(/^\d{14}_[a-z0-9_]+\.sql$/);
  });

  it("toda tabla nueva activa Row Level Security", () => {
    for (const f of files) {
      const sql = readFileSync(new URL(f, dir), "utf8").toLowerCase();
      const tables = [...sql.matchAll(/create table (?:if not exists )?([a-z_.]+)/g)].map((m) => m[1]);
      for (const table of tables) {
        expect(sql, `${f}: ${table} sin RLS`).toContain(`alter table ${table} enable row level security`);
      }
    }
  });
});
