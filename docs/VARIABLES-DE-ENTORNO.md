# Variables de entorno

Las variables de entorno son la configuración privada de la aplicación (direcciones y claves). **No se escriben en el código.** Se guardan:

- en tu computadora, en el archivo `.env.local` (GitHub lo ignora), y
- en el hosting, en su panel de **Environment Variables**.

La plantilla está en [`.env.example`](../.env.example).

| Variable | ¿Pública? | Dónde se obtiene | Para qué sirve | ¿Se usa ya? |
|---|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Sí | Tu dominio, por ejemplo `https://www.creativemodularec.com` | Enlaces del mapa del sitio y buscadores | Sí |
| `NEXT_PUBLIC_SUPABASE_URL` | Sí | Supabase → botón **Connect** → Project URL | Dirección de la base de datos | Sí (Fase 1) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sí | Supabase → **Connect** → Publishable key (`sb_publishable_...`) | Conectar el navegador a Supabase. Es segura de exponer: los permisos los controla Row Level Security | Sí (Fase 1) |
| `SUPABASE_SECRET_KEY` | **No, secreta** | Supabase → **Settings** → **API Keys** → Secret key (`sb_secret_...`) | Tareas administrativas solo del servidor | No todavía: la Fase 1 no la necesita |

## Reglas

1. Las variables que empiezan con `NEXT_PUBLIC_` llegan al navegador. **Nunca** pongas una clave secreta en una variable `NEXT_PUBLIC_`. La aplicación lo detecta y se detiene con un error si ocurre.
2. `SUPABASE_SECRET_KEY` solo se escribe en el panel del hosting (marcada como *Sensitive*) y en `.env.local`. Nunca en chats ni correos.
3. Si una clave se filtra: Supabase → **Settings** → **API Keys** → crea una nueva y elimina la filtrada. Luego actualiza el hosting.
4. Producción y desarrollo deben usar proyectos de Supabase distintos cuando tengamos datos reales (el plan gratuito permite 2).
