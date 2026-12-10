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

No habrá contraseñas por defecto. En la Fase 1:
1. Tú misma creas tu usuario en **Authentication** → **Users** → **Add user** → **Create new user**, con tu correo y una contraseña que solo tú conoces.
2. Una migración asigna el rol **Dueña** a ese correo. Yo nunca veo tu contraseña.

---

## 3. Publicación de la aplicación (hosting) ⏳ Cloudflare Workers (elegido)

La dueña eligió Cloudflare Workers (gratis, permite uso comercial). Los pasos exactos se agregan aquí al iniciar la Fase 1. Comparación en [PLAN.md, punto 10](./PLAN.md#10-límites-de-los-planes-gratuitos-verificados-en-diciembre-2026). Como referencia, estos eran los pasos de Vercel (no se usará):

1. Entra a [vercel.com](https://vercel.com) → **Sign Up** → **Continue with GitHub**.
2. **Add New…** → **Project** → busca `creativemodularec` → **Import**.
   - Si no aparece: **Adjust GitHub App Permissions** → elige el repositorio → **Save**.
3. **Framework Preset:** Next.js (se detecta solo). No cambies los comandos.
4. Abre **Environment Variables** y agrega una por una las de [VARIABLES-DE-ENTORNO.md](./VARIABLES-DE-ENTORNO.md):
   - `NEXT_PUBLIC_SITE_URL`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY` (márcala como **Sensitive**)
5. Haz clic en **Deploy**.
6. Dominio: **Settings** → **Domains** → escribe `www.creativemodularec.com` y sigue las instrucciones de DNS en el sitio donde compraste el dominio.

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
