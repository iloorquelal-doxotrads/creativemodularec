import { describe, expect, it } from "vitest";
import { appHref, appNavigation } from "@/config/navigation";
import { es } from "@/i18n/es";
import { t } from "@/i18n";

describe("navegación de CreativeOS", () => {
  it('tiene los 22 módulos del documento maestro, "Audios del equipo", "Mi asistente" y "Visitas"', () => {
    expect(appNavigation).toHaveLength(25);
  });

  it("no repite rutas", () => {
    const hrefs = appNavigation.map(appHref);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(hrefs[0]).toBe("/app");
  });

  it("cada módulo tiene su texto en español", () => {
    for (const item of appNavigation) {
      expect(es[item.labelKey]).toBeTruthy();
      expect(t(item.labelKey)).toBe(es[item.labelKey]);
    }
  });
});
