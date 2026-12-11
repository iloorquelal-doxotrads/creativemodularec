# Operaciones (Fase 3)

## Parte 1: proveedores, compras y bodega

Migración: `supabase/migrations/20261211010000_compras_inventario.sql`.

| Pantalla | Qué hace | Quién |
|---|---|---|
| **Proveedores** (`/app/proveedores`) | Datos de contacto, WhatsApp, forma de pago, qué materiales se le compran y sus compras. Novocentro Zurita viene cargado. | Dueños |
| **Compras** (`/app/compras`) | “Pedir material”: lista de lo que hace falta (del catálogo o escrito a mano), para un proyecto o para bodega. Botón para mandar el pedido por WhatsApp al proveedor (enlace `wa.me`, gratis). | Dueños |
| **Recibir una compra** | Un solo paso: monto pagado + cuenta → queda el **gasto en Finanzas** (categoría materiales, en el proyecto si tiene); y si se marca “Guardar en bodega”, los materiales del catálogo entran a la bodega. | Dueños |
| **Bodega** (`/app/inventario`) | Cuánto hay de cada material. Botones: sacar para un proyecto, guardar sobrante, contar lo que hay (ajuste). Aviso “Por reponer” cuando baja del mínimo. | Dueños |

Estados de una compra: **Por aprobar** (pedida) → **Por comprar** (aprobada) → **Recibida**. También “No se compró” con motivo. Una compra recibida ya no cambia.

Reglas en la base de datos:
- La bodega es un **libro**: los movimientos no se editan ni se borran. Un error se corrige contando de nuevo (ajuste con motivo).
- No se puede sacar más de lo que hay en el sistema; si el conteo real es distinto, primero se ajusta.
- Si la compra es para un proyecto, lo normal es que vaya **directo al proyecto** (no pasa por bodega). Lo que sobre vuelve como “sobrante”.
- Luisao no ve compras ni montos: sigue avisando “me falta material” desde su tarea.

## Parte 2: órdenes de trabajo y producción

Migración: `supabase/migrations/20261211020000_ordenes_de_trabajo.sql`.

- Una **orden de trabajo (OT)** es la hoja para el taller: qué se fabrica, medidas, tablero, canto, herrajes y para cuándo. **No lleva precios.**
- Al crearla se eligen los **pasos** (comprar material, corte y canto, armado, revisión de calidad, transporte, instalación), quién hace cada uno y la fecha. Cada paso es una **tarea normal**: aparece en “Mi día”, en el calendario y con los botones Empecé / Terminé. Cada paso depende del anterior.
- El estado de la OT se actualiza solo: **Por empezar → En producción → Terminada**. Si se cancela (con motivo), se cancelan sus pasos abiertos.
- **Hoja para el taller** imprimible (`/app/ordenes-de-trabajo/[id]/hoja`) con casillas y firmas. Si la OT está ligada a un diseño de Modular Studio, se imprime junto con su lista de piezas.
- Luisao ve las OT de los proyectos donde trabaja; desde su tarea hay un enlace a la OT.

## Parte 3: fotos, calidad, transporte e instalaciones

Migración: `supabase/migrations/20261211030000_fotos_calidad_transporte.sql`.

- **Fotos en cada tarea** (pendiente de la Fase 1): botón “📷 Tomar o subir foto”. Se comprimen en el teléfono (~250 KB) y se guardan en la carpeta privada `fotos` de Supabase Storage. Cada quien ve las fotos de sus tareas; los dueños, todas.
- **Revisión de calidad obligatoria** en las tareas de tipo “Control de calidad” (en el taller) y **acta de entrega** en las de “Instalación”. Si todo está marcado, la tarea queda terminada sola; si falta algo, hay que escribir qué y se avisa a los dueños. Las revisiones no se editan ni se borran. Las listas están en `src/config/operations.ts`.
- **Transporte** (solo dueños, son montos): en cada tarea de “Transporte” se elige el transportista (proveedor de tipo Transporte, por ejemplo Don Gato), de dónde a dónde y el costo; botón para pedirlo por WhatsApp y para registrar el pago (gasto “transporte” en el proyecto).
- Tableros: **Transporte**, **Instalaciones** y **Control de calidad** muestran lo próximo y lo último hecho.
