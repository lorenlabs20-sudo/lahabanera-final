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

## Prisma Client y scripts actuales

Actualmente `cms/package.json` no define Prisma con `--schema` y sus scripts apuntan implicitamente al esquema de `prisma/`. Los scripts son:

- db:push
- db:generate
- db:migrate
- db:reset

La configuracion actual debe seguir funcionando con SQLite. En una fase posterior, antes de activar PostgreSQL, se debera anadir una seleccion explicita para unicamente los comandos PostgreSQL. Ejemplos de nombres a considerar:

- db:postgres:generate
- db:postgres:migrate

Hasta que esos scripts se autoricen e implementen, no se modifican los scripts existentes ni se ejecuta `prisma generate`.

## Variables de entorno

Las variables que tendra el entorno PostgreSQL son:

```text
DATABASE_URL=
DIRECT_URL=
PORTAL_ORIGIN=
```

No poner valores, URLs, usuarios ni passwords en Git. `DATABASE_URL` puede ser agrupada para la aplicacion y `DIRECT_URL` directa para migraciones.

Estas variables no sustituyen ni eliminan las variables SQLite ya existentes. Los `.env` reales no fueron modificados.

`PORTAL_ORIGIN` debe configurarse en el entorno del CMS con el origen exacto del portal (esquema y host, sin ruta). En produccion se requiere HTTPS. En desarrollo, si no se define, los formularios aceptan los origenes locales `localhost:3001` y `127.0.0.1:3001`. CORS solo permite `POST`, `OPTIONS` y el encabezado `Content-Type`; no habilita credenciales ni sustituye las validaciones del servidor.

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
