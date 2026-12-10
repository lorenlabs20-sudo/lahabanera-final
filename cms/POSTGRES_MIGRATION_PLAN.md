# Plan preparatorio de migracion SQLite a PostgreSQL

## Alcance

Este documento describe la preparacion futura. No contiene secretos, no activa PostgreSQL y no modifica el funcionamiento actual del CMS ni del portal.

El esquema PostgreSQL independiente esta en `prisma-postgres/schema.prisma`. El esquema SQLite y el historial SQLite existentes no deben cambiarse.

## Esquema PostgreSQL

El esquema independiente conserva los ocho modelos y sus mapeos:

- Usuario
- Categoria
- Producto
- Imagen
- Reserva
- Mensaje
- Configuracion
- HeroSlide

La configuracion propuesta usa:

- `provider = "postgresql"`
- `DATABASE_URL` para el trafico de la aplicacion
- `DIRECT_URL` para migrations y operaciones directas de Prisma

El generador sigue siendo `prisma-client-js` y los IDs siguen usando CUID.

### Relaciones

- Producto pertenece a una Categoria mediante `categoriaId`.
- Categoria tiene muchos Productos.
- HeroSlide puede pertenecer a una Configuracion mediante `configuracionId`.
- Configuracion tiene muchos slides.
- Producto usa la accion referencial predeterminada de Prisma contra Categoria.
- HeroSlide conserva `ON DELETE SET NULL`.
- Todas las actualizaciones de claves relacionadas conservan `ON UPDATE CASCADE`.

### Tipos y defaults

- Reserva.fecha permanece como String.
- Booleanos se convierten de 0/1 SQLite a true/false PostgreSQL.
- DateTime se conserva como timestamp manejado por Prisma. No se cambia de zona horaria durante la transferencia.
- Campos opcionales permanecen NULL cuando lo eran.
- Configuracion.heroSlides se valida como JSON y se almacena como JSONB en PostgreSQL.
- PostgreSQL representa IDs CUID como texto.

Defaults que deben conservarse:

- Usuario.rol: admin
- Producto.activo: true
- Imagen.tipo: general
- Imagen.enGaleria: false
- Reserva.estado: pendiente
- HeroSlide.duracion: 5
- HeroSlide.activo: true
- Configuracion.updatedAt: valor actual; now() como default

## Historial independiente

```text
cms/
  prisma/
    schema.prisma
    migrations/
      migration_lock.toml
      0_init/
      20260405212900_add_hero_slides/
      20260624173015_ajuste_categorias/
  prisma-postgres/
    schema.prisma
    migrations/
      migration_lock.toml
```

No se copiaron las migraciones SQLite. No se genero ninguna migracion PostgreSQL.

Todo comando Prisma futuro debe especificar el esquema correcto:

```text
--schema=prisma-postgres/schema.prisma
```

No se debe ejecutar este comando como parte de la preparacion.

## Prisma Client y scripts

SQLite conserva el cliente predeterminado de `@prisma/client`. El cliente PostgreSQL se genera de forma independiente en `src/generated/prisma-postgres/`, directorio excluido de Git.

Scripts explicitos disponibles:

- `db:generate:sqlite`
- `db:generate:postgres`
- `db:validate:sqlite`
- `db:validate:postgres`

Los scripts `build` y `open-next:build` generan primero el cliente PostgreSQL; el segundo ejecuta despues la construccion OpenNext. `preview` y `deploy` invocan `open-next:build`, asi el cliente se regenera antes de esos builds tambien. No ejecutar el generador PostgreSQL con el esquema SQLite ni cambiar el destino predeterminado de SQLite.

Los scripts existentes `db:push`, `db:migrate` y `db:reset` siguen apuntando al esquema SQLite por omision. No usarlos para Neon. Las operaciones PostgreSQL administrativas o de migracion deben especificar `prisma-postgres/schema.prisma`; `DIRECT_URL` queda reservada para esas operaciones y no se usa en consultas de la aplicacion.

Las versiones instaladas de `prisma`, `@prisma/client` y `@prisma/adapter-neon` son 6.19.2.

## Variables de entorno y Cloudflare Workers

En desarrollo local, `db.ts` selecciona SQLite. En produccion, obtiene `DATABASE_URL` desde `getCloudflareContext().env` de OpenNext y usa `PrismaNeon`. `DIRECT_URL` no se expone al Worker; Prisma la usa mediante `directUrl` para las operaciones administrativas y migraciones que requieran conexion directa.

Las variables de produccion se configuran en Cloudflare, no en `wrangler.jsonc` ni en archivos versionados:

- Secretos: `DATABASE_URL`, `JWT_SECRET`, `ADMIN_PASSWORD`, `WEBHOOK_SECRET`, `PORTAL_WEBHOOK_URL` y `RESEND_API_KEY`.
- Variables no secretas: `PORTAL_ORIGIN`, `EMAIL_FROM` y `EMAIL_TO`.
- `DIRECT_URL`: entorno administrativo/CI para migraciones, no el Worker de la aplicacion.

El cliente de base de datos usa directamente la binding de OpenNext. Los modulos existentes de autenticacion, CORS, webhook y correo leen sus valores mediante `process.env`. Cloudflare documenta que `process.env` se alimenta de las variables y secretos del Worker con `nodejs_compat` y fechas de compatibilidad desde `2025-04-01`; el `compatibility_date` configurado actualmente supera esa fecha. En desarrollo, OpenNext carga las variables de los archivos `.env` locales. No subir `.env` ni `.dev.vars`.

