export const JWT_ALGORITHM = 'HS256' as const

const MIN_JWT_SECRET_LENGTH = 16

export interface AdminJwtClaims {
  userId: string
  email: string
  role: 'admin'
  exp: number
  iat?: number
}

export function isValidAdminJwtPayload(payload: unknown): payload is AdminJwtClaims {
  if (!payload || typeof payload !== 'object') {
    return false
  }

  const claims = payload as Record<string, unknown>
  return (
    typeof claims.userId === 'string' &&
    typeof claims.email === 'string' &&
    claims.role === 'admin' &&
    typeof claims.exp === 'number' &&
    Number.isFinite(claims.exp) &&
    claims.exp > Date.now() / 1000
  )
}

export function getJwtSecret(): string | null {
  const secret = process.env.JWT_SECRET

  if (
    !secret ||
    secret.trim().length === 0 ||
    secret.length < MIN_JWT_SECRET_LENGTH
  ) {
    return null
  }

  return secret
}
