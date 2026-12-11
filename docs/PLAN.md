# Plan del proyecto CreativeModularEC

**Versión:** Fase 0 · diciembre 2026
**Para:** Ivanna (dueña / CEO)

Este documento resume cómo vamos a construir los tres productos (sitio web, CreativeOS y Modular Studio) sin gastar dinero extra al mes. Los detalles técnicos están en los otros archivos de esta carpeta.

---

## 1. Plan de creación del proyecto

Construimos **una sola aplicación** con dos partes que comparten la misma base de datos:

| Parte | Dirección | Quién la usa |
|---|---|---|
| Sitio web público | `/` | Clientes y prospectos |
| CreativeOS (privado) | `/app` | Ivanna, Kitim y Luisao |

Modular Studio vive dentro de CreativeOS (`/app/modular-studio`).

Al compartir la base de datos, una solicitud de cotización del sitio web se convierte en un prospecto del CRM, una cotización aprobada genera un proyecto, y así sucesivamente.

**Orden de construcción (sección 23 del documento maestro):**

| Fase | Qué se construye | Estado |
|---|---|---|
| 0 | Fundación: repositorio, aplicación, diseño, estructura de base de datos, documentación | ✅ Terminada |
| 1 | Acceso seguro, roles, dashboard, clientes, prospectos, proyectos, calendario, tareas, notificaciones | ✅ Construida (falta publicarla en internet) |
| 2 | Materiales, motor de costos, cotizaciones, pagos, gastos, cuentas por cobrar, rentabilidad | — |
| 3 | Órdenes de trabajo, compras, inventario, proveedores, transporte, producción, instalación, calidad | En construcción: proveedores, compras y bodega listos ([OPERACIONES.md](./OPERACIONES.md)) |
| 4 | Sitio web completo, portafolio, formulario de cotización conectado al CRM, SEO | — |
| 5 | Modular Studio (medidas, biblioteca de módulos, listas de corte) | — |
| 6 | Reportes e inteligencia de negocio | — |

Regla: no avanzamos a Modular Studio avanzado hasta que lo operativo y lo financiero funcionen bien.

## 2, 3 y 4. Configuración de GitHub, Supabase y hosting

Pasos exactos, con dónde hacer clic: ver **[CONFIGURACION-DE-CUENTAS.md](./CONFIGURACION-DE-CUENTAS.md)**.

Resumen:

- **GitHub:** el repositorio privado `creativemodularec` ya existe y tiene el código de la Fase 0.
- **Supabase:** falta crear el proyecto en la nube. Lo hacemos juntas cuando apruebes la Fase 1 (es una acción en tu cuenta).
- **Publicación (hosting):** Cloudflare Workers (gratis, permite uso comercial). Se configura al iniciar la Fase 1.

## 5. Estructura de carpetas

```
creativemodularec/
├── src/
│   ├── app/
│   │   ├── (sitio)/          → sitio web público (/)
│   │   ├── app/              → CreativeOS privado (/app)
│   │   │   └── [modulo]/     → cada módulo (clientes, proyectos, …)
│   │   ├── layout.tsx        → tipografías y estructura general
│   │   ├── robots.ts         → reglas para buscadores
│   │   └── sitemap.ts        → mapa del sitio para Google
│   ├── components/
│   │   ├── brand/            → logo oficial
│   │   └── ui/               → botones, estados vacíos, etc.
│   ├── config/               → marca, menú, servicios, datos de la empresa
│   ├── i18n/                 → textos en español (listo para inglés)
│   ├── lib/
│   │   ├── env.ts            → lectura segura de variables
│   │   └── supabase/         → conexión con la base de datos
│   └── styles/tokens.css     → colores y tipografías centralizados
├── public/brand/             → logo en SVG y PNG
├── supabase/
│   ├── config.jsonc          → configuración local de Supabase
│   ├── migrations/           → cambios de base de datos, en orden
│   └── seed.sql              → datos de PRUEBA (solo desarrollo)
├── tests/                    → pruebas automáticas
├── scripts/test-db.sh        → prueba las migraciones
├── docs/                     → esta documentación
└── .github/workflows/ci.yml  → verificación automática en cada cambio
```

## 6. Sistema de diseño de la marca

Ver **[SISTEMA-DE-DISENO.md](./SISTEMA-DE-DISENO.md)**.

## 7. Arquitectura de la base de datos

Ver **[ARQUITECTURA-BASE-DE-DATOS.md](./ARQUITECTURA-BASE-DE-DATOS.md)**.

## 8. Primer hito de desarrollo

**Hito 1 = Fase 1 terminada.** Al final, podrás:

1. Entrar con tu usuario y contraseña de forma segura.
2. Crear las cuentas de Kitim y Luisao con permisos limitados.
3. Registrar clientes (sin duplicados) y prospectos con su próxima acción.
4. Crear proyectos con código único (por ejemplo `CM-2027-0001`) y fecha de entrega.
5. Asignar tareas a Kitim, a Luisao o a ambos.
6. Ver el calendario general con alertas cuando dos tareas necesitan a la misma persona al mismo tiempo.
7. Ver el avance de cada proyecto en un tablero.
8. Ver un dashboard con datos reales (vacío hasta que registres información).

Kitim y Luisao podrán actualizar sus tareas desde el teléfono.

## 9. Variables de configuración

Ver **[VARIABLES-DE-ENTORNO.md](./VARIABLES-DE-ENTORNO.md)**.

## 10. Límites de los planes gratuitos (verificados en diciembre 2026)

| Servicio | Plan gratuito incluye | Qué significa para nosotros |
|---|---|---|
| **GitHub Free** | Repositorios privados ilimitados · 2.000 minutos/mes de verificación automática | Suficiente de sobra. |
| **Supabase Free** | 2 proyectos activos · 500 MB de base de datos · 1 GB de archivos · subida máx. 50 MB por archivo · 5 GB de transferencia · 50.000 usuarios activos/mes | 500 MB alcanza para años de clientes, proyectos y finanzas. **1 GB de fotos se llena rápido:** hay que comprimir fotos antes de subirlas. |
| | ⚠️ **Se pausa tras 1 semana sin actividad** | Si nadie usa el sistema 7 días, se pausa y hay que reactivarlo desde el panel. Con uso diario no pasa. |
| | ⚠️ **No incluye copias de seguridad automáticas** | Haremos una exportación manual periódica (lo configuramos en la Fase 1). |
| **Vercel Hobby** | 100 GB de transferencia · 1 millón de llamadas al servidor · 4 horas de CPU · 5.000 optimizaciones de imagen/mes | Técnicamente suficiente, **pero sus términos dicen que el plan Hobby es solo para uso personal o no comercial.** Un sitio de empresa es uso comercial. |
| **Cloudflare Workers Free** (alternativa) | 100.000 visitas al servidor por día · permite uso comercial | Opción gratuita que cumple los términos. Requiere un adaptador para Next.js. |

### Decisión tomada (10 dic 2026): publicaremos en Cloudflare Workers ($0)

| Opción | Costo | Comentario |
|---|---|---|
| **A. Cloudflare Workers (recomendada)** | $0 | Permite uso comercial gratis. Un poco más de configuración inicial. |
| B. Vercel Pro | $20/mes | La experiencia más simple con Next.js. Rompe la regla de $0. |
| C. Vercel Hobby | $0 | Contra sus términos para una empresa: riesgo de que suspendan la cuenta. No recomendado. |

El código actual no depende de ninguno: funciona en cualquiera de los tres.

### Funciones que costarían dinero en el futuro (no son dependencias)

- Más de 1 GB de fotos o copias de seguridad automáticas → Supabase Pro (~$25/mes).
- Facturación electrónica SRI → proveedor autorizado (fuera del alcance).
- Inteligencia artificial por API → no se usa.
- Envío masivo de WhatsApp por API oficial → tiene costo por mensaje; usaremos enlaces `wa.me` gratuitos.

Fuentes: [Supabase Pricing](https://supabase.com/pricing), [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Términos de Vercel, sección 4](https://vercel.com/legal/terms), [Cloudflare Workers límites](https://developers.cloudflare.com/workers/platform/limits/), [Planes de GitHub](https://docs.github.com/en/get-started/learning-about-github/githubs-plans).
