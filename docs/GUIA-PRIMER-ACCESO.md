# Guía: crear tu cuenta de dueña y la de tu equipo

> Nunca pegues contraseñas en el chat, en WhatsApp ni en correos. Tú las escribes directamente en Supabase.

## Paso 1 · Crear tu usuario (5 minutos)

1. Entra a [supabase.com/dashboard](https://supabase.com/dashboard) e inicia sesión.
2. Abre el proyecto **creativemodularec** (organización CreativeModularEC).
3. Menú izquierdo: **Authentication** (ícono de personas) → **Users**.
4. Botón verde **Add user** → **Create new user**.
5. Escribe:
   - **Email:** tu correo.
   - **Password:** una contraseña nueva de al menos 10 caracteres, con mayúsculas, minúsculas y números. Guárdala en tu gestor de contraseñas.
   - Marca la casilla **Auto Confirm User**.
6. Clic en **Create user**.

Importante: crea **solo tu usuario** primero. El paso 2 solo funciona si existe exactamente una cuenta.

## Paso 2 · Convertir tu cuenta en "Dueña" (una sola vez)

Escríbele a Claude en el proyecto: **"ya creé mi usuario"**. Claude ejecuta el procedimiento seguro `app_private.bootstrap_owner()`, que:

- solo funciona si todavía no hay ninguna dueña, y
- solo si hay exactamente un usuario (el tuyo).

Claude nunca ve tu contraseña. Si prefieres hacerlo tú: **SQL Editor** → **New query** → escribe `select app_private.bootstrap_owner();` → **Run**. Debe responder "Listo: la cuenta quedó como dueña."

## Paso 3 · Cuentas de Kitim y Luisao

1. En Supabase: **Authentication** → **Users** → **Add user** → **Create new user**, con el correo de cada uno, una contraseña temporal y **Auto Confirm User** marcado.
2. Entra a CreativeOS → **Configuración** → **Equipo**. Verás la cuenta nueva "Sin rol".
3. Elige su rol (**Kitim** o **Luisao**) y guarda.
4. Entrégales la contraseña temporal en persona y pídeles que la cambien en **Configuración → Mi cuenta**.

Una cuenta sin rol no ve nada. Si alguien deja el equipo, desmarca **Cuenta activa**: deja de ver los datos al instante (sus registros se conservan).

## Qué puede hacer cada rol

| | Dueña | Kitim | Luisao |
|---|---|---|---|
| Clientes y prospectos | Todo | Solo el cliente de sus proyectos (nombre, contacto, dirección) | Igual que Kitim |
| Proyectos | Todo | Los proyectos donde participa o tiene tareas | Igual |
| Tareas | Crear, asignar, editar, cancelar | Ver y actualizar las suyas: estado, avance, horas, motivo de bloqueo, comentarios | Igual |
| Calendario | Todo, con avisos de choques | Sus tareas y eventos | Igual |
| Montos (valor estimado de prospectos) | Sí | No | No |
| Auditoría | Sí | No | No |

## Si olvidas tu contraseña

Supabase → **Authentication** → **Users** → clic en tu usuario → **Send password recovery**. (El envío de correos del plan gratuito tiene un límite de pocos correos por hora.)
