"use server";

import { refresh } from "next/cache";
import { MAX_AUDIO_BYTES, reportKinds, type ReportKind } from "@/config/reports";
import { requireOwner, requireStaff } from "@/lib/auth";
import { dbErrorMessage, FormError, isUuid, oneOf, text, toFormState, uuidOrNull, type FormState } from "@/lib/forms";
import { todayInEcuador } from "@/lib/dates";
import { normalizePhone } from "@/lib/phone";
import { classifyReport, guessProject, type ProjectHint } from "@/lib/reports/classify";
import { checkItems, parseDraft, resolvePlan, type PlanItem } from "@/lib/reports/plan";
import { transcribe } from "@/lib/reports/transcribe";
import { understand } from "@/lib/reports/understand";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SavedReport = { id: string; kind: ReportKind; body: string | null; audios: number; photos: number };
export type SendResult = { report?: SavedReport; error?: string };
export type SendInput = { reportId?: string; audioPath?: string; photoPaths?: string[]; text?: string };

const FAILED = "No se pudo guardar. Toca “Intentar otra vez”.";
const file = "[0-9a-f-]{36}\\.[a-z0-9]{3,4}$";

/**
 * Guarda lo que la persona contó. Los archivos ya están en Storage. Repetir
 * la llamada con el mismo archivo no lo duplica (por si se cortó la señal).
 */
export async function sendReport(input: SendInput): Promise<SendResult> {
  const user = await requireStaff();
  const audio = input.audioPath ?? null;
  const photos = (input.photoPaths ?? []).slice(0, 10);
  const typed = typeof input.text === "string" ? input.text.trim().slice(0, 3000) : "";
  if (audio && !new RegExp(`^${user.id}/${file}`).test(audio)) return { error: "Audio no válido." };
  if (photos.some((p) => !new RegExp(`^registros/${user.id}/${file}`).test(p))) return { error: "Foto no válida." };
  if (input.reportId && !isUuid(input.reportId)) return { error: "Registro no válido." };
  if (!audio && !photos.length && !typed) return { error: "No hay nada que guardar." };

  const supabase = await createSupabaseServerClient();
  const select = "id, kind, body, audio_paths, photo_paths, project_id";
  type Row = { id: string; kind: ReportKind; body: string | null; audio_paths: string[]; photo_paths: string[]; project_id: string | null };
  const out = (r: Row): SendResult => ({ report: { id: r.id, kind: r.kind, body: r.body, audios: r.audio_paths.length, photos: r.photo_paths.length } });

  if (audio || photos.length) {
    const col = audio ? "audio_paths" : "photo_paths";
    const { data: same } = await supabase.from("field_reports").select(select).contains(col, [audio ?? photos[0]]).limit(1).maybeSingle();
    if (same) return out(same as Row);
  }

  let spoken: string | null = null;
  if (audio) {
    const { data: blob, error } = await supabase.storage.from("audios").download(audio);
    if (error || !blob) return { error: FAILED };
    if (blob.size <= MAX_AUDIO_BYTES) spoken = await transcribe(await blob.arrayBuffer());
  }
  const added = [typed, spoken].filter(Boolean).join("\n") || null;

  const { data: open } = await supabase.from("projects").select("id, name, clients(full_name)")
    .is("archived_at", null).not("status", "in", "(cerrado,cancelado)").limit(300);
  const hints: ProjectHint[] = ((open ?? []) as unknown as { id: string; name: string; clients: { full_name: string } | null }[])
    .map((p) => ({ id: p.id, name: p.name, client: p.clients?.full_name ?? null }));

  if (input.reportId) {
    // Se agrega al registro que acaba de mandar (por ejemplo, un audio a la foto de la factura).
    const { data: current } = await supabase.from("field_reports").select(select)
      .eq("id", input.reportId).eq("profile_id", user.id).eq("status", "nuevo").maybeSingle();
    if (current) {
      const c = current as Row;
      const body = [c.body, added].filter(Boolean).join("\n").slice(0, 5000) || null;
      const { data, error } = await supabase.from("field_reports").update({
        body,
        plan: null,
        kind: c.kind === "nota" ? classifyReport(body) : c.kind,
        project_id: c.project_id ?? guessProject(body, hints),
        audio_paths: audio ? [...c.audio_paths, audio] : c.audio_paths,
        photo_paths: [...c.photo_paths, ...photos],
      }).eq("id", c.id).select(select).single();
      if (error) return { error: FAILED };
      refresh();
      return out(data as Row);
    }
  }

  const { data, error } = await supabase.from("field_reports").insert({
    kind: classifyReport(added), body: added, project_id: guessProject(added, hints),
    audio_paths: audio ? [audio] : [], photo_paths: photos,
  }).select(select).single();
  if (error) return { error: FAILED };
  refresh();
  return out(data as Row);
}

