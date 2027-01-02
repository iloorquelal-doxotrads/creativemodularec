"use client";

import { useRef, useState } from "react";
import { referenceImage, referencePhotos } from "@/config/reference-photos";
import { site } from "@/config/site";
import { paymentTerms, processSteps } from "@/config/site-content";
import { roomTypes, type RoomType } from "@/lib/studio/types";
import {
  categoriesByRoom, colorLabel, extrasByRoom, handleOptions, MAX_MIXES, mixParts, mixText, sameMix, sampleColors, sampleImage, visitStyles,
  type Mix, type ShowContent, type ShowWork,
} from "@/lib/visits/ideas";
import type { VisitData } from "@/lib/visits/data";
import { MixScene } from "./MixScene";
import { card, Chip } from "./parts";

export type Likes = Pick<VisitData, "styles" | "favorites" | "mixes" | "extras">;

function Heart({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" aria-pressed={on} aria-label={`Le gusta: ${label}`} onClick={onClick}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-xl shadow-sm ${on ? "border-danger bg-danger text-white" : "border-line bg-white text-danger"}`}>{on ? "♥" : "♡"}</button>
  );
}
const toggle = <T,>(list: T[], item: T, same: (a: T, b: T) => boolean = Object.is) => (list.some((x) => same(x, item)) ? list.filter((x) => !same(x, item)) : [...list, item]);

