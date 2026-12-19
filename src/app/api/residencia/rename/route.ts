import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { logAudit } from '@/lib/audit'
import { obtenerContextoResidencia } from '@/lib/tenant'
import { esResidenciaModeloDemo } from '@/lib/modelo-demo-bootstrap'

function origenCoincideConHost(req: NextRequest): boolean {
  const origin = req.headers.get('origin')
  if (!origin) return true
  const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '')
    .split(',')[0]
    .trim()
    .toLowerCase()
  if (!host) return true
  try {
    return new URL(origin).host.toLowerCase() === host
  } catch {
    return false
  }
}

function limpiarTextoResidencia(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return ''
  return raw
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen)
}

export async function POST(req: NextRequest) {
  try {
    if (!origenCoincideConHost(req)) {
      return NextResponse.json(
        { ok: false, error: 'Origen de solicitud no autorizado.' },
        { status: 403 }
      )
    }

    const ctx = await obtenerContextoResidencia()
    if (!ctx?.user) {
      return NextResponse.json({ ok: false, error: 'Sesión requerida.' }, { status: 401 })
    }

    const body = (await req.json().catch(() => null)) as {
      residencyId?: unknown
      name?: unknown
      specialty?: unknown
    } | null

    const residencyId = typeof body?.residencyId === 'string' ? body.residencyId.trim() : ''
    const name = limpiarTextoResidencia(body?.name, 100)
    const tieneSpecialty = typeof body?.specialty === 'string'
    const specialty = tieneSpecialty ? limpiarTextoResidencia(body?.specialty, 80) : ''

    if (!residencyId || residencyId.length > 120) {
      return NextResponse.json(
        { ok: false, error: 'Identificador de residencia inválido.' },
        { status: 400 }
      )
    }

    if (name.length < 2) {
      return NextResponse.json(
        { ok: false, error: 'El nombre debe tener al menos 2 caracteres.' },
        { status: 400 }
      )
    }

    if (tieneSpecialty && specialty.length < 2) {
      return NextResponse.json(
        { ok: false, error: 'La especialidad debe tener al menos 2 caracteres.' },
        { status: 400 }
      )
    }

    const target = await prisma.residency.findUnique({
      where: { id: residencyId },
      select: {
        id: true,
        slug: true,
        name: true,
        specialty: true,
        isActive: true,
        surgicalStatsExtra: true,
      },
    })

    if (!target) {
      return NextResponse.json(
        { ok: false, error: 'Residencia o interfaz no encontrada.' },
        { status: 404 }
      )
    }

    const esTargetModelo = esResidenciaModeloDemo(target.slug, target.surgicalStatsExtra)
    const esAdminPropia = ctx.user.role === 'ADMIN' && ctx.residency?.id === target.id
    const autorizado = ctx.esSuperAdmin || (ctx.esModeloDemo && esTargetModelo) || esAdminPropia

    if (!autorizado) {
      return NextResponse.json(
        { ok: false, error: 'No tienes permisos para cambiar el nombre de esta interfaz.' },
        { status: 403 }
      )
    }

    const actualizada = await prisma.residency.update({
      where: { id: target.id },
      data: {
        name,
        ...(tieneSpecialty ? { specialty } : {}),
      },
      select: {
        id: true,
        name: true,
        specialty: true,
      },
    })

    await logAudit({
      actorId: ctx.user.id,
      actorRole: String(ctx.user.role ?? 'READONLY'),
      action: 'update',
      entity: 'residency_rename',
      entityId: target.id,
      oldValue: {
        name: target.name,
        specialty: target.specialty,
      },
      newValue: {
        name: actualizada.name,
        specialty: actualizada.specialty,
      },
      reason: `Nombre de residencia/interfaz actualizado a "${actualizada.name}"`,
    })

    revalidatePath('/dashboard')
    revalidatePath('/dashboard/plataforma')
    revalidatePath(`/dashboard/plataforma/residencia/${target.id}`)
    revalidatePath('/dashboard/suscripcion')
    revalidatePath('/dashboard/usuarios')

    return NextResponse.json({
      ok: true,
      residencyId: actualizada.id,
      name: actualizada.name,
      specialty: actualizada.specialty,
    })
  } catch (err) {
    console.error('[api/residencia/rename]', err)
    return NextResponse.json(
      { ok: false, error: 'No se pudo actualizar el nombre.' },
      { status: 500 }
    )
  }
}
