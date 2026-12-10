import { EmptyState } from "@/components/ui/EmptyState";
import type { NavItem } from "@/config/navigation";
import { t } from "@/i18n";

/** Vista provisional de un módulo que aún no se construye. Sin datos inventados. */
export function ModulePlaceholder({ item }: { item: NavItem }) {
  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold sm:text-3xl">{t(item.labelKey)}</h1>
        <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-brand-deep">
          {t("app.comingSoon")} · {t("app.phase")} {item.phase}
        </span>
      </div>
      <div className="mt-6">
        <EmptyState title={t("app.emptyTitle")} body={t("app.emptyBody")} />
      </div>
    </div>
  );
}
