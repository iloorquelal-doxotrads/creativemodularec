import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { inventoryKinds, purchaseStatuses, supplierKinds } from "@/config/operations";
import { purchaseMessage, whatsappWithText } from "@/lib/operations/message";

const sql = readFileSync(new URL("../supabase/migrations/20261211010000_compras_inventario.sql", import.meta.url), "utf8");
const listAfter = (marker: string) => {
  const i = sql.indexOf(marker);
  expect(i, marker).toBeGreaterThan(-1);
  const open = sql.indexOf("(", sql.indexOf(" in", i) + 3);
  const close = sql.indexOf(")", open);
  return [...sql.slice(open, close).matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
};

describe("Compras y bodega: valores iguales a la base de datos", () => {
  it("tipos de proveedor, estados de compra y movimientos de bodega", () => {
    expect(listAfter("kind          text not null default 'materiales'")).toEqual(supplierKinds.values);
    expect(listAfter("status         text not null default 'pedida'")).toEqual(purchaseStatuses.values);
    expect(listAfter("kind        text not null check (kind in ('compra'")).toEqual(inventoryKinds.values);
  });
});

describe("Pedido por WhatsApp", () => {
  it("arma el mensaje con cantidades y unidades en plural", () => {
    const m = purchaseMessage([
      { description: "Tablero Novokor blanco 15 mm", quantity: 3, unit: "plancha" },
      { description: "Bisagra cierre lento", quantity: 1, unit: "par" },
      { description: "Canto 19 mm", quantity: 2.5, unit: "metro" },
    ], { business: "CreativeModularEC", notes: "Retiro mañana" });
    expect(m).toContain("• 3 planchas de Tablero Novokor blanco 15 mm");
    expect(m).toContain("• 1 par de Bisagra cierre lento");
    expect(m).toContain("• 2,5 metros de Canto 19 mm");
    expect(m).toContain("Nota: Retiro mañana");
  });
  it("enlace wa.me con el número de Ecuador y el texto", () => {
    expect(whatsappWithText("099 123 4567", "Hola")).toBe("https://wa.me/593991234567?text=Hola");
    expect(whatsappWithText(null, "a b")).toBe("https://wa.me/?text=a%20b");
  });
});

describe("Órdenes de trabajo: valores iguales a la base de datos", () => {
  it("estados", async () => {
    const { workOrderStatuses } = await import("@/config/operations");
    const ot = readFileSync(new URL("../supabase/migrations/20261211020000_ordenes_de_trabajo.sql", import.meta.url), "utf8");
    const i = ot.indexOf("status          text not null default 'pendiente'");
    const open = ot.indexOf("(", ot.indexOf(" in", i) + 3);
    const list = [...ot.slice(open, ot.indexOf(")", open)).matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
    expect(list).toEqual(workOrderStatuses.values);
  });
});

describe("Sitio web", () => {
  it("dirección amigable de un trabajo", async () => {
    const { slugify } = await import("@/lib/slug");
    expect(slugify("Cocina en L — Manta")).toBe("cocina-en-l-manta");
    expect(slugify("Mueble de TV ñandú!!")).toBe("mueble-de-tv-nandu");
    expect(slugify("   ")).toBe("trabajo");
  });
  it("enlace de WhatsApp del sitio con número de Ecuador", async () => {
    const { siteWhatsappLink, formatLocalPhone } = await import("@/config/site");
    expect(siteWhatsappLink("Hola")).toBe("https://wa.me/593963262423?text=Hola");
    expect(formatLocalPhone("0963262423")).toBe("096 326 2423");
  });
});
