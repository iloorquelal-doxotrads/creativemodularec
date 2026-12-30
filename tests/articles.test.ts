import { describe, expect, it } from "vitest";
import { isSafeHref, parseBody, parseInline, parseSources, readingMinutes } from "@/lib/articles";

describe("artículos del sitio", () => {
  it("convierte el texto en bloques", () => {
    const b = parseBody("Hola\nmundo\n\n## Título\n- uno\n- dos\n\n1. a\n2. b\n> cita");
    expect(b.map((x) => x.type)).toEqual(["p", "h2", "ul", "ol", "quote"]);
    expect(b[0]).toEqual({ type: "p", content: [{ type: "text", text: "Hola mundo" }] });
    expect(b[2]).toMatchObject({ items: [[{ text: "uno" }], [{ text: "dos" }]] });
  });

  it("negrita y enlaces; un enlace peligroso queda como texto", () => {
    expect(parseInline("a **b** [c](/cotizar)")).toEqual([
      { type: "text", text: "a " }, { type: "bold", text: "b" }, { type: "text", text: " " }, { type: "link", text: "c", href: "/cotizar" },
    ]);
    expect(parseInline("[x](javascript:alert)")).toEqual([{ type: "text", text: "x" }]);
    expect(isSafeHref("//otro.com")).toBe(false);
    expect(isSafeHref("/\\otro.com")).toBe(false);
    expect(isSafeHref("http://otro.com")).toBe(false);
  });

  it("fuentes solo https y tiempo de lectura", () => {
    expect(parseSources([{ title: "A", url: "https://a.com" }, { title: "B", url: "javascript:1" }, null])).toEqual([{ title: "A", url: "https://a.com" }]);
    expect(parseSources("x")).toEqual([]);
    expect(readingMinutes("palabra ".repeat(600))).toBe(3);
    expect(readingMinutes("")).toBe(1);
  });
});
