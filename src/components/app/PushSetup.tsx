"use client";

import { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type State = "oculto" | "ofrecer" | "instalar" | "bloqueado" | "activando" | "activado";

function keyBytes(s: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
}

async function subscribe(publicKey: string): Promise<void> {
  await navigator.serviceWorker.register("/sw.js", { scope: "/app" });
  const reg = await navigator.serviceWorker.getRegistration("/app");
  if (!reg) throw new Error("sw");
  // Espera a que quede activo (la primera vez tarda un momento).
  const worker = reg.active ?? reg.waiting ?? reg.installing;
  if (worker && worker.state !== "activated") {
    await new Promise<void>((ok) => worker.addEventListener("statechange", () => { if (worker.state === "activated") ok(); }));
  }
  const sub = (await reg.pushManager.getSubscription())
    ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
  const json = sub.toJSON();
  const { error } = await createSupabaseBrowserClient().rpc("save_push_subscription", {
    p_endpoint: sub.endpoint, p_p256dh: json.keys?.p256dh, p_auth: json.keys?.auth,
  });
  if (error) throw error;
}

/** Tarjeta para activar los avisos en este teléfono. Si ya están, no se ve. */
export function PushSetup({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<State>("oculto");
  const [error, setError] = useState(false);

  useEffect(() => {
    let live = true;
    const show = (s: State) => { if (live) setState(s); };
    (async () => {
      const phone = /iPhone|iPad|Android/i.test(navigator.userAgent);
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        // En iPhone los avisos solo existen si CreativeOS se instaló en la pantalla de
        // inicio como app. Un ícono puesto antes de esta versión no cuenta: hay que ponerlo de nuevo.
        return show(/iPhone|iPad/i.test(navigator.userAgent) ? "instalar" : "oculto");
      }
      if (Notification.permission === "denied") return show(phone ? "bloqueado" : "oculto");
      if (Notification.permission === "default") return show("ofrecer");
      // Ya dio permiso: se vuelve a guardar por si el teléfono cambió su dirección.
      await subscribe(publicKey).catch(() => show("ofrecer"));
    })();
    return () => { live = false; };
  }, [publicKey]);

  async function activate() {
    setError(false);
    setState("activando");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setState(permission === "denied" ? "bloqueado" : "ofrecer");
      await subscribe(publicKey);
      setState("activado");
      const reg = await navigator.serviceWorker.getRegistration("/app");
      await reg?.showNotification("Avisos activados", { body: "Así te voy a avisar.", icon: "/app-icon-192.png" });
    } catch {
      setError(true);
      setState("ofrecer");
    }
  }

  if (state === "oculto") return null;
  return (
    <section className="mb-4 rounded-[var(--radius-card)] border border-blue-200 bg-blue-50 p-4 text-base text-brand-deep" aria-live="polite">
      {state === "ofrecer" || state === "activando" ? (
        <>
          <p className="font-bold">🔔 ¿Te aviso en este teléfono?</p>
          <button type="button" disabled={state === "activando"} onClick={activate}
            className="mt-3 min-h-14 w-full rounded-2xl bg-brand-blue text-lg font-bold text-white disabled:opacity-60">
            {state === "activando" ? "Activando…" : "Sí, activar avisos"}
          </button>
          {error ? <p role="alert" className="mt-2 text-danger">No se pudo activar. Revisa la señal e inténtalo otra vez.</p> : null}
        </>
      ) : null}
      {state === "activado" ? <p className="font-bold">✓ Avisos activados en este teléfono</p> : null}
      {state === "bloqueado" ? <p>🔕 Los avisos están apagados para CreativeOS. Actívalos en los ajustes del teléfono, en Notificaciones.</p> : null}
      {state === "instalar" ? (
        <>
          <p className="font-bold">🔔 Para recibir avisos en iPhone:</p>
          <ol className="mt-1 list-decimal pl-5">
            <li>Si ya tenías el ícono de CreativeOS, bórralo.</li>
            <li>Abre esta página en Safari y toca el botón Compartir (el cuadrito con la flecha).</li>
            <li>Elige “Agregar a inicio”.</li>
            <li>Abre CreativeOS desde ese ícono y toca “Sí, activar avisos”.</li>
          </ol>
        </>
      ) : null}
    </section>
  );
}
