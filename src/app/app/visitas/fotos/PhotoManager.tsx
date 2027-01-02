"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { compressPhoto } from "@/lib/photos";
import { roomTypes, type RoomType } from "@/lib/studio/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { MAX_OWN_PHOTOS, OWN_TITLE_MAX, ownPhotoPath, ownTitles, type OwnKind, type OwnPhoto } from "@/lib/visits/own-photos";
import { card, Chip, input } from "../parts";

const rooms = roomTypes.filter((r) => r.value !== "otro");

export function PhotoManager({ photos }: { photos: (OwnPhoto & { url: string })[] }) {
  const router = useRouter();
  const picker = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<OwnKind>("trabajo");
  const [room, setRoom] = useState<RoomType | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function upload(files: File[]) {
    if (!room) return;
    setDone(null);
    setProblem(null);
    const free = MAX_OWN_PHOTOS - photos.length;
    if (files.length > free) { setProblem(free > 0 ? `Solo caben ${free} fotos más. Elige menos o quita algunas.` : `Ya hay ${MAX_OWN_PHOTOS} fotos. Quita algunas para agregar otras.`); return; }
    const titles = ownTitles(name, room, files.length, photos);
    const storage = createSupabaseBrowserClient().storage.from("fotos");
    let ok = 0;
    for (const [i, file] of files.entries()) {
      setBusy(`Subiendo foto ${i + 1} de ${files.length}…`);
      try {
        const blob = await compressPhoto(file);
        const { error } = await storage.upload(ownPhotoPath(kind, room, crypto.randomUUID(), titles[i]), blob, { contentType: "image/jpeg", upsert: false });
        if (!error) ok++;
      } catch { /* Se cuenta abajo como no subida. */ }
    }
    setBusy(null);
    const failed = files.length - ok;
    if (ok) { setDone(ok === 1 ? "Lista: 1 foto agregada." : `Listas: ${ok} fotos agregadas.`); setName(""); router.refresh(); }
    if (failed) setProblem(`${failed === 1 ? "No se pudo subir 1 foto" : `No se pudieron subir ${failed} fotos`}. Revisa la señal y vuelve a elegir ${failed === 1 ? "la que falta" : "las que faltan"}.`);
  }

  async function remove(p: OwnPhoto) {
    if (!window.confirm(`¿Quitar “${p.title}”? No se puede recuperar.`)) return;
    setDone(null);
    setProblem(null);
    setBusy("Quitando…");
    const { data, error } = await createSupabaseBrowserClient().storage.from("fotos").remove([p.path]);
    setBusy(null);
    if (error || !data?.length) { setProblem("No se pudo quitar la foto. Inténtalo otra vez."); return; }
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <section className={card}>
        <h2 className="text-xl font-bold">Agregar fotos</h2>
        <div>
          <h3 className="mb-2 text-base font-bold">¿De quién es?</h3>
          <div className="flex flex-wrap gap-2">
            <Chip on={kind === "trabajo"} onClick={() => setKind("trabajo")}>Lo hicimos nosotros</Chip>
            <Chip on={kind === "idea"} onClick={() => setKind("idea")}>Es solo una idea</Chip>
          </div>
          <p className="mt-2 text-sm text-ink-muted">{kind === "trabajo" ? "Saldrá en “Trabajos que hemos hecho”." : "Saldrá con la palabra “Referencia”, para que el cliente sepa que no es un trabajo de ustedes."}</p>
        </div>
        <div>
          <h3 className="mb-2 text-base font-bold">¿Qué es?</h3>
          <div className="flex flex-wrap gap-2">{rooms.map((r) => <Chip key={r.value} on={room === r.value} onClick={() => setRoom(r.value)}>{r.label}</Chip>)}</div>
        </div>
        <label className="block text-sm font-semibold text-ink">Nombre (si quieres)
          <input value={name} maxLength={OWN_TITLE_MAX - 5} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Cocina blanca con isla" className={`${input} border-line`} />
        </label>
        <input ref={picker} type="file" accept="image/*" multiple className="hidden" aria-label="Elegir fotos"
          onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) void upload(files); }} />
        <button type="button" disabled={Boolean(busy) || !room} onClick={() => picker.current?.click()} className="min-h-14 w-full rounded-xl bg-brand-blue px-4 text-lg font-bold text-white disabled:opacity-50">{busy ?? "📷 Elegir fotos del celular"}</button>
        {!room ? <p className="text-sm text-ink-muted">Primero marca qué es. Puedes elegir varias fotos a la vez.</p> : null}
        <div aria-live="polite">
          {done ? <p className="text-base font-semibold text-success">{done}</p> : null}
          {problem ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-base text-danger">{problem}</p> : null}
        </div>
      </section>

      {photos.length ? (
        <section className={card}>
          <h2 className="text-xl font-bold">Fotos agregadas ({photos.length})</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((p) => (
              <li key={p.path}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={p.title} loading="lazy" className="aspect-square w-full rounded-xl border border-line object-cover" />
                <span className="mt-1.5 block text-sm font-semibold leading-snug">{p.title}</span>
                <span className="block text-xs text-ink-muted">{rooms.find((r) => r.value === p.room)?.label} · {p.kind === "trabajo" ? "Trabajo nuestro" : "Referencia"}</span>
                <button type="button" disabled={Boolean(busy)} onClick={() => void remove(p)} aria-label={`Quitar ${p.title}`} className="min-h-11 text-sm font-semibold text-danger disabled:opacity-50">Quitar</button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
