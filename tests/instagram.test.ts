import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildZip, crc32 } from "@/lib/zip";
import { FEED, containRect, coverCrop, instagramCaption, shouldFit } from "@/lib/instagram";
import { enhanceCurve } from "@/lib/photos";

describe("zip", () => {
  it("crc32 estándar", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });
  it("arma un zip válido con carpetas y tildes", () => {
    const enc = new TextEncoder();
    const zip = buildZip([
      { name: "mueble-tv/1-publicacion/01.jpg", data: new Uint8Array([1, 2, 3, 255]) },
      { name: "mueble-tv/texto-para-instagram.txt", data: enc.encode("Diseño ñ ✨") },
    ]);
    const dir = mkdtempSync(join(tmpdir(), "zip-"));
    const file = join(dir, "t.zip");
    writeFileSync(file, zip);
    const out = execFileSync("python3", ["-c", `
import zipfile,sys
z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None
print("|".join(z.namelist())); print(z.read("mueble-tv/texto-para-instagram.txt").decode())`, file]).toString();
    expect(out).toContain("mueble-tv/1-publicacion/01.jpg|mueble-tv/texto-para-instagram.txt");
    expect(out).toContain("Diseño ñ ✨");
  });
});

describe("medidas para Instagram", () => {
  it("recorta al centro en 4:5", () => {
    expect(coverCrop(3000, 4000, FEED.w, FEED.h)).toEqual({ x: 0, y: 125, w: 3000, h: 3750 });
    expect(coverCrop(4000, 4000, FEED.w, FEED.h)).toEqual({ x: 400, y: 0, w: 3200, h: 4000 });
  });
  it("no corta fotos horizontales: las encaja", () => {
    expect(shouldFit(3000, 4000, FEED.w, FEED.h)).toBe(false);
    expect(shouldFit(4000, 3000, FEED.w, FEED.h)).toBe(true);
    const r = containRect(4000, 3000, FEED.w, FEED.h);
    expect(r).toEqual({ x: 0, y: 270, w: 1080, h: 810 });
  });
  it("texto sugerido con datos reales y hashtags sin repetir", () => {
    const t = instagramCaption({ title: "Mueble de TV flotante", description: "Melamina 15 mm con LED.", category: "Muebles de TV y sala", city: "Portoviejo" });
    expect(t).toContain("✨ Mueble de TV flotante");
    expect(t).toContain("📍 Portoviejo, Ecuador");
    expect(t).toContain("096 326 2423");
    expect(t).toContain("#portoviejo");
    expect(t).toContain("#muebledetv");
    const tags = t.split("\n").at(-1)!.split(" ");
    expect(new Set(tags).size).toBe(tags.length);
  });
});

describe("mejora automática de luz", () => {
  const hist = (from: number, to: number) => { const h = new Array(256).fill(0); for (let i = from; i <= to; i++) h[i] = 100; return h; };
  it("no toca una foto que ya está bien", () => {
    const lut = enhanceCurve(hist(0, 255));
    expect(Math.abs(lut[128] - 128)).toBeLessThanOrEqual(2);
    expect(lut[0]).toBe(0);
    expect(lut[255]).toBe(255);
  });
  it("aclara una foto oscura y con poco contraste, sin exagerar", () => {
    const lut = enhanceCurve(hist(20, 150));
    expect(lut[85]).toBeGreaterThan(85);
    for (let i = 1; i < 256; i++) expect(lut[i]).toBeGreaterThanOrEqual(lut[i - 1]);
  });
  it("foto de un solo tono: sin cambios", () => {
    const lut = enhanceCurve(hist(100, 102));
    expect(lut[101]).toBe(101);
  });
});
