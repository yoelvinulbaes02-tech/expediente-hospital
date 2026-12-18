import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { obtenerContextoResidencia } from '@/lib/tenant'
import {
  MODELO_DEMO_COOKIE_NAME,
  asegurarModeloPresentacionDemo,
  esResidenciaModeloDemo,
  firmarResidenciaModeloCookie,
} from '@/lib/modelo-demo-bootstrap'

export async function POST(req: NextRequest) {
  try {
    const ctx = await obtenerContextoResidencia()
    if (!ctx?.user) {
      return NextResponse.json({ ok: false, error: 'Sesión requerida.' }, { status: 401 })
    }

    if (!ctx.esModeloDemo) {
      return NextResponse.json(
        { ok: false, error: 'El cambio de interfaz solo está habilitado en el Modelo de Presentación.' },
        { status: 403 }
      )
    }

    const body = (await req.json().catch(() => null)) as {
      residencyId?: unknown
      slug?: unknown
    } | null

    const residencyIdRaw = typeof body?.residencyId === 'string' ? body.residencyId.trim() : ''
    const slugRaw = typeof body?.slug === 'string' ? body.slug.trim() : ''

    if (!residencyIdRaw && !slugRaw) {
      return NextResponse.json(
        { ok: false, error: 'Selecciona una interfaz válida.' },
        { status: 400 }
      )
    }

    await asegurarModeloPresentacionDemo()

    const target = await prisma.residency.findFirst({
      where: residencyIdRaw ? { id: residencyIdRaw } : { slug: slugRaw },
      select: {
        id: true,
        slug: true,
        name: true,
        interfaceMode: true,
        isActive: true,
        surgicalStatsExtra: true,
      },
    })

    if (!target || !target.isActive || !esResidenciaModeloDemo(target.slug, target.surgicalStatsExtra)) {
      return NextResponse.json(
        { ok: false, error: 'Interfaz de presentación no encontrada o fuera del modelo.' },
        { status: 404 }
      )
    }

    const signedValue = firmarResidenciaModeloCookie(target.id)
    const isHttps =
      req.headers.get('x-forwarded-proto') === 'https' ||
      req.nextUrl.protocol === 'https:'

    const res = NextResponse.json({
      ok: true,
      residencyId: target.id,
      slug: target.slug,
      name: target.name,
      interfaceMode: target.interfaceMode,
    })

    res.cookies.set({
      name: MODELO_DEMO_COOKIE_NAME,
      value: signedValue,
      httpOnly: true,
      path: '/',
      maxAge: 60 * 60 * 12,
      sameSite: isHttps ? 'none' : 'lax',
      secure: isHttps,
      ...(isHttps ? { partitioned: true } : {}),
    })

    return res
  } catch (err) {
    console.error('[api/modelo-demo/switch]', err)
    return NextResponse.json(
      { ok: false, error: 'No se pudo cambiar la interfaz.' },
      { status: 500 }
    )
  }
}