/** Todo lo que se le puede enseñar al cliente. Lo que marca queda en su visita. */
export function ShowCase({ room: visitRoom, likes, onLikes, content }: { room: RoomType | null; likes: Likes; onLikes: (fn: (l: Likes) => Likes) => void; content: ShowContent }) {
  const [picked, setPicked] = useState<RoomType | null>(null);
  const room = picked ?? visitRoom ?? "cocina";
  const [mix, setMix] = useState<Mix>(() => likes.mixes[0] ?? visitStyles[2].mix);
  const [part, setPart] = useState<(typeof mixParts)[number]["key"]>("front");
  const [work, setWork] = useState<ShowWork | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const tester = useRef<HTMLElement>(null);
  const saved = likes.mixes.some((m) => sameMix(m, mix));
  const isFavorite = (w: ShowWork) => likes.favorites.some((f) => f.slug === w.slug);
  const like = (w: ShowWork) => onLikes((l) => ({ ...l, favorites: toggle(l.favorites, { slug: w.slug, title: w.title }, (a, b) => a.slug === b.slug) }));
  const first = categoriesByRoom[room];
  const references: (ShowWork & { credit?: string; url?: string })[] = [...content.ideas.filter((i) => i.room === room), ...referencePhotos.filter((r) => r.room === room).map((r) => ({
    slug: r.slug, title: r.title, category: null, summary: `Estilo ${r.style.toLowerCase()}. Foto de referencia: no es un trabajo nuestro.`, details: [],
    thumb: referenceImage(r.slug), image: referenceImage(r.slug), alt: `Foto de referencia: ${r.title}`, credit: `Foto: ${r.author} / ${r.source}`, url: r.url,
  }))];
  const fits = (w: ShowWork) => Number(w.room === room || first.includes(w.category ?? ""));
  const works = [...content.works].sort((a, b) => fits(b) - fits(a));

  return (
    <div className="space-y-4">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Tipo de espacio">
        {roomTypes.filter((r) => r.value !== "otro").map((r) => (
          <button key={r.value} type="button" aria-pressed={room === r.value} onClick={() => setPicked(r.value)}
            className={`min-h-11 shrink-0 rounded-full border px-4 text-base ${room === r.value ? "border-brand-deep bg-brand-deep font-bold text-white" : "border-line bg-white"}`}>{r.label}</button>
        ))}
      </div>

      <section className={card}>
        <div><h2 className="text-xl font-bold">Trabajos que hemos hecho</h2><p className="text-sm text-ink-muted">Toca una foto para verla grande. Marca ♡ en lo que le guste.</p></div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {works.map((w) => (
            <li key={w.slug} className="relative">
              <button type="button" onClick={() => { setWork(w); dialog.current?.showModal(); }} className="block w-full text-left">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={w.thumb} alt={w.alt} loading="lazy" className="aspect-square w-full rounded-xl border border-line object-cover" />
                <span className="mt-1.5 block text-sm font-semibold leading-snug">{w.title}</span>
              </button>
              <span className="absolute right-1.5 top-1.5"><Heart on={isFavorite(w)} onClick={() => like(w)} label={w.title} /></span>
            </li>
          ))}
        </ul>
        {site.instagram ? <a href={`https://instagram.com/${site.instagram}`} target="_blank" rel="noreferrer" className="flex min-h-14 w-full items-center justify-center rounded-xl border border-brand-deep px-4 text-center text-base font-bold text-brand-deep">Ver más en nuestro Instagram</a> : null}
      </section>

      {references.length ? (
        <section className={card}>
          <div><h2 className="text-xl font-bold">Ideas de referencia</h2><p className="text-sm text-ink-muted">Fotos de otros espacios, para inspirarse. No son trabajos nuestros.</p></div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {references.map((r) => (
              <li key={r.slug} className="relative">
                <button type="button" onClick={() => { setWork(r); dialog.current?.showModal(); }} className="block w-full text-left">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={r.thumb} alt={r.alt} loading="lazy" className="aspect-square w-full rounded-xl border border-line object-cover" />
                  <span className="mt-1.5 block text-sm font-semibold leading-snug">{r.title}</span>
                </button>
                {r.url ? <a href={r.url} target="_blank" rel="noreferrer" className="block text-xs text-ink-muted">{r.credit}</a> : null}
                <span className="absolute left-1.5 top-1.5 rounded bg-white/95 px-1.5 py-0.5 text-xs font-bold text-brand-deep">Referencia</span>
                <span className="absolute right-1.5 top-1.5"><Heart on={isFavorite(r)} onClick={() => like(r)} label={r.title} /></span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className={card}>
        <div><h2 className="text-xl font-bold">Estilos</h2><p className="text-sm text-ink-muted">Dibujos de referencia, no son trabajos terminados.</p></div>
        <ul className="grid gap-4 sm:grid-cols-2">
          {visitStyles.map((s) => (
            <li key={s.name} className="overflow-hidden rounded-xl border border-line">
              <MixScene mix={s.mix} room={room} />
              <div className="flex items-start justify-between gap-3 p-3">
                <div><h3 className="text-lg font-bold">{s.name}</h3><p className="text-sm text-ink-muted">{s.body}</p>
                  <button type="button" onClick={() => { setMix(s.mix); tester.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }} className="min-h-11 text-base font-semibold text-brand-blue">Cambiar colores →</button>
                </div>
                <Heart on={likes.styles.includes(s.name)} onClick={() => onLikes((l) => ({ ...l, styles: toggle(l.styles, s.name) }))} label={s.name} />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section ref={tester} className={`${card} scroll-mt-32`}>
        <div><h2 className="text-xl font-bold">Probar colores</h2><p className="text-sm text-ink-muted">Tonos aproximados. El color final se elige con la muestra física.</p></div>
        <MixScene mix={mix} room={room} className="rounded-xl border border-line" />
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Parte del mueble">
          {mixParts.map((p) => <button key={p.key} type="button" aria-pressed={part === p.key} onClick={() => setPart(p.key)} className={`min-h-12 rounded-xl border px-1 text-sm font-semibold ${part === p.key ? "border-brand-deep bg-brand-deep text-white" : "border-line bg-white"}`}>{p.label}</button>)}
        </div>
        <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {sampleColors.map((c) => (
            <li key={c.key}>
              <button type="button" aria-pressed={mix[part] === c.key} onClick={() => setMix({ ...mix, [part]: c.key })} className="w-full text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={sampleImage(c.key)} alt="" loading="lazy" className={`aspect-square w-full rounded-lg object-cover ${mix[part] === c.key ? "outline outline-4 outline-offset-1 outline-brand-blue" : "border border-line"}`} />
                <span className={`mt-1 block text-xs leading-tight ${mix[part] === c.key ? "font-bold" : ""}`}>{c.label}</span>
              </button>
            </li>
          ))}
        </ul>
        <div>
          <h3 className="mb-2 text-base font-bold">Jaladeras</h3>
          <div className="flex flex-wrap gap-2">
            {handleOptions.map((h) => (
              <Chip key={h.key} on={mix.handle === h.key} onClick={() => setMix({ ...mix, handle: h.key })}>
                {h.hex ? <span aria-hidden className="mr-2 inline-block h-4 w-4 rounded-full border border-slate-400 align-[-2px]" style={{ background: h.hex }} /> : null}{h.label}
              </Chip>
            ))}
            <Chip on={mix.led} onClick={() => setMix({ ...mix, led: !mix.led })}>💡 Luz LED</Chip>
          </div>
        </div>
        <button type="button" disabled={!saved && likes.mixes.length >= MAX_MIXES} onClick={() => onLikes((l) => ({ ...l, mixes: toggle(l.mixes, mix, sameMix) }))}
          className={`min-h-14 w-full rounded-xl px-4 text-lg font-bold disabled:opacity-50 ${saved ? "border border-danger bg-white text-danger" : "bg-brand-blue text-white"}`}>{saved ? "♥ Guardada. Tocar para quitar" : "♡ Le gusta esta combinación"}</button>
        {likes.mixes.length ? (
          <ul className="grid grid-cols-2 gap-3">
            {likes.mixes.map((m) => (
              <li key={mixText(m)}>
                <button type="button" onClick={() => setMix(m)} className="block w-full text-left"><MixScene mix={m} room={room} className="rounded-lg border border-line" />
                  <span className="mt-1 block text-xs text-ink-muted">{colorLabel(m.front)} · {colorLabel(m.body)} · {colorLabel(m.top)}</span></button>
              </li>
            ))}
          </ul>
        ) : null}
        {likes.mixes.length >= MAX_MIXES && !saved ? <p className="text-sm text-ink-muted">Ya hay {MAX_MIXES} guardadas. Toca una y quítala para guardar otra.</p> : null}
      </section>

      <section className={card}>
        <div><h2 className="text-xl font-bold">¿Qué le gustaría que tenga?</h2><p className="text-sm text-ink-muted">Marca lo que pida. Lo confirmamos en la cotización.</p></div>
        <div className="flex flex-wrap gap-2">
          {[...new Set([...extrasByRoom[room], ...likes.extras])].map((x) => <Chip key={x} on={likes.extras.includes(x)} onClick={() => onLikes((l) => ({ ...l, extras: toggle(l.extras, x) }))}>{x}</Chip>)}
        </div>
      </section>

      <section className={card}>
        <h2 className="text-xl font-bold">Cómo trabajamos</h2>
        <ol className="space-y-3">
          {processSteps.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-deep font-bold text-white">{i + 1}</span>
              <div><h3 className="text-base font-bold">{s.title}</h3><p className="text-base">{s.body}</p></div>
            </li>
          ))}
        </ol>
        <div className="rounded-xl bg-blue-50 p-3"><h3 className="text-base font-bold">Condiciones de pago</h3><p className="text-base">{paymentTerms}</p></div>
      </section>

      {content.reviews.length ? (
        <section className={card}>
          <h2 className="text-xl font-bold">Lo que dicen nuestros clientes</h2>
          {content.reviews.map((r) => <blockquote key={r.id} className="text-base">“{r.body}”<footer className="mt-1 text-sm font-semibold text-ink-muted">{r.name}</footer></blockquote>)}
        </section>
      ) : null}

      {content.articles.length ? (
        <section className={card}>
          <h2 className="text-xl font-bold">Tendencias y consejos</h2>
          <ul className="divide-y divide-line">
            {content.articles.map((a) => (
              <li key={a.slug}><a href={`/tendencias/${a.slug}`} target="_blank" rel="noreferrer" className="block py-3"><span className="block text-base font-semibold text-brand-blue">{a.title}</span><span className="block text-sm text-ink-muted">{a.excerpt}</span></a></li>
            ))}
          </ul>
        </section>
      ) : null}

      <dialog ref={dialog} onClose={() => setWork(null)} onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }} aria-label={work?.title}
        className="m-auto max-h-[92dvh] w-[min(94vw,42rem)] overflow-y-auto rounded-2xl p-0 backdrop:bg-black/80">
        {work ? (
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={work.image} alt={work.alt} className="w-full object-contain" />
            <div className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-3"><h2 className="text-xl font-bold">{work.title}</h2><Heart on={isFavorite(work)} onClick={() => like(work)} label={work.title} /></div>
              {work.summary ? <p className="text-base">{work.summary}</p> : null}
              {work.details.length ? <ul className="list-disc space-y-1 pl-5 text-base">{work.details.map((x) => <li key={x}>{x}</li>)}</ul> : null}
              <button type="button" onClick={() => dialog.current?.close()} className="min-h-14 w-full rounded-xl border border-brand-deep text-base font-bold text-brand-deep">Cerrar</button>
            </div>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}
