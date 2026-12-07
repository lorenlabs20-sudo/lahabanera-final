import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import {
  getJwtSecret,
  isValidAdminJwtPayload,
  JWT_ALGORITHM,
} from '@/lib/jwt-secret';

export async function GET(request: Request) {
  const secret = getJwtSecret();
  if (!secret) {
    return NextResponse.json(
      { error: 'Autenticación no disponible' },
      { status: 503 }
    );
  }

  const cookieHeader = request.headers.get('cookie') || '';
  const cookies = Object.fromEntries(
    cookieHeader
      .split(';')
      .filter(Boolean)
      .map((c) => {
        const [key, ...v] = c.trim().split('=');
        return [key, v.join('=')];
      })
  );

  const token = cookies['auth_token'] || '';

  if (!token) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: [JWT_ALGORITHM],
    });
    if (!isValidAdminJwtPayload(decoded)) {
      return NextResponse.json({ error: 'Token inválido' }, { status: 401 });
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        email: decoded.email,
        nombre: 'Administrador',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Token inválido' }, { status: 401 });
  }
}
