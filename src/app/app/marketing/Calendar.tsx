import Link from "next/link";
import { postChannels, postChannelIcon, postStatuses, postStatusTone } from "@/config/growth";
import { Badge, Card } from "@/components/ui/Card";
import { buttonClasses } from "@/components/ui/Button";
import { formatShortDate } from "@/lib/dates";
import { monthWeeks, shiftMonth } from "@/lib/growth/calendar";
import { splitLinks, type PostMedia } from "@/lib/growth/media";
import { markPublished } from "./actions";
import { CopyText } from "./CopyText";
import { MediaBox } from "./MediaBox";

export type CalendarItem = {
  id: string; title: string; channel: string; status: string; planned_on: string | null; published_on: string | null;
  portfolio_item_id: string | null; caption: string | null; notes: string | null; link: string | null;
};

const monthFmt = new Intl.DateTimeFormat("es-EC", { timeZone: "UTC", month: "long", year: "numeric" });
const dayFmt = new Intl.DateTimeFormat("es-EC", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const arrow = "flex h-11 w-11 items-center justify-center rounded-full border border-line text-xl text-brand-deep hover:bg-blue-50";

const isLate = (p: CalendarItem, today: string) => p.status !== "publicada" && !!p.planned_on && p.planned_on < today;

export function MonthGrid({ month, day, today, byDay }: { month: string; day: string; today: string; byDay: Map<string, CalendarItem[]> }) {
  return (
    <Card className="!p-3 sm:!p-5">
      <div className="mb-3 flex items-center justify-between">
        <Link href={`/app/marketing?mes=${shiftMonth(month, -1)}`} scroll={false} aria-label="Mes anterior" className={arrow}>‹</Link>
        <h2 className="text-lg font-bold first-letter:uppercase">{monthFmt.format(new Date(`${month}-01T12:00:00Z`))}</h2>
        <Link href={`/app/marketing?mes=${shiftMonth(month, 1)}`} scroll={false} aria-label="Mes siguiente" className={arrow}>›</Link>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-ink-muted" aria-hidden>
        {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => <span key={d}>{d}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {monthWeeks(month).flat().map((d) => {
          if (!d.startsWith(month)) return <span key={d} />;
          const posts = byDay.get(d) ?? [];
          const done = posts.length > 0 && posts.every((p) => p.status === "publicada");
          const late = posts.some((p) => isLate(p, today));
          const look = d === day ? "border-brand-blue bg-brand-blue text-white"
            : done ? "border-emerald-200 bg-emerald-50 text-success"
            : late ? "border-red-200 bg-red-50 text-danger"
            : posts.length ? "border-blue-200 bg-blue-50 text-brand-deep" : "border-transparent text-ink-muted hover:bg-slate-50";
          return (
            <Link key={d} href={`/app/marketing?dia=${d}`} scroll={false} aria-current={d === day ? "date" : undefined}
              aria-label={`${formatShortDate(d)}: ${posts.length ? posts.map((p) => p.title).join("; ") : "nada planeado"}`}
              className={`flex h-14 flex-col items-center justify-center rounded-lg border sm:h-16 ${look}`}>
              <span className={`text-sm ${posts.length || d === day ? "font-bold" : ""} ${d === today ? "underline decoration-2 underline-offset-4" : ""}`}>{Number(d.slice(8))}</span>
              <span className="h-4 text-xs leading-4" aria-hidden>{done ? "✓" : posts.slice(0, 3).map((p) => postChannelIcon[p.channel]).join("")}</span>
            </Link>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-ink-muted">🎬 reel · 🖼️ publicación o carrusel · ⭕ historia · verde: ya subido · rojo: atrasado</p>
    </Card>
  );
}

export function DayPosts({ day, today, posts, media, next }: {
  day: string; today: string; posts: CalendarItem[]; media: Map<string, PostMedia[]>; next: { day: string; title: string } | null;
}) {
  return (
    <section id="dia" className="space-y-3">
      <h2 className="text-lg font-bold first-letter:uppercase">{day === today ? "Hoy, " : ""}{dayFmt.format(new Date(`${day}T12:00:00Z`))}</h2>
      {posts.map((p) => (
        <Card key={p.id}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-ink-muted">{postChannelIcon[p.channel]} {postChannels.label(p.channel)}</p>
            <Badge tone={isLate(p, today) ? "red" : postStatusTone[p.status]}>{isLate(p, today) ? "Atrasada" : postStatuses.label(p.status)}</Badge>
          </div>
          <h3 className="mb-3 text-lg font-bold">{p.title}</h3>
          <div className="space-y-4">
            <MediaBox postId={p.id} media={media.get(p.id) ?? []} />
            {p.caption ? (
              <div className="space-y-2">
                <p className="whitespace-pre-wrap break-words rounded-lg bg-surface-muted p-3 text-sm">{p.caption}</p>
                <CopyText text={p.caption} />
              </div>
            ) : null}
            {p.notes ? (
              <div className="text-sm">
                <p className="font-semibold text-brand-deep">Cómo subirla</p>
                <p className="mt-1 whitespace-pre-wrap break-words">
                  {splitLinks(p.notes).map((t, i) => t.href
                    ? <a key={i} href={t.href} target="_blank" rel="noreferrer" className="font-semibold text-brand-blue underline">abrir ↗</a>
                    : <span key={i}>{t.text}</span>)}
                </p>
              </div>
            ) : null}
            <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
              {p.status === "publicada"
                ? p.link ? <a href={p.link} target="_blank" rel="noreferrer" className="text-sm font-semibold text-brand-blue">Ver publicación ↗</a> : null
                : <form action={markPublished.bind(null, p.id)}><button className={buttonClasses("primary", "!bg-success")}>✓ Ya la subí</button></form>}
              <Link href={`/app/marketing/${p.id}`} className="py-2 text-sm font-semibold text-brand-blue">Editar o cambiar fecha</Link>
            </div>
          </div>
        </Card>
      ))}
      {!posts.length ? (
        <Card>
          <p className="text-sm text-ink-muted">No hay nada planeado para este día.</p>
          {next ? <Link href={`/app/marketing?dia=${next.day}`} scroll={false} className="mt-2 inline-block py-1 text-sm font-semibold text-brand-blue">Lo siguiente: {formatShortDate(next.day)}, {next.title} →</Link> : null}
        </Card>
      ) : null}
    </section>
  );
}
