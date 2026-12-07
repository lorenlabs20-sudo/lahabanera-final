import { NextResponse } from 'next/server'
import { logCmsError } from '@/lib/logging'
import { db } from '@/lib/db'
import {
  isNonEmptyString,
  isOptionalString,
  isValidDateOnly,
  isValidEmail,
  isIntegerInRange,
} from '@/lib/request-validation'

// Valid estados
const VALID_ESTADOS = ['pendiente', 'confirmada', 'cancelada']

// GET - Get single reserva
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const reserva = await db.reserva.findUnique({
      where: { id },
    })

    if (!reserva) {
      return NextResponse.json(
        { error: 'Reserva no encontrada' },
        { status: 404 }
      )
    }

    return NextResponse.json({ reserva })
  } catch (error) {
    logCmsError('Error fetching reserva', error)
    return NextResponse.json(
      { error: 'Error al obtener reserva' },
      { status: 500 }
    )
  }
}

// PUT - Update reserva (mainly for estado: pendiente/confirmada/cancelada)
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
    const data = body as Record<string, unknown>
    const { nombre, email, telefono, fecha, personas, comentarios, estado } = data

    if (
      (nombre !== undefined && !isNonEmptyString(nombre, 120)) ||
      (email !== undefined && !isValidEmail(email)) ||
      (telefono !== undefined && !isOptionalString(telefono, 40)) ||
      (fecha !== undefined && !isValidDateOnly(fecha)) ||
      (personas !== undefined && !isIntegerInRange(personas, 1, 50)) ||
      (comentarios !== undefined && !isOptionalString(comentarios, 2000)) ||
      (estado !== undefined &&
        (typeof estado !== 'string' || !VALID_ESTADOS.includes(estado)))
    ) {
      return NextResponse.json(
        { error: 'Datos de reserva inválidos' },
        { status: 400 }
      )
    }

    // Check if reserva exists
    const existingReserva = await db.reserva.findUnique({
      where: { id },
    })

    if (!existingReserva) {
      return NextResponse.json(
        { error: 'Reserva no encontrada' },
        { status: 404 }
      )
    }

    const reserva = await db.reserva.update({
      where: { id },
      data: {
        nombre: typeof nombre === 'string' ? nombre.trim() : existingReserva.nombre,
        email: typeof email === 'string' ? email.trim() : existingReserva.email,
        telefono: telefono !== undefined ? (typeof telefono === 'string' ? telefono.trim() || null : telefono) : existingReserva.telefono,
        fecha: typeof fecha === 'string' ? fecha : existingReserva.fecha,
        personas: typeof personas === 'number' ? personas : existingReserva.personas,
        comentarios: comentarios !== undefined ? (typeof comentarios === 'string' ? comentarios.trim() || null : comentarios) : existingReserva.comentarios,
        estado: typeof estado === 'string' ? estado : existingReserva.estado,
      },
    })

    return NextResponse.json({ reserva })
  } catch (error) {
    logCmsError('Error updating reserva', error)
    return NextResponse.json(
      { error: 'Error al actualizar reserva' },
      { status: 500 }
    )
  }
}

// DELETE - Delete reserva
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    // Check if reserva exists
    const reserva = await db.reserva.findUnique({
      where: { id },
    })

    if (!reserva) {
      return NextResponse.json(
        { error: 'Reserva no encontrada' },
        { status: 404 }
      )
    }

    await db.reserva.delete({
      where: { id },
    })

    return NextResponse.json({
      success: true,
      message: 'Reserva eliminada correctamente',
    })
  } catch (error) {
    logCmsError('Error deleting reserva', error)
    return NextResponse.json(
      { error: 'Error al eliminar reserva' },
      { status: 500 }
    )
  }
}