`PORTAL_ORIGIN` debe configurarse en el entorno del CMS con el origen exacto del portal (esquema y host, sin ruta). En produccion se requiere HTTPS. En desarrollo, si no se define, los formularios aceptan los origenes locales `localhost:3001` y `127.0.0.1:3001`. CORS solo permite `POST`, `OPTIONS` y el encabezado `Content-Type`; no habilita credenciales ni sustituye las validaciones del servidor.

## OpenNext y Cloudflare Workers

La configuracion preparada vive en `next.config.ts`, `open-next.config.ts` y `wrangler.jsonc`. El Worker usa `.open-next/worker.js`, assets estaticos en `.open-next/assets`, el binding `ASSETS`, `nodejs_compat` y observabilidad. `build`, `open-next:build` y `preview` estan disponibles; `deploy` solo debe ejecutarse tras autorizacion expresa.

`src/middleware.ts` sigue siendo compatible con el middleware Edge que OpenNext soporta: usa `jose` y APIs Web, sin dependencias Node. Next.js 16 depreca la convencion `middleware` en favor de `proxy`, pero `proxy` usa Node.js y OpenNext aun no declara ese middleware compatible; no renombrar hasta verificar soporte.

El CMS usa `next/image` en las pantallas de administracion. OpenNext requiere un binding `IMAGES` de Cloudflare Images o un loader personalizado para optimizar esas imagenes. No se habilito el binding porque su uso puede generar costes; elegir la opcion antes de publicar.

Cloudflare limita el Worker a 64 MiB sin comprimir. El tamano final y las dependencias incluidas no se han medido porque requieren una construccion de produccion, que puede ejecutar codigo de build dependiente de la base. Validar ese artefacto en una fase posterior con un entorno de build controlado, sin desplegarlo.

## Procedimiento futuro de migracion inicial

1. Crear una rama de trabajo y conservar el esquema/historial SQLite.
2. Revisar el esquema PostgreSQL separado.
3. Preparar una base PostgreSQL vacia de pruebas.
4. Generar el SQL inicial desde el esquema vacio hacia el esquema PostgreSQL.
5. Guardar el SQL solo en el historial independiente.
6. Revisar manualmente nombres de tablas, tipos, JSONB, defaults, indices y claves foraneas.
7. Aplicar el SQL solamente a la base vacia de pruebas.
8. Ejecutar pruebas de lectura y escritura controladas en la base de pruebas.
9. No aplicar a Neon hasta completar la transferencia en staging y obtener autorizacion.

El procedimiento puede usar la capacidad de Prisma `migrate diff --from-empty --to-schema-datamodel` en una ejecucion futura, pero esa comprobacion no se ejecuta en esta fase.

## Importacion de datos

1. Detener temporalmente las escrituras SQLite y crear una copia consistente.
2. Mantener el SQLite original sin modificaciones.
3. Contar registros e IDs por tabla en la copia.
4. Importar los IDs existentes explicitamente; no regenerar IDs CUID.
5. Preservar hashes de password sin transformarlos ni volver a hashear.
6. Preservar NULL, cadenas vacias, fechas, URLs, booleans y JSON.
7. Importar en este orden:
   - Usuario
   - Categoria
   - Configuracion
   - Imagen
   - Reserva
   - Mensaje
   - Producto
   - HeroSlide
8. Importar Producto despues de Categoria.
9. Importar HeroSlide despues de Configuracion cuando exista el enlace.
10. No ejecutar seed, reset, db push destructivo ni scripts que eliminen datos.

## Verificacion

Antes de aceptar la transferencia:

- Comparar conteos por tabla.
- Comparar los conjuntos de IDs.
- Comparar todos los campos con una representacion canonica.
- Comparar JSON de manera semantica.
- Verificar unicidad de Usuario.email.
- Verificar que no existan categorias huérfanas ni configuraciones referenciadas inexistentes.
- Verificar claves foraneas y acciones de eliminacion.
- Verificar booleanos, enteros, fechas y campos NULL.
- Validar URLs de imagenes sin modificar su contenido.
- Ejecutar pruebas CRUD en staging.
- Confirmar que el login conserva el email y el hash existente.

Las comprobaciones que consultan SQLite o PostgreSQL quedan pendientes. No se realizaron.

## Recuperacion a SQLite

Antes de habilitar escrituras PostgreSQL:

1. Conservar el SQLite original y su copia consistente.
2. Mantener una copia exportada de la base PostgreSQL de prueba.
3. Si PostgreSQL falla, no cambiar datos ni esquema y volver a la version que usa SQLite.
4. Conservar cualquier deploy anterior y su commit o artefacto.

Cuando PostgreSQL ya recibe escrituras, volver al deploy anterior no recupera automaticamente los registros nuevos. Es necesario pausar escrituras, respaldar PostgreSQL y reconciliar o migrar de regreso antes de reactivar SQLite.

## Arquitectura de publicacion

El flujo actual debe mantenerse:

1. El CMS guarda contenido en la base.
2. El portal obtiene `/api/public/data` durante el build de Astro.
3. Astro genera HTML estatico.
4. El hosting publica el HTML y los recursos estaticos.
5. Los visitantes reciben el portal sin conectarse a Neon ni a la consola del CMS.

Para que el contenido nuevo aparezca en produccion se necesita una reconstruccion real del portal. El endpoint actual no inicia ese rebuild; solo registra y responde. Su implementacion permanece fuera de esta fase.

Neon puede estar inaccesible desde Cuba para el navegador de la administradora o la consola; esto no implica que las paginas ya publicadas requieran acceso de visitantes a Neon.

## Riesgos pendientes

- La migracion inicial no se ha generado ni probado.
- Los registros reales no han sido contados ni validados.
- El JSON real no ha sido validado.
- Las restricciones reales no han sido comprobadas.
- El acceso publico desde Cuba no ha sido probado desde una conexion cubana sin VPN.
