import { PrismaClient as SqliteClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import {
  Prisma as PostgresPrisma,
  PrismaClient as PostgresClient,
} from "../src/generated/prisma-postgres";

type Row = { id: string };
type TableName =
  | "Usuario"
  | "categorias"
  | "productos"
  | "imagenes"
  | "reservas"
  | "mensajes"
  | "configuracion"
  | "hero_slides";

function canonical(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, item]) => [key, canonical(item)]),
    );
  }
  return value;
}

function assertSameRows(
  table: TableName,
  sourceRows: Row[],
  destinationRows: Row[],
): void {
  const sortById = (rows: Row[]) =>
    [...rows].sort((left, right) => left.id.localeCompare(right.id));

  if (
    JSON.stringify(canonical(sortById(sourceRows))) !==
    JSON.stringify(canonical(sortById(destinationRows)))
  ) {
    throw new Error(`Record verification failed for ${table}`);
  }
}

function safeError(error: unknown): string {
  if (!(error instanceof Error)) return `type=${typeof error}`;
  const code = "code" in error ? error.code : undefined;
  return `type=${error.name}${typeof code === "string" ? ` code=${code}` : ""}`;
}

async function main(): Promise<void> {
  const mode = process.argv[2];
  if (mode !== "--check" && mode !== "--apply" && mode !== "--verify") {
    throw new Error("Specify --check, --apply, or --verify");
  }

  const directUrl = process.env.DIRECT_URL;
  if (!directUrl) throw new Error("DIRECT_URL is not set");

  const sqlite = new SqliteClient();
  const postgres = new PostgresClient({
    adapter: new PrismaNeon({ connectionString: directUrl }),
  });

  try {
    const [
      usuarios,
      categorias,
      productos,
      imagenes,
      reservas,
      mensajes,
      configuraciones,
      heroSlides,
    ] = await Promise.all([
      sqlite.usuario.findMany(),
      sqlite.categoria.findMany(),
      sqlite.producto.findMany(),
      sqlite.imagen.findMany(),
      sqlite.reserva.findMany(),
      sqlite.mensaje.findMany(),
      sqlite.configuracion.findMany(),
      sqlite.heroSlide.findMany(),
    ]);

    const sourceData = {
      Usuario: usuarios,
      categorias,
      productos,
      imagenes,
      reservas,
      mensajes,
      configuracion: configuraciones,
      hero_slides: heroSlides,
    };

    const [
      usuarioCount,
      categoriaCount,
      productoCount,
      imagenCount,
      reservaCount,
      mensajeCount,
      configuracionCount,
      heroSlideCount,
    ] = await Promise.all([
      postgres.usuario.count(),
      postgres.categoria.count(),
      postgres.producto.count(),
      postgres.imagen.count(),
      postgres.reserva.count(),
      postgres.mensaje.count(),
      postgres.configuracion.count(),
      postgres.heroSlide.count(),
    ]);

    const destinationCounts = {
      Usuario: usuarioCount,
      categorias: categoriaCount,
      productos: productoCount,
      imagenes: imagenCount,
      reservas: reservaCount,
      mensajes: mensajeCount,
      configuracion: configuracionCount,
      hero_slides: heroSlideCount,
    };
    const sourceCounts = Object.fromEntries(
      Object.entries(sourceData).map(([table, rows]) => [table, rows.length]),
    ) as Record<TableName, number>;

    console.log(`source_counts=${JSON.stringify(sourceCounts)}`);
    console.log(`destination_counts=${JSON.stringify(destinationCounts)}`);

    const nonEmptyTables = Object.entries(destinationCounts)
      .filter(([, count]) => count !== 0)
      .map(([table]) => table);
    if (mode !== "--verify" && nonEmptyTables.length > 0) {
      throw new Error(`Destination tables are not empty: ${nonEmptyTables.join(", ")}`);
    }

    const categoryIds = new Set(categorias.map((row) => row.id));
    const configurationIds = new Set(configuraciones.map((row) => row.id));
    const invalidProducts = productos.filter(
      (row) => !categoryIds.has(row.categoriaId),
    ).length;
    const invalidSlides = heroSlides.filter(
      (row) =>
        row.configuracionId !== null &&
        !configurationIds.has(row.configuracionId),
    ).length;
    if (invalidProducts !== 0 || invalidSlides !== 0) {
      throw new Error(
        `Source relations invalid: products=${invalidProducts}, slides=${invalidSlides}`,
      );
    }

    if (mode === "--check") {
      console.log("Preflight passed; no destination records were written.");
      return;
    }

    const sqliteJsonNulls = await sqlite.$queryRaw<
      Array<{ id: string; isDbNull: number }>
    >`SELECT id, heroSlides IS NULL AS isDbNull FROM configuracion`;
    const dbNullConfigurationIds = new Set(
      sqliteJsonNulls
        .filter((row) => Number(row.isDbNull) === 1)
        .map((row) => row.id),
    );

    if (mode === "--verify") {
      const [
        actualUsuarios,
        actualCategorias,
        actualProductos,
        actualImagenes,
        actualReservas,
        actualMensajes,
        actualConfiguraciones,
        actualHeroSlides,
      ] = await Promise.all([
        postgres.usuario.findMany(),
        postgres.categoria.findMany(),
        postgres.producto.findMany(),
        postgres.imagen.findMany(),
        postgres.reserva.findMany(),
        postgres.mensaje.findMany(),
        postgres.configuracion.findMany(),
        postgres.heroSlide.findMany(),
      ]);

      assertSameRows("Usuario", usuarios, actualUsuarios);
      assertSameRows("categorias", categorias, actualCategorias);
      assertSameRows("productos", productos, actualProductos);
      assertSameRows("imagenes", imagenes, actualImagenes);
      assertSameRows("reservas", reservas, actualReservas);
      assertSameRows("mensajes", mensajes, actualMensajes);
      assertSameRows("configuracion", configuraciones, actualConfiguraciones);
      assertSameRows("hero_slides", heroSlides, actualHeroSlides);

      const postgresJsonNulls = await postgres.$queryRaw<
        Array<{ id: string; isDbNull: boolean }>
      >`SELECT id, "heroSlides" IS NULL AS "isDbNull" FROM "configuracion"`;
      const postgresDbNullIds = new Set(
        postgresJsonNulls.filter((row) => row.isDbNull).map((row) => row.id),
      );
      if (
        dbNullConfigurationIds.size !== postgresDbNullIds.size ||
        [...dbNullConfigurationIds].some((id) => !postgresDbNullIds.has(id))
      ) {
        throw new Error("JSON SQL NULL verification failed");
      }

      const destinationCategoryIds = new Set(
        actualCategorias.map((row) => row.id),
      );
      const destinationConfigurationIds = new Set(
        actualConfiguraciones.map((row) => row.id),
      );
      if (
        actualProductos.some(
          (row) => !destinationCategoryIds.has(row.categoriaId),
        ) ||
        actualHeroSlides.some(
          (row) =>
            row.configuracionId !== null &&
            !destinationConfigurationIds.has(row.configuracionId),
        )
      ) {
        throw new Error("Destination relation verification failed");
      }

      console.log(`verified_counts=${JSON.stringify(sourceCounts)}`);
      console.log("All records, JSON NULLs, and relations match SQLite.");
      return;
    }

    const postgresConfigurations = configuraciones.map((row) => ({
      ...row,
      heroSlides:
        row.heroSlides !== null
          ? row.heroSlides
          : dbNullConfigurationIds.has(row.id)
            ? PostgresPrisma.DbNull
            : PostgresPrisma.JsonNull,
    }));

    await postgres.$transaction(
      async (tx) => {
        const inserts = [
          ["Usuario", usuarios.length, () => tx.usuario.createMany({ data: usuarios })],
          ["categorias", categorias.length, () => tx.categoria.createMany({ data: categorias })],
          ["imagenes", imagenes.length, () => tx.imagen.createMany({ data: imagenes })],
          ["reservas", reservas.length, () => tx.reserva.createMany({ data: reservas })],
          ["mensajes", mensajes.length, () => tx.mensaje.createMany({ data: mensajes })],
          [
            "configuracion",
            configuraciones.length,
            () => tx.configuracion.createMany({ data: postgresConfigurations }),
          ],
          ["productos", productos.length, () => tx.producto.createMany({ data: productos })],
          ["hero_slides", heroSlides.length, () => tx.heroSlide.createMany({ data: heroSlides })],
        ] as const;

        for (const [table, expected, insert] of inserts) {
          if (expected === 0) continue;
          const result = await insert();
          if (result.count !== expected) {
            throw new Error(`Insert count mismatch for ${table}`);
          }
        }

        const [
          actualUsuarios,
          actualCategorias,
          actualProductos,
          actualImagenes,
          actualReservas,
          actualMensajes,
          actualConfiguraciones,
          actualHeroSlides,
        ] = await Promise.all([
          tx.usuario.findMany(),
          tx.categoria.findMany(),
          tx.producto.findMany(),
          tx.imagen.findMany(),
          tx.reserva.findMany(),
          tx.mensaje.findMany(),
          tx.configuracion.findMany(),
          tx.heroSlide.findMany(),
        ]);

        assertSameRows("Usuario", usuarios, actualUsuarios);
        assertSameRows("categorias", categorias, actualCategorias);
        assertSameRows("productos", productos, actualProductos);
        assertSameRows("imagenes", imagenes, actualImagenes);
        assertSameRows("reservas", reservas, actualReservas);
        assertSameRows("mensajes", mensajes, actualMensajes);
        assertSameRows("configuracion", configuraciones, actualConfiguraciones);
        assertSameRows("hero_slides", heroSlides, actualHeroSlides);

        const postgresJsonNulls = await tx.$queryRaw<
          Array<{ id: string; isDbNull: boolean }>
        >`SELECT id, "heroSlides" IS NULL AS "isDbNull" FROM "configuracion"`;
        const postgresDbNullIds = new Set(
          postgresJsonNulls.filter((row) => row.isDbNull).map((row) => row.id),
        );
        if (
          dbNullConfigurationIds.size !== postgresDbNullIds.size ||
          [...dbNullConfigurationIds].some((id) => !postgresDbNullIds.has(id))
        ) {
          throw new Error("JSON SQL NULL verification failed");
        }

        const [productRefs, slideRefs] = await Promise.all([
          tx.producto.findMany({ select: { categoriaId: true } }),
          tx.heroSlide.findMany({ select: { configuracionId: true } }),
        ]);
        const destinationCategoryIds = new Set(
          actualCategorias.map((row) => row.id),
        );
        const destinationConfigurationIds = new Set(
          actualConfiguraciones.map((row) => row.id),
        );
        if (
          productRefs.some((row) => !destinationCategoryIds.has(row.categoriaId)) ||
          slideRefs.some(
            (row) =>
              row.configuracionId !== null &&
              !destinationConfigurationIds.has(row.configuracionId),
          )
        ) {
          throw new Error("Destination relation verification failed");
        }
      },
      { maxWait: 30_000, timeout: 120_000 },
    );

    console.log(`transferred_counts=${JSON.stringify(sourceCounts)}`);
    console.log("Transaction committed; record, JSON-null, and relation checks passed.");
  } finally {
    await Promise.allSettled([sqlite.$disconnect(), postgres.$disconnect()]);
  }
}

try {
  await main();
} catch (error) {
  console.error(`Transfer stopped (${safeError(error)}).`);
  process.exitCode = 1;
}
