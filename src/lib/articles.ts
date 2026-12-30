/**
 * Artículos del sitio (Tendencias). El texto se guarda en un formato sencillo:
 *   ## Subtítulo · ### Subtítulo menor · - lista · 1. lista numerada · > destacado
 *   **negrita** · [texto](https://enlace o /pagina-del-sitio)
 * Se convierte a una lista de bloques y React lo dibuja: nunca se inserta HTML.
 */
export const articleKinds = { tendencia: "Tendencias", consejo: "Consejos" } as const;
export type ArticleKind = keyof typeof articleKinds;
export type ArticleSource = { title: string; url: string };

export type Inline = { type: "text"; text: string } | { type: "bold"; text: string } | { type: "link"; text: string; href: string };
export type Block =
  | { type: "h2" | "h3" | "p" | "quote"; content: Inline[] }
  | { type: "ul" | "ol"; items: Inline[][] };

/** Solo enlaces https o páginas del propio sitio. */
export function isSafeHref(href: string): boolean {
  return /^https:\/\/[^\s]+$/.test(href) || /^\/(?![/\\])[^\s]*$/.test(href);
}

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push({ type: "text", text: text.slice(last, m.index) });
    if (m[1]) out.push({ type: "bold", text: m[1] });
    else if (isSafeHref(m[3])) out.push({ type: "link", text: m[2], href: m[3] });
    else out.push({ type: "text", text: m[2] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ type: "text", text: text.slice(last) });
  return out;
}

export function parseBody(body: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ type: "p", content: parseInline(para.join(" ")) });
    para = [];
  };
  for (const raw of body.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    const item = /^(?:([-*•])|\d+[.)])\s+(.+)$/.exec(line);
    if (!line) flush();
    else if (heading) {
      flush();
      blocks.push({ type: heading[1].length === 3 ? "h3" : "h2", content: parseInline(heading[2]) });
    } else if (item) {
      flush();
      const type = item[1] ? "ul" : "ol";
      const prev = blocks.at(-1);
      if (prev && prev.type === type && "items" in prev) prev.items.push(parseInline(item[2]));
      else blocks.push({ type, items: [parseInline(item[2])] });
    } else if (line.startsWith("> ")) {
      flush();
      blocks.push({ type: "quote", content: parseInline(line.slice(2)) });
    } else para.push(line);
  }
  flush();
  return blocks;
}

export function readingMinutes(body: string): number {
  return Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 200));
}

export function parseSources(value: unknown): ArticleSource[] {
  if (!Array.isArray(value)) return [];
  return value.filter((s): s is ArticleSource =>
    typeof s?.title === "string" && typeof s?.url === "string" && s.url.startsWith("https://") && isSafeHref(s.url));
}
