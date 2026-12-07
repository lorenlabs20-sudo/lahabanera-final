import { NextResponse } from 'next/server'
import { logCmsError } from '@/lib/logging'
import { db } from '@/lib/db'
import { webhookTriggers } from '@/lib/webhook'
import {
  isOptionalString,
  isValidEmail,
  parseJsonObject,
} from '@/lib/request-validation'

const defaultConfiguracion = {
  telefono: '+53 5 3972047',
  email: 'lahaban3ra@gmail.com',
  whatsapp: '+53 5 3972047',
  direccion: 'Km 38-1/2, Carretera Central, San Pedro, San Jose de Las Lajas, Mayabeque, Cuba',
  instagram: null,
  facebook: null,
}

// GET - Get configuracion (should be only one record)
export async function GET() {
  try {
    const configuracion =
      (await db.configuracion.findFirst()) ?? defaultConfiguracion
    return NextResponse.json({ configuracion })
  } catch (error) {
    logCmsError('Error fetching configuracion', error)
    return NextResponse.json(
      { error: 'Error al obtener configuración' },
      { status: 500 }
    )
  }
}

// PUT - Update configuracion
export async function PUT(request: Request) {
  try {
    const body = await parseJsonObject(request)
    if (!body) {
      return NextResponse.json(
        { error: 'Solicitud JSON inválida' },
        { status: 400 }
      )
    }

    const { telefono, email, whatsapp, instagram, facebook, direccion } = body

    if (
      !isOptionalString(telefono, 80) ||
      !isOptionalString(email, 254) ||
      (typeof email === 'string' && email.trim() !== '' && !isValidEmail(email)) ||
      !isOptionalString(whatsapp, 80) ||
      !isOptionalString(instagram, 2048) ||
      !isOptionalString(facebook, 2048) ||
      !isOptionalString(direccion, 1000)
    ) {
      return NextResponse.json(
        { error: 'Datos de configuración inválidos' },
        { status: 400 }
      )
    }

    // Get existing configuracion
    let configuracion = await db.configuracion.findFirst()

    if (!configuracion) {
      // Create if doesn't exist
      configuracion = await db.configuracion.create({
        data: {
          telefono: telefono || '',
          email: email || '',
          whatsapp: whatsapp || '',
          direccion: direccion || '',
          instagram: instagram || null,
          facebook: facebook || null,
        },
      })
    } else {
      // Update existing
      configuracion = await db.configuracion.update({
        where: { id: configuracion.id },
        data: {
          telefono: telefono ?? configuracion.telefono,
          email: email ?? configuracion.email,
          whatsapp: whatsapp ?? configuracion.whatsapp,
          direccion: direccion ?? configuracion.direccion,
          instagram: instagram !== undefined ? instagram : configuracion.instagram,
          facebook: facebook !== undefined ? facebook : configuracion.facebook,
        },
      })
    }

    // Disparar webhook para reconstruir el Portal
    webhookTriggers.configuracionActualizada()

    return NextResponse.json({ configuracion })
  } catch (error) {
    logCmsError('Error updating configuracion', error)
    return NextResponse.json(
      { error: 'Error al actualizar configuración' },
      { status: 500 }
    )
  }
}