# Posventa, Marketing y Reportes

Completan las secciones de CreativeOS que seguían en "Próximamente". Solo las ven
las dueñas (Ivanna y Kitim). Luisao no las ve.

## Posventa (`/app/posventa`)
- **Seguimiento automático:** cuando un proyecto pasa a *Entregado* se crean 3
  recordatorios: llamar al cliente a los 7 días, pedir reseña y fotos a los 15 días
  y revisión de mantenimiento a los 6 meses. Se marcan con "✓ Hecho" y una nota.
  El de la reseña abre WhatsApp con el mensaje ya escrito (`reviewRequestText`).
- **Casos:** garantía, reclamo, ajuste, mantenimiento o consulta. Avisa a las
  dueñas. Para marcarlo *Resuelto* o *Cerrado* hay que escribir qué se hizo.
- **Tarea de reparación:** un botón crea una tarea de tipo Posventa en el proyecto
  (se asigna a Luisao o Kitim como cualquier tarea, con fotos).

## Marketing (`/app/marketing`)
- **Calendario:** se toca un día y se ve qué subir: video o fotos, texto para copiar
  e indicaciones. "✓ Ya la subí" la marca como publicada hoy. Los archivos van en la
  carpeta privada `marketing` (hasta 50 MB cada uno, MP4/MOV/JPG/PNG/WebP), en
  `<publicación>/…`; migración `20270102000000_archivos_de_marketing.sql`.
- Plan de publicaciones (Instagram, Facebook, TikTok, estados de WhatsApp) con
  estados Idea → Preparando → Lista → Publicada.
- "Material listo para usar": trabajos del portafolio con fotos que aún no tienen
  publicación, y proyectos entregados sin fotos.
- Cada publicación ligada a un trabajo trae la carpeta para Instagram (.zip) y
  el texto sugerido.
- De dónde llegan los prospectos (campo *Origen*) y el gasto en publicidad
  (gastos de tipo Marketing en Finanzas).

## Reportes (`/app/reportes`)
Por periodo (este mes, mes pasado, últimos 3 meses, este año), con botón para
imprimir o guardar en PDF:
- Dinero: cobrado, gastos por tipo, resultado, retiros y lo que falta cobrar.
- Ganancia por proyecto: contratado, cobrado, gastado, ganancia y margen; avisa
  si ya se gastó más que lo estimado.
- Ventas: prospectos nuevos, ganados, tasa de cierre, origen, cotizaciones
  aprobadas y motivos de pérdida.
- Producción: proyectos activos por etapa, entregas a tiempo o atrasadas y tareas
  terminadas por persona.

Base de datos: migración `20261230300000_posventa_marketing.sql` (tablas
`after_sales_cases`, `after_sales_followups`, `marketing_posts`). Reportes no
crea tablas: lee lo que ya existe.
