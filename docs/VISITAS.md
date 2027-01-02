# Visitas a clientes

Pedido de Ivanna (30 dic 2026): una pantalla para el celular con todo lo que se necesita donde el cliente. Está en CreativeOS → **Visitas** (`/app/visitas`), en el inicio y en cada prospecto. Solo la usan los dueños.

1. **Pedido**: tipo de espacio, preguntas, audio de la conversación (solo si el cliente acepta) y fotos de ideas.
2. **Medidas**: foto general, y por pared: foto, ancho, alto, puertas, ventanas, tomacorrientes, etc. En centímetros. Se dibuja la pared con lo anotado.
3. **Ideas**: trabajos reales, estilos, probador de colores, accesorios, forma de trabajo y de pago, reseñas y artículos publicados. Lo marcado queda en la visita. También se abre suelto en `/app/visitas/muestrario`, sin guardar.
4. **Revisar**: qué falta, resumen y próximo paso.

Al terminar (`finish_visit`, todo o nada): crea el diseño en Modular Studio con las paredes que tienen ancho y alto, agrega el resumen al historial del prospecto y pone la próxima acción. El resumen se puede mandar por WhatsApp; no incluye las notas internas.

## Reglas
- Nada de fotos de catálogo ni marcas. "Trabajos que hemos hecho" usa solo `works` y el portafolio publicado. Los estilos son dibujos (`MixScene`) y se rotulan como referencia; los colores, como aproximados.
- "Ideas de referencia" (`src/config/reference-photos.ts`, archivos en `public/referencias/`) son fotos de Pexels con licencia libre para uso comercial (revisada el 30 dic 2026), con autor y enlace. Siempre rotuladas "Referencia", solo en Visitas, nunca en el sitio público ni como trabajo propio. Para sumar una: sin marcas, logos ni personas reconocibles.
- "Agregar fotos para mostrar" (`/app/visitas/fotos`, pedido de Ivanna, 1 ene 2027): suben varias fotos desde el celular como trabajo nuestro o como idea (rotulada "Referencia"). Van en la carpeta privada `fotos/muestrario/`, sin tabla: tipo, espacio y nombre van en el nombre del archivo (`src/lib/visits/own-photos.ts`). No salen en el sitio público. Instagram no permite copiar las publicaciones automáticamente.
- La lista de accesorios (`src/lib/visits/ideas.ts`) es lo que el cliente podría pedir: se confirma en la cotización.

## Técnico
- Tabla `visits` (migración `20261231010000_visitas.sql`): el contenido va en `data`; `version` evita pisar lo guardado desde otro teléfono. Máximo una visita abierta por prospecto.
- `src/lib/visits/store.ts`: cada cambio queda primero en el teléfono (localStorage) y luego se manda; reintenta solo. Las fotos y audios sin subir se pierden si se cierra la pantalla: por eso avisa.
- Fotos en `fotos/visitas/<visita>/`; audios en `audios/<persona>/`, máximo 10 minutos cada uno.
- Publicar en este orden: migración, luego unir el PR.
