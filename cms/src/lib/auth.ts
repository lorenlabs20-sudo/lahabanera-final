import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';
import {
  getJwtSecret,
  isValidAdminJwtPayload,
  JWT_ALGORITHM,
} from '@/lib/jwt-secret';

function requireJwtSecret(): string {
  const secret = getJwtSecret()
  if (!secret) {
    throw new Error("ERROR DE SEGURIDAD: Falta JWT_SECRET o es demasiado corta (< 16 chars). Revisa tu archivo .env.local")
  }
  return secret
}

const JWT_SECRET = requireJwtSecret()

if (!process.env.ADMIN_PASSWORD) {
  throw new Error("ERROR DE SEGURIDAD: Falta ADMIN_PASSWORD. Revisa tu archivo .env.local");
}

export interface JWTPayload {
  userId: string;
  email: string;
  role: 'admin';
  iat?: number;
  exp?: number;
}

export async function hashPassword(password: string): Promise<string> {
  const saltRounds = 12;
  return bcrypt.hash(password, saltRounds);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export const comparePassword = verifyPassword;

export function generateToken(payload: object): string {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: '4h',
    algorithm: JWT_ALGORITHM,
  });
}

export function verifyToken(token: string): JWTPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      algorithms: [JWT_ALGORITHM],
    });
    if (!isValidAdminJwtPayload(decoded)) {
      return null;
    }

    return {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
      exp: decoded.exp,
      ...(typeof decoded.iat === 'number' ? { iat: decoded.iat } : {}),
    };
  } catch {
    return null;
  }
}

// Función para obtener usuario desde Request (Edge/API Routes)
export function getAuthUser(request: Request): JWTPayload | null {
  const authHeader = request.headers.get('Authorization');
  if (authHeader?.startsWith('Bearer ')) {
    return verifyToken(authHeader.substring(7));
  }

  const cookieHeader = request.headers.get('cookie');
  if (cookieHeader) {
    const cookiesObj = Object.fromEntries(
      cookieHeader.split(';').map((c) => {
        const [key, ...v] = c.trim().split('=');
        return [key, v.join('=')];
      })
    );
    if (cookiesObj.auth_token) {
      return verifyToken(cookiesObj.auth_token);
    }
  }

  return null;
}

// Función corregida y completa para extraer token
export function extractToken(request: Request): string | null {
  const authHeader = request.headers.get('Authorization');
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }

  const cookieHeader = request.headers.get('cookie');
  if (cookieHeader) {
    const cookiesObj = Object.fromEntries(
      cookieHeader.split(';').map((c) => {
        const [key, ...v] = c.trim().split('=');
        return [key, v.join('=')];
      })
    );
    return cookiesObj.auth_token || null;
  }

  return null;
}

// Función para Server Components (usando next/headers)
export async function getCurrentUser(): Promise<JWTPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;

  if (!token) return null;
  return verifyToken(token);
}