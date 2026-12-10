# Configuración de cuentas paso a paso

> **Regla de seguridad:** nunca pegues contraseñas, claves ni tokens en el chat, en WhatsApp ni en ningún archivo que se suba a GitHub. Las claves solo se escriben en los paneles de configuración de cada servicio o en el archivo `.env.local` de tu computadora.

---

## 1. GitHub (repositorio del código) ✅ ya hecho

El repositorio privado **`creativemodularec`** ya existe en tu cuenta de GitHub y contiene el código de la Fase 0.

Para verlo: entra a [github.com](https://github.com), haz clic en tu foto (arriba a la derecha) → **Your repositories** → **creativemodularec**.

Recomendado (2 minutos):
1. En tu foto → **Settings** → **Password and authentication**.
2. En **Two-factor authentication**, haz clic en **Enable** y sigue los pasos con una app como Google Authenticator.

---

## 2. Supabase (base de datos, usuarios y archivos) ✅ creado

Proyecto creado el 10 dic 2026 en la organización **CreativeModularEC** (plan Free), región Canadá (ca-central-1). Referencia del proyecto: `funwzeaitkacxnxqentj`. La migración de fundación ya está aplicada.

Pasos de referencia (por si hay que crear otro proyecto):

1. Entra a [supabase.com/dashboard](https://supabase.com/dashboard) e inicia sesión (puedes usar **Continue with GitHub**).
2. Haz clic en **New project**.
3. Completa:
   - **Organization:** la tuya (plan **Free**).
   - **Project name:** `creativemodularec`
   - **Database password:** haz clic en **Generate a password** y guárdala en tu gestor de contraseñas. **No la compartas con nadie, ni conmigo.**
   - **Region:** **East US (North Virginia)**. Es la región con mejor conexión desde Ecuador.
4. Haz clic en **Create new project** y espera 1 a 2 minutos.

### Ajustes de seguridad (después de crear el proyecto)

5. Menú izquierdo → **Authentication** → **Sign In / Providers**:
   - Desactiva **Allow new users to sign up**. Así nadie puede crearse una cuenta solo: las cuentas del equipo las creas tú.
6. **Authentication** → **Policies / Passwords** (o **Settings**): longitud mínima **10** y exige mayúsculas, minúsculas y números.

### Dónde están las claves (para el paso de hosting)

7. Botón **Connect** (arriba del panel) → muestra la **Project URL** y la **Publishable key** (`sb_publishable_...`).
8. **Settings** → **API Keys** → la **Secret key** (`sb_secret_...`). Esta es privada: solo se pega en el panel del hosting, nunca en un chat.

### Primera cuenta de dueña (procedimiento seguro, Fase 1)

No hay contraseñas por defecto. Pasos exactos en **[GUIA-PRIMER-ACCESO.md](./GUIA-PRIMER-ACCESO.md)**: tú creas tu usuario en Supabase y el procedimiento `app_private.bootstrap_owner()` lo convierte en dueña (solo funciona una vez y con un único usuario). Nadie más ve tu contraseña.

---

## 3. Publicación de la aplicación (hosting) ✅ Cloudflare Workers (elegido)

Cloudflare publica la app sola cada vez que se aprueba un cambio en la rama `main` de GitHub. Los valores públicos (dirección de Supabase y clave publicable) ya están en el archivo `.env.production` del repositorio, así que **no tienes que copiar ninguna clave**.

**Pasos (una sola vez, unos 10 minutos):**

1. Entra a [dash.cloudflare.com](https://dash.cloudflare.com) con tu cuenta (la misma del dominio).
2. Menú izquierdo: **Workers & Pages** → botón **Create application**.
3. Elige **Import a repository** / **GitHub** → **Connect GitHub** → autoriza a Cloudflare y dale acceso solo al repositorio `creativemodularec`.
4. Selecciona `creativemodularec` y completa:
   - **Project name:** `creativemodularec` (debe ser exactamente este nombre).
   - **Build command:** `npx opennextjs-cloudflare build`
   - **Deploy command:** `npx opennextjs-cloudflare deploy`
   - **Production branch:** `main`
   - No agregues variables: no hacen falta.
5. Haz clic en **Create and deploy** (o **Save and Deploy**). Espera unos 3 a 5 minutos.
6. Al terminar verás una dirección como `https://creativemodularec.<tu-cuenta>.workers.dev`. Ábrela y entra a `/login`.

**Conectar el dominio (después de probar):**

1. En el Worker `creativemodularec`: **Settings** → **Domains & Routes** → **Add** → **Custom domain**.
2. Escribe `www.creativemodularec.com` → **Add domain**. Cloudflare crea solo el registro necesario; **no toca el correo** (MX/TXT).

**Notas técnicas:** se usa el adaptador gratuito OpenNext (`open-next.config.ts`, `wrangler.jsonc`). La opción `cacheComponents` de Next.js está apagada porque todavía no funciona en Cloudflare (las páginas se colgaban); se puede volver a encender cuando OpenNext lo soporte ([seguimiento](https://github.com/opennextjs/opennextjs-cloudflare/pull/1318)). Para probar en tu computadora: `npm run cf:preview`.

---

## 4. Dominio `creativemodularec.com` ✅ ya es tuyo

La dueña confirmó que el dominio ya está registrado a su nombre. Al publicar:
- La dirección principal será `https://www.creativemodularec.com` y `creativemodularec.com` redirigirá a ella.
- `NEXT_PUBLIC_SITE_URL` debe ser `https://www.creativemodularec.com`.
- El dominio está registrado en **Cloudflare**, así que su DNS ya está ahí: no hay que mover nada. Solo se conecta el dominio al Worker desde el panel de Cloudflare.
- El dominio tiene correo activo (`info@creativemodularec.com`): no se tocan los registros MX ni TXT del correo.

## 5. En tu computadora (solo si alguien va a programar localmente)

1. Instala [Node.js 22 o más reciente](https://nodejs.org).
2. Copia `.env.example` como `.env.local` y llena los valores.
3. En una terminal, dentro de la carpeta del proyecto: `npm install` y luego `npm run dev`.
4. Abre `http://localhost:3000`.
