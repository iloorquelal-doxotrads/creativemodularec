import Link from "next/link";
import { parseBody, type Inline } from "@/lib/articles";

function Text({ content }: { content: Inline[] }) {
  return content.map((c, i) => {
    if (c.type === "bold") return <strong key={i}>{c.text}</strong>;
    if (c.type === "text") return c.text;
    const cls = "font-semibold text-brand-blue underline underline-offset-2";
    return c.href.startsWith("/")
      ? <Link key={i} href={c.href} className={cls}>{c.text}</Link>
      : <a key={i} href={c.href} target="_blank" rel="noreferrer" className={cls}>{c.text}</a>;
  });
}

/** Texto de un artículo (sitio y vista previa en CreativeOS). */
export function ArticleBody({ body }: { body: string }) {
  return (
    <div className="text-lg leading-relaxed text-ink">
      {parseBody(body).map((b, i) => {
        switch (b.type) {
          case "h2": return <h2 key={i} className="mb-3 mt-10 text-2xl font-bold"><Text content={b.content} /></h2>;
          case "h3": return <h3 key={i} className="mb-2 mt-7 text-xl font-bold"><Text content={b.content} /></h3>;
          case "quote": return <blockquote key={i} className="my-7 rounded-2xl bg-blue-50 px-6 py-5 font-semibold text-brand-deep"><Text content={b.content} /></blockquote>;
          case "p": return <p key={i} className="my-4"><Text content={b.content} /></p>;
          case "ul": return <ul key={i} className="my-4 list-disc space-y-2 pl-6 marker:text-brand-blue">{b.items.map((it, j) => <li key={j}><Text content={it} /></li>)}</ul>;
          case "ol": return <ol key={i} className="my-4 list-decimal space-y-2 pl-6 marker:font-bold marker:text-brand-blue">{b.items.map((it, j) => <li key={j}><Text content={it} /></li>)}</ol>;
        }
      })}
    </div>
  );
}
