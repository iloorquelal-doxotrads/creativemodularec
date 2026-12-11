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
