import { Suspense } from "react";
import { roles } from "@/config/domain";
import { plannedModules } from "@/config/navigation";
import { t } from "@/i18n";
import { ActionForm } from "@/components/ui/ActionForm";
import { Badge, Card, CardTitle, PageHeader, PageLoading } from "@/components/ui/Card";
import { Field, FormGrid, Select } from "@/components/ui/Fields";
import { buttonClasses, ButtonLink } from "@/components/ui/Button";
import { requireStaff } from "@/lib/auth";
import { getTeam } from "@/lib/data";
import { signOut } from "@/app/login/actions";
import { changePassword, updateMember, updateMyProfile } from "./actions";

export const metadata = { title: "Configuración" };

export default function Page() {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Configuración" />
      <Suspense fallback={<PageLoading />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const user = await requireStaff();
  const team = await getTeam();
  const me = team.find((m) => m.id === user.id);

  return (
    <div className="space-y-4">
      <Card>
        <CardTitle>Mi cuenta</CardTitle>
        <p className="mb-3 text-sm text-ink-muted">{user.email} · {roles.label(user.role)}</p>
        <ActionForm action={updateMyProfile} submitLabel="Guardar mis datos" variant="secondary">
          <FormGrid>
            <Field label="Nombre" name="full_name" defaultValue={me?.full_name} required maxLength={120} />
            <Field label="Teléfono" name="phone" defaultValue={me?.phone ?? ""} inputMode="tel" maxLength={40} />
          </FormGrid>
        </ActionForm>
        <details className="mt-5 border-t border-line pt-4">
          <summary className="cursor-pointer text-sm font-semibold text-brand-blue">Cambiar mi contraseña</summary>
          <div className="mt-3">
            <ActionForm action={changePassword} submitLabel="Cambiar contraseña">
              <Field label="Contraseña actual" name="current" type="password" autoComplete="current-password" required />
              <FormGrid>
                <Field label="Nueva contraseña" name="next" type="password" autoComplete="new-password" required minLength={10} hint="Mínimo 10 caracteres, con mayúsculas, minúsculas y números." />
                <Field label="Repite la nueva contraseña" name="repeat" type="password" autoComplete="new-password" required minLength={10} />
              </FormGrid>
            </ActionForm>
          </div>
        </details>
        <form action={signOut} className="mt-5 border-t border-line pt-4">
          <button className={buttonClasses("secondary")}>Cerrar sesión</button>
        </form>
      </Card>

      {user.isOwner ? (
        <Card>
          <CardTitle>Cotizaciones</CardTitle>
          <p className="mb-3 text-sm text-ink-muted">Márgenes por tipo de servicio, datos de la empresa para el PDF, IVA y numeración.</p>
          <ButtonLink href="/app/configuracion/cotizaciones" variant="secondary">Márgenes y datos de cotización</ButtonLink>
        </Card>
      ) : null}

      {user.isAdmin ? (
        <>
          <Card>
            <CardTitle>Equipo</CardTitle>
            <p className="mb-4 text-sm text-ink-muted">
              Asigna el rol de cada persona. Sin rol, la cuenta existe pero no ve nada. Una cuenta desactivada no puede entrar a los datos.
            </p>
            <ul className="space-y-4">
              {team.map((m) => (
                <li key={m.id} className="rounded-lg border border-line p-3">
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
                    <strong>{m.full_name}</strong>
                    <span className="text-ink-muted">{m.email}</span>
                    {m.role ? <Badge tone="blue">{roles.label(m.role)}</Badge> : <Badge tone="amber">Sin rol</Badge>}
                    {!m.is_active ? <Badge tone="red">Desactivada</Badge> : null}
                  </div>
                  <ActionForm action={updateMember.bind(null, m.id)} submitLabel="Guardar" variant="secondary">
                    <FormGrid>
                      <Field label="Nombre" name="full_name" defaultValue={m.full_name} required maxLength={120} />
                      <Select label="Rol" name="role" options={roles.list} defaultValue={m.role ?? ""} placeholder="— Sin rol (sin acceso) —" />
                    </FormGrid>
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="is_active" defaultChecked={m.is_active} /> Cuenta activa
                    </label>
                  </ActionForm>
                </li>
              ))}
            </ul>
            <details className="mt-4 rounded-lg bg-blue-50 p-3 text-sm text-brand-deep">
              <summary className="cursor-pointer font-semibold">¿Cómo agrego a Kitim o a Luisao?</summary>
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                <li>Entra a supabase.com/dashboard → tu proyecto <strong>creativemodularec</strong>.</li>
                <li>Menú izquierdo: <strong>Authentication</strong> → <strong>Users</strong> → botón <strong>Add user</strong> → <strong>Create new user</strong>.</li>
                <li>Escribe su correo y una contraseña temporal. Marca <strong>Auto Confirm User</strong>. Clic en <strong>Create user</strong>.</li>
                <li>Vuelve aquí: aparecerá en esta lista “Sin rol”. Elige su rol y guarda.</li>
                <li>Entrégale la contraseña temporal en persona (no por chat) y pídele que la cambie en “Mi cuenta”.</li>
              </ol>
            </details>
          </Card>

          <Card>
            <CardTitle>Módulos en construcción</CardTitle>
            <p className="mb-3 text-sm text-ink-muted">Estos módulos llegan en las próximas fases. Por ahora solo muestran su estructura.</p>
            <ul className="flex flex-wrap gap-2 text-sm">
              {plannedModules.map((m) => <li key={m.slug}><Badge>{t(m.labelKey)} · F{m.phase}</Badge></li>)}
            </ul>
          </Card>
        </>
      ) : null}
    </div>
  );
}
