const LOCAL_PORTAL_ORIGINS = new Set([
  'http://localhost:3001',
  'http://127.0.0.1:3001',
]);

function getAllowedPortalOrigins(): Set<string> {
  const configuredOrigin = process.env.PORTAL_ORIGIN?.trim();

  if (configuredOrigin) {
    try {
      const url = new URL(configuredOrigin);
      const isLocalHttp =
        process.env.NODE_ENV !== 'production' &&
        (url.hostname === 'localhost' || url.hostname === '127.0.0.1');

      if (
        (url.protocol === 'https:' || isLocalHttp) &&
        url.pathname === '/' &&
        !url.search &&
        !url.hash &&
        !url.username &&
        !url.password
      ) {
        return new Set([url.origin]);
      }
    } catch {
      return new Set();
    }

    return new Set();
  }

  return process.env.NODE_ENV === 'production'
    ? new Set()
    : LOCAL_PORTAL_ORIGINS;
}

export function isAllowedPublicFormOrigin(origin: string | null): boolean {
  if (origin === null) {
    return true;
  }

  return getAllowedPortalOrigins().has(origin);
}

export function getPublicFormCorsHeaders(
  origin: string | null
): Record<string, string> {
  const headers: Record<string, string> = {
    Vary: 'Origin',
  };

  if (origin !== null && isAllowedPublicFormOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
  }

  return headers;
}
