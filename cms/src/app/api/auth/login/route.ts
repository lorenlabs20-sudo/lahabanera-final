import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import { JWT_ALGORITHM, getJwtSecret } from '@/lib/jwt-secret';
import { isNonEmptyString, isValidEmail, parseJsonObject } from '@/lib/request-validation';

export async function POST(request: Request) {
  const secret = getJwtSecret();
  if (!secret) {
    return NextResponse.json(
      { error: 'Configuración de seguridad no disponible' },
      { status: 503 }
    );
  }

  try {
    const body = await parseJsonObject(request);
    if (!body) {
      return NextResponse.json(
        { error: 'Solicitud JSON inválida' },
        { status: 400 }
      );
    }

    const { email, password } = body;

    if (!isValidEmail(email) || !isNonEmptyString(password, 1024) || password.length < 6) {
      return NextResponse.json({ error: 'Email y contraseña requeridos' }, { status: 400 });
    }

    const usuario = await db.usuario.findUnique({
      where: { email: email.trim().toLowerCase() },
      select: { id: true, email: true, nombre: true, rol: true, password: true }
    });

    if (!usuario) {
      return NextResponse.json({ error: 'Credenciales incorrectas' }, { status: 401 });
    }

    const isPasswordValid = await bcrypt.compare(password, usuario.password);

    if (!isPasswordValid || usuario.rol !== 'admin') {
      return NextResponse.json({ error: 'Credenciales incorrectas' }, { status: 401 });
    }

    const token = jwt.sign(
      { userId: usuario.id, email: usuario.email, role: usuario.rol },
      secret,
      { expiresIn: '4h', algorithm: JWT_ALGORITHM }
    );

    const response = NextResponse.json({
      success: true,
      user: {
        email: usuario.email,
        nombre: usuario.nombre,
        rol: usuario.rol,
        role: usuario.rol,
      },
    });

    response.cookies.set('auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 4,
    });

    return response;

  } catch (error) {
    console.error('Error en login');
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}