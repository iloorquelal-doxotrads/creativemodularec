# Sitio web público (Fase 4)

Migración: `supabase/migrations/20261211040000_sitio_web.sql`.

| Página | Qué tiene |
|---|---|
| `/` | Portada: qué hacemos, trabajos publicados, cómo trabajamos, reseñas publicadas (si hay) y botón de cotizar. |
| `/servicios` | Servicios con descripción general y enlace para cotizar cada uno. Forma de pago 50/50. |
| `/portafolio` y `/portafolio/[slug]` | Solo trabajos **reales** que la dueña publica desde CreativeOS → Sitio web y portafolio. Los trabajos fijos de `src/config/site-photos.ts` (`works`) también tienen su página: su texto describe solo lo que se ve en la foto. |
| `/tendencias` y `/tendencias/[slug]` | Artículos publicados desde CreativeOS. Un agente deja un borrador por semana ([instrucciones](AGENTE-ARTICULOS.md)); solo los dueños publican. Migración `20261230200000_articulos.sql`. |
| `/cotizar` | Formulario: crea (o reutiliza, sin duplicar por WhatsApp/correo) el **cliente** y un **prospecto** con origen “Sitio web” y próxima acción “Responder” para hoy; avisa a la dueña y a Kitim. Campo trampa contra robots y límite de 3 solicitudes por número al día (30 por hora en total). |

- Botón flotante de WhatsApp (`wa.me`, gratis) en todas las páginas.
- **SEO:** título y descripción por página, dirección canónica, datos del negocio para Google (JSON-LD `FurnitureStore`), `sitemap.xml` con los trabajos publicados, `robots.txt` que oculta CreativeOS.
- Fotos del portafolio en la carpeta **pública** `portafolio` de Storage (solo los dueños suben); se comprimen antes de subir.
- Reseñas: solo reales y con permiso del cliente (la base de datos no deja publicar sin permiso). Sin reseñas, la sección no aparece.
- Contacto (`src/config/site.ts`): tomado de las cotizaciones de la empresa.
