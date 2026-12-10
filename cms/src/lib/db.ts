import { PrismaNeonHTTP } from '@prisma/adapter-neon'
import { getCloudflareContext } from '@opennextjs/cloudflare'
import { PrismaClient as PostgresPrismaClient } from '@prisma/client'
import type { PrismaClient as SqlitePrismaClient } from '@prisma/client'

declare global {
  interface CloudflareEnv {
    DATABASE_URL: string
  }
}

type PostgresClient = InstanceType<typeof PostgresPrismaClient>
type DatabaseClient = SqlitePrismaClient | PostgresClient

const globalForPrisma = globalThis as typeof globalThis & {
  sqlitePrisma: SqlitePrismaClient | undefined
}

const modelNames = new Set([
  'usuario',
  'categoria',
  'producto',
  'imagen',
  'reserva',
  'mensaje',
  'configuracion',
  'heroSlide',
])

async function getPrismaClient(): Promise<DatabaseClient> {
  const log: Array<'warn' | 'error'> =
    process.env.NODE_ENV === 'development'
      ? ['warn', 'error']
      : ['error']

  if (process.env.NODE_ENV !== 'production') {
    const { PrismaClient } = await import('@prisma/client')

    globalForPrisma.sqlitePrisma ??= new PrismaClient({ log })

    return globalForPrisma.sqlitePrisma
  }

  const { env } = await getCloudflareContext({ async: true })

  if (!env.DATABASE_URL) {
    throw new Error(
      'DATABASE_URL is required for the PostgreSQL client'
    )
  }

  return new PostgresPrismaClient({
    adapter: new PrismaNeonHTTP(env.DATABASE_URL, {}),
    log,
  })
}

async function withPrismaClient<T>(
  operation: (client: DatabaseClient) => Promise<T>,
): Promise<T> {
  const client = await getPrismaClient()

  try {
    return await operation(client)
  } finally {
    if (process.env.NODE_ENV === 'production') {
      await client.$disconnect()
    }
  }
}

export const db = new Proxy({} as SqlitePrismaClient, {
  get(_target, property) {
    if (
      typeof property === 'string' &&
      modelNames.has(property)
    ) {
      return new Proxy({}, {
        get(_delegate, operation) {
          if (typeof operation !== 'string') {
            return undefined
          }

          return (...args: unknown[]) =>
            withPrismaClient(async (client) => {
              const delegate = Reflect.get(client, property)
              const query = Reflect.get(delegate, operation)

              if (typeof query !== 'function') {
                throw new TypeError(
                  `Prisma operation ${property}.${operation} is unavailable`
                )
              }

              return await Reflect.apply(query, delegate, args)
            })
        },
      })
    }

    if (typeof property !== 'string') {
      return undefined
    }

    return (...args: unknown[]) =>
      withPrismaClient(async (client) => {
        const method = Reflect.get(client, property)

        if (typeof method !== 'function') {
          throw new TypeError(
            `Prisma client method ${property} is unavailable`
          )
        }

        return await Reflect.apply(method, client, args)
      })
  },
})