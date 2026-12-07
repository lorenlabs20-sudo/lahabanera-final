import { NextResponse } from 'next/server'
import { logCmsError } from '@/lib/logging'
import { db } from '@/lib/db'
import { webhookTriggers } from '@/lib/webhook'
import {
  isBoolean,
  isNonEmptyString,
  isOptionalString,
  parseJsonObject,
} from '@/lib/request-validation'

const VALID_TIPOS = ['producto', 'galeria', 'general']

// GET - Get single imagen
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const imagen = await db.imagen.findUnique({
      where: { id },
    })

    if (!imagen) {
      return NextResponse.json(
        { error: 'Imagen no encontrada' },
        { status: 404 }
      )
    }

    return NextResponse.json({ imagen })
  } catch (error) {
    logCmsError('Error fetching imagen', error)
    return NextResponse.json(
      { error: 'Error al obtener imagen' },
      { status: 500 }
    )
  }
}

// PUT - Update imagen
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await parseJsonObject(request)
    if (!body) {
      return NextResponse.json(
        { error: 'Solicitud JSON inválida' },
        { status: 400 }
      )
    }

    const { nombre, alt, tipo, enGaleria } = body

    if (
      (nombre !== undefined && !isNonEmptyString(nombre, 160)) ||
      (alt !== undefined && !isOptionalString(alt, 500)) ||
      (tipo !== undefined &&
        (typeof tipo !== 'string' || !VALID_TIPOS.includes(tipo))) ||
      (enGaleria !== undefined && !isBoolean(enGaleria))
    ) {
      return NextResponse.json(
        { error: 'Datos de imagen inválidos' },
        { status: 400 }
      )
    }

    // Check if imagen exists
    const existingImagen = await db.imagen.findUnique({
      where: { id },
    })

    if (!existingImagen) {
      return NextResponse.json(
        { error: 'Imagen no encontrada' },
        { status: 404 }
      )
    }

    const imagen = await db.imagen.update({
      where: { id },
      data: {
        nombre: typeof nombre === 'string' ? nombre.trim() : existingImagen.nombre,
        alt:
          alt !== undefined
            ? typeof alt === 'string'
              ? alt.trim() || null
              : alt
            : existingImagen.alt,
        tipo: typeof tipo === 'string' ? tipo : existingImagen.tipo,
        enGaleria: enGaleria !== undefined ? enGaleria : existingImagen.enGaleria,
      },
    })

    // Disparar webhook si la imagen está en galería
    if (imagen.enGaleria) {
      webhookTriggers.imagenCreada(imagen.id)
    }

    return NextResponse.json({ imagen })
  } catch (error) {
    logCmsError('Error updating imagen', error)
    return NextResponse.json(
      { error: 'Error al actualizar imagen' },
      { status: 500 }
    )
  }
}

// DELETE - Delete imagen
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    // Check if imagen exists
    const imagen = await db.imagen.findUnique({
      where: { id },
    })

    if (!imagen) {
      return NextResponse.json(
        { error: 'Imagen no encontrada' },
        { status: 404 }
      )
    }

    // TODO: Also delete from Supabase Storage when implemented

    await db.imagen.delete({
      where: { id },
    })

    // Disparar webhook si la imagen estaba en galería
    if (imagen.enGaleria) {
      webhookTriggers.imagenEliminada(id)
    }

    return NextResponse.json({
      success: true,
      message: 'Imagen eliminada correctamente',
    })
  } catch (error) {
    logCmsError('Error deleting imagen', error)
    return NextResponse.json(
      { error: 'Error al eliminar imagen' },
      { status: 500 }
    )
  }
}