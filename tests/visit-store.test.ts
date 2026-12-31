import { describe, expect, it, vi } from "vitest";
import { readVisitData, type VisitData } from "@/lib/visits/data";
import { VisitStore } from "@/lib/visits/store";

const id = "11111111-1111-4111-8111-111111111111";
const base = (over: Partial<VisitData> = {}) => ({ ...readVisitData({}, id), ...over });
const colors = (c: string) => (d: VisitData) => ({ ...d, wants: { ...d.wants, colors: c } });
function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), size: () => m.size };
}
const make = (over: Partial<ConstructorParameters<typeof VisitStore>[0]> = {}) => new VisitStore({
  id, version: 0, data: base(), device: "a", storage: memory(), upload: async () => true, delay: 1e6, retry: 1e6,
  save: async (_i, v) => ({ ok: true, version: v + 1 }), ...over,
});

describe("guardado de la visita", () => {
  it("sin señal conserva lo escrito en el teléfono y lo recupera al volver a abrir", async () => {
    const storage = memory();
    const s = make({ storage, save: async () => { throw new Error("sin red"); } });
    s.update(colors("blanco"));
    expect(await s.flush()).toBe(false);
    expect(s.get().save).toBe("sin_senal");
    const again = make({ storage });
    expect(again.get().data.wants.colors).toBe("blanco");
    expect(await again.flush()).toBe(true);
    expect(storage.size()).toBe(0);
  });

  it("si se cortó la respuesta, reconoce su propio guardado y sigue", async () => {
    const save = vi.fn()
      .mockResolvedValueOnce({ ok: false, reason: "changed", version: 1, data: base({ device: "a" }) })
      .mockResolvedValueOnce({ ok: true, version: 2 });
    const s = make({ save });
    s.update(colors("gris"));
    expect(await s.flush()).toBe(true);
    expect(s.version).toBe(2);
  });

  it("si cambió en otro teléfono, pregunta y respeta lo elegido", async () => {
    for (const keep of ["mine", "theirs"] as const) {
      const save = vi.fn()
        .mockResolvedValueOnce({ ok: false, reason: "changed", version: 5, data: colors("azul")(base({ device: "b" })) })
        .mockResolvedValue({ ok: true, version: 6 });
      const s = make({ save });
      s.update(colors("rojo"));
      expect(await s.flush()).toBe(false);
      expect(s.get().conflict?.version).toBe(5);
      s.resolve(keep);
      expect(await s.flush()).toBe(true);
      expect(s.get().data.wants.colors).toBe(keep === "mine" ? "rojo" : "azul");
      expect(save).toHaveBeenCalledTimes(keep === "mine" ? 2 : 1);
    }
  });

  it("no pierde lo que se escribe mientras se está guardando", async () => {
    const sent: string[] = [];
    const s = make({ save: async (_i, v, d) => { sent.push(d.wants.colors); if (sent.length === 1) s.update(colors("dos")); return { ok: true, version: v + 1 }; } });
    s.update(colors("uno"));
    expect(await s.flush()).toBe(true);
    expect(sent).toEqual(["uno", "dos"]);
  });

  it("una foto que falla queda pendiente y se agrega al reintentar, sin frenar a las demás", async () => {
    let online = false;
    const s = make({ upload: async (u) => online || u.key === "2" });
    const photo = (key: string) => ({ key, bucket: "fotos" as const, path: key, blob: new Blob(), type: "image/jpeg", preview: null, attach: (d: VisitData) => ({ ...d, generalPhotos: [...d.generalPhotos, key] }) });
    s.retryNow(); // sin nada pendiente no debe trabar las siguientes
    s.addUpload(photo("1"));
    s.addUpload(photo("2"));
    await vi.waitFor(() => expect(s.get().uploading).toBe(false));
    expect(s.get().uploads.map((u) => u.key)).toEqual(["1"]);
    expect(s.get().data.generalPhotos).toEqual(["2"]);
    online = true;
    s.retryNow();
    await vi.waitFor(() => expect(s.get().data.generalPhotos).toEqual(["2", "1"]));
  });
});
