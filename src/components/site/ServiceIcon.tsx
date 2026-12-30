/** Íconos de línea de los servicios, en el color de la marca (reemplazan los emojis). */
const paths: Record<string, string> = {
  cocinas: "M3 4h18v5H3zM12 4v5M3 13h18v7H3zM9 13v7M15 13v7M6 16v1M18 16v1",
  closets: "M4 3h16v17H4zM12 3v17M10 10v3M14 10v3M6 20v1.5M18 20v1.5",
  dormitorios: "M3 19v-6h18v6M3 16.5h18M5 13V6h14v7M7.5 13v-2.5h3.5V13M13 13v-2.5h3.5V13",
  "sala-tv": "M5 4h14v9H5zM3 16.5h18V20H3zM12 16.5V20",
  "home-office": "M3 12h18M5 12v8M19 12v8M13 12v5h6M8 5h8v5H8zM12 10v2",
  banos: "M4 12h16v8H4zM12 12v8M7 12c0-2 2-2.5 5-2.5s5 .5 5 2.5M12 9.5V5.5h3V7",
  almacenamiento: "M4 3v18M20 3v18M4 8h16M4 14h16M4 20h16M7 8V5M9.5 8V4.5M15 14v-3h3v3",
  comercial: "M4 10v10h16V10M3 10l2-6h14l2 6zM8 20v-6h8v6",
  metalicas: "M4 5h16M4 19h16M6 5v14M18 5v14M6 19L18 5M6 5l12 14",
};

export function ServiceIcon({ slug, className = "h-7 w-7" }: { slug: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[slug] ?? paths.almacenamiento} />
    </svg>
  );
}
