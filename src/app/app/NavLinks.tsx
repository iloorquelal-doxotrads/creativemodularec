"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { appHref, isReady, type NavItem } from "@/config/navigation";
import { t } from "@/i18n";

/** Enlaces del menú de CreativeOS. Marca el módulo activo. */
export function NavLinks({ items, onNavigate }: { items: readonly NavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <ul className="space-y-0.5">
      {items.map((item) => {
        const href = appHref(item);
        const active = href === "/app" ? pathname === "/app" : pathname.startsWith(href);
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-colors lg:py-2 ${
                active ? "bg-white/15 font-semibold text-white" : "text-blue-100 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span>{t(item.labelKey)}</span>
              {!isReady(item) ? (
                <span className="text-[10px] font-medium uppercase tracking-wide text-blue-300">F{item.phase}</span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
