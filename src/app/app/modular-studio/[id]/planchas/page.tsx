import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageLoading } from "@/components/ui/Card";
import { requireStaff } from "@/lib/auth";
import { isUuid } from "@/lib/forms";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DEFAULT_SHEET } from "@/lib/studio/sheets";
import { loadSpace } from "../../load";
import { SheetsDocument, parseSheetParams } from "../../SheetsDocument";

export const metadata = { title: "Planchas y cortes" };

export default function Page({ params, searchParams }: PageProps<"/app/modular-studio/[id]/planchas">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

/** Medida de la plancha del tablero por defecto de Cotizaciones (si tiene medidas). */
async function defaultBoardSize(): Promise<{ length: number; width: number; name: string | null }> {
  const supabase = await createSupabaseServerClient();
  const { data: s } = await supabase.from("quote_settings").select("default_board_material_id").maybeSingle();
  const id = s?.default_board_material_id as string | null | undefined;
  if (id) {
    const { data: m } = await supabase.from("materials").select("name, width_mm, length_mm").eq("id", id).maybeSingle();
    if (m?.width_mm && m.length_mm) {
      const a = Number(m.width_mm), b = Number(m.length_mm);
      return { length: Math.max(a, b), width: Math.min(a, b), name: m.name as string };
    }
  }
  return { length: DEFAULT_SHEET.length, width: DEFAULT_SHEET.width, name: null };
}

async function Content({ params, searchParams }: {
  params: PageProps<"/app/modular-studio/[id]/planchas">["params"];
  searchParams: PageProps<"/app/modular-studio/[id]/planchas">["searchParams"];
}) {
  await requireStaff();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [s, board, sp] = await Promise.all([loadSpace(id), defaultBoardSize(), searchParams]);
  if (!s) notFound();
  return <SheetsDocument s={s} settings={parseSheetParams(sp, board)} boardName={board.name} />;
}
