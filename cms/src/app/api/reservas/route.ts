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
  isValidDateOnly,
  isValidEmail,
  isIntegerInRange,
  parseJsonObject,
} from '@/lib/request-validation'

// GET - List all reservas (access is restricted by middleware)
export async function GET() {
  try {
    const reservas = await db.reserva.findMany({
      orderBy: {
        creadoEn: 'desc',
      },
    })

    return NextResponse.json({ reservas })
  } catch (error) {
    logCmsError('Error fetching reservas', error)
    return NextResponse.json(
      { error: 'Error al obtener reservas' },
      { status: 500 }
    )
  }
}

// POST - Create reserva from public form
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

  const { nombre, email, telefono, fecha, personas, comentarios } = data

  if (
    !isNonEmptyString(nombre, 120) ||
    !isValidEmail(email) ||
    !isValidDateOnly(fecha) ||
    !isIntegerInRange(personas, 1, 50) ||
    !isOptionalString(telefono, 40) ||
    !isOptionalString(comentarios, 2000)
  ) {
    return NextResponse.json(
      { error: 'Datos de reserva inválidos o incompletos' },
      { status: 400, headers }
    )
  }

  try {
    const reserva = await db.reserva.create({
      data: {
        nombre: nombre.trim(),
        email: email.trim(),
        telefono: typeof telefono === 'string' ? telefono.trim() || null : null,
        fecha,
        personas,
        comentarios:
          typeof comentarios === 'string' ? comentarios.trim() || null : null,
        estado: 'pendiente',
      },
    })

    return NextResponse.json({ reserva }, { status: 201, headers })
  } catch (error) {
    logCmsError('Error creating reserva', error)
    return NextResponse.json(
      { error: 'Error al crear reserva' },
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
