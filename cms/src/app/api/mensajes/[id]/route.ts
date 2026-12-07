import { NextResponse } from 'next/server'
import { logCmsError } from '@/lib/logging'
import { db } from '@/lib/db'

// GET - Get single mensaje
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const mensaje = await db.mensaje.findUnique({
      where: { id },
    })

    if (!mensaje) {
      return NextResponse.json(
        { error: 'Mensaje no encontrado' },
        { status: 404 }
      )
    }

    return NextResponse.json({ mensaje })
  } catch (error) {
    logCmsError('Error fetching mensaje', error)
    return NextResponse.json(
      { error: 'Error al obtener mensaje' },
      { status: 500 }
    )
  }
}

// PUT - Update mensaje (for marking as read)
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json(
        { error: 'Solicitud JSON inválida' },
        { status: 400 }
      )
    }

    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      return NextResponse.json(
        { error: 'Solicitud JSON inválida' },
        { status: 400 }
      )
    }
    const { leido } = body as Record<string, unknown>

    if (leido !== undefined && typeof leido !== 'boolean') {
      return NextResponse.json(
        { error: 'El campo leido debe ser booleano' },
        { status: 400 }
      )
    }

    // Check if mensaje exists
    const existingMensaje = await db.mensaje.findUnique({
      where: { id },
    })

    if (!existingMensaje) {
      return NextResponse.json(
        { error: 'Mensaje no encontrado' },
        { status: 404 }
      )
    }

    const mensaje = await db.mensaje.update({
      where: { id },
      data: {
        leido: leido !== undefined ? leido : existingMensaje.leido,
      },
    })

    return NextResponse.json({ mensaje })
  } catch (error) {
    logCmsError('Error updating mensaje', error)
    return NextResponse.json(
      { error: 'Error al actualizar mensaje' },
      { status: 500 }
    )
  }
}

// DELETE - Delete mensaje
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    // Check if mensaje exists
    const mensaje = await db.mensaje.findUnique({
      where: { id },
    })

    if (!mensaje) {
      return NextResponse.json(
        { error: 'Mensaje no encontrado' },
        { status: 404 }
      )
    }

    await db.mensaje.delete({
      where: { id },
    })

    return NextResponse.json({
      success: true,
      message: 'Mensaje eliminado correctamente',
    })
  } catch (error) {
    logCmsError('Error deleting mensaje', error)
    return NextResponse.json(
      { error: 'Error al eliminar mensaje' },
      { status: 500 }
    )
  }
}
