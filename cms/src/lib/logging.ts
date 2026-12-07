const PRISMA_ERROR_NAMES = new Set([
  'PrismaClientInitializationError',
  'PrismaClientKnownRequestError',
  'PrismaClientRustPanicError',
  'PrismaClientUnknownRequestError',
  'PrismaClientValidationError',
])

export function logCmsError(context: string, error: unknown): void {
  const errorType =
    error instanceof Error
      ? PRISMA_ERROR_NAMES.has(error.name)
        ? error.name
        : 'Error'
      : 'UnknownError'
  const code =
    error &&
    typeof error === 'object' &&
    'code' in error &&
    typeof error.code === 'string' &&
    /^P\d{4}$/.test(error.code)
      ? error.code
      : undefined

  console.error(context, {
    type: errorType,
    ...(code ? { code } : {}),
  })
}
