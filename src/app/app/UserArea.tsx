import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { navigationFor } from "@/config/navigation";
import { roles } from "@/config/domain";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { signOut } from "@/app/login/actions";
import { NavLinks } from "./NavLinks";
import { MobileNav } from "./MobileNav";

/** Menú lateral según el rol de quien entró. */
export async function SideNav() {
  const user = await getCurrentUser();
  return <NavLinks items={navigationFor(user?.role ?? null)} />;
}

export async function MobileMenu() {
  const user = await getCurrentUser();
  return <MobileNav items={navigationFor(user?.role ?? null)} />;
}

async function unreadCount(): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  return count ?? 0;
}

/** Campana de avisos + nombre + salir. */
export async function UserBar({ compact = false }: { compact?: boolean }) {
  const user = await getCurrentUser();
  if (!user) return null;
  const unread = user.role ? await unreadCount() : 0;

  return (
    <div className="flex items-center gap-2 sm:gap-3">
      {user.role ? (
        <Link
          href="/app/notificaciones"
          className={`relative rounded-lg px-2.5 py-2 text-sm font-semibold ${compact ? "text-white" : "text-brand-deep hover:bg-blue-50"}`}
          aria-label={unread ? `Avisos: ${unread} sin leer` : "Avisos"}
        >
          <span aria-hidden>🔔</span>
          {unread ? (
            <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-danger px-1.5 text-center text-[11px] font-bold leading-5 text-white">
              {unread > 99 ? "99+" : unread}
            </span>
          ) : null}
        </Link>
      ) : null}
      {!compact ? (
        <span className="hidden text-sm text-ink-muted sm:inline">
          {user.fullName}
          {user.role ? ` · ${roles.label(user.role)}` : ""}
        </span>
      ) : null}
      {!compact ? (
        <form action={signOut}>
          <button className="rounded-lg px-2.5 py-2 text-sm font-semibold text-brand-deep hover:bg-blue-50">Salir</button>
        </form>
      ) : null}
    </div>
  );
}
