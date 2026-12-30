import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { services } from "@/config/services";
import { sitePhotos, works, type SitePhoto } from "@/config/site-photos";

describe("trabajos fijos del sitio", () => {
  it("tienen direcciones válidas y sin repetir", () => {
    const slugs = works.map((w) => w.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9-]{3,80}$/);
  });
  it("nunca muestran una propuesta como trabajo terminado", () => {
    expect(works.filter((w) => w.photo.isProposal || w.photo.isSamples)).toEqual([]);
  });
  it("usan categorías que existen en los servicios", () => {
    const names = services.map((s) => s.name);
    for (const w of works) expect(names).toContain(w.category);
  });
  it("tienen todos los archivos de cada foto", () => {
    for (const p of Object.values(sitePhotos) as SitePhoto[]) {
      for (const size of p.fullWidth ? [700, 1400, 2000] : [700, 1400]) expect(existsSync(`public${p.base}-${size}.webp`), `${p.base}-${size}`).toBe(true);
    }
  });
});
