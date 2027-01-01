# Finca La Habanera — Sistema Web

Sistema web completo para **Finca La Habanera**, una finca caprina en Mayabeque, Cuba. Incluye un portal público para presentar la finca, sus productos y su oferta de turismo rural, y un panel de administración (CMS) para gestionar el contenido sin tocar código.

**🌐 Sitio en vivo:** https://finca.lahabanera.workers.dev/

> Proyecto desarrollado como tesis de Ingeniería en Ciencias Informáticas. Está publicado y en mejora continua.

<!-- TODO: añadir capturas del portal y del panel de administración.
     Ejemplo:
     ![Portal público](docs/screenshots/portal-inicio.png)
     ![Panel de administración](docs/screenshots/cms-dashboard.png)
-->

## El problema

Un negocio rural pequeño necesita presencia en internet para mostrar sus productos, recibir reservas de visitas y responder mensajes, pero no puede depender de un programador cada vez que cambia un precio, una foto o un dato de contacto.

## La solución

Un monorepo con dos aplicaciones que se comunican por API:

| Aplicación | Carpeta | Tecnología | Para qué sirve |
|---|---|---|---|
| Portal público | `portal/` | Astro + Tailwind CSS | La página que ven los visitantes |
| Panel de administración (CMS) | `cms/` | Next.js + React + TypeScript | Gestionar productos, reservas, mensajes y galería |

```text
Visitantes ──► Portal público (Astro, Cloudflare Workers)
                    │  consume la API del CMS
                    ▼
Administradora ──► CMS (Next.js, Cloudflare Workers con OpenNext)
                    │
                    ▼
               Base de datos (Prisma + Neon/Postgres)
```

## Funcionalidades

### Portal público

- Página de inicio con la historia de la finca, misión, visión y valores.
- Catálogo de productos destacados con opción de consulta.
- Galería de fotos.
- Sección de turismo rural: recorrido, degustación, ordeño y almuerzo criollo, con reserva de visita.
- Página de contacto con llamada, correo, WhatsApp y ubicación.
- Formulario de newsletter.
- Contenido servido desde el CMS, para actualizarlo sin redesplegar el portal.

### Panel de administración (CMS)

- Acceso protegido de administradora.
- Panel de estadísticas.
- Gestión de productos y categorías.
- Gestión de la galería.
- Gestión de reservas.
- Bandeja de mensajes recibidos.
- Configuración de los datos de contacto.

## Tecnologías

- **Portal:** Astro, Tailwind CSS, TypeScript, sitemap.
- **CMS:** Next.js, React, TypeScript, Tailwind CSS, componentes Radix UI / shadcn, React Hook Form, Zod, TanStack Query, Recharts, Lucide.
- **Datos y autenticación:** Prisma, Neon/Postgres serverless, JWT con `jose`.
- **Despliegue:** Cloudflare Workers; el CMS se compila con OpenNext y el portal se sirve como sitio estático con Wrangler.
- **Herramientas:** Bun en el CMS, npm en el portal, ESLint.

## Ejecutar en local

Requisitos: **Node.js 22+** y **Bun** (para el CMS).

### 1. Panel de administración (CMS)

```bash
cd cms
bun install
bun run dev
```

Queda disponible en http://localhost:3000

Variables de entorno del CMS (crear un archivo `.env` local, nunca subirlo al repositorio):

```env
ADMIN_USER=tu_usuario
ADMIN_PASS=tu_contrasena_segura
```

### 2. Portal público

```bash
cd portal
npm install
npm run dev
```

Queda disponible en http://localhost:3001

Variable de entorno opcional del portal:

```env
PUBLIC_CMS_URL=http://localhost:3000
```

## Despliegue

Ambas aplicaciones se despliegan en Cloudflare Workers.

CMS (desde `cms/`):

```bash
bun run deploy:cloudflare
```

En Windows, la compilación del Worker se hace con WSL o con el script incluido:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/build-cms-worker.ps1
```

Portal (desde `portal/`):

```bash
npm run build
npm run deploy
```

## Estructura del repositorio

```text
lahabanera-final/
├── cms/        # Panel de administración en Next.js (puerto 3000)
│   ├── src/    # Rutas admin/ y api/
│   └── prisma/ # Esquema y migraciones de base de datos
├── portal/     # Portal público en Astro (puerto 3001)
│   └── src/    # Páginas: inicio, productos, galería, turismo, contacto
└── README.md
```

## Estado del proyecto y próximos pasos

El sitio está publicado y funcional. Mejoras en curso:

- [ ] Añadir capturas de pantalla del portal y del CMS a este README.
- [ ] Corregir la URL `site` en `portal/astro.config.mjs` para que apunte al dominio real del portal.
- [ ] Pulir detalles visuales y de contenido del portal.
- [ ] Revisar accesibilidad y rendimiento en conexiones lentas.
- [ ] Añadir pruebas automatizadas de las rutas principales del CMS.

## Lo que aprendí construyéndolo

- Diseñar un sistema completo de principio a fin: portal público, panel privado, API y base de datos.
- Separar el contenido de la presentación para que una persona no técnica pueda actualizar su sitio.
- Desplegar aplicaciones reales en Cloudflare Workers, incluyendo una app de Next.js con OpenNext.
- Trabajar con TypeScript, validación de formularios y autenticación en un proyecto real, no solo en ejercicios.

## Autora

Desarrollado por [@lorenlabs20-sudo](https://github.com/lorenlabs20-sudo), Ingeniera en Ciencias Informáticas.

Trabajo remoto y asíncrono en Python y Next.js: sitios web con panel de administración, prototipos rápidos y automatizaciones para negocios pequeños y agencias.
