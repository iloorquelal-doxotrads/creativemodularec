"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { siteVideo } from "@/config/site-video";

/**
 * Video de marca: empieza solo (sin sonido) cuando se ve en pantalla y se detiene al salir.
 * El archivo se descarga completo y se reproduce desde memoria: Cloudflare no entrega los
 * archivos por partes (Range) y Safari en iPhone no reproduce un video sin eso.
 * Respeta a quien pidió menos movimiento o ahorro de datos, y a quien lo pausa a mano.
 */
export function BrandVideo({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const stoppedByUser = useRef(false);
  const wanted = useRef(false);
  const loading = useRef<Promise<void> | null>(null);
  const objectUrl = useRef<string | null>(null);
  const [playing, setPlaying] = useState(false);

  const load = useCallback((video: HTMLVideoElement): Promise<void> => {
    loading.current ??= fetch(siteVideo.src)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((blob) => {
        objectUrl.current = URL.createObjectURL(blob);
        video.src = objectUrl.current;
      })
      .catch(() => {
        loading.current = null; // permite reintentar
      });
    return loading.current;
  }, []);

  const play = useCallback((video: HTMLVideoElement) => {
    wanted.current = true;
    void load(video).then(() => {
      if (wanted.current && video.src) return video.play();
    }).catch(() => {});
  }, [load]);

  function pause(video: HTMLVideoElement) {
    wanted.current = false;
    video.pause();
  }

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !stoppedByUser.current) play(video);
      else pause(video);
    }, { threshold: 0.4 });
    observer.observe(video);
    return () => {
      observer.disconnect();
      pause(video);
      video.removeAttribute("src");
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = null;
      loading.current = null;
    };
  }, [play]);

  function toggle() {
    const video = ref.current;
    if (!video) return;
    stoppedByUser.current = !video.paused;
    if (video.paused) play(video);
    else pause(video);
  }

  return (
    <div className={`relative overflow-hidden rounded-2xl bg-white ${className}`}>
      <video ref={ref} poster={siteVideo.poster} width={siteVideo.width} height={siteVideo.height} aria-label={siteVideo.label}
        muted loop playsInline preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} className="block h-auto w-full" />
      <button type="button" onClick={toggle} aria-label={playing ? "Pausar video" : "Reproducir video"}
        className="absolute bottom-3 left-3 flex h-11 w-11 items-center justify-center rounded-full bg-brand-deep text-white hover:bg-brand-blue">
        <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5 fill-current"><path d={playing ? "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" : "M8 5l11 7-11 7z"} /></svg>
      </button>
    </div>
  );
}
