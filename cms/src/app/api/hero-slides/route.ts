import { NextResponse } from 'next/server'
import { logCmsError } from '@/lib/logging'
import { db } from '@/lib/db'
import { webhookTriggers } from '@/lib/webhook'
import {
  isBoolean,
  isIntegerInRange,
  isNonEmptyString,
  isOptionalString,
  isValidHeroSlideUrl,
  parseJsonObject,
} from '@/lib/request-validation'

// GET - Obtener todos los slides
export async function GET() {
  try {
    const slides = await db.heroSlide.findMany({
      orderBy: { orden: 'asc' }
    })

    return NextResponse.json({ slides })
  } catch (error) {
    logCmsError('Error fetching slides', error)
    return NextResponse.json(
      { error: 'Error al obtener los slides' },
      { status: 500 }
    )
  }
}

// POST - Crear un nuevo slide
export async function POST(request: Request) {
  try {
    const body = await parseJsonObject(request)
    if (!body) {
      return NextResponse.json(
        { error: 'Solicitud JSON inválida' },
        { status: 400 }
      )
    }

    const { tipo, url, titulo, subtitulo, duracion, orden, activo } = body

    if (
      (tipo !== 'imagen' && tipo !== 'video') ||
      !isValidHeroSlideUrl(url, tipo) ||
      !isOptionalString(titulo, 200) ||
      !isOptionalString(subtitulo, 1000) ||
      (duracion !== undefined &&
        duracion !== null &&
        !isIntegerInRange(duracion, 1, 30)) ||
      (orden !== undefined && !isIntegerInRange(orden, 0, 10000)) ||
      (activo !== undefined && !isBoolean(activo))
    ) {
      return NextResponse.json(
        { error: 'Datos del slide inválidos' },
        { status: 400 }
      )
    }

    const duracionVal = typeof duracion === 'number' ? duracion : 5

    const slidesCount = await db.heroSlide.count()

    const slide = await db.heroSlide.create({
      data: {
        tipo,
        url: url.trim(),
        titulo: typeof titulo === 'string' ? titulo.trim() || null : null,
        subtitulo:
          typeof subtitulo === 'string' ? subtitulo.trim() || null : null,
        duracion: duracionVal,
        orden: typeof orden === 'number' ? orden : slidesCount,
        activo: activo !== undefined ? activo : true,
      }
    })

    // Disparar webhook para reconstruir el portal
    webhookTriggers.configuracionActualizada()

    return NextResponse.json({ slide }, { status: 201 })
  } catch (error) {
    logCmsError('Error creating slide', error)
    return NextResponse.json(
      { error: 'Error al crear el slide' },
      { status: 500 }
    )
  }
}