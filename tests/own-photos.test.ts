import { describe, expect, it } from "vitest";
import { isReference } from "@/config/reference-photos";
import { readVisitData } from "@/lib/visits/data";
import { OWN_TITLE_MAX, ownPhotoPath, ownTitles, readOwnPhoto } from "@/lib/visits/own-photos";

const id = "22222222-2222-4222-8222-000000000001";
const file = (p: string) => p.split("/")[1];

describe("fotos agregadas desde el celular", () => {
  it("el nombre del archivo guarda tipo, espacio y nombre con tildes", () => {
    for (const title of ["Cocina blanca con península", "Baño ñandú 💡", "?>~ÿ", "ñ".repeat(200)]) {
      const path = ownPhotoPath("trabajo", "cocina", id, title);
      expect(path).toMatch(/^muestrario\/[\w.-]+$/);
      expect(file(path).length).toBeLessThan(255);
      expect(readOwnPhoto(file(path))).toEqual({ path, slug: `foto-${id}`, kind: "trabajo", room: "cocina", title: title.slice(0, OWN_TITLE_MAX) });
    }
  });
  it("una idea ajena siempre cuenta como referencia y un trabajo nuestro no", () => {
    const idea = readOwnPhoto(file(ownPhotoPath("idea", "sala", id, "Panel")))!, own = readOwnPhoto(file(ownPhotoPath("trabajo", "sala", id, "Panel")))!;
    expect([isReference(idea.slug), isReference(own.slug)]).toEqual([true, false]);
    const favorites = [idea, own].map(({ slug, title }) => ({ slug, title }));
    expect(readVisitData({ favorites }, id).favorites).toEqual(favorites);
  });
  it("ignora archivos que no son del muestrario", () => {
    for (const f of [".emptyFolderPlaceholder", `trabajo_garaje_${id}_YQ.jpg`, `trabajo_cocina_${id}_.jpg`, `otro_cocina_${id}_YQ.jpg`, `trabajo_cocina_${id}__w.jpg`]) expect(readOwnPhoto(f), f).toBeNull();
  });
  it("numera sin repetir nombres", () => {
    expect(ownTitles(" Cocina blanca ", "cocina", 1, [])).toEqual(["Cocina blanca"]);
    expect(ownTitles("Cocina blanca", "cocina", 1, [{ title: "Cocina blanca" }])).toEqual(["Cocina blanca 1"]);
    expect(ownTitles("", "bano", 3, [{ title: "Baño 2" }])).toEqual(["Baño 1", "Baño 3", "Baño 4"]);
  });
});
