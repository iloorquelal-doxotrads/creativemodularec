import { Suspense } from "react";
import Link from "next/link";
import { leadSources } from "@/config/domain";
import { postChannels, postStatuses, postStatusTone } from "@/config/growth";
import { ActionForm } from "@/components/ui/ActionForm";
import { BarList } from "@/components/ui/BarList";
import { buttonClasses } from "@/components/ui/Button";
import { Badge, Card, CardTitle, PageHeader, PageLoading, Stat } from "@/components/ui/Card";
import { requireOwner } from "@/lib/auth";
import { addDays, formatDate, todayInEcuador } from "@/lib/dates";
import { groupByDay, pickDay } from "@/lib/growth/calendar";
import { getPostMedia } from "@/lib/growth/media-load";
import { portfolioPhotoUrl } from "@/lib/public/data";
import { formatMoney } from "@/lib/quotes/calc";
import { countBy } from "@/lib/reports/calc";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createPost, planFromPortfolio } from "./actions";
import { DayPosts, MonthGrid, type CalendarItem } from "./Calendar";
import { PostFields } from "./PostFields";

export const metadata = { title: "Marketing" };

export default function Page({ searchParams }: PageProps<"/app/marketing">) {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Marketing" subtitle="Qué publicar, cuándo y con qué fotos reales. Y de dónde llegan los clientes."
        actions={<Link href="/app/sitio-web" className={buttonClasses("secondary")}>Fotos del portafolio</Link>} />
      <Suspense fallback={<PageLoading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type Post = CalendarItem;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function Content({ searchParams }: { searchParams: PageProps<"/app/marketing">["searchParams"] }) {
  await requireOwner();
  const today = todayInEcuador();
  const since = addDays(today, -90);
  const supabase = await createSupabaseServerClient();
  const [{ data: posts }, { data: items }, { data: delivered }, { data: leads }, { data: spend }] = await Promise.all([
    supabase.from("marketing_posts").select("id, title, channel, status, planned_on, published_on, portfolio_item_id, caption, notes, link").order("planned_on", { ascending: false, nullsFirst: true }).limit(500),
    supabase.from("portfolio_items").select("id, title, project_id, portfolio_photos(path, sort)").order("created_at", { ascending: false }),
    supabase.from("projects").select("id, code, name, actual_delivery").in("status", ["entregado", "posventa", "cerrado"]).gte("actual_delivery", since).order("actual_delivery", { ascending: false }),
    supabase.from("leads").select("source").gte("created_at", `${since}T00:00:00-05:00`),
    supabase.from("transactions").select("amount, reverses_id").eq("kind", "gasto").eq("category", "marketing").gte("occurred_on", since),
  ]);
  // Se piden las más nuevas primero (por si algún día pasan de 500) y se muestran en orden de fecha.
  const list = ((posts ?? []) as Post[]).sort((a, b) => (a.planned_on ?? "9999").localeCompare(b.planned_on ?? "9999"));
  const upcoming = list.filter((p) => ["idea", "preparando", "programada"].includes(p.status));
  const done = list.filter((p) => p.status === "publicada").sort((a, b) => (b.published_on ?? "").localeCompare(a.published_on ?? ""));
  const usedItems = new Set(list.map((p) => p.portfolio_item_id).filter(Boolean));
  const allItems = (items ?? []) as { id: string; title: string; project_id: string | null; portfolio_photos: { path: string; sort: number }[] }[];
  const ideas = allItems.filter((i) => i.portfolio_photos.length && !usedItems.has(i.id));
  const withPortfolio = new Set(allItems.map((i) => i.project_id).filter(Boolean));
  const noPhotos = (delivered ?? []).filter((p) => !withPortfolio.has(p.id as string));
  const bySource = countBy((leads ?? []) as { source: string }[], (l) => l.source);
  const spent = (spend ?? []).reduce((s, t) => s + Number(t.amount) * (t.reverses_id ? -1 : 1), 0);
  const publishedRecent = done.filter((p) => (p.published_on ?? "") >= since).length;

  const params = await searchParams;
  const byDay = groupByDay(list);
  const { month, day } = pickDay({ mes: one(params.mes), dia: one(params.dia) }, today, byDay.keys());
  const dayPosts = byDay.get(day) ?? [];
  const media = new Map(await Promise.all(dayPosts.map(async (p) => [p.id, await getPostMedia(p.id)] as const)));
  const following = upcoming.find((p) => p.planned_on && p.planned_on > day);
  const undated = upcoming.filter((p) => !p.planned_on).length;

  return (
    <div className="space-y-4">
      <MonthGrid month={month} day={day} today={today} byDay={byDay} />
      <DayPosts day={day} today={today} posts={dayPosts} media={media}
        next={following?.planned_on ? { day: following.planned_on, title: following.title } : null} />

      <Card>
        <details key={day}>
          <summary className="cursor-pointer font-heading font-bold text-brand-deep">+ Agregar algo para este día</summary>
          <div className="mt-4">
            <ActionForm action={createPost} submitLabel="Guardar">
              <PostFields v={{ planned_on: day }} items={allItems.map((i) => ({ id: i.id, title: i.title }))} />
            </ActionForm>
          </div>
        </details>
      </Card>

      <Card>
        <details>
          <summary className="cursor-pointer font-heading font-bold text-brand-deep">Ver todo en lista ({upcoming.length}{undated ? `, ${undated} sin fecha` : ""})</summary>
          <div className="mt-3"><PostList rows={upcoming} today={today} empty="No hay publicaciones planeadas." /></div>
        </details>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Por publicar" value={upcoming.length} />
        <Stat label="Publicadas (90 días)" value={publishedRecent} />
        <Stat label="Prospectos (90 días)" value={(leads ?? []).length} href="/app/prospectos" />
        <Stat label="Gasto en publicidad (90 días)" value={formatMoney(spent)} hint="Gastos de tipo Marketing en Finanzas" />
      </div>

      {ideas.length || noPhotos.length ? (
        <Card>
          <CardTitle>💡 Material listo para usar</CardTitle>
          {ideas.length ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {ideas.map((i) => {
                const cover = [...i.portfolio_photos].sort((a, b) => a.sort - b.sort)[0];
                return (
                  <li key={i.id} className="flex gap-3 rounded-xl border border-line p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={portfolioPhotoUrl(cover.path)} alt="" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
                    <div className="min-w-0 space-y-1">
                      <p className="truncate font-semibold text-brand-deep">{i.title}</p>
                      <p className="text-xs text-ink-muted">{i.portfolio_photos.length} foto(s), sin publicación planeada</p>
                      <form action={planFromPortfolio.bind(null, i.id)}><button className="text-sm font-semibold text-brand-blue">+ Planear publicación</button></form>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {noPhotos.length ? (
            <div className={ideas.length ? "mt-4 border-t border-line pt-4" : ""}>
              <p className="mb-2 text-sm font-semibold">Entregados sin fotos en el portafolio:</p>
              <ul className="space-y-1 text-sm">
                {noPhotos.map((p) => (
                  <li key={p.id as string} className="flex justify-between gap-2">
                    <span>{p.code as string} · {p.name as string} <span className="text-ink-muted">({formatDate(p.actual_delivery as string)})</span></span>
                    <Link href={`/app/sitio-web?proyecto=${p.id}#nuevo`} className="shrink-0 font-semibold text-brand-blue">📷 Subir fotos</Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>
      ) : null}

      <Card>
        <BarList title="De dónde llegaron los prospectos (últimos 90 días)" emptyText="Sin prospectos en los últimos 90 días."
          rows={bySource.map((r) => ({ label: leadSources.label(r.key), value: r.count, href: "/app/prospectos" }))} />
        <p className="mt-3 text-xs text-ink-muted">Sale del campo “Origen” de cada prospecto. Anótalo siempre para saber qué red trae clientes.</p>
      </Card>

      {done.length ? (
        <Card>
          <details>
            <summary className="cursor-pointer font-heading font-bold text-brand-deep">Publicadas ({done.length})</summary>
            <div className="mt-3"><PostList rows={done} today={today} empty="" /></div>
          </details>
        </Card>
      ) : null}
    </div>
  );
}

function PostList({ rows, today, empty }: { rows: Post[]; today: string; empty: string }) {
  if (!rows.length) return <p className="text-sm text-ink-muted">{empty}</p>;
  return (
    <ul className="divide-y divide-line">
      {rows.map((p) => {
        const date = p.status === "publicada" ? p.published_on : p.planned_on;
        const late = p.status !== "publicada" && p.planned_on && p.planned_on < today;
        return (
          <li key={p.id}>
            <Link href={`/app/marketing/${p.id}`} className="flex items-center justify-between gap-3 py-3 hover:bg-blue-50/50">
              <span className="min-w-0">
                <span className="block font-semibold text-brand-deep">{p.title}</span>
                <span className={`text-xs ${late ? "font-semibold text-danger" : "text-ink-muted"}`}>
                  {postChannels.label(p.channel)} · {date ? formatDate(date) : "sin fecha"}{late ? " · atrasada" : ""}
                </span>
              </span>
              <Badge tone={postStatusTone[p.status]}>{postStatuses.label(p.status)}</Badge>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
