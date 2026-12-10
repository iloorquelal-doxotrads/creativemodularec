"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { eventKinds } from "@/config/domain";
import { requireOwner } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fromDateTimeInput, isoDateInEcuador, mondayOf } from "@/lib/dates";
import { dbErrorMessage, FormError, isUuid, oneOf, requiredText, text, toFormState, uuidOrNull, uuids, type FormState } from "@/lib/forms";

function readEvent(form: FormData) {
  const starts_at = fromDateTimeInput(text(form, "starts_at", 20));
  const ends_at = fromDateTimeInput(text(form, "ends_at", 20));
  if (!starts_at || !ends_at) throw new FormError("Escribe el inicio y el fin.");
  if (Date.parse(ends_at) <= Date.parse(starts_at)) throw new FormError("El fin debe ser después del inicio.");
  return {
    title: requiredText(form, "title", "Título", 200),
    kind: oneOf(form, "kind", eventKinds.values, "otro"),
    project_id: uuidOrNull(form, "project_id"),
    starts_at,
    ends_at,
    location: text(form, "location", 300),
    notes: text(form, "notes", 3000),
  };
}

async function syncAttendees(eventId: string, people: string[]) {
  const supabase = await createSupabaseServerClient();
  const { error: delError } = await supabase.from("calendar_event_attendees").delete().eq("event_id", eventId);
  if (delError) throw new FormError(dbErrorMessage(delError));
  if (people.length) {
    const { error } = await supabase.from("calendar_event_attendees").insert(people.map((profile_id) => ({ event_id: eventId, profile_id })));
    if (error) throw new FormError(dbErrorMessage(error));
  }
}

export async function createEvent(_prev: FormState, form: FormData): Promise<FormState> {
  let week: string;
  try {
    await requireOwner();
    const values = readEvent(form);
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("calendar_events").insert(values).select("id").single();
    if (error) throw new FormError(dbErrorMessage(error));
    await syncAttendees(data.id, uuids(form, "attendees"));
    week = mondayOf(isoDateInEcuador(values.starts_at));
  } catch (e) {
    return toFormState(e);
  }
  redirect(`/app/calendario?semana=${week}`);
}

export async function updateEvent(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireOwner();
    if (!isUuid(id)) throw new FormError("Evento no válido.");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("calendar_events").update(readEvent(form)).eq("id", id);
    if (error) throw new FormError(dbErrorMessage(error));
    await syncAttendees(id, uuids(form, "attendees"));
  } catch (e) {
    return toFormState(e);
  }
  refresh();
  return { ok: true, message: "Cambios guardados." };
}

export async function deleteEvent(id: string) {
  await requireOwner();
  if (!isUuid(id)) return;
  const supabase = await createSupabaseServerClient();
  await supabase.from("calendar_events").delete().eq("id", id);
  redirect("/app/calendario");
}
