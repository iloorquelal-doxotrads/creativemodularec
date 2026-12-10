"use client";

import { useState } from "react";
import { NavLinks } from "./NavLinks";
import type { NavItem } from "@/config/navigation";
import { t } from "@/i18n";

/** Menú desplegable para teléfonos. */
export function MobileNav({ items }: { items: readonly NavItem[] }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="menu-movil"
        onClick={() => setOpen((v) => !v)}
        className="rounded-lg border border-white/20 px-3 py-2 text-sm font-semibold text-white"
      >
        {t("app.menu")}
      </button>
      {open ? (
        <nav
          id="menu-movil"
          className="absolute inset-x-0 top-full z-30 max-h-[75vh] overflow-y-auto bg-brand-deep px-4 pb-6 pt-2 shadow-lg"
        >
          <NavLinks items={items} onNavigate={() => setOpen(false)} />
        </nav>
      ) : null}
    </div>
  );
}
