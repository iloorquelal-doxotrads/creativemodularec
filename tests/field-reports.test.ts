import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { reportKinds } from "@/config/reports";
import { classifyReport, guessProject } from "@/lib/reports/classify";
import { b64url, createVapidKeys, encrypt, unb64url, vapidHeader } from "../supabase/functions/avisos/webpush";

describe("registros por audio", () => {
  it("los tipos son iguales a los de la base de datos", () => {
    const sql = readFileSync(new URL("../supabase/migrations/20261230230000_registros_y_avisos.sql", import.meta.url), "utf8");
    const list = sql.slice(sql.indexOf("check (kind in")).match(/\(([^()]+)\)/)![1];
    expect([...list.matchAll(/'([a-z]+)'/g)].map((m) => m[1])).toEqual(reportKinds.values);
  });

  it.each([
    ["Compré bisagras para Karla en Novocentro, me costó 12 dólares", "compra"],
    ["Ya terminé el mueble de TV", "terminado"],
    ["Se terminó el pegamento", "material"],
    ["Me faltan dos tableros blancos", "material"],
    ["Hay un problema, la puerta no cuadra", "problema"],
    ["Estoy armando los cajones", "avance"],
    ["Mañana viene el cliente a las diez", "nota"],
    [null, "nota"],
  ])("clasifica: %s", (text, kind) => expect(classifyReport(text)).toBe(kind));

  it("reconoce el proyecto solo cuando está claro", () => {
    const projects = [
      { id: "1", name: "Mueble de TV", client: "Karla Pérez" },
      { id: "2", name: "Cocina en L", client: "Tía de René" },
      { id: "3", name: "Closet", client: "Karla Mendoza" },
    ];
    expect(guessProject("compré canto para lo de René", projects)).toBe("2");
    expect(guessProject("terminé el mueble de Karla Mendoza", projects)).toBe("3");
    expect(guessProject("terminé el mueble de Karla", projects)).toBeNull();
    expect(guessProject("terminé el mueble", projects)).toBeNull();
  });
});

describe("avisos al teléfono (Web Push)", () => {
  it("cifra igual que el ejemplo oficial (RFC 8291, sección 5)", async () => {
    const pub = "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8";
    const raw = unb64url(pub);
    const jwk = { kty: "EC", crv: "P-256", x: b64url(raw.slice(1, 33)), y: b64url(raw.slice(33)) };
    const alg = { name: "ECDH", namedCurve: "P-256" };
    const pair = {
      publicKey: await crypto.subtle.importKey("jwk", jwk, alg, true, []),
      privateKey: await crypto.subtle.importKey("jwk", { ...jwk, d: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw" }, alg, true, ["deriveBits"]),
    };
    const body = await encrypt(
      "When I grow up, I want to be a watermelon",
      "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
      "BTBZMqHH6r4Tts7J_aSIgg",
      { pair, salt: unb64url("DGv6ra1nlYgDCS1FRnbzlw") },
    );
    expect(b64url(body)).toBe(
      "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
  });

  it("firma con una clave que el servicio puede verificar", async () => {
    const keys = await createVapidKeys();
    const header = await vapidHeader("https://web.push.apple.com/abc", "https://www.creativemodularec.com", keys);
    const [, token, k] = header.match(/^vapid t=(.+), k=(.+)$/)!;
    const [h, p, s] = token.split(".");
    expect(JSON.parse(atob(p)).aud).toBe("https://web.push.apple.com");
    const key = await crypto.subtle.importKey("raw", unb64url(k), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    expect(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, unb64url(s), new TextEncoder().encode(`${h}.${p}`))).toBe(true);
  });
});
