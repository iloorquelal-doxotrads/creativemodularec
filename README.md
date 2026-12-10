# CreativeModularEC

**Diseño a medida, calidad sin límites.** · Manta, Manabí, Ecuador

Plataforma digital de CreativeModularEC: sitio web público, **CreativeOS** (gestión del negocio) y **Modular Studio** (planificación técnica de muebles), en una sola aplicación con una sola base de datos.

## Estado actual: Fase 1 construida (núcleo de CreativeOS)

| Qué | Estado |
|---|---|
| Aplicación Next.js + TypeScript + Tailwind | ✅ |
| Sistema de diseño (colores del logo, Manrope + Inter, logo en vector) | ✅ (logo aprobado) |
| Portada provisional del sitio (`/`) | ✅ |
| Estructura de CreativeOS con los 22 módulos (`/app`) | ✅ solo estructura, sin datos |
| Estructura de Supabase y primera migración (auditoría inmutable) | ✅ probada |
| Pruebas automáticas y verificación en GitHub | ✅ |
| Proyecto de Supabase en la nube | ✅ creado, migración de fundación aplicada |
| Publicación en internet | ✅ lista para Cloudflare Workers (falta conectar en el panel) |
| **Fase 1:** acceso seguro, roles, dashboard, CRM, proyectos, calendario, tareas, avisos | ✅ migración aplicada en Supabase y probada |

## Documentación

| Documento | Contenido |
|---|---|
| [docs/PLAN.md](docs/PLAN.md) | Plan general, fases, primer hito, límites de planes gratuitos |
| [docs/CONFIGURACION-DE-CUENTAS.md](docs/CONFIGURACION-DE-CUENTAS.md) | Pasos exactos para GitHub, Supabase y hosting |
| [docs/VARIABLES-DE-ENTORNO.md](docs/VARIABLES-DE-ENTORNO.md) | Variables de configuración y reglas de seguridad |
| [docs/SISTEMA-DE-DISENO.md](docs/SISTEMA-DE-DISENO.md) | Logo, colores, tipografía, componentes |
| [docs/ARQUITECTURA-BASE-DE-DATOS.md](docs/ARQUITECTURA-BASE-DE-DATOS.md) | Diseño de la base de datos, diagrama, permisos |
| [docs/GUIA-PRIMER-ACCESO.md](docs/GUIA-PRIMER-ACCESO.md) | Crear la cuenta de la dueña y del equipo, qué ve cada rol |
| [docs/FASE-1.md](docs/FASE-1.md) | Qué hace cada módulo de la Fase 1 y qué queda pendiente |

## Para programar

Requisitos: Node.js 22 o más reciente.

```bash
npm install
cp .env.example .env.local   # completar valores (ver docs/VARIABLES-DE-ENTORNO.md)
npm run dev                  # http://localhost:3000
```

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Compila para producción |
| `npm run lint` | Revisa el estilo del código |
| `npm run typecheck` | Revisa los tipos de TypeScript |
| `npm test` | Pruebas automáticas (Vitest) |
| `npm run test:db` | Aplica las migraciones en un PostgreSQL temporal y las prueba |
| `npm run check` | Todo lo anterior menos `test:db` |

Supabase local (opcional, requiere Docker): `npx supabase start`.

## Reglas del proyecto

1. Nunca inventar datos reales del negocio (proyectos, reseñas, cifras). Usar estados vacíos.
2. Nada de precios ni márgenes fijos en el código: todo configurable.
3. Español primero; textos en `src/i18n/` listos para inglés.
4. Diseño pensado primero para el teléfono.
5. Cambios de base de datos solo con migraciones; RLS en todas las tablas.
6. El historial financiero no se borra ni se edita: se corrige con asientos nuevos.
7. Ninguna clave ni contraseña en el código ni en chats.
8. Sin servicios pagos como dependencia.
