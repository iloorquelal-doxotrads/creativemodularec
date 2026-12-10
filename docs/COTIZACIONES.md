# Cotizaciones y materiales (Fase 2)

## Qué hace

- **Materiales** (`/app/materiales`): catálogo con precio por unidad **sin IVA** (como en la factura) y el IVA de la compra. Cada precio nuevo se agrega con su fecha; los anteriores quedan en el historial y nunca se editan.
- **Cotizaciones** (`/app/cotizaciones`): cada cotización tiene **artículos** (lo que ve el cliente, por ejemplo “Mueble de TV”) y cada artículo tiene **costos internos** por unidad (tableros, canto, herrajes, corte, mano de obra, servicios externos, transporte, instalación, otros).
- **Márgenes y datos** (`/app/configuracion/cotizaciones`): margen objetivo por tipo de servicio (“General” para el resto), datos de la empresa para el PDF, IVA, numeración y textos por defecto. Solo la Dueña los cambia; Kitim los ve.

## Fórmula

```
costo por unidad = costos directos
                 + desperdicio % (solo sobre material y canto)
                 + indirectos % (sobre todo lo anterior)
precio unitario  = costo / (1 − margen)      ← o precio a mano, con motivo obligatorio
total            = Σ precio × cantidad + IVA (si se cobra)
```

La base de datos calcula todo en las vistas `quotation_item_totals` y `quotation_version_totals`; la pantalla solo muestra esos números. `src/lib/quotes/calc.ts` repite la fórmula para pruebas.

El costo de un material usa el precio **con IVA** si en Configuración está marcado “el IVA que pago es parte de mi costo” (lo normal en RIMPE).

## Versiones

1. Una cotización nueva empieza en **versión 1, borrador** (se puede editar).
2. “Marcar como enviada” la **congela**: la base de datos rechaza cualquier cambio a esa versión, sus artículos y costos.
3. “Hacer cambios” crea la versión siguiente copiando todo, **con los precios de la versión anterior**. “Actualizar costos al precio de hoy” cambia el borrador al precio vigente del catálogo.
4. “El cliente aprobó” → la versión queda aprobada, las otras enviadas quedan “reemplazadas”, el borrador se descarta, se crea (o se usa) el proyecto en “Esperando anticipo” y el prospecto queda “Ganado”. El valor contratado es el total de esa versión (Luisao no lo ve).

## Desde Modular Studio

Botón **💲 Cotizar** en el editor. Con “Cargar los costos estimados” se crea un artículo con:
planchas del tablero por defecto (área de la lista de piezas ÷ área de la plancha, redondeado hacia arriba), canto estimado (contorno en frentes, un borde en lo demás), herrajes de la lista, y líneas en 0 para mano de obra, transporte e instalación. Lo que no tiene precio queda en 0 $ y se marca en amarillo. Todo es estimado: revisar antes de enviar.

## PDF

`/app/cotizaciones/[id]/pdf` con el formato de las cotizaciones de la empresa (logo, datos, Para, número, fecha, artículos, total, forma de pago, firma). Un borrador sale con la marca de agua “Borrador”. Se guarda con “Imprimir → Guardar como PDF”.

# Finanzas (Fase 2)

- **Finanzas** (`/app/finanzas`): botones grandes para registrar cobro, gasto o retiro de dueños; resumen del mes; por cobrar; dinero en cada cuenta; ganancia por proyecto; últimos movimientos.
- **Libro que no se borra** (`transactions`): cada cobro, gasto, retiro, aporte o saldo inicial es una fila que no se edita ni se borra. “Corregir” crea un movimiento contrario con el motivo (`reverses_id`), y los dos quedan en el historial.
- **Por cobrar** = total de la cotización aprobada − cobros del proyecto.
- **Ganancia real** = contrato − gastos registrados en el proyecto. **Costo estimado** = costo de la versión aprobada. En rojo si se gastó más de lo estimado.
- **Retiros de dueños** van aparte: no cuentan como gasto del negocio.
- Migración `20261210090000_finanzas.sql`. Vistas: `account_balances`, `project_finance`, `monthly_finance`, `transaction_lines`.
