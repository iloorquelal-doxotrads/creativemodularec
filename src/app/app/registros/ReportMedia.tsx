import type { ReportRow } from "@/lib/reports/load";

/** Audios y fotos de un registro, con sus enlaces temporales. */
export function ReportMedia({ report: r, audios, photos }: { report: ReportRow; audios: Map<string, string>; photos: Map<string, string> }) {
  return (
    <>
      {r.audio_paths.map((p) => audios.get(p)
        ? <audio key={p} controls preload="none" src={audios.get(p)} className="mb-3 w-full" />
        : <p key={p} className="mb-3 text-sm text-ink-muted">Audio no disponible.</p>)}
      {r.photo_paths.length ? (
        <div className="mb-3 grid grid-cols-3 gap-2">
          {r.photo_paths.map((p, i) => photos.get(p) ? (
            <a key={p} href={photos.get(p)} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photos.get(p)} alt={`Foto ${i + 1}`} loading="lazy" className="aspect-square w-full rounded-lg border border-line object-cover" />
            </a>
          ) : null)}
        </div>
      ) : null}
    </>
  );
}
