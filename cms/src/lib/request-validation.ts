export type JsonObject = Record<string, unknown>

export async function parseJsonObject(
  request: Request
): Promise<JsonObject | null> {
  try {
    const body: unknown = await request.json()

    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      return null
    }

    return body as JsonObject
  } catch {
    return null
  }
}

export function isNonEmptyString(
  value: unknown,
  maxLength: number
): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.length <= maxLength
  )
}

export function isOptionalString(
  value: unknown,
  maxLength: number
): value is string | null | undefined {
  return (
    value === undefined ||
    value === null ||
    (typeof value === 'string' && value.length <= maxLength)
  )
}

export function isValidEmail(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
  )
}

export function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean'
}

export function isIntegerInRange(
  value: unknown,
  minimum: number,
  maximum: number
): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= minimum &&
    value <= maximum
  )
}

export function isValidDateOnly(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const parsed = new Date(`${value}T00:00:00.000Z`)
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  )
}

export function isHttpUrl(value: unknown, maxLength = 2048): value is string {
  if (typeof value !== 'string' || value.length > maxLength) {
    return false
  }

  try {
    const url = new URL(value)
    return (
      url.protocol === 'https:' &&
      url.hostname.length > 0 &&
      !url.username &&
      !url.password
    )
  } catch {
    return false
  }
}

export function isValidHeroSlideUrl(
  value: unknown,
  tipo: unknown
): value is string {
  if (!isHttpUrl(value)) {
    return false
  }

  if (tipo === 'imagen') {
    return true
  }

  if (tipo !== 'video') {
    return false
  }

  const url = new URL(value)
  const hostname = url.hostname.toLowerCase()
  const isYouTube =
    hostname === 'youtube.com' ||
    hostname.endsWith('.youtube.com') ||
    hostname === 'youtu.be'
  const isVimeo =
    hostname === 'vimeo.com' || hostname.endsWith('.vimeo.com')
  const isDirectVideo = /\.(mp4|webm|ogg)$/i.test(url.pathname)

  return isYouTube || isVimeo || isDirectVideo
}
