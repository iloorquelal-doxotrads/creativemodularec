import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { brandColors } from "@/config/brand";

const tokens = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8").toLowerCase();
const logo = readFileSync(new URL("../public/brand/logo.svg", import.meta.url), "utf8").toLowerCase();

describe("sistema de diseño", () => {
  it("los colores de código coinciden con los tokens CSS", () => {
    expect(tokens).toContain(`--color-brand-blue: ${brandColors.blue.toLowerCase()}`);
    expect(tokens).toContain(`--color-brand-deep: ${brandColors.deep.toLowerCase()}`);
    expect(tokens).toContain(`--color-brand-cyan: ${brandColors.cyan.toLowerCase()}`);
  });

  it("el logo usa exactamente los tres azules de la marca", () => {
    const fills = new Set([...logo.matchAll(/<polygon fill="(#[0-9a-f]{6})"/g)].map((m) => m[1]));
    expect(fills).toEqual(
      new Set([brandColors.blue.toLowerCase(), brandColors.deep.toLowerCase(), brandColors.cyan.toLowerCase()]),
    );
  });

  it("no se definen colores beige, dorado ni café en los tokens", () => {
    const withoutComments = tokens.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(withoutComments).not.toMatch(/beige|gold|dorado|brown|cafe|café/);
  });
});
