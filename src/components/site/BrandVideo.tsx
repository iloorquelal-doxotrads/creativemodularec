"use client";

import { useEffect, useRef, useState } from "react";
import { siteVideo } from "@/config/site-video";

/**
 * Video de marca: empieza solo (sin sonido) cuando se ve en pantalla y se detiene al salir.
 * Respeta a quien pidió menos movimiento o ahorro de datos, y a quien lo pausa a mano.
 */
export function BrandVideo({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const stoppedByUser = useRef(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !stoppedByUser.current) void video.play().catch(() => {});
      else video.pause();
    }, { threshold: 0.4 });
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  function toggle() {
    const video = ref.current;
    if (!video) return;
    stoppedByUser.current = !video.paused;
    if (video.paused) void video.play().catch(() => {});
    else video.pause();
  }

  return (
    <div className={`relative overflow-hidden rounded-2xl bg-white ${className}`}>
      <video ref={ref} src={siteVideo.src} poster={siteVideo.poster} width={siteVideo.width} height={siteVideo.height} aria-label={siteVideo.label}
        muted loop playsInline preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} className="block h-auto w-full" />
      <button type="button" onClick={toggle} aria-label={playing ? "Pausar video" : "Reproducir video"}
        className="absolute bottom-3 left-3 flex h-11 w-11 items-center justify-center rounded-full bg-brand-deep text-white hover:bg-brand-blue">
        <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5 fill-current"><path d={playing ? "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" : "M8 5l11 7-11 7z"} /></svg>
      </button>
    </div>
  );
}
