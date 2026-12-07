import { NextResponse } from 'next/server'
import { logCmsError } from '@/lib/logging'
import { db } from '@/lib/db'
import { webhookTriggers } from '@/lib/webhook'
import {
  isNonEmptyString,
  isOptionalString,
  parseJsonObject,
} from '@/lib/request-validation'

// GET - List all categorias with producto count
export async function GET() {
  try {
    const categorias = await db.categoria.findMany({
      include: {
        _count: {
          select: { productos: true },
        },
      },
      orderBy: {
        nombre: 'asc',
      },
    })

    // Transform to include count directly
    const result = categorias.map((cat) => ({
      ...cat,
      productoCount: cat._count.productos,
      _count: undefined,
    }))

    return NextResponse.json({ categorias: result })
  } catch (error) {
    logCmsError('Error fetching categorias', error)
    return NextResponse.json(
      { error: 'Error al obtener categorías' },
      { status: 500 }
    )
  }
}

// POST - Create new categoria
export async function POST(request: Request) {
  try {
    const body = await parseJsonObject(request)
    if (!body) {
      return NextResponse.json(
        { error: 'Solicitud JSON inválida' },
        { status: 400 }
      )
    }

    const { nombre, descripcion } = body

    if (!isNonEmptyString(nombre, 120) || !isOptionalString(descripcion, 5000)) {
      return NextResponse.json(
        { error: 'Datos de categoría inválidos' },
        { status: 400 }
      )
    }

    const nombreNormalizado = nombre.trim()
    const existingCategoria = await db.categoria.findFirst({
      where: { nombre: nombreNormalizado },
    })

    if (existingCategoria) {
      return NextResponse.json(
        { error: 'Ya existe una categoría con ese nombre' },
        { status: 400 }
      )
    }

    const categoria = await db.categoria.create({
      data: {
        nombre: nombreNormalizado,
        descripcion:
          typeof descripcion === 'string' ? descripcion.trim() || null : null,
      },
    })

    // Disparar webhook para reconstruir el Portal
    webhookTriggers.categoriaCreada(categoria.id)

    return NextResponse.json({ categoria }, { status: 201 })
  } catch (error) {
    logCmsError('Error creating categoria', error)
    return NextResponse.json(
      { error: 'Error al crear categoría' },
      { status: 500 }
    )
  }
}