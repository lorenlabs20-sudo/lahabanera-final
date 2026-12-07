import { NextResponse } from 'next/server'
import { logCmsError } from '@/lib/logging'
import { db } from '@/lib/db'
import { webhookTriggers } from '@/lib/webhook'
import {
  isNonEmptyString,
  isOptionalString,
  parseJsonObject,
} from '@/lib/request-validation'

// GET /api/productos/[id] - Obtener producto por id
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const producto = await db.producto.findUnique({
      where: { id },
      include: {
        categoria: {
          select: { id: true, nombre: true },
        },
      },
    })

    if (!producto) {
      return NextResponse.json({ error: 'Producto no encontrado' }, { status: 404 })
    }

    return NextResponse.json({ producto })
  } catch (error) {
    logCmsError('Error fetching producto', error)
    return NextResponse.json({ error: 'Error al obtener producto' }, { status: 500 })
  }
}

// PUT /api/productos/[id] - Actualizar producto (activo, nombre, etc)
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

    const { nombre, descripcion, imagen, categoriaId, activo } = body

    if (
      (nombre !== undefined && !isNonEmptyString(nombre, 100)) ||
      (descripcion !== undefined && !isOptionalString(descripcion, 500)) ||
      (imagen !== undefined && !isOptionalString(imagen, 2048)) ||
      (categoriaId !== undefined && !isNonEmptyString(categoriaId, 191)) ||
      (activo !== undefined && typeof activo !== 'boolean')
    ) {
      return NextResponse.json(
        { error: 'Datos de producto inválidos' },
        { status: 400 }
      )
    }

    const dataToUpdate: {
      nombre?: string
      descripcion?: string | null
      imagen?: string | null
      categoriaId?: string
      activo?: boolean
    } = {}
    if (typeof nombre === 'string') dataToUpdate.nombre = nombre.trim()
    if (descripcion !== undefined) {
      dataToUpdate.descripcion =
        typeof descripcion === 'string' ? descripcion.trim() || null : descripcion
    }
    if (imagen !== undefined) {
      dataToUpdate.imagen =
        typeof imagen === 'string' ? imagen.trim() || null : imagen
    }
    if (typeof categoriaId === 'string') dataToUpdate.categoriaId = categoriaId
    if (typeof activo === 'boolean') dataToUpdate.activo = activo

    if (Object.keys(dataToUpdate).length === 0) {
      return NextResponse.json({ error: 'No hay campos para actualizar' }, { status: 400 })
    }

    // Obtener el producto actual para comparar categoría
    const existing = await db.producto.findUnique({
      where: { id },
      select: { id: true, categoriaId: true }
    })

    if (!existing) {
      return NextResponse.json({ error: 'Producto no encontrado' }, { status: 404 })
    }

    const categoriaAnterior = existing.categoriaId
    const nuevaCategoria = categoriaId || categoriaAnterior

    if (categoriaId !== undefined && categoriaId !== categoriaAnterior) {
      const categoria = await db.categoria.findUnique({ where: { id: categoriaId } })
      if (!categoria) {
        return NextResponse.json({ error: 'Categoría no encontrada' }, { status: 400 })
      }
    }

    const producto = await db.producto.update({
      where: { id },
      data: dataToUpdate,
      include: {
        categoria: {
          select: {
            id: true,
            nombre: true,
            _count: {  // 👈 INCLUIR CONTADOR
              select: { productos: true }
            }
          }
        },
      },
    })

    // Transformar respuesta con contador
    const productoConContador = {
      ...producto,
      categoria: producto.categoria ? {
        ...producto.categoria,
        productoCount: producto.categoria._count?.productos || 0
      } : null
    }

    // Disparar webhooks para actualizar contadores de categorías afectadas
    webhookTriggers.productoActualizado(producto.id)

    // Si cambió de categoría, actualizar ambas
    if (categoriaId !== undefined && categoriaId !== categoriaAnterior) {
      webhookTriggers.categoriaActualizada(categoriaAnterior)
      webhookTriggers.categoriaActualizada(categoriaId)
    } else {
      webhookTriggers.categoriaActualizada(nuevaCategoria)
    }

    return NextResponse.json({ producto: productoConContador })
  } catch (error) {
    logCmsError('Error updating producto', error)
    return NextResponse.json({ error: 'Error al actualizar producto' }, { status: 500 })
  }
}
// DELETE /api/productos/[id] - Eliminar producto
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    // Obtener el producto antes de eliminarlo para saber su categoría
    const existing = await db.producto.findUnique({
      where: { id },
      select: { id: true, categoriaId: true }  // 👈 INCLUIR categoriaId
    })

    if (!existing) {
      return NextResponse.json({ error: 'Producto no encontrado' }, { status: 404 })
    }

    const categoriaId = existing.categoriaId  // Guardar ID de categoría

    await db.producto.delete({ where: { id } })

    // Disparar webhooks para actualizar contadores
    webhookTriggers.productoEliminado(id)
    webhookTriggers.categoriaActualizada(categoriaId)  // 👈 AÑADIR ESTO

    return NextResponse.json({ success: true })
  } catch (error) {
    logCmsError('Error deleting producto', error)
    return NextResponse.json({ error: 'Error al eliminar producto' }, { status: 500 })
  }
}