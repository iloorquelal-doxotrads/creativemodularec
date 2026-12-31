import Link from "next/link";
import { Badge } from "@/components/ui/Card";
import { formatDate } from "@/lib/dates";
import type { VisitRow } from "./load";

export function VisitList({ visits, showClient = false }: { visits: VisitRow[]; showClient?: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {visits.map((v) => (
        <li key={v.id}>
          <Link href={`/app/visitas/${v.id}`} className="flex min-h-14 items-center justify-between gap-3 py-2">
            <span className="min-w-0">
              <span className="block text-base font-semibold text-brand-deep">{showClient ? v.leads?.clients?.full_name ?? "Cliente" : v.leads?.title}</span>
              <span className="block text-sm text-ink-muted">{showClient ? `${v.leads?.title} · ` : ""}{formatDate(v.created_at)}</span>
            </span>
            <Badge tone={v.status === "abierta" ? "amber" : "green"}>{v.status === "abierta" ? "Sin terminar" : "Terminada"}</Badge>
          </Link>
        </li>
      ))}
    </ul>
  );
}
