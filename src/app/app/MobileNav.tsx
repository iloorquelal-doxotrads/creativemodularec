"use client";

import { useState } from "react";
import { NavLinks } from "./NavLinks";
import { t } from "@/i18n";

/** Menú desplegable para teléfonos. */
export function MobileNav() {
  const [open, setOpen] = useState(false);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="menu-movil"
        onClick={() => setOpen((v) => !v)}
        className="rounded-lg border border-white/20 px-3 py-1.5 text-sm font-semibold text-white"
      >
        {t("app.menu")}
      </button>
      {open ? (
        <nav
          id="menu-movil"
          className="absolute inset-x-0 top-full z-20 max-h-[75vh] overflow-y-auto bg-brand-deep px-4 pb-6 pt-2 shadow-lg"
        >
          <NavLinks onNavigate={() => setOpen(false)} />
        </nav>
      ) : null}
    </div>
  );
}
