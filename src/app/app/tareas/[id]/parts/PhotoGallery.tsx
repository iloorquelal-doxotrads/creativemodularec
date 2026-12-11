import { formatDateTime } from "@/lib/dates";
import type { PhotoRow } from "@/lib/operations/load";
import { deletePhoto } from "../../photo-actions";

export function PhotoGallery({ photos, names, canDelete }: { photos: PhotoRow[]; names: Map<string, string>; canDelete: (p: PhotoRow) => boolean }) {
  if (!photos.length) return <p className="text-sm text-ink-muted">Sin fotos todavía.</p>;
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {photos.map((p) => (
        <li key={p.id} className="overflow-hidden rounded-lg border border-line bg-slate-50">
          {p.url ? (
            <a href={p.url} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={p.caption ?? "Foto"} loading="lazy" className="aspect-square w-full object-cover" />
            </a>
          ) : <div className="flex aspect-square items-center justify-center text-xs text-ink-muted">No disponible</div>}
          <div className="px-2 py-1 text-xs">
            {p.caption ? <p className="font-medium">{p.caption}</p> : null}
            <p className="text-ink-muted">{names.get(p.created_by ?? "") ?? ""} · {formatDateTime(p.created_at)}</p>
            {canDelete(p) ? (
              <form action={deletePhoto.bind(null, p.id)}><button className="text-ink-muted hover:text-danger">Quitar</button></form>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
