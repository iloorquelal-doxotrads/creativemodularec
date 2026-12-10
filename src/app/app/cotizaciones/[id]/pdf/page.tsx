import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageLoading } from "@/components/ui/Card";
import { requireOwner } from "@/lib/auth";
import { isUuid } from "@/lib/forms";
import { getQuoteSettings } from "@/lib/quotes/load";
import { loadSpace } from "../../../modular-studio/load";
import { loadQuote } from "../../load";
import { QuoteDocument } from "../../QuoteDocument";

export const metadata = { title: "Cotización (PDF)" };

export default function Page({ params, searchParams }: PageProps<"/app/cotizaciones/[id]/pdf">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: { params: PageProps<"/app/cotizaciones/[id]/pdf">["params"]; searchParams: PageProps<"/app/cotizaciones/[id]/pdf">["searchParams"] }) {
  await requireOwner();
  const { id } = await params;
  const sp = await searchParams;
  if (!isUuid(id)) notFound();
  const q = await loadQuote(id, typeof sp.v === "string" && isUuid(sp.v) ? sp.v : null);
  if (!q) notFound();
  const [settings, space] = await Promise.all([
    getQuoteSettings(),
    q.space && q.current.show_render ? loadSpace(q.space.id) : Promise.resolve(null),
  ]);
  return <QuoteDocument q={q} settings={settings} space={space} />;
}
