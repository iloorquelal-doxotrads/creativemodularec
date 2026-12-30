# Sistema de diseño de CreativeModularEC

Fuente única de verdad: [`src/styles/tokens.css`](../src/styles/tokens.css) y [`src/config/brand.ts`](../src/config/brand.ts). Una prueba automática verifica que ambos coincidan con el logo.

## Logo

| Archivo | Uso |
|---|---|
| `public/brand/logo.svg` | Logo completo (cubo + texto). Uso principal. |
| `public/brand/logo-simbolo.svg` | Solo el cubo. Tamaños pequeños (menú, ícono del navegador). |
| `public/brand/logo.png` | PNG transparente 1081 × 1240 para documentos y redes. |

**Origen:** la dueña no tenía el archivo original, solo una captura de pantalla con fondo oscuro. El SVG se trazó a mano sobre esa captura, siguiendo la cuadrícula isométrica exacta del cubo. Se respetaron forma, proporciones y los tres azules. El texto "CreativeModularEc" usa la tipografía Inter porque la fuente original no se conoce. **Estado: aprobado por la dueña como logo oficial (10 dic 2026).**

Reglas:
- No recolorear, deformar, recortar ni rotar.
- La cara izquierda del cubo es azul profundo: sobre fondos azul oscuro, colocar el logo sobre una placa blanca.
- Tamaño mínimo del logo completo: 96 px de alto (para que el texto se lea). Por debajo, usar solo el símbolo.

## Colores

Medidos directamente sobre el logo:

| Token | Valor | Valor del documento maestro | Uso |
|---|---|---|---|
| `brand-blue` | `#006EBD` | `#0068B8` | Acciones importantes (botones principales) |
| `brand-deep` | `#033D90` | `#003890` | Navegación, títulos |
| `brand-cyan` | `#00C1FC` | `#00C0F8` | Acentos, detalles, foco. **No para texto sobre blanco** (poco contraste) |
| `brand-white` | `#FFFFFF` | `#FFFFFF` | Áreas de trabajo |

Las diferencias con el documento maestro son mínimas (invisibles a simple vista). Se usan los valores medidos porque el logo es la referencia oficial.

Contraste sobre blanco (WCAG): azul principal ≈ 5,3:1 (AA ✓), azul profundo ≈ 10:1 (AAA ✓), cian ≈ 2:1 (solo decorativo).

Neutros: grises fríos (`ink`, `ink-muted`, `line`, `surface-muted`). **Prohibidos como colores corporativos:** beige, dorado y café.

Estados: éxito `#0F8A5F`, advertencia `#B45309`, error `#C62828`, información = azul principal.

## Tipografía

- **Manrope** para títulos (arquitectónica, moderna).
- **Inter** para texto y tablas (muy legible en teléfono).
- Se cargan con `next/font`: se sirven desde nuestro propio dominio, sin llamadas a Google al navegar.

### Sitio público

Sigue el diseño que hizo Ivanna (dic 2026): fondo negro mate alternado con blanco suave (`--color-night`, `--color-mist`), acento cian y titulares en dos partes, la primera fina y la segunda en negrita. Usa **Montserrat** en títulos y **DM Sans** en texto, solo dentro de `.site`. CreativeOS conserva Manrope e Inter.

## Componentes base (Fase 0)

- `Logo` (completo o símbolo, sin deformar)
- `Button` / `ButtonLink` (principal, secundario, fantasma)
- `EmptyState` (cuando no hay datos reales: nunca cifras inventadas)
- Menú lateral en computadora y menú desplegable en teléfono
