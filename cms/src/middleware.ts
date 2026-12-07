import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import {
  getJwtSecret,
  isValidAdminJwtPayload,
  JWT_ALGORITHM,
} from '@/lib/jwt-secret';

const publicFormPaths = new Set(['/api/reservas', '/api/mensajes']);

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname.replace(/\/$/, '') || '/';
  const method = request.method.toUpperCase();

  if (pathname === '/api/public' || pathname.startsWith('/api/public/')) {
    return NextResponse.next();
  }

  if (publicFormPaths.has(pathname)) {
    if (method === 'POST' || method === 'OPTIONS') {
      return NextResponse.next();
    }

    if (method !== 'GET') {
      return new NextResponse(null, {
        status: 405,
        headers: { Allow: 'GET, POST, OPTIONS' },
      });
    }
  }

  if (pathname === '/admin/login' && method === 'GET') {
    return NextResponse.next();
  }

  if (pathname === '/api/auth/login' && method === 'POST') {
    return NextResponse.next();
  }

  if (pathname === '/api/auth/logout') {
    if (method === 'POST') {
      return NextResponse.next();
    }

    return new NextResponse(null, {
      status: 405,
      headers: { Allow: 'POST' },
    });
  }

  if (
    (pathname === '/admin/login' && method !== 'GET') ||
    (pathname === '/api/auth/login' && method !== 'POST')
  ) {
    return new NextResponse(null, {
      status: 405,
      headers: { Allow: pathname === '/admin/login' ? 'GET' : 'POST' },
    });
  }

  const secret = getJwtSecret();
  if (!secret) {
    return NextResponse.json(
      { error: 'Autenticación no disponible' },
      { status: 503 }
    );
  }

  const token = request.cookies.get('auth_token')?.value;

  if (!token) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }

    const url = request.nextUrl.clone();
    url.pathname = '/admin/login';
    return NextResponse.redirect(url);
  }

  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
      algorithms: [JWT_ALGORITHM],
    });
    if (!isValidAdminJwtPayload(payload)) {
      throw new Error('Invalid session claims');
    }

    return NextResponse.next();
  } catch {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }

    const url = request.nextUrl.clone();
    url.pathname = '/admin/login';
    return NextResponse.redirect(url);
  }
}

// Configurar las rutas a las que se aplica el middleware
export const config = {
  matcher: ['/admin/:path*', '/api/:path*'],
};