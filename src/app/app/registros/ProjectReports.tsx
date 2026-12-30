import { reportIcons, reportKinds } from "@/config/reports";
import { Card, CardTitle } from "@/components/ui/Card";
import { formatDateTime } from "@/lib/dates";
import { getProjectReports, signReportFiles } from "@/lib/reports/load";
import { ReportMedia } from "./ReportMedia";

/** Bitácora del proyecto: lo que el equipo contó sobre él, con sus fotos y audios. */
export async function ProjectReports({ projectId, names }: { projectId: string; names: Map<string, string> }) {
  const reports = await getProjectReports(projectId);
  if (!reports.length) return null;
  const files = await signReportFiles(reports);
  return (
    <Card>
      <CardTitle>Lo que contó el equipo ({reports.length})</CardTitle>
      <ul className="divide-y divide-line">
        {reports.map((r) => (
          <li key={r.id} className="py-3">
            <p className="mb-1 text-sm text-ink-muted">
              <strong className="text-ink">{reportIcons[r.kind]} {reportKinds.label(r.kind)}</strong> · {names.get(r.profile_id) ?? "Equipo"} · {formatDateTime(r.created_at)}
            </p>
            {r.body ? <p className="mb-2 whitespace-pre-line text-base">{r.body}</p> : null}
            <ReportMedia report={r} {...files} />
          </li>
        ))}
      </ul>
    </Card>
  );
}
