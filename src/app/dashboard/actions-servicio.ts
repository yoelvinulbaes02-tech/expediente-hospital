'use server'

import { prisma } from '@/lib/prisma'
import { logAudit } from '@/lib/audit'
import { ROLES_CLINICOS } from '@/lib/permisos'
import {
  obtenerContextoResidencia,
  verificarEscrituraResidencia,
  actualizarSurgicalStatsExtraConLock,
} from '@/lib/tenant'
import {
  CATEGORIAS_DISPOSITIVOS_CIRUGIA,
  resolverTeamAutomatico,
} from '@/lib/cirugia-constants'
import { CATEGORIAS_DISPOSITIVOS_ORTOPEDIA } from '@/lib/ortopedia-constants'
import { componerTituloAtb, parsearEsquemaDosis } from '@/lib/hemodialisis-atb'
import {
  calcularSumaProcedimientos,
  extraerEmergenciaGuardia,
  extraerEmergenciaResaltados,
} from '@/lib/emergencia-constants'
import {
  AREAS_CARDIOLOGIA,
  extraerCardiologiaGuardia,
  extraerCardiologiaPaseMap,
  type AreaCardiologia,
} from '@/lib/cardiologia-constants'
import { revalidatePath } from 'next/cache'

async function exigirEscrituraDashboard() {
  const ctx = await obtenerContextoResidencia()
  if (!ctx?.user || !ctx.residency) {
    return { ok: false as const, error: 'Sesión inválida o sin residencia asignada.' }
  }
  if (ctx.user.mustChangePassword) {
    return { ok: false as const, error: 'Debes cambiar tu contraseña temporal antes de continuar.' }
  }
  const rol = String(ctx.user.role)
  if (!ROLES_CLINICOS.includes(rol) && rol !== 'ADMIN') {
    return { ok: false as const, error: 'Tu usuario es de solo lectura.' }
  }
  const check = await verificarEscrituraResidencia(ctx.residency.id, ctx.user.id)
  if (!check.ok) {
    return { ok: false as const, error: check.error }
  }
  return { ok: true as const, ctx }
}

// ─── 1. TEAM DE SERVICIO (MA, R4, R3, R2, R1): MANUAL Y AUTOMÁTICO ───
export async function guardarTeamServicio(formData: FormData): Promise<{
  ok: boolean
  error?: string
  data?: {
    ma: string
    r4: string
    r3: string
    r2: string
    r1: string
    autoMode: boolean
  }
}> {
  const authRes = await exigirEscrituraDashboard()
  if (!authRes.ok) return { ok: false, error: authRes.error }
  const { ctx } = authRes
  const residency = ctx.residency!

  const modo = String(formData.get('modo') ?? 'manual').trim()
  const sinR4 = ctx.interfaceMode === 'MEDICINA_INTERNA'

  if (modo === 'auto') {
    const [usuarios, episodios] = await Promise.all([
      prisma.user.findMany({
        where: {
          residencyId: residency.id,
          isActive: true,
          role: { in: ['DOCTOR', 'RESIDENT'] },
        },
        select: { fullName: true, role: true },
        orderBy: { fullName: 'asc' },
      }),
      prisma.episode.findMany({
        where: { residencyId: residency.id, status: 'active' },
        select: { admittingDoctor: true, attendingDoctor: true },
        orderBy: { admissionDate: 'desc' },
        take: 40,
      }),
    ])

    const sugerido = resolverTeamAutomatico({ usuarios, episodios, sinR4 })

    await prisma.residency.update({
      where: { id: residency.id },
      data: {
        teamMa: sugerido.ma || null,
        teamR4: sinR4 ? null : (sugerido.r4 || null),
        teamR3: sugerido.r3 || null,
        teamR2: sugerido.r2 || null,
        teamR1: sugerido.r1 || null,
        teamAutoMode: true,
        teamUpdatedBy: ctx.user.email,
        teamUpdatedAt: new Date(),
      },
    })

    await logAudit({
      actorId: ctx.user.id,
      actorRole: String(ctx.user.role),
      action: 'update',
      entity: 'service_team',
      entityId: residency.id,
      newValue: { ...sugerido, autoMode: true },
      reason: 'Team de servicio actualizado en modo automático',
    })

    revalidatePath('/dashboard')
    return {
      ok: true,
      data: { ...sugerido, autoMode: true },
    }
  }

  const ma = String(formData.get('teamMa') ?? '').trim()
  const r4 = sinR4 ? '' : String(formData.get('teamR4') ?? '').trim()
  const r3 = String(formData.get('teamR3') ?? '').trim()
  const r2 = String(formData.get('teamR2') ?? '').trim()
  const r1 = String(formData.get('teamR1') ?? '').trim()

  await prisma.residency.update({
    where: { id: residency.id },
    data: {
      teamMa: ma || null,
      teamR4: r4 || null,
      teamR3: r3 || null,
      teamR2: r2 || null,
      teamR1: r1 || null,
      teamAutoMode: false,
      teamUpdatedBy: ctx.user.email,
      teamUpdatedAt: new Date(),
    },
  })

  await logAudit({
    actorId: ctx.user.id,
    actorRole: String(ctx.user.role),
    action: 'update',
    entity: 'service_team',
    entityId: residency.id,
    newValue: { ma, r4, r3, r2, r1, autoMode: false },
    reason: 'Team de servicio actualizado manualmente',
  })

  revalidatePath('/dashboard')
  return {
    ok: true,
    data: { ma, r4, r3, r2, r1, autoMode: false },
  }
}

// ─── 2. RESUMEN INICIAL DE CIRUGÍA (MODO AUTOMÁTICO O AJUSTE DE GUARDIA) ───
export async function guardarResumenCirugiaConfig(formData: FormData): Promise<{
  ok: boolean
  error?: string
}> {
  const authRes = await exigirEscrituraDashboard()
  if (!authRes.ok) return { ok: false, error: authRes.error }
  const { ctx } = authRes
  const residency = ctx.residency!

  const accion = String(formData.get('accion') ?? 'manual').trim()
  if (accion === 'auto') {
    await actualizarSurgicalStatsExtraConLock(residency.id, () => ({
      patch: { mode: 'auto' },
    }))
    revalidatePath('/dashboard')
    return { ok: true }
  }

  const num = (k: string) => Math.max(0, parseInt(String(formData.get(k) ?? '0'), 10) || 0)
  const payload = {
    mode: 'manual',
    emergencias: num('emergencias'),
    ingresosElectivos: num('ingresosElectivos'),
    ingresosEmergencias: num('ingresosEmergencias'),
    totalIngresos: num('totalIngresos'),
    cirugias: num('cirugias'),
    updatedBy: ctx.user.email,
    updatedAt: new Date().toISOString(),
  }

  await actualizarSurgicalStatsExtraConLock(residency.id, () => ({
    patch: payload,
  }))

  const esOrtopedia = ctx.interfaceMode === 'ORTOPEDIA'
  await logAudit({
    actorId: ctx.user.id,
    actorRole: String(ctx.user.role),
    action: 'update',
    entity: 'surgical_stats',
    entityId: residency.id,
    newValue: payload,
    reason: esOrtopedia
      ? 'Actualización de resumen de guardia en Ortopedia y Traumatología'
      : 'Actualización de resumen de guardia en Cirugía',
  })

  revalidatePath('/dashboard')
  return { ok: true }
}

// ─── 3. CONTADORES DE DISPOSITIVOS / CATÉTERES QUIRÚRGICOS DESDE DASHBOARD ───
export async function ajustarDispositivoCirugiaDashboard(formData: FormData): Promise<{
  ok: boolean
  error?: string
}> {
  const authRes = await exigirEscrituraDashboard()
  if (!authRes.ok) return { ok: false, error: authRes.error }
  const { ctx } = authRes
  const residency = ctx.residency!

  const category = String(formData.get('category') ?? '').trim()
  const delta = String(formData.get('delta') ?? '1') === '-1' ? -1 : 1

  const esOrtopedia = ctx.interfaceMode === 'ORTOPEDIA'
  const categoriasPermitidas = esOrtopedia
    ? CATEGORIAS_DISPOSITIVOS_ORTOPEDIA
    : CATEGORIAS_DISPOSITIVOS_CIRUGIA

  const valido = categoriasPermitidas.some((c) => c.key === category)
  if (!valido) return { ok: false, error: 'Categoría de dispositivo no válida.' }

  if (delta === 1) {
    const dev = await prisma.surgicalDevice.create({
      data: {
        residencyId: residency.id,
        category,
        notes: 'Registro rápido en panel de servicio',
        isActive: true,
        createdBy: ctx.user.email,
      },
    })
    await logAudit({
      actorId: ctx.user.id,
      actorRole: String(ctx.user.role),
      action: 'create',
      entity: 'surgical_device',
      entityId: dev.id,
      newValue: { category, origen: 'dashboard' },
      reason: esOrtopedia
        ? `Incremento de conteo ortopédico (${category})`
        : `Incremento de conteo quirúrgico (${category})`,
    })
  } else {
    // Priorizar dispositivos generales sin episodio específico antes de retirar uno ligado a expediente
    let objetivo = await prisma.surgicalDevice.findFirst({
      where: { residencyId: residency.id, category, isActive: true, episodeId: null },
      orderBy: { createdAt: 'desc' },
    })
    if (!objetivo) {
      objetivo = await prisma.surgicalDevice.findFirst({
        where: { residencyId: residency.id, category, isActive: true },
        orderBy: { createdAt: 'desc' },
      })
    }
    if (!objetivo) return { ok: true }

    await prisma.surgicalDevice.update({
      where: { id: objetivo.id },
      data: {
        isActive: false,
        removedBy: ctx.user.email,
        removedAt: new Date(),
      },
    })

    await logAudit({
      actorId: ctx.user.id,
      actorRole: String(ctx.user.role),
      action: 'update',
      entity: 'surgical_device',
      entityId: objetivo.id,
      newValue: { category, isActive: false },
      reason: esOrtopedia
        ? `Retiro / decremento de conteo ortopédico (${category})`
        : `Retiro / decremento de conteo quirúrgico (${category})`,
    })
  }

  revalidatePath('/dashboard')
  return { ok: true }
}

// ─── 4. CURAS QUIRÚRGICAS + CHECKLIST DE EVIDENCIA ───
export async function crearCuraPaciente(formData: FormData): Promise<{
  ok: boolean
  error?: string
}> {
  const authRes = await exigirEscrituraDashboard()
  if (!authRes.ok) return { ok: false, error: authRes.error }
  const { ctx } = authRes
  const residency = ctx.residency!

  const roomBed = String(formData.get('roomBed') ?? '').trim()
  const patientName = String(formData.get('patientName') ?? '').trim()
  const ageStr = String(formData.get('age') ?? '').trim()
  const age = ageStr ? parseInt(ageStr, 10) : null
  const diagnosis = String(formData.get('diagnosis') ?? '').trim()
  const patientStatus = String(formData.get('patientStatus') ?? 'Estable').trim() || 'Estable'
  const careFrequency = String(formData.get('careFrequency') ?? 'c/24h').trim() || 'c/24h'
  const baseDepartment = String(formData.get('baseDepartment') ?? '').trim()

  if (!roomBed || !patientName || !diagnosis || !baseDepartment) {
    return {
      ok: false,
      error: 'Completa habitación/cama, nombre, diagnóstico y departamento de base.',
    }
  }

  const cura = await prisma.woundCare.create({
    data: {
      residencyId: residency.id,
      roomBed,
      patientName,
      age: age !== null && !Number.isNaN(age) ? age : null,
      diagnosis,
      patientStatus,
      careFrequency,
      baseDepartment,
      isActive: true,
      createdBy: ctx.user.email,
    },
  })

  await logAudit({
    actorId: ctx.user.id,
    actorRole: String(ctx.user.role),
    action: 'create',
    entity: 'wound_care',
    entityId: cura.id,
    newValue: { roomBed, patientName, age, diagnosis, patientStatus, careFrequency, baseDepartment },
    reason: `Paciente agregado a listado de Curas (${patientName})`,
  })

  revalidatePath('/dashboard')
  return { ok: true }
}

export async function registrarCuraRealizada(formData: FormData): Promise<{
  ok: boolean
  error?: string
}> {
  const authRes = await exigirEscrituraDashboard()
  if (!authRes.ok) return { ok: false, error: authRes.error }
  const { ctx } = authRes
  const residency = ctx.residency!

  const woundCareId = String(formData.get('woundCareId') ?? '').trim()
  const notes = String(formData.get('notes') ?? '').trim() || null
  if (!woundCareId) return { ok: false, error: 'Registro de cura inválido.' }

  const cura = await prisma.woundCare.findFirst({
    where: { id: woundCareId, residencyId: residency.id, isActive: true },
  })
  if (!cura) return { ok: false, error: 'Paciente de cura no encontrado.' }

  const log = await prisma.woundCareLog.create({
    data: {
      woundCareId: cura.id,
      performedBy: ctx.user.email,
      notes,
    },
  })

  await logAudit({
    actorId: ctx.user.id,
    actorRole: String(ctx.user.role),
    action: 'create',
    entity: 'wound_care_log',
    entityId: log.id,
    newValue: {
      woundCareId: cura.id,
      patientName: cura.patientName,
      roomBed: cura.roomBed,
      performedBy: ctx.user.fullName,
      notes,
    },
    reason: `Cura realizada y registrada a ${cura.patientName}`,
  })

  revalidatePath('/dashboard')
  return { ok: true }
}

export async function actualizarCuraPaciente(formData: FormData): Promise<{
  ok: boolean
  error?: string
}> {
  const authRes = await exigirEscrituraDashboard()
  if (!authRes.ok) return { ok: false, error: authRes.error }
  const { ctx } = authRes
  const residency = ctx.residency!

  const woundCareId = String(formData.get('woundCareId') ?? '').trim()
  const roomBed = String(formData.get('roomBed') ?? '').trim()
  const patientStatus = String(formData.get('patientStatus') ?? '').trim()
  const careFrequency = String(formData.get('careFrequency') ?? '').trim()

  const cura = await prisma.woundCare.findFirst({
    where: { id: woundCareId, residencyId: residency.id },
  })
  if (!cura) return { ok: false, error: 'Registro no encontrado.' }

  await prisma.woundCare.update({
    where: { id: cura.id },
    data: {
      ...(roomBed ? { roomBed } : {}),
      ...(patientStatus ? { patientStatus } : {}),
      ...(careFrequency ? { careFrequency } : {}),
    },
  })

  revalidatePath('/dashboard')
  return { ok: true }
}

export async function archivarCuraPaciente(formData: FormData): Promise<{
  ok: boolean
  error?: string
}> {
  const authRes = await exigirEscrituraDashboard()
  if (!authRes.ok) return { ok: false, error: authRes.error }
  const { ctx } = authRes
  const residency = ctx.residency!

  const woundCareId = String(formData.get('woundCareId') ?? '').trim()
  const reason = String(formData.get('reason') ?? '').trim() || null
  const cura = await prisma.woundCare.findFirst({
    where: { id: woundCareId, residencyId: residency.id },
  })
  if (!cura) return { ok: false, error: 'Registro no encontrado.' }

  await prisma.woundCare.update({
    where: { id: cura.id },
    data: {
      isActive: false,
      dischargeReason: reason,
      dischargedBy: ctx.user.email,
      dischargedAt: new Date(),
    },
  })

  await logAudit({
    actorId: ctx.user.id,
    actorRole: String(ctx.user.role),
    action: 'update',
    entity: 'wound_care',
    entityId: cura.id,
    newValue: { isActive: false, dischargeReason: reason, dischargedBy: ctx.user.email },
    reason: reason
      ? `Alta de seguimiento de curas (${cura.patientName}): ${reason}`
      : `Alta de seguimiento de curas (${cura.patientName})`,
  })

  revalidatePath('/dashboard')
  return { ok: true }
}

// ─── 5. UNIDAD DE HEMODIÁLISIS (GUARDIA Y SEGUIMIENTO EN NEFROLOGÍA) ───
const SECCIONES_HEMODIALISIS = ['novedad', 'predialisis', 'antibiotico', 'cultivo', 'nota'] as const
type SeccionHemodialisis = (typeof SECCIONES_HEMODIALISIS)[number]

function parsearSeccionHd(raw: string): SeccionHemodialisis | null {
  return SECCIONES_HEMODIALISIS.includes(raw as SeccionHemodialisis)
    ? (raw as SeccionHemodialisis)
    : null
}

function parsearFechaLocalDo(raw: string): Date | null {
  const limpio = raw.trim()
  if (!limpio) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(limpio)) {
    const f = new Date(`${limpio}T12:00:00-04:00`)
    return Number.isNaN(f.getTime()) ? null : f
  }
  const f = new Date(limpio)
  return Number.isNaN(f.getTime()) ? null : f
}

export async function crearItemHemodialisis(formData: FormData): Promise<{
  ok: boolean
  error?: string
}> {
  const authRes = await exigirEscrituraDashboard()
  if (!authRes.ok) return { ok: false, error: authRes.error }
  const { ctx } = authRes
  const residency = ctx.residency!

  if (ctx.interfaceMode !== 'HOSPITALIZACION') {
    return { ok: false, error: 'La unidad de Hemodiálisis solo está disponible en Nefrología.' }
  }

  const section = parsearSeccionHd(String(formData.get('section') ?? '').trim())
  if (!section) return { ok: false, error: 'Sección de Hemodiálisis inválida.' }

  const patientNameRaw = String(formData.get('patientName') ?? '').trim()
  const rawTitle = String(formData.get('title') ?? '').trim()
  const intervalDose =
    section === 'antibiotico' ? String(formData.get('intervalDose') ?? '').trim() : ''
  const title =
    section === 'antibiotico' ? componerTituloAtb(rawTitle, intervalDose) : rawTitle
  const details = String(formData.get('details') ?? '').trim() || null
  const rawShift = String(formData.get('shiftLabel') ?? '').trim()
  const customShift = String(formData.get('customShiftLabel') ?? '').trim()
  const shiftLabel = (rawShift === 'otra' ? customShift : rawShift) || null
  const eventDateRaw = String(formData.get('eventDate') ?? '').trim()
  const durationRaw = String(formData.get('durationDays') ?? '').trim()
  const isPriority = String(formData.get('isPriority') ?? '') === 'true'

  const patientName =
    patientNameRaw || (section === 'nota' && isPriority ? 'Servicio de Hemodiálisis' : '')

  if (!patientName || !rawTitle) {
    return {
      ok: false,
      error: 'Completa el paciente/referencia y el detalle principal.',
    }
  }

  const eventDate = parsearFechaLocalDo(eventDateRaw) ?? new Date()
  const durationParsed = durationRaw ? parseInt(durationRaw, 10) : null
  const durationDays =
    durationParsed !== null && !Number.isNaN(durationParsed) && durationParsed > 0
      ? Math.min(365, durationParsed)
      : null

  const actorName = ctx.user.fullName || ctx.user.email
  const actorRole = String(ctx.user.role)

  const item = await prisma.hemodialysisItem.create({
    data: {
      residencyId: residency.id,
      section,
      patientName,
      title,
      details,
      shiftLabel,
      eventDate,
      durationDays,
      isPriority,
      isActive: true,
      createdBy: ctx.user.email,
      createdByName: actorName,
      createdByRole: actorRole,
    },
  })

  await logAudit({
    actorId: ctx.user.id,
    actorRole,
    action: 'create',
    entity: 'hemodialysis_item',
    entityId: item.id,
    newValue: {
      section,
      patientName,
      title,
      details,
      shiftLabel,
      isPriority,
      actorName,
      actorRole,
    },
    reason: `Registro en Hemodiálisis (${section}): ${patientName} — ${title}`,
  })

  revalidatePath('/dashboard')
  return { ok: true }
}

export async function editarItemHemodialisis(formData: FormData): Promise<{
  ok: boolean
  error?: string
}> {
  const authRes = await exigirEscrituraDashboard()
  if (!authRes.ok) return { ok: false, error: authRes.error }
  const { ctx } = authRes
  const residency = ctx.residency!

  const itemId = String(formData.get('itemId') ?? '').trim()
  if (!itemId) return { ok: false, error: 'Registro no especificado.' }

  const existente = await prisma.hemodialysisItem.findFirst({
    where: { id: itemId, residencyId: residency.id },
  })
  if (!existente) return { ok: false, error: 'Registro de Hemodiálisis no encontrado.' }

  const patientName = String(formData.get('patientName') ?? '').trim()
  const rawTitle = String(formData.get('title') ?? '').trim()
  const intervalDose =
    existente.section === 'antibiotico' ? String(formData.get('intervalDose') ?? '').trim() : ''
  const title =
    existente.section === 'antibiotico' ? componerTituloAtb(rawTitle, intervalDose) : rawTitle
  const details = String(formData.get('details') ?? '').trim() || null
  const rawShift = String(formData.get('shiftLabel') ?? '').trim()
  const customShift = String(formData.get('customShiftLabel') ?? '').trim()
  const shiftLabel = (rawShift === 'otra' ? customShift : rawShift) || null
  const eventDateRaw = String(formData.get('eventDate') ?? '').trim()
  const durationRaw = String(formData.get('durationDays') ?? '').trim()
  const isPriority = String(formData.get('isPriority') ?? '') === 'true'

  if (!patientName || !rawTitle) {
    return { ok: false, error: 'El paciente/referencia y la descripción no pueden quedar vacíos.' }
  }

  const eventDate = eventDateRaw ? parsearFechaLocalDo(eventDateRaw) : existente.eventDate
  const durationParsed = durationRaw ? parseInt(durationRaw, 10) : null
  const durationDays =
    durationParsed !== null && !Number.isNaN(durationParsed) && durationParsed > 0
      ? Math.min(365, durationParsed)
      : null

  const actorName = ctx.user.fullName || ctx.user.email
  const actorRole = String(ctx.user.role)

  await prisma.hemodialysisItem.update({
    where: { id: existente.id },
    data: {
      patientName,
      title,
      details,
      shiftLabel,
      eventDate,
      durationDays,
      isPriority,
      updatedBy: ctx.user.email,
      updatedByName: actorName,
      updatedByRole: actorRole,
      updatedAt: new Date(),
    },
  })

  await logAudit({
    actorId: ctx.user.id,
    actorRole,
    action: 'update',
    entity: 'hemodialysis_item',
    entityId: existente.id,
    oldValue: {
      patientName: existente.patientName,
      title: existente.title,
      details: existente.details,
      shiftLabel: existente.shiftLabel,
      isPriority: existente.isPriority,
    },
    newValue: {
      patientName,
      title,
      details,
      shiftLabel,
      isPriority,
      updatedByName: actorName,
      updatedByRole: actorRole,
    },
    reason: `Modificación en Hemodiálisis (${existente.section}): ${patientName}`,
  })

  revalidatePath('/dashboard')
  return { ok: true }
}

export async function registrarDosisHemodialisis(formData: FormData): Promise<{
  ok: boolean
  error?: string
}> {
  const authRes = await exigirEscrituraDashboard()
  if (!authRes.ok) return { ok: false, error: authRes.error }
  const { ctx } = authRes
  const residency = ctx.residency!

  const itemId = String(formData.get('itemId') ?? '').trim()
  const existente = await prisma.hemodialysisItem.findFirst({
    where: { id: itemId, residencyId: residency.id, isActive: true },
  })
  if (!existente) return { ok: false, error: 'Esquema antibiótico no encontrado.' }

  const dosisAplicadaRaw = String(formData.get('dosisAplicada') ?? '').trim()
  const nuevaDosisIntervaloRaw = String(formData.get('nuevaDosisIntervalo') ?? '').trim()
  const actualizarEsquema = String(formData.get('actualizarEsquema') ?? '') === 'true'
  const doseNote = String(formData.get('doseNote') ?? '').trim() || null

  const esquemaActual = parsearEsquemaDosis(existente.title)
  const dosisAnterior = esquemaActual.dosisIntervalo ?? esquemaActual.dosisInicial
  const dosisAplicada = dosisAplicadaRaw || dosisAnterior

  let nuevoTitle = existente.title
  if (actualizarEsquema && (nuevaDosisIntervaloRaw || dosisAplicadaRaw)) {
    const dosisParaIntervalo = nuevaDosisIntervaloRaw || dosisAplicadaRaw
    if (dosisParaIntervalo && dosisParaIntervalo !== esquemaActual.dosisInicial) {
      nuevoTitle = componerTituloAtb(esquemaActual.dosisInicial, dosisParaIntervalo)
    } else if (dosisParaIntervalo) {
      nuevoTitle = dosisParaIntervalo
    }
  }

  const esquemaActualizado = nuevoTitle !== existente.title
  const actorName = ctx.user.fullName || ctx.user.email
  const actorRole = String(ctx.user.role)
  const ahora = new Date()

  await prisma.hemodialysisItem.update({
    where: { id: existente.id },
    data: {
      ...(esquemaActualizado
        ? {
            title: nuevoTitle,
            updatedBy: ctx.user.email,
            updatedByName: actorName,
            updatedByRole: actorRole,
            updatedAt: ahora,
          }
        : {}),
      lastCheckAt: ahora,
      lastCheckBy: ctx.user.email,
      lastCheckByName: actorName,
      lastCheckByRole: actorRole,
    },
  })

  await logAudit({
    actorId: ctx.user.id,
    actorRole,
    action: 'update',
    entity: 'hemodialysis_item',
    entityId: existente.id,
    oldValue: esquemaActualizado
      ? {
          title: existente.title,
          dosisAnterior,
        }
      : undefined,
    newValue: {
      accion: 'dosis',
      patientName: existente.patientName,
      title: nuevoTitle,
      dosisAnterior,
      dosisAplicada,
      esquemaActualizado,
      frecuencia: existente.shiftLabel,
      doseNote,
      lastCheckByName: actorName,
      lastCheckByRole: actorRole,
      lastCheckAt: ahora.toISOString(),
    },
    reason: esquemaActualizado
      ? `Dosis y ajuste en intervalo (${existente.shiftLabel ?? 'HD'}) para ${existente.patientName}: ${dosisAplicada}`
      : `Dosis registrada en Hemodiálisis para ${existente.patientName}: ${dosisAplicada}`,
  })

  revalidatePath('/dashboard')
  return { ok: true }
}

export async function resolverItemHemodialisis(formData: FormData): Promise<{
  ok: boolean
  error?: string
}> {
  const authRes = await exigirEscrituraDashboard()
  if (!authRes.ok) return { ok: false, error: authRes.error }
  const { ctx } = authRes
  const residency = ctx.residency!

  const itemId = String(formData.get('itemId') ?? '').trim()
  const resolutionNote = String(formData.get('resolutionNote') ?? '').trim() || null

  const existente = await prisma.hemodialysisItem.findFirst({
    where: { id: itemId, residencyId: residency.id },
  })
  if (!existente) return { ok: false, error: 'Registro no encontrado.' }

  const actorName = ctx.user.fullName || ctx.user.email
  const actorRole = String(ctx.user.role)

  await prisma.hemodialysisItem.update({
    where: { id: existente.id },
    data: {
      isActive: false,
      resolutionNote,
      resolvedBy: ctx.user.email,
      resolvedByName: actorName,
      resolvedByRole: actorRole,
      resolvedAt: new Date(),
    },
  })

  await logAudit({
    actorId: ctx.user.id,
    actorRole,
    action: 'update',
    entity: 'hemodialysis_item',
    entityId: existente.id,
    oldValue: { isActive: true, patientName: existente.patientName, title: existente.title },
    newValue: {
      isActive: false,
      resolutionNote,
      resolvedByName: actorName,
      resolvedByRole: actorRole,
    },
    reason: resolutionNote
      ? `Cerrado en Hemodiálisis (${existente.patientName}): ${resolutionNote}`
      : `Cerrado / resuelto en Hemodiálisis (${existente.patientName})`,
  })

  revalidatePath('/dashboard')
  return { ok: true }
}

export async function reactivarItemHemodialisis(formData: FormData): Promise<{
  ok: boolean
  error?: string
}> {
  const authRes = await exigirEscrituraDashboard()
  if (!authRes.ok) return { ok: false, error: authRes.error }
  const { ctx } = authRes
  const residency = ctx.residency!

  const itemId = String(formData.get('itemId') ?? '').trim()
  const existente = await prisma.hemodialysisItem.findFirst({
    where: { id: itemId, residencyId: residency.id },
  })
  if (!existente) return { ok: false, error: 'Registro no encontrado.' }

  const actorName = ctx.user.fullName || ctx.user.email
  const actorRole = String(ctx.user.role)

  await prisma.hemodialysisItem.update({
    where: { id: existente.id },
    data: {
      isActive: true,
      updatedBy: ctx.user.email,
      updatedByName: actorName,
      updatedByRole: actorRole,
      updatedAt: new Date(),
    },
  })

  await logAudit({
    actorId: ctx.user.id,
    actorRole,
    action: 'update',
    entity: 'hemodialysis_item',
    entityId: existente.id,
    oldValue: { isActive: false },
    newValue: {
      isActive: true,
      patientName: existente.patientName,
      title: existente.title,
      updatedByName: actorName,
      updatedByRole: actorRole,
    },
    reason: `Reactivado en Hemodiálisis: ${existente.patientName}`,
  })

  revalidatePath('/dashboard')
  return { ok: true }
}

// ─── 6. ENTREGA DE GUARDIA Y RESUMEN DEL SERVICIO DE EMERGENCIA ───
export async function guardarEmergenciaGuardia(formData: FormData): Promise<{
  ok: boolean
  error?: string
}> {
  const authRes = await exigirEscrituraDashboard()
  if (!authRes.ok) return { ok: false, error: authRes.error }
  const { ctx } = authRes
  const residency = ctx.residency!

  if (ctx.interfaceMode !== 'EMERGENCIA') {
    return { ok: false, error: 'Este resumen solo corresponde a la interfaz de Emergencia.' }
  }

  const str = (k: string, def = '') => String(formData.get(k) ?? def).trim()
  const num = (k: string) => Math.max(0, parseInt(String(formData.get(k) ?? '0'), 10) || 0)

  const accion = str('accion', 'manual') // 'auto' | 'equipo' | 'manual'
  const totalVistosManual = str('totalVistosManual') === 'true'
  const totalProcedimientosManual = str('totalProcedimientosManual') === 'true'
  const actorNombre = ctx.user.fullName || ctx.user.email
  const actorRole = String(ctx.user.role)
  const nowIso = new Date().toISOString()

  const guardado = await actualizarSurgicalStatsExtraConLock(residency.id, (actualExtra) => {
    const prev = extraerEmergenciaGuardia(actualExtra)
    const procs = {
      procEkg: num('procEkg'),
      procSondaPleurostomia: num('procSondaPleurostomia'),
      procTrombolisis: num('procTrombolisis'),
      procToracocentesis: num('procToracocentesis'),
      procParacentesis: num('procParacentesis'),
      procRcp: num('procRcp'),
      procDesfibrilacion: num('procDesfibrilacion'),
      procViaCentral: num('procViaCentral'),
      procSondaVesical: num('procSondaVesical'),
      procIntubacion: num('procIntubacion'),
      procCardioversion: num('procCardioversion'),
    }
    const sumaProcs = calcularSumaProcedimientos(procs)
    const triageVal = accion === 'equipo' ? prev.triage : num('triage')
    const emergenciasVal = accion === 'equipo' ? prev.emergencias : num('emergencias')
    const totalVistosVal =
      accion === 'equipo'
        ? prev.totalVistos
        : totalVistosManual
          ? num('totalVistos')
          : triageVal + emergenciasVal
    const totalVistosManualVal = accion === 'equipo' ? prev.totalVistosManual : totalVistosManual

    const payload =
      accion === 'auto' && !formData.has('fecha')
        ? {
            ...prev,
            mode: 'auto' as const,
            totalVistosManual: false,
            updatedBy: actorNombre,
            updatedByRole: actorRole,
            updatedAt: nowIso,
          }
        : {
            mode: (accion === 'manual' ? 'manual' : 'auto') as 'auto' | 'manual',
            fecha: str('fecha'),
            teamServicio: str('teamServicio'),
            ortopedia: str('ortopedia'),
            cirugia: str('cirugia'),
            residentesEmergenciologia: str('residentesEmergenciologia'),
            residentesMaxilofacial: str('residentesMaxilofacial'),
            residentesMedicinaInterna: str('residentesMedicinaInterna'),
            medicosAsistentes: str('medicosAsistentes'),
            ma: '',
            ri: '',
            mg: '',
            totalVistos: totalVistosVal,
            totalVistosManual: totalVistosManualVal,
            triage: triageVal,
            emergencias: emergenciasVal,
            ingresosTotales: accion === 'equipo' ? prev.ingresosTotales : num('ingresosTotales'),
            medicinaInterna: accion === 'equipo' ? prev.medicinaInterna : num('medicinaInterna'),
            cirugiaCount: accion === 'equipo' ? prev.cirugiaCount : num('cirugiaCount'),
            ortopediaCount: accion === 'equipo' ? prev.ortopediaCount : num('ortopediaCount'),
            neurocirugia: accion === 'equipo' ? prev.neurocirugia : num('neurocirugia'),
            enviadosSala: accion === 'equipo' ? prev.enviadosSala : num('enviadosSala'),
            enviadoUci: accion === 'equipo' ? prev.enviadoUci : num('enviadoUci'),
            traslado: accion === 'equipo' ? prev.traslado : num('traslado'),
            referimientos: accion === 'equipo' ? prev.referimientos : num('referimientos'),
            fallecido: accion === 'equipo' ? prev.fallecido : num('fallecido'),
            traidoFallecido: num('traidoFallecido'),
            ...procs,
            totalProcedimientos: totalProcedimientosManual ? num('totalProcedimientos') : sumaProcs,
            totalProcedimientosManual,
            pacientesIngresados: accion === 'equipo' ? prev.pacientesIngresados : num('pacientesIngresados'),
            pacientesTraumaShock: accion === 'equipo' ? prev.pacientesTraumaShock : num('pacientesTraumaShock'),
            camasDisponibles: num('camasDisponibles'),
            situacionesAdministrativas: str('situacionesAdministrativas', '0') || '0',
            camillasRetenidas: num('camillasRetenidas'),
            updatedBy: actorNombre,
            updatedByRole: actorRole,
            updatedAt: nowIso,
          }
    return {
      patch: { emergenciaGuardia: payload },
      meta: { prev, payload },
    }
  })

  if (!guardado?.meta) {
    return { ok: false, error: 'Residencia no encontrada.' }
  }
  const { prev, payload } = guardado.meta

  await logAudit({
    actorId: ctx.user.id,
    actorRole,
    action: 'update',
    entity: 'emergencia_guardia',
    entityId: residency.id,
    oldValue: prev,
    newValue: payload,
    reason:
      accion === 'auto'
        ? `Restableció conteo automático en Entrega de Guardia de Emergencia${payload.fecha ? ` (${payload.fecha})` : ''}`
        : accion === 'equipo'
          ? `Actualizó equipo y procedimientos en Entrega de Guardia de Emergencia${payload.fecha ? ` (${payload.fecha})` : ''}`
          : `Ajuste manual en Entrega de Guardia de Emergencia${payload.fecha ? ` (${payload.fecha})` : ''}`,
  })

  revalidatePath('/dashboard')
  return { ok: true }
}

export async function toggleResaltadoEmergencia(formData: FormData): Promise<{
  ok: boolean
  resaltado?: boolean
  error?: string
}> {
  const authRes = await exigirEscrituraDashboard()
  if (!authRes.ok) return { ok: false, error: authRes.error }
  const { ctx } = authRes
  const residency = ctx.residency!

  if (ctx.interfaceMode !== 'EMERGENCIA') {
    return { ok: false, error: 'Esta acción solo corresponde a la interfaz de Emergencia.' }
  }

  const episodeId = String(formData.get('episodeId') ?? '').trim()
  if (!episodeId) {
    return { ok: false, error: 'Expediente inválido.' }
  }

  const episodio = await prisma.episode.findFirst({
    where: { id: episodeId, residencyId: residency.id },
    select: { id: true, patientId: true },
  })
  if (!episodio) {
    return { ok: false, error: 'El expediente no pertenece a tu servicio.' }
  }

  const resultado = await actualizarSurgicalStatsExtraConLock(residency.id, (actualExtra) => {
    const actuales = extraerEmergenciaResaltados(actualExtra)
    const yaResaltado = actuales.includes(episodeId)
    const siguientes = yaResaltado
      ? actuales.filter((id) => id !== episodeId)
      : [...actuales, episodeId].slice(-200)
    return {
      patch: { emergenciaResaltados: siguientes },
      meta: { resaltado: !yaResaltado, previos: actuales.length, siguientes: siguientes.length },
    }
  })

  if (!resultado?.meta) {
    return { ok: false, error: 'No se pudo actualizar el resaltado.' }
  }

  await logAudit({
    actorId: ctx.user.id,
    actorRole: String(ctx.user.role),
    action: 'update',
    entity: 'emergency_profile',
    entityId: episodeId,
    patientId: episodio.patientId,
    episodeId,
    newValue: { resaltado: resultado.meta.resaltado },
    reason: resultado.meta.resaltado
      ? 'Resaltó paciente en Listado de Emergencia'
      : 'Quitó resaltado de paciente en Listado de Emergencia',
  })

  revalidatePath('/dashboard')
  return { ok: true, resaltado: resultado.meta.resaltado }
}

// ─── 7. ENTREGA DE GUARDIA Y PASE DE VISITA DE CARDIOLOGÍA ───
export async function guardarCardiologiaGuardia(formData: FormData): Promise<{
  ok: boolean
  error?: string
}> {
  const authRes = await exigirEscrituraDashboard()
  if (!authRes.ok) return { ok: false, error: authRes.error }
  const { ctx } = authRes
  const residency = ctx.residency!

  if (ctx.interfaceMode !== 'CARDIOLOGIA') {
    return { ok: false, error: 'Este parte solo corresponde a la interfaz de Cardiología.' }
  }

  const str = (k: string, def = '') => String(formData.get(k) ?? def).trim()
  const num = (k: string) => Math.max(0, parseInt(String(formData.get(k) ?? '0'), 10) || 0)

  const mode = str('mode', 'manual') === 'auto' ? ('auto' as const) : ('manual' as const)
  const actorNombre = ctx.user.fullName || ctx.user.email
  const actorRole = String(ctx.user.role)
  const nowIso = new Date().toISOString()

  const guardado = await actualizarSurgicalStatsExtraConLock(residency.id, (actualExtra) => {
    const prev = extraerCardiologiaGuardia(actualExtra)
    const payload =
      mode === 'auto'
        ? {
            ...prev,
            mode: 'auto' as const,
            fecha: str('fecha', prev.fecha),
            updatedBy: actorNombre,
            updatedByRole: actorRole,
            updatedAt: nowIso,
          }
        : {
            mode: 'manual' as const,
            fecha: str('fecha', prev.fecha),
            vistos: num('vistos'),
            ingreso: num('ingreso'),
            ekg: num('ekg'),
            interconsulta: num('interconsulta'),
            ambulatorio: num('ambulatorio'),
            glucotest: num('glucotest'),
            traslado: num('traslado'),
            nota: num('nota'),
            egresos: num('egresos'),
            prequirurgica: num('prequirurgica'),
            altaPeticion: num('altaPeticion'),
            defuncion: num('defuncion'),
            descargo: num('descargo'),
            updatedBy: actorNombre,
            updatedByRole: actorRole,
            updatedAt: nowIso,
          }
    return {
      patch: { cardiologiaGuardia: payload },
      meta: { prev, payload },
    }
  })

  if (!guardado?.meta) {
    return { ok: false, error: 'Residencia no encontrada.' }
  }
  const { prev, payload } = guardado.meta

  await logAudit({
    actorId: ctx.user.id,
    actorRole,
    action: 'update',
    entity: 'cardiologia_guardia',
    entityId: residency.id,
    oldValue: prev,
    newValue: payload,
    reason:
      mode === 'auto'
        ? `Restableció conteo automático en Entrega de Guardia de Cardiología${payload.fecha ? ` (${payload.fecha})` : ''}`
        : `Actualizó Entrega de Guardia de Cardiología${payload.fecha ? ` (${payload.fecha})` : ''}`,
  })

  revalidatePath('/dashboard')
  return { ok: true }
}

export async function actualizarPaseCardiologiaDashboard(formData: FormData): Promise<{
  ok: boolean
  error?: string
}> {
  const authRes = await exigirEscrituraDashboard()
  if (!authRes.ok) return { ok: false, error: authRes.error }
  const { ctx } = authRes
  const residency = ctx.residency!

  if (ctx.interfaceMode !== 'CARDIOLOGIA') {
    return { ok: false, error: 'Este pase solo corresponde a la interfaz de Cardiología.' }
  }

  const actorRole = String(ctx.user.role)
  if (!ROLES_CLINICOS.includes(actorRole)) {
    return { ok: false, error: 'Solo personal clínico puede editar el pase de visita.' }
  }

  const episodeId = String(formData.get('episodeId') ?? '').trim()
  if (!episodeId) return { ok: false, error: 'Expediente no especificado.' }

  const episode = await prisma.episode.findFirst({
    where: { id: episodeId, residencyId: residency.id, status: 'active' },
    select: {
      id: true,
      patientId: true,
      room: true,
      bed: true,
      primaryDiagnosis: true,
      secondaryDiagnoses: true,
      currentTreatment: true,
    },
  })
  if (!episode) return { ok: false, error: 'Expediente activo no encontrado en Cardiología.' }

  const str = (k: string) => String(formData.get(k) ?? '').trim()
  const optNum = (k: string, min: number, max: number, entero = true, label = k): number | null => {
    const raw = str(k)
    if (!raw) return null
    const n = Number(raw)
    if (!Number.isFinite(n) || (entero && !Number.isInteger(n)) || n < min || n > max) {
      throw new Error(`${label}: valor fuera de rango (${min} a ${max}).`)
    }
    return n
  }

  let systolic: number | null = null
  let diastolic: number | null = null
  let heartRate: number | null = null
  let respiratoryRate: number | null = null
  let temperature: number | null = null
  let oxygenSat: number | null = null
  let feviVal: number | null = null

  try {
    systolic = optNum('systolic', 40, 300, true, 'TA Sistólica')
    diastolic = optNum('diastolic', 20, 200, true, 'TA Diastólica')
    if ((systolic === null) !== (diastolic === null)) {
      return { ok: false, error: 'Indica presión sistólica y diastólica juntas.' }
    }
    if (systolic !== null && diastolic !== null && diastolic >= systolic) {
      return { ok: false, error: 'La presión diastólica debe ser menor que la sistólica.' }
    }
    heartRate = optNum('heartRate', 20, 300, true, 'FC')
    respiratoryRate = optNum('respiratoryRate', 4, 80, true, 'FR')
    temperature = optNum('temperature', 30, 45, false, 'Temperatura')
    oxygenSat = optNum('oxygenSat', 30, 100, true, 'SAT (%)')
    feviVal = optNum('fevi', 0, 100, false, 'FEVI (%)')
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Datos numéricos inválidos.' }
  }

  const areaRaw = str('areaGrupo')
  const areaGrupo: AreaCardiologia = AREAS_CARDIOLOGIA.includes(areaRaw as AreaCardiologia)
    ? (areaRaw as AreaCardiologia)
    : 'Planta'
  const room = str('room') || episode.room || ''
  const bed = str('bed') || episode.bed || ''
  const primaryDiagnosis = str('primaryDiagnosis') || episode.primaryDiagnosis || null
  const secondaryDiagnoses = str('secondaryDiagnoses') || null
  const currentTreatment = str('currentTreatment') || null
  const consentimiento = str('consentimiento')
  const indicacionesVigilancia = str('indicacionesVigilancia') || 'Vigilar TA, FR, FC, SAT'
  const pendientesDestacados = str('pendientesDestacados')

  const actorNombre = ctx.user.fullName || ctx.user.email
  const now = new Date()
  const nowIso = now.toISOString()

  await prisma.episode.update({
    where: { id: episode.id },
    data: {
      room,
      bed,
      primaryDiagnosis,
      secondaryDiagnoses,
      currentTreatment,
      ...(currentTreatment !== episode.currentTreatment
        ? { treatmentUpdatedBy: ctx.user.email, treatmentUpdatedAt: now }
        : {}),
    },
  })

  if (feviVal !== null) {
    const ultimoFevi = await prisma.gfrRecord.findFirst({
      where: { episodeId: episode.id },
      orderBy: { createdAt: 'desc' },
    })
    if (!ultimoFevi || ultimoFevi.value !== feviVal) {
      const regFevi = await prisma.gfrRecord.create({
        data: {
          episodeId: episode.id,
          value: feviVal,
          recordedBy: ctx.user.email,
        },
      })
      await logAudit({
        actorId: ctx.user.id,
        actorRole,
        action: 'create',
        entity: 'gfr_record',
        entityId: regFevi.id,
        patientId: episode.patientId,
        episodeId: episode.id,
        newValue: { fevi: feviVal, recordedBy: ctx.user.email, actorRole },
        reason: 'Actualización de FEVI (%) desde Pase de Visita de Cardiología',
      })
    }
  }

  const tieneAlgunVital =
    systolic !== null ||
    diastolic !== null ||
    heartRate !== null ||
    respiratoryRate !== null ||
    temperature !== null ||
    oxygenSat !== null

  if (tieneAlgunVital) {
    const ultimoVital = await prisma.vitalSign.findFirst({
      where: { episodeId: episode.id },
      orderBy: { createdAt: 'desc' },
    })
    const cambioVital =
      !ultimoVital ||
      ultimoVital.systolic !== systolic ||
      ultimoVital.diastolic !== diastolic ||
      ultimoVital.heartRate !== heartRate ||
      ultimoVital.respiratoryRate !== respiratoryRate ||
      ultimoVital.temperature !== temperature ||
      ultimoVital.oxygenSat !== oxygenSat

    if (cambioVital) {
      const regVital = await prisma.vitalSign.create({
        data: {
          episodeId: episode.id,
          systolic,
          diastolic,
          heartRate,
          respiratoryRate,
          temperature,
          oxygenSat,
          recordedBy: ctx.user.email,
        },
      })
      await logAudit({
        actorId: ctx.user.id,
        actorRole,
        action: 'create',
        entity: 'vital_sign',
        entityId: regVital.id,
        patientId: episode.patientId,
        episodeId: episode.id,
        newValue: {
          systolic,
          diastolic,
          heartRate,
          respiratoryRate,
          temperature,
          oxygenSat,
          recordedBy: ctx.user.email,
        },
        reason: 'Registro de signos vitales desde Pase de Visita de Cardiología',
      })
    }
  }

  const nextMeta = {
    areaGrupo,
    consentimiento,
    indicacionesVigilancia,
    pendientesDestacados,
    updatedBy: ctx.user.email,
    updatedByName: actorNombre,
    updatedByRole: actorRole,
    updatedAt: nowIso,
  }

  const guardado = await actualizarSurgicalStatsExtraConLock(residency.id, (actualExtra) => {
    const prevMap = extraerCardiologiaPaseMap(actualExtra)
    const prevMeta = prevMap[episode.id] ?? null
    return {
      patch: {
        cardiologiaPase: {
          ...prevMap,
          [episode.id]: nextMeta,
        },
      },
      meta: { prevMeta },
    }
  })

  const prevMeta = guardado?.meta?.prevMeta ?? null

  await logAudit({
    actorId: ctx.user.id,
    actorRole,
    action: 'update',
    entity: 'cardiologia_pase',
    entityId: episode.id,
    patientId: episode.patientId,
    episodeId: episode.id,
    oldValue: {
      room: episode.room,
      bed: episode.bed,
      primaryDiagnosis: episode.primaryDiagnosis,
      secondaryDiagnoses: episode.secondaryDiagnoses,
      currentTreatment: episode.currentTreatment,
      ...(prevMeta ?? {}),
    },
    newValue: {
      room,
      bed,
      primaryDiagnosis,
      secondaryDiagnoses,
      currentTreatment,
      fevi: feviVal,
      ...nextMeta,
    },
    reason: 'Actualización en Pase de Visita de Cardiología',
  })

  revalidatePath('/dashboard')
  revalidatePath(`/dashboard/paciente/${episode.id}`)
  return { ok: true }
}


