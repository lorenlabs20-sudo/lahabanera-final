import { NextResponse } from 'next/server'
import { isOptionalString, parseJsonObject } from '@/lib/request-validation'

// POST - Endpoint for triggering portal rebuild
// This is a placeholder that will be connected to the Astro portal
export async function POST(request: Request) {
  try {
    const body = await parseJsonObject(request)
    if (
      !body ||
      !isOptionalString(body.secret, 512) ||
      !isOptionalString(body.reason, 200) ||
      !isOptionalString(body.entity, 50) ||
      !isOptionalString(body.entityId, 191)
    ) {
      return NextResponse.json(
        { error: 'Solicitud inválida' },
        { status: 400 }
      )
    }
    
    const webhookSecret = process.env.WEBHOOK_SECRET
    const providedSecret = body.secret || request.headers.get('x-webhook-secret')

    if (webhookSecret && providedSecret !== webhookSecret) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    return NextResponse.json({
      error: 'La reconstrucción del portal no está configurada',
    }, { status: 503 })
  } catch {
    console.error('Error processing portal rebuild request')
    return NextResponse.json(
      { error: 'Error al disparar reconstrucción del portal' },
      { status: 500 }
    )
  }
}
