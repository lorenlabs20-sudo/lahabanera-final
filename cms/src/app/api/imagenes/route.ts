import { NextResponse } from 'next/server'
import { logCmsError } from '@/lib/logging'
import { db } from '@/lib/db'
import { webhookTriggers } from '@/lib/webhook'
import {
  isBoolean,
  isHttpUrl,
  isNonEmptyString,
  isOptionalString,
  parseJsonObject,
} from '@/lib/request-validation'

// Valid tipos
const VALID_TIPOS = ['producto', 'galeria', 'general']

// GET - List all imagenes
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const tipo = searchParams.get('tipo')
    const enGaleria = searchParams.get('enGaleria')

    const where: {
      tipo?: string
      enGaleria?: boolean
    } = {}

    if (tipo && VALID_TIPOS.includes(tipo)) {
      where.tipo = tipo
    }

    if (enGaleria !== null) {
      where.enGaleria = enGaleria === 'true'
    }

    const imagenes = await db.imagen.findMany({
      where,
      orderBy: {
        creadoEn: 'desc',
      },
    })

    return NextResponse.json({ imagenes })
  } catch (error) {
    logCmsError('Error fetching imagenes', error)
    return NextResponse.json(
      { error: 'Error al obtener imágenes' },
      { status: 500 }
    )
  }
}

// POST - Create image metadata for an externally hosted image
export async function POST(request: Request) {
  try {
    const body = await parseJsonObject(request)
    if (!body) {
      return NextResponse.json(
        { error: 'Solicitud JSON inválida' },
        { status: 400 }
      )
    }

    const { url, nombre, alt, tipo, enGaleria } = body

    if (
      !isHttpUrl(url, 2048) ||
      !isNonEmptyString(nombre, 160) ||
      !isOptionalString(alt, 500) ||
      (tipo !== undefined &&
        (typeof tipo !== 'string' || !VALID_TIPOS.includes(tipo))) ||
      (enGaleria !== undefined && !isBoolean(enGaleria))
    ) {
      return NextResponse.json(
        { error: 'Datos de imagen inválidos' },
        { status: 400 }
      )
    }

    const imagen = await db.imagen.create({
      data: {
        url: url.trim(),
        nombre: nombre.trim(),
        alt: typeof alt === 'string' ? alt.trim() || null : null,
        tipo: typeof tipo === 'string' ? tipo : 'general',
        enGaleria: enGaleria ?? false,
      },
    })

    // Disparar webhook si la imagen está en galería
    if (imagen.enGaleria) {
      webhookTriggers.imagenCreada(imagen.id)
    }

    return NextResponse.json({ imagen }, { status: 201 })
  } catch (error) {
    logCmsError('Error creating imagen', error)
    return NextResponse.json(
      { error: 'Error al crear imagen' },
      { status: 500 }
    )
  }
}