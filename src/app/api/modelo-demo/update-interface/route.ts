import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import type { Prisma } from '@/generated/prisma'
import { prisma } from '@/lib/prisma'
import { logAudit } from '@/lib/audit'
import { fusionarSurgicalStatsExtra, obtenerContextoResidencia } from '@/lib/tenant'
import { asegurarEnumHemodialisis } from '@/lib/hemodialisis-bootstrap'
import { asegurarEnumCardiologia } from '@/lib/cardiologia-bootstrap'
import { asegurarEnumPsiquiatria } from '@/lib/psiquiatria-bootstrap'
import { esResidenciaModeloDemo } from '@/lib/modelo-demo-bootstrap'
import {
  etiquetaInterfazResidencia,
  parsearSelectorInterfaz,
  resolverEspecialidadClinica,
  valorSelectorInterfaz,
} from '@/lib/especialidad-clinica'

const SELECTORES_PERMITIDOS = new Set([
  'CONSULTAS',
  'CONSULTAS_MEDICINA_INTERNA',
  'CONSULTAS_UNICO',
  'CONSULTAS_NEUROLOGIA',
  'CONSULTAS_COSMIATRIA',
  'PSIQUIATRIA',
  'HEMODIALISIS',
  'HOSPITALIZACION',
  'HOSP_NEUROLOGIA',
  'HOSP_COSMIATRIA',
  'MEDICINA_INTERNA',
  'CIRUGIA',
  'ORTOPEDIA',
  'EMERGENCIA',
  'HEMATOLOGIA',
  'CARDIOLOGIA',
])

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

    if (!ctx.esModeloDemo && !ctx.esSuperAdmin) {
      return NextResponse.json(
        {
          ok: false,
          error: 'El cambio de interfaz solo está habilitado en el Modelo de Presentación.',
        },
        { status: 403 }
      )
    }

    const body = (await req.json().catch(() => null)) as {
      residencyId?: unknown
      interfaceMode?: unknown
    } | null

    const residencyId = typeof body?.residencyId === 'string' ? body.residencyId.trim() : ''
    const interfaceSelectorRaw =
      typeof body?.interfaceMode === 'string' ? body.interfaceMode.trim() : ''

    if (!residencyId || residencyId.length > 120) {
      return NextResponse.json(
        { ok: false, error: 'Identificador de interfaz inválido.' },
        { status: 400 }
      )
    }

    if (!SELECTORES_PERMITIDOS.has(interfaceSelectorRaw)) {
      return NextResponse.json(
        { ok: false, error: 'Selecciona una interfaz válida de la lista.' },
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
        interfaceMode: true,
        isActive: true,
        surgicalStatsExtra: true,
      },
    })

    if (!target || !target.isActive || !esResidenciaModeloDemo(target.slug, target.surgicalStatsExtra)) {
      return NextResponse.json(
        { ok: false, error: 'Residencia de presentación no encontrada o fuera del modelo.' },
        { status: 404 }
      )
    }

    const parsed = parsearSelectorInterfaz(interfaceSelectorRaw)
    const interfaceMode = parsed.interfaceMode
    const especialidadClinica = parsed.especialidadClinica

    if (interfaceMode === 'HEMODIALISIS') {
      await asegurarEnumHemodialisis()
    } else if (interfaceMode === 'CARDIOLOGIA') {
      await asegurarEnumCardiologia()
    } else if (interfaceMode === 'PSIQUIATRIA') {
      await asegurarEnumPsiquiatria()
    }

    const nuevoExtra = especialidadClinica
      ? fusionarSurgicalStatsExtra(target.surgicalStatsExtra, {
          especialidadClinica,
        })
      : undefined

    const actualizada = await prisma.residency.update({
      where: { id: target.id },
      data: {
        interfaceMode,
        ...(nuevoExtra !== undefined
          ? { surgicalStatsExtra: nuevoExtra as Prisma.InputJsonValue }
          : {}),
      },
      select: {
        id: true,
        slug: true,
        name: true,
        specialty: true,
        interfaceMode: true,
        surgicalStatsExtra: true,
      },
    })

    const selectorResultante = valorSelectorInterfaz(actualizada)
    const especialidadResultante = resolverEspecialidadClinica(actualizada)
    const labelResultante = etiquetaInterfazResidencia(actualizada)

    await logAudit({
      actorId: ctx.user.id,
      actorRole: String(ctx.user.role ?? 'READONLY'),
      action: 'update',
      entity: 'residency_modelo_demo',
      entityId: target.id,
      oldValue: {
        interfaceMode: target.interfaceMode,
        interfaceSelector: valorSelectorInterfaz(target),
      },
      newValue: {
        interfaceMode: actualizada.interfaceMode,
        interfaceSelector: selectorResultante,
        especialidadClinica: especialidadClinica ?? especialidadResultante,
      },
      reason: `Interfaz de "${target.name}" cambiada desde el Modelo de Presentación`,
    })

    revalidatePath('/dashboard')
    revalidatePath('/dashboard/plataforma')
    revalidatePath(`/dashboard/plataforma/residencia/${target.id}`)

    return NextResponse.json({
      ok: true,
      residencyId: actualizada.id,
      interfaceMode: actualizada.interfaceMode,
      interfaceSelector: selectorResultante,
      especialidadClinica: especialidadResultante,
      label: labelResultante,
    })
  } catch (err) {
    console.error('[api/modelo-demo/update-interface]', err)
    return NextResponse.json(
      { ok: false, error: 'No se pudo actualizar la interfaz seleccionada.' },
      { status: 500 }
    )
  }
}
