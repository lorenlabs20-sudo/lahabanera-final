import { PrismaNeon } from '@prisma/adapter-neon'
import { getCloudflareContext } from '@opennextjs/cloudflare'
import { PrismaClient as PostgresPrismaClient } from '../generated/prisma-postgres'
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
  postgresPrisma: PostgresClient | undefined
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
    process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error']

  if (process.env.NODE_ENV !== 'production') {
    const { PrismaClient } = await import('@prisma/client')
    globalForPrisma.sqlitePrisma ??= new PrismaClient({ log })
    return globalForPrisma.sqlitePrisma
  }

  const { env } = await getCloudflareContext({ async: true })
  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required for the PostgreSQL client')
  }

  globalForPrisma.postgresPrisma ??= new PostgresPrismaClient({
    adapter: new PrismaNeon({ connectionString: env.DATABASE_URL }),
    log,
  })

  return globalForPrisma.postgresPrisma
}

export const db = new Proxy({} as SqlitePrismaClient, {
  get(_target, property) {
    if (typeof property === 'string' && modelNames.has(property)) {
      return new Proxy({}, {
        get(_delegate, operation) {
          if (typeof operation !== 'string') return undefined

          return (...args: unknown[]) =>
            getPrismaClient().then((client) => {
              const delegate = Reflect.get(client, property)
              const query = Reflect.get(delegate, operation)

              if (typeof query !== 'function') {
                throw new TypeError(`Prisma operation ${property}.${operation} is unavailable`)
              }

              return Reflect.apply(query, delegate, args)
            })
        },
      })
    }

    if (typeof property !== 'string') return undefined

    return (...args: unknown[]) =>
      getPrismaClient().then((client) => {
        const method = Reflect.get(client, property)

        if (typeof method !== 'function') {
          throw new TypeError(`Prisma client method ${property} is unavailable`)
        }

        return Reflect.apply(method, client, args)
      })
  },
})
