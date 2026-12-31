# Modular Studio (primera versión)

Herramienta para diseñar muebles con las **medidas reales** del espacio del cliente
y enviarle una propuesta. Está en CreativeOS: **Modular Studio** (`/app/modular-studio`).
Solo los dueños (Dueña y Kitim) crean y cambian diseños. Luisao ve los diseños de
los proyectos donde participa.

## Qué hace

1. **Nuevo diseño**: nombre, prospecto o proyecto, ancho, profundidad y alto del
   espacio, y en qué paredes irán muebles.
2. **Medidas**: cada pared con su ancho y alto (y, si no es recta, la medida de
   arriba, de abajo y del otro lado: se usa siempre la más corta). Se marcan
   puertas, ventanas, columnas (con cuánto sobresalen), vigas, tomacorrientes,
   interruptores, agua, desagüe y gas.
3. **Agregar muebles** desde la biblioteca (comercial, cocina, closet,
   almacenaje, oficina, baño, metal). El mueble se coloca solo en el primer
   espacio libre; si no entra, se ajusta o avisa.
4. **Editar**: medidas, posición (también arrastrando en la vista de frente),
   separación de la pared (islas), puertas, cajones, repisas, divisiones,
   colores del cuerpo, frentes y cubierta, luz LED, material y acabado.
   Deshacer, duplicar, "pegar" a un lado, "llenar el espacio libre".
5. **Revisión de medidas**: avisa si algo se sale de la pared, pasa el techo,
   es más profundo que el espacio, se cruza con otro mueble (también en las
   esquinas), tapa una puerta/ventana/columna, si un fregadero no tiene agua
   detrás, o si un pasillo queda angosto (< 70 cm).
6. **Vistas**: 3D que se gira (para videollamadas, con pantalla completa),
   planta y vista de frente de cada pared con medidas.
7. **Propuesta para el cliente** (PDF con logo, 3D, planta, vistas, lista de
   muebles con colores). Sin precios: el precio va en la cotización.
8. **Lista de piezas** para el taller: piezas por módulo, piezas iguales juntas,
   m² por material y herrajes. Es un **estimado**: Kitim la revisa antes de cortar.
9. **Manual de armado** para el taller: herramientas, orden de instalación en el
   local y paso a paso de cada mueble (los iguales se agrupan), con dibujo de
   frente, piezas, herrajes y avisos (anclar muebles altos, conectar LED sin
   corriente). Es una guía general.

Opciones modernas por mueble: **frente ranurado** (listones de melamina),
**sin jaladeras** (apertura push) y **luz LED** (en repisas, contorno de paneles
y zócalo). La vista 3D muestra veta de madera y cubiertas tipo mármol cuando el
material lo dice ("madera", "mármol").

Se guarda solo (2,5 s después del último cambio) y con el botón **Guardar**.
"Copiar como opción 2" crea una copia para probar otra idea.

### Paredes reales, colores con foto y muebles de salón

- **Colores con foto**: en cualquier selector de color, "Subir foto de plancha"
  guarda la foto de la melamina con su medida real y sirve en todos los diseños.
  Los muebles guardan solo un `#rrggbb` único que identifica a la foto
  (`studio_color_images`). Al quitarla se archiva: los diseños viejos la conservan.
- **Paredes reales** (pestaña Medidas): cada pared puede tener su acabado
  (ladrillo visto…) y se pueden agregar paredes blancas, paredes que salen y
  partes con ladrillo, además de las 4 del inicio. El techo se elige en Colores.
  Se guarda en `studio_spaces.surroundings`.
- **Muebles en L** (`corner.ts`): repisas altas y muebles bajos de esquina, hacia
  la derecha o la izquierda. Se arman como dos cajas.
- **Cuarto cerrado**: un baño o bodega se ve tapado, con su nombre. Si la nota de
  una puerta dice "Baño", la puerta lleva el letrero.
- **Peluquería y uñas**: counters rectos (sin curvas: el taller todavía no las
  hace), tocador, mesa de manicure, exhibidor de esmaltes, lavacabezas, sillas.
- **Decoración**: sofás, sillones, otomanos, plantas… Son solo para mostrar: no
  salen en piezas, planchas, cotización ni manual de armado.

## Lo que NO es

- No es un programa de diseño (CAD). Es un planificador por medidas.
- No calcula precios (vendrán del catálogo de Materiales, Fase 2).
- La lista de piezas no optimiza planchas, veta ni canto.

## Valores a confirmar por Kitim

Las medidas iniciales de la biblioteca son referencias comunes del oficio. El
taller arma todo con melamina de 15 mm (confirmado por Ivanna): ese es el tablero
por defecto. También por defecto: fondo de 4 mm sobrepuesto, puertas con
3 mm de luz, correderas laterales (12,5 mm por lado). Todo se cambia por mueble.

## Técnico

- Tablas `studio_spaces`, `studio_walls`, `studio_obstacles`, `studio_modules`
  (medidas en mm). Migración `20261210050000_modular_studio.sql`.
- `save_studio_layout(espacio, diseño)` guarda todo de una vez (todo o nada).
- Lógica en `src/lib/studio/` (probada en `tests/studio.test.ts`); pantallas en
  `src/app/app/modular-studio/`. Vista 3D con `three` (gratis, se carga solo
  en el navegador).
