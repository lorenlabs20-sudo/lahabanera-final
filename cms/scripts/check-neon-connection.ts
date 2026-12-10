import { PrismaNeon } from '@prisma/adapter-neon'
import { PrismaClient } from '../src/generated/prisma-postgres'

function safeErrorDetails(error: unknown): string {
  if (!(error instanceof Error)) {
    return `type=${typeof error}`
  }

  const code = 'code' in error ? error.code : undefined
  return typeof code === 'string'
    ? `type=${error.name}, code=${code}`
    : `type=${error.name}`
}

async function main(): Promise<void> {
  const errors: Array<{ phase: string; error: unknown }> = []
  let client: PrismaClient | undefined

  try {
    const connectionString = process.env.DATABASE_URL
    if (!connectionString) {
      throw new Error('DATABASE_URL is not set')
    }

    client = new PrismaClient({
      adapter: new PrismaNeon({ connectionString }),
    })

    const rows = await client.$queryRaw<{ connection_ok: number }[]>`SELECT 1 AS connection_ok`

    if (rows.length !== 1 || rows[0]?.connection_ok !== 1) {
      throw new Error('Unexpected result from the read-only connection check')
    }
  } catch (error) {
    errors.push({ phase: 'query', error })
  } finally {
    if (client) {
      try {
        await client.$disconnect()
      } catch (error) {
        errors.push({ phase: 'disconnect', error })
      }
    }
  }

  if (errors.length > 0) {
    for (const { phase, error } of errors) {
      console.error(`Neon ${phase} failed (${safeErrorDetails(error)})`)
    }
    process.exitCode = 1
    return
  }

  console.log('Neon connection succeeded; read-only query completed and client disconnected.')
}

await main()
