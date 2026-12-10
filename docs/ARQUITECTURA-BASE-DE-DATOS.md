# Arquitectura de la base de datos

PostgreSQL en Supabase. Este documento es el **diseño**: las tablas se crean fase por fase con migraciones en `supabase/migrations/`. Aplicadas: fundación (Fase 0) y núcleo de CreativeOS (Fase 1, `20261210024528_nucleo_creativeos.sql`). Cotizaciones y materiales: `20261210080000_cotizaciones.sql` (ver COTIZACIONES.md).

## Principios

1. **Normalizada:** cada dato vive en un solo lugar (un cliente no se repite por cada proyecto).
2. **Claves:** toda tabla usa `id uuid` como clave primaria (`gen_random_uuid()`), salvo bitácoras de alto volumen (`bigint`).
3. **Columnas estándar:** `created_at`, `updated_at` (automático con `app_private.set_updated_at`), `created_by`.
4. **Seguridad:** Row Level Security activado en **todas** las tablas (una prueba automática lo exige). Sin política = sin acceso.
5. **Auditoría:** las tablas importantes llevan el disparador `app_private.audit_row`, que guarda quién cambió qué, con valores antes y después, en `activity_logs` (que nadie puede editar ni borrar).
6. **Finanzas inmutables:** pagos, gastos y movimientos no se borran ni se editan. Una corrección es un **asiento de reverso** que apunta al original (`reverses_id`) con su motivo.
7. **Precios con historia:** el precio de un material vive en `material_prices` con fecha. Cada versión de cotización guarda una **copia** del precio usado; cambiar un precio no altera cotizaciones viejas.
8. **Nada fijo en el código:** márgenes, categorías, límites de aprobación de compras y estados son datos configurables.
9. **Dinero:** `numeric(12,2)` en USD. Nunca decimales flotantes.
10. **Borrado:** registros de negocio se archivan (`archived_at`) en lugar de borrarse.

## Mapa general (relaciones principales)

```mermaid
erDiagram
  profiles ||--o{ task_assignees : "asignado a"
  roles ||--o{ profiles : "tiene"

  clients ||--o{ leads : "origina"
  leads ||--o{ lead_activities : "seguimiento"
  clients ||--o{ projects : "contrata"
  leads |o--o| projects : "se convierte"

  projects ||--o{ spaces : "ambientes"
  spaces ||--o{ measurements : "medidas"
  spaces ||--o{ obstacles : "puertas, ventanas, tomas"
  spaces ||--o{ modules : "muebles"
  furniture_types ||--o{ modules : "tipo"
  modules ||--o{ module_components : "piezas"
  materials ||--o{ module_components : "material"

  projects ||--o{ quotations : "cotiza"
  quotations ||--o{ quotation_versions : "versiones"
  quotation_versions ||--o{ quotation_items : "líneas"
  projects ||--o{ cost_estimates : "costo estimado"
  projects ||--o{ actual_costs : "costo real"

  projects ||--o{ work_orders : "órdenes"
  work_orders ||--o{ tasks : "tareas"
  tasks ||--o{ task_assignees : "personas"
  tasks ||--o{ task_dependencies : "depende de"
  tasks ||--o{ resource_bookings : "reserva tiempo"
  calendar_events }o--|| projects : "agenda"

  materials ||--o{ material_prices : "historial de precios"
  suppliers ||--o{ supplier_products : "ofrece"
  materials ||--o{ supplier_products : "vendido por"
  materials ||--o{ inventory_items : "stock"
  inventory_items ||--o{ inventory_movements : "entradas y salidas"
  purchase_requests ||--o| purchase_orders : "aprobada"
  purchase_orders ||--o{ purchase_order_items : "líneas"
  suppliers ||--o{ purchase_orders : "proveedor"

  accounts ||--o{ transactions : "movimientos"
  projects ||--o{ payments : "cobros"
  projects ||--o{ expenses : "gastos"
  payments ||--|| transactions : "registra"
  expenses ||--|| transactions : "registra"

  transport_providers ||--o{ transport_bookings : "servicios"
  projects ||--o{ transport_bookings : "traslados"
  projects ||--o{ installations : "instalación"
  projects ||--o{ quality_checks : "control"
  projects ||--o{ reviews : "reseña"
  projects ||--o{ warranty_claims : "garantía"
```

## Tablas por área y fase

| Área | Tablas | Fase |
|---|---|---|
| Usuarios y permisos | `profiles` (1 por usuario de Supabase Auth), `roles` (owner, kitim, luisao; futuros: comercial, contabilidad, jefe de proyecto) | 1 |
| CRM | `clients` (categoría, origen, WhatsApp normalizado para evitar duplicados), `leads` (etapa del embudo, **próxima acción obligatoria** si está activo), `lead_activities` | 1 |
| Proyectos | `projects` (código `CM-AAAA-NNNN` generado por secuencia anual, estado, prioridad, fechas planificada/real), `project_stages` (historial de estados) | 1 |
| Calendario y capacidad | `calendar_events`, `resource_bookings` (persona o recurso + rango de tiempo), `tasks`, `task_assignees` (varias personas por tarea), `task_dependencies` | 1 |
| Avisos | `notifications` (creadas por disparadores: tarea asignada, tarea bloqueada/en revisión/completada, problema o material pedido, cambio de estado de proyecto, choque de horario) | 1 |
| Documentos y fotos | `documents` (archivos en Supabase Storage privado) | 2–3 |
| Materiales y costos | `materials`, `material_prices` ✅ (vista `material_current_prices`), `cost_estimates`, `actual_costs` | 2 |
| Cotizaciones | ✅ `quote_settings`, `quote_margins`, `quotations`, `quotation_versions` (congeladas al enviar), `quotation_items` (lo que ve el cliente), `quotation_costs` (costos internos con precio copiado) | 2 |
| Finanzas | `accounts` (caja, bancos), `transactions` (libro inmutable), `payments` (anticipos, abonos, saldo final), `expenses` (incluye retiros de la dueña en categoría separada) | 2 |
| Operaciones | `work_orders`, `suppliers`, `supplier_products`, `inventory_items`, `inventory_movements`, `purchase_requests`, `purchase_orders`, `purchase_order_items` | 3 |
| Logística y calidad | `transport_providers` (Don Gato como **proveedor externo**, no empleado), `transport_bookings`, `installations`, `quality_checks` (listas obligatorias) | 3 |
| Posventa | `reviews` (solo reales), `warranty_claims` | 3–4 |
| Modular Studio | `spaces`, `measurements`, `obstacles`, `furniture_types`, `modules`, `module_components` | 5 |
| Auditoría | `activity_logs` ✅ **ya creada** | 0 |

## Detección de conflictos de agenda (Fase 1)

`resource_bookings` es una vista que une tareas activas con horario y eventos, por persona. La función `schedule_conflicts(desde, hasta)` devuelve los pares que se cruzan para la misma persona (operador de rangos `&&`). Al asignar o mover una tarea, un disparador crea un aviso para la dueña.

Otras reglas de la Fase 1 en la base de datos:
- Código de proyecto `CM-AAAA-NNNN` por año (hora de Ecuador), consecutivo e inmutable.
- Prospecto activo sin próxima acción con fecha = rechazado. Perdido sin motivo = rechazado.
- Cliente duplicado (mismo WhatsApp o correo normalizado) = rechazado; teléfono repetido = aviso en pantalla.
- Kitim y Luisao solo pueden cambiar estado, avance, horas reales y motivo de bloqueo de sus tareas (disparador `tasks_guard`), y no pueden cancelar.
- Tarea recurrente completada → se crea la siguiente con las mismas personas.
- Dependencias de tareas sin ciclos.
- Siempre queda al menos una dueña activa. La primera se crea con `app_private.bootstrap_owner()` (ver GUIA-PRIMER-ACCESO.md). El sistema **avisa** a la dueña; no bloquea, porque a veces hay razones válidas. Nunca promete fechas al cliente sin aprobación.

## Permisos (Row Level Security) previstos

| Rol | Puede ver | Puede modificar |
|---|---|---|
| Dueña | Todo | Todo (finanzas solo por asientos nuevos) |
| Kitim | Proyectos y tareas asignadas, materiales, compras, Modular Studio | Sus tareas, solicitudes de compra, planificación modular |
| Luisao | Proyectos y tareas asignadas, instalaciones | Sus tareas, evidencias, checklists de instalación |
| Todos menos dueña | — | **No ven finanzas** ni márgenes |

Toda autorización se verifica también en el servidor, no solo en la pantalla.

## Migraciones

- Nombre: `AAAAMMDDHHMMSS_descripcion.sql` (lo valida una prueba).
- Nunca se edita una migración ya aplicada: se crea una nueva.
- `npm run test:db` aplica todas las migraciones en un PostgreSQL temporal y ejecuta las pruebas de `tests/db/`.
- Datos de prueba solo en `supabase/seed.sql`, marcados como "PRUEBA".
