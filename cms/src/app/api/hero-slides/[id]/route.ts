import { NextResponse } from 'next/server'
import { logCmsError } from '@/lib/logging'
import { db } from '@/lib/db'
import { webhookTriggers } from '@/lib/webhook'
import {
  isBoolean,
  isIntegerInRange,
  isOptionalString,
  isValidHeroSlideUrl,
  parseJsonObject,
} from '@/lib/request-validation'

// GET - Obtener un slide por ID
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    if (!id) {
      return NextResponse.json(
        { error: 'ID de slide requerido' },
        { status: 400 }
      )
    }

    const slide = await db.heroSlide.findUnique({
      where: { id }
    })

    if (!slide) {
      return NextResponse.json(
        { error: 'Slide no encontrado' },
        { status: 404 }
      )
    }

    return NextResponse.json({ slide })
  } catch (error) {
    logCmsError('Error fetching slide', error)
    return NextResponse.json(
      { error: 'Error al obtener el slide' },
      { status: 500 }
    )
  }
}

// PUT - Actualizar un slide
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    if (!id) {
      return NextResponse.json(
        { error: 'ID de slide requerido' },
        { status: 400 }
      )
    }

    const body = await parseJsonObject(request)
    if (!body) {
      return NextResponse.json(
        { error: 'Solicitud JSON inválida' },
        { status: 400 }
      )
    }

    const { tipo, url, titulo, subtitulo, duracion, orden, activo } = body

    if (
      (tipo !== undefined && tipo !== 'imagen' && tipo !== 'video') ||
      (url !== undefined && !isOptionalString(url, 2048)) ||
      (titulo !== undefined && !isOptionalString(titulo, 200)) ||
      (subtitulo !== undefined && !isOptionalString(subtitulo, 1000)) ||
      (duracion !== undefined && !isIntegerInRange(duracion, 1, 30)) ||
      (orden !== undefined && !isIntegerInRange(orden, 0, 10000)) ||
      (activo !== undefined && !isBoolean(activo))
    ) {
      return NextResponse.json(
        { error: 'Datos del slide inválidos' },
        { status: 400 }
      )
    }

    const existingSlide = await db.heroSlide.findUnique({
      where: { id }
    })

    if (!existingSlide) {
      return NextResponse.json(
        { error: 'Slide no encontrado' },
        { status: 404 }
      )
    }

    const tipoEfectivo = tipo === undefined ? existingSlide.tipo : tipo
    const urlEfectiva = url === undefined ? existingSlide.url : url
    if (
      (tipoEfectivo !== 'imagen' && tipoEfectivo !== 'video') ||
      !isValidHeroSlideUrl(urlEfectiva, tipoEfectivo)
    ) {
      return NextResponse.json(
        { error: 'URL de slide inválida para el tipo indicado' },
        { status: 400 }
      )
    }

    const slide = await db.heroSlide.update({
      where: { id },
      data: {
        tipo: typeof tipo === 'string' ? tipo : undefined,
        url: typeof url === 'string' ? url.trim() : undefined,
        titulo: titulo !== undefined ? titulo : undefined,
        subtitulo: subtitulo !== undefined ? subtitulo : undefined,
        duracion: typeof duracion === 'number' ? duracion : undefined,
        orden: orden !== undefined ? orden : undefined,
        activo: activo !== undefined ? activo : undefined,
      }
    })

    webhookTriggers.configuracionActualizada()

    return NextResponse.json({ slide })
  } catch (error) {
    logCmsError('Error updating slide', error)
    return NextResponse.json(
      { error: 'Error al actualizar el slide' },
      { status: 500 }
    )
  }
}

// DELETE - Eliminar un slide
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    if (!id) {
      return NextResponse.json(
        { error: 'ID de slide requerido' },
        { status: 400 }
      )
    }

    // Verificar que el slide existe
    const existingSlide = await db.heroSlide.findUnique({
      where: { id }
    })

    if (!existingSlide) {
      return NextResponse.json(
        { error: 'Slide no encontrado' },
        { status: 404 }
      )
    }

    await db.heroSlide.delete({
      where: { id }
    })

    webhookTriggers.configuracionActualizada()

    return NextResponse.json({ message: 'Slide eliminado correctamente' })
  } catch (error) {
    logCmsError('Error deleting slide', error)
    return NextResponse.json(
      { error: 'Error al eliminar el slide' },
      { status: 500 }
    )
  }
}