import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { postChannelIcon, postChannels } from "@/config/growth";
import { groupByDay, monthWeeks, parseMonth, pickDay, shiftMonth } from "@/lib/growth/calendar";
import { MEDIA_MAX_BYTES, mediaExtension, mediaKind, mediaPath, mediaTypes, splitLinks } from "@/lib/growth/media";

describe("calendario de publicaciones", () => {
  it("arma semanas de lunes a domingo con el mes completo", () => {
    const jan = monthWeeks("2027-01");
    expect(jan[0][0]).toBe("2026-12-28");
    expect(jan.at(-1)!.at(-1)).toBe("2027-01-31");
    expect(monthWeeks("2027-02").flat()).toHaveLength(28); // empieza lunes y termina domingo
    expect(new Set(monthWeeks("2028-02").flat().filter((d) => d.startsWith("2028-02"))).size).toBe(29);
  });
  it("cambia de mes y de año", () => {
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(parseMonth("2027-13")).toBeNull();
    expect(parseMonth("hola")).toBeNull();
  });
  it("ubica publicadas en su fecha real y oculta descartadas", () => {
    const g = groupByDay([
      { status: "preparando", planned_on: "2027-01-03", published_on: null },
      { status: "publicada", planned_on: "2027-01-03", published_on: "2027-01-04" },
      { status: "descartada", planned_on: "2027-01-03", published_on: null },
      { status: "idea", planned_on: null, published_on: null },
    ]);
    expect([...g].map(([d, p]) => [d, p.length])).toEqual([["2027-01-03", 1], ["2027-01-04", 1]]);
  });
  it("elige el día: el pedido, hoy o el primero con algo", () => {
    const days = ["2027-02-09", "2027-02-02", "2027-01-03"];
    expect(pickDay({ dia: "2027-02-20" }, "2027-01-02", days)).toEqual({ month: "2027-02", day: "2027-02-20" });
    expect(pickDay({}, "2027-01-02", days)).toEqual({ month: "2027-01", day: "2027-01-02" });
    expect(pickDay({ mes: "2027-02" }, "2027-01-02", days).day).toBe("2027-02-02");
    expect(pickDay({ mes: "2027-03" }, "2027-01-02", days).day).toBe("2027-03-01");
    expect(pickDay({ dia: "x" }, "2027-01-02", days).day).toBe("2027-01-02");
  });
  it("cada formato tiene su dibujo", () => expect(Object.keys(postChannelIcon).sort()).toEqual([...postChannels.values].sort()));
});

describe("archivos de una publicación", () => {
  it("nombres en orden y tipos aceptados", () => {
    const p = mediaPath("post", 1, 2, "abcdefgh-1234", "mp4");
    expect(p).toBe("post/1-02-abcdefgh.mp4");
    expect(mediaKind("1-02-abcdefgh.mp4")).toBe("video");
    expect(mediaKind("1-02-abcdefgh.jpg")).toBe("foto");
    expect(mediaKind("../x.jpg")).toBeNull();
    expect(mediaExtension("image/heic")).toBeNull();
  });
  it("mismos límites que la base de datos", () => {
    const sql = readFileSync(new URL("../supabase/migrations/20270102000000_archivos_de_marketing.sql", import.meta.url), "utf8");
    expect(sql).toContain(String(MEDIA_MAX_BYTES));
    for (const t of mediaTypes) expect(sql).toContain(`'${t}'`);
  });
  it("reconoce enlaces en las notas", () => {
    expect(splitLinks("Ver: https://a.b/c\nlisto")).toEqual([{ text: "Ver: " }, { text: "https://a.b/c", href: "https://a.b/c" }, { text: "\nlisto" }]);
  });
});
