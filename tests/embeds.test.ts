import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Tablas unidas por más de una llave: si no se dice cuál usar, Supabase rechaza la
 * consulta (300) y la pantalla sale sin datos. Hay que escribir tabla!llave(...).
 */
const AMBIGUOUS: { from: string; embed: RegExp }[] = [
  { from: "quotations", embed: /\bquotation_versions\(/ },
  { from: "quotation_versions", embed: /\bquotations\(/ },
  ...["task_assignees", "field_reports", "purchases", "clients", "leads"].map((from) => ({ from, embed: /\bprofiles\(/ })),
  { from: "tasks", embed: /\btask_(assignees\([^)]*\bprofiles|dependencies)\(/ },
  { from: "quote_settings", embed: /\bmaterials\(/ },
];

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []);
}

describe("consultas con tablas unidas", () => {
  it("indican la llave cuando hay más de una", () => {
    const bad: string[] = [];
    for (const f of files("src")) {
      for (const m of readFileSync(f, "utf8").matchAll(/\.from\("(\w+)"\)\s*\.select\(\s*["'`]([^"'`]*)/g)) {
        if (AMBIGUOUS.some((a) => a.from === m[1] && a.embed.test(m[2]))) bad.push(`${f}: ${m[1]} → ${m[2]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
