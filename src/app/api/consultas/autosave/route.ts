import { NextRequest, NextResponse } from 'next/server'
import { persistirConsultaClinica, type PayloadConsultaClinica } from '@/lib/consultas-persist'

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as PayloadConsultaClinica
    const res = await persistirConsultaClinica({
      ...body,
      accion: 'guardar',
    })

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: res.error },
        { status: res.statusCode ?? 400 }
      )
    }

    return NextResponse.json(res)
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Error en guardado automático.' },
      { status: 500 }
    )
  }
}