/** Corregir con un toque de qué se trata. */
export async function setReportKind(id: string, kind: ReportKind): Promise<{ error?: string }> {
  const user = await requireStaff();
  if (!isUuid(id) || !reportKinds.is(kind)) return { error: "Opción no válida." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("field_reports").update({ kind })
    .eq("id", id).eq("profile_id", user.id).eq("status", "nuevo").select("id");
  if (error || !data?.length) return { error: "No se pudo cambiar. Inténtalo otra vez." };
  refresh();
  return {};
}

/** Dueños: corregir los datos; con "Ya está" además queda revisado. */
export async function saveReport(id: string, status: "nuevo" | "revisado" | "descartado", _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Registro no válido.");
    if (!["nuevo", "revisado", "descartado"].includes(status)) throw new FormError("Estado no válido.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("field_reports").update({
      status,
      kind: oneOf(form, "kind", reportKinds.values),
      body: text(form, "body", 5000),
      project_id: uuidOrNull(form, "project_id"),
    }).eq("id", id);
    if (error) throw new FormError(error.message.includes("field_reports_not_empty") ? "Escribe qué pasó." : dbErrorMessage(error));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Guardado." };
}

export async function setReportStatus(id: string, status: "nuevo" | "descartado"): Promise<void> {
  await requireOwner();
  if (!isUuid(id) || (status !== "nuevo" && status !== "descartado")) return;
  const supabase = await createSupabaseServerClient();
  await supabase.from("field_reports").update({ status }).eq("id", id);
  refresh();
}

export type Filed = { label: string; href: string };
export type PlanResult = { items: PlanItem[]; projectId: string | null; team: { id: string; full_name: string }[]; error?: string };

/** Dueños: propone dónde guardar un registro. No guarda nada en las áreas. */
export async function planReport(id: string): Promise<PlanResult> {
  await requireOwner();
  const none = (error?: string): PlanResult => ({ items: [], projectId: null, team: [], error });
  if (!isUuid(id)) return none("Registro no válido.");
  const supabase = await createSupabaseServerClient();
  const { data: r } = await supabase.from("field_reports").select("id, body, plan, project_id, profile_id, created_at, status, filed").eq("id", id).maybeSingle();
  if (!r || r.status !== "nuevo" || r.filed || !r.body) return none();

  const [{ data: clients }, { data: leads }, { data: projects }, { data: team }] = await Promise.all([
    supabase.from("clients").select("id, full_name").is("archived_at", null).limit(1000),
    supabase.from("leads").select("id, client_id").is("archived_at", null).not("stage", "in", "(ganado,perdido)").order("created_at", { ascending: false }).limit(500),
    supabase.from("projects").select("client_id").is("archived_at", null).not("status", "in", "(cerrado,cancelado)").limit(500),
    supabase.from("profiles").select("id, full_name").eq("is_active", true).not("role", "is", null).order("full_name"),
  ]);
  const people = (team ?? []) as { id: string; full_name: string }[];
  let draft = parseDraft(r.plan);
  if (!draft) {
    // "Mañana" se cuenta desde el día en que se grabó.
    draft = await understand(r.body, todayInEcuador(new Date(r.created_at)), people.find((p) => p.id === r.profile_id)?.full_name ?? "el equipo");
    if (!draft) return none("No pude ordenarlo ahora. Tu registro sí quedó guardado.");
    await supabase.from("field_reports").update({ plan: draft }).eq("id", id).eq("body", r.body);
  }
  const items = resolvePlan(draft, {
    today: todayInEcuador(), authorId: r.profile_id, clients: clients ?? [], leads: leads ?? [], team: people,
    projectClientIds: (projects ?? []).map((p) => p.client_id as string),
  });
  return { items, projectId: r.project_id, team: people };
}

/** Dueños: "Sí, guardar". Guarda todo junto en su área, o nada. */
export async function fileReport(id: string, projectId: string | null, raw: unknown): Promise<{ filed?: Filed[]; error?: string }> {
  await requireOwner();
  if (!isUuid(id) || (projectId && !isUuid(projectId))) return { error: "Registro no válido." };
  const checked = checkItems(raw);
  if ("error" in checked) return checked;
  const supabase = await createSupabaseServerClient();
  const lead = checked.items.find((i) => i.type === "prospecto");
  const phone = lead && !lead.client_id ? normalizePhone(lead.whatsapp) : null;
  if (phone) {
    const { data: dup } = await supabase.from("clients").select("full_name").is("archived_at", null)
      .or(`phone_normalized.eq.${phone},whatsapp_normalized.eq.${phone}`).limit(1).maybeSingle();
    if (dup) return { error: `Ese WhatsApp ya es de ${dup.full_name}. Revisa el número.` };
  }
  const { data, error } = await supabase.rpc("file_report", { p_id: id, p_project: projectId, p_items: checked.items });
  if (error) return { error: dbErrorMessage(error) };
  refresh();
  return { filed: data as Filed[] };
}
