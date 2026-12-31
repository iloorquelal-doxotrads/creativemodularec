# Asistente: audios y avisos

Pedido de Ivanna (30 dic 2026): que registrar sea lo más fácil posible, para ella y para Kitim. Todo dentro de CreativeOS y sin costo.

## Registrar hablando
- En el inicio de cada persona: **🎤 Toca y habla**, **📷 Mandar foto** o **✏️ Escribir**.
- El audio se guarda en la carpeta privada `audios` y se pasa a texto con Workers AI (Whisper), incluido en Cloudflare: 10 000 unidades gratis al día (~200 minutos). Si se acaban, el audio queda guardado sin texto; no se cobra.
- El tipo (compra, terminado, falta material…) y el proyecto se adivinan del texto (`src/lib/reports/classify.ts`). Se corrigen con un toque.
- Los dueños revisan en **Audios del equipo** (`/app/registros`): de ahí pasan al gasto o al pedido de material, con los datos ya puestos. Nada de dinero se registra solo.
- **“Sí, guardar”** (dueños): la IA de Cloudflare (`understand.ts`, Llama 3.3, ~85 unidades por audio de la misma cuota gratis) entiende el texto y propone dónde va: cliente y prospecto nuevos, historial del cliente, tarea, calendario o pedido de material. Se puede corregir o desmarcar. Al confirmar, `file_report()` guarda todo junto o nada, y tocar dos veces no duplica. Los clientes que ya existen se reconocen por el nombre (`plan.ts`). Un gasto solo lleva a Finanzas; nunca se guarda solo.
- Los registros con proyecto aparecen en la página del proyecto, en “Lo que contó el equipo”.
- Tabla `field_reports`: autor, fecha, tipo, texto, proyecto, `audio_paths` y `photo_paths` (carpeta `fotos`, `registros/<persona>/`).

## Mi asistente (conversar)
- `/app/asistente`, para los dueños: preguntar con la voz o escribiendo. Responde con las tareas, citas, clientes y proyectos reales (`src/lib/assistant`), sin montos de dinero, y no cambia nada por su cuenta.
- Si la persona cuenta algo o pide anotarlo, se crea un registro y aparece la misma tarjeta de “Sí, guardar”.
- Usa Llama 3.3 en Workers AI: ~150–250 unidades por pregunta de la cuota gratis (estimado). Si no responde, muestra la lista de hoy y mañana.
- La conversación vive en el teléfono mientras la app esté abierta; no se guarda en la base de datos. Los audios sí quedan en la carpeta privada `audios`.

## Avisos al teléfono (Web Push)
Lunes a sábado, hora de Ecuador: 7:00 tareas y clientes por atender · 17:30 “¿qué hiciste hoy?” · 19:00 recordatorio solo si no contó nada desde el mediodía · 19:30 resumen para la Dueña. Las horas están en `app_private.push_config`.

- `pg_cron` llama cada 5 minutos a `app_private.push_tick()`; si toca algún aviso, llama a la función `avisos` de Supabase (`supabase/functions/avisos`). Se publica con `verify_jwt = false`: valida su propia clave (`cron_secret`).
- Las claves de los avisos se crean solas la primera vez y se guardan en la base de datos (esquema privado).
- Android: basta con tocar “Sí, activar avisos”. iPhone (iOS 16.4 o más nuevo): hay que instalar CreativeOS desde Safari → Compartir → Agregar a inicio.

## Publicar, en este orden
1. Migraciones `20261230230000_registros_y_avisos.sql` y `20261230310000_avisos_guardar_claves.sql`.
   Para “Sí, guardar”: `20270101000000_ubicar_registros.sql` (antes de publicar la app).
2. Función `avisos` (sin verificación JWT).
3. Unir el PR (Cloudflare publica la app).
