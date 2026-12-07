import { NextResponse } from 'next/server'
import { logCmsError } from '@/lib/logging'
import { db } from '@/lib/db'
import {
  getPublicFormCorsHeaders,
  isAllowedPublicFormOrigin,
} from '@/lib/public-form-cors'
import {
  isNonEmptyString,
  isOptionalString,
  isValidEmail,
  parseJsonObject,
} from '@/lib/request-validation'

// GET - List all mensajes
export async function GET() {
  try {
    const mensajes = await db.mensaje.findMany({
      orderBy: {
        creadoEn: 'desc',
      },
    })

    return NextResponse.json({ mensajes })
  } catch (error) {
    logCmsError('Error fetching mensajes', error)
    return NextResponse.json(
      { error: 'Error al obtener mensajes' },
      { status: 500 }
    )
  }
}

// POST - Create mensaje from public contact form
export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  const headers = getPublicFormCorsHeaders(origin)

  if (!isAllowedPublicFormOrigin(origin)) {
    return NextResponse.json(
      { error: 'Origen no permitido' },
      { status: 403, headers }
    )
  }

  const data = await parseJsonObject(request)
  if (!data) {
    return NextResponse.json(
      { error: 'Solicitud JSON inválida' },
      { status: 400, headers }
    )
  }

  const { nombre, email, telefono, asunto, mensaje } = data

  if (
    !isNonEmptyString(nombre, 120) ||
    !isValidEmail(email) ||
    !isOptionalString(telefono, 40) ||
    !isNonEmptyString(asunto, 200) ||
    !isNonEmptyString(mensaje, 5000)
  ) {
    return NextResponse.json(
      { error: 'Datos de contacto inválidos o incompletos' },
      { status: 400, headers }
    )
  }

  try {
    const nuevoMensaje = await db.mensaje.create({
      data: {
        nombre: nombre.trim(),
        email: email.trim(),
        telefono: typeof telefono === 'string' ? telefono.trim() || null : null,
        asunto: asunto.trim(),
        mensaje: mensaje.trim(),
        leido: false,
      },
    })

    return NextResponse.json({ mensaje: nuevoMensaje }, { status: 201, headers })
  } catch (error) {
    logCmsError('Error creating mensaje', error)
    return NextResponse.json(
      { error: 'Error al enviar mensaje' },
      { status: 500, headers }
    )
  }
}

export function OPTIONS(request: Request) {
  const origin = request.headers.get('origin')
  const headers = getPublicFormCorsHeaders(origin)

  if (!isAllowedPublicFormOrigin(origin)) {
    return NextResponse.json(
      { error: 'Origen no permitido' },
      { status: 403, headers }
    )
  }

  return new NextResponse(null, { status: 204, headers })
}
