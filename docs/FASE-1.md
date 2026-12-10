# Fase 1 · Núcleo de CreativeOS

Qué hace cada parte, en lenguaje simple. Todo guarda datos reales en Supabase y respeta los permisos de cada rol.

| Módulo | Qué puedes hacer | Quién lo ve |
|---|---|---|
| **Entrar** (`/login`) | Correo y contraseña. Sin registro público. Si no hay sesión, `/app` te lleva aquí. | Todos |
| **Dashboard** (`/app`) | Proyectos activos, atrasados y en riesgo; entregas de la semana; tareas atrasadas; prospectos con acción vencida; choques de horario; instalaciones próximas; carga del equipo; gráficos por estado y por etapa. Finanzas aparece vacío hasta la Fase 2. | Dueña. Kitim y Luisao ven **“Mi día”**: sus tareas atrasadas, de hoy y de la semana. |
| **Clientes** | Crear, buscar (nombre, teléfono, correo, ciudad), editar, archivar. Evita duplicados por WhatsApp/correo y avisa si el teléfono ya existe. Botón de WhatsApp gratuito (wa.me). | Dueña |
| **Prospectos** | Embudo con las 9 etapas. Cada prospecto activo exige próxima acción con fecha; las vencidas se marcan en rojo. Historial de contacto. Convertir en proyecto con un clic. | Dueña |
| **Proyectos** | Código automático `CM-AAAA-NNNN`. Tablero por los 17 estados, prioridad, forma de trabajo (estándar, fabricación externa, armado en sitio), fechas, “fecha confirmada al cliente”, equipo, avance según tareas, línea de tiempo, alertas de riesgo. | Dueña: todos. Equipo: donde participa o tiene tareas. |
| **Tareas** | Una o varias personas, horario, fecha límite, horas estimadas y reales, prioridad, dependencias, repetición semanal o mensual, comentarios (avance, problema, material necesario). Vista para el teléfono y **Reporte del día**. | Dueña: todas. Equipo: las suyas y las de sus proyectos; solo actualiza las suyas. |
| **Calendario** | Semana con tareas, eventos (citas, entregas de proveedores, transporte, instalaciones), entregas de proyectos y fechas límite. Filtro por persona. **Aviso de choques**: si alguien está en dos cosas a la vez. | Todos (cada quien ve lo suyo) |
| **Avisos** (🔔) | Tarea asignada, tarea bloqueada/en revisión/completada, problema o material pedido, cambio de estado de proyecto, choque de horario. | Cada quien los suyos |
| **Configuración** | Mi cuenta (nombre, teléfono, contraseña, salir). La dueña asigna roles y activa/desactiva cuentas. | Todos / Dueña |

## Reglas que el sistema cumple solo

- El sistema **avisa** choques de horario pero no bloquea: tú decides.
- Nunca promete fechas al cliente: la casilla “Fecha confirmada al cliente” la marcas tú.
- Clientes y proyectos no se borran: se archivan. Todo cambio queda en la auditoría.
- Kitim y Luisao no ven prospectos, montos ni la auditoría.

## Pendiente (próximas fases o mejoras)

- **Publicar en internet** (Cloudflare Workers, gratis): la app ya está preparada; pasos en CONFIGURACION-DE-CUENTAS.md, punto 3.
- **Fotos y evidencias** de tareas (Supabase Storage, 1 GB gratis): por ahora se describe en comentarios.
- Avisos por WhatsApp o correo (hoy solo dentro de la app).
- Arrastrar tarjetas en el tablero (hoy el estado se cambia dentro del proyecto).
- Puntos 9 a 13 de la sección 25 del documento maestro (compras, gastos, pagos, saldos y rentabilidad): **Fase 2**.

## Cómo se probó

- `npm run test:db`: 12 pruebas de base de datos (permisos por rol, duplicados, códigos, choques, avisos, recurrencia). Las mismas pruebas se ejecutaron en el Supabase real dentro de una transacción que se descartó: no quedaron datos de prueba.
- `npm test`: 43 pruebas de reglas (fechas en hora de Ecuador, alertas de riesgo, calendario, menú por rol, mensajes de error, valores iguales a la base de datos).
- Prueba en navegador de teléfono: redirección a `/login` y mensaje de error de acceso.
- Las pantallas internas se revisarán contigo en tu primer ingreso (aún no hay cuentas para probarlas).
