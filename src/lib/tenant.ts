import { cookies } from 'next/headers'
import { obtenerSesionSegura } from '@/auth'
import { prisma } from '@/lib/prisma'
import { asegurarEnumPsiquiatria, esResidenciaPsiquiatria } from '@/lib/psiquiatria-bootstrap'
import {
  MODELO_DEMO_COOKIE_NAME,
  asegurarModeloPresentacionDemo,
  esResidenciaModeloDemo,
  esUsuarioModeloDemo,
  verificarResidenciaModeloCookie,
} from '@/lib/modelo-demo-bootstrap'
import { esModoPersonalUnico } from '@/lib/especialidad-clinica'
import type { BillingMode, InterfaceMode, PlanStatus, Prisma, Residency, User } from '@/generated/prisma'

const DIAS_GRACIA = 5

const REGEX_CANCEL_USER_TAG = /\s*\[\[CANCEL_AT_PERIOD_END:([^\]]+)\]\]\s*/g

function fmtFechaCortaDo(d: Date): string {
  return d.toLocaleDateString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

export type InfoCancelacion = {
  cancelAtPeriodEnd: boolean
  cancelledAt: string | null
  cancelledBy: string | null
}

export function extraerCancelacionResidencia(surgicalStatsExtra: unknown): InfoCancelacion {
  if (!surgicalStatsExtra || typeof surgicalStatsExtra !== 'object' || Array.isArray(surgicalStatsExtra)) {
    return { cancelAtPeriodEnd: false, cancelledAt: null, cancelledBy: null }
  }
  const obj = surgicalStatsExtra as Record<string, unknown>
  return {
    cancelAtPeriodEnd: obj.cancelAtPeriodEnd === true,
    cancelledAt: typeof obj.cancelledAt === 'string' ? obj.cancelledAt : null,
    cancelledBy: typeof obj.cancelledBy === 'string' ? obj.cancelledBy : null,
  }
}

export function limpiarCancelacionResidenciaExtra(actual: unknown): Record<string, unknown> {
  return fusionarSurgicalStatsExtra(actual, {
    cancelAtPeriodEnd: false,
    cancelledAt: null,
    cancelledBy: null,
  })
}

export function extraerCancelacionUsuario(lastPaymentNote?: string | null): InfoCancelacion {
  if (!lastPaymentNote) {
    return { cancelAtPeriodEnd: false, cancelledAt: null, cancelledBy: null }
  }
  const match = /\[\[CANCEL_AT_PERIOD_END:([^\]]+)\]\]/.exec(lastPaymentNote)
  if (!match) {
    return { cancelAtPeriodEnd: false, cancelledAt: null, cancelledBy: null }
  }
  return {
    cancelAtPeriodEnd: true,
    cancelledAt: match[1] || null,
    cancelledBy: null,
  }
}

export function limpiarCancelacionEnNota(lastPaymentNote?: string | null): string {
  if (!lastPaymentNote) return ''
  return lastPaymentNote.replace(REGEX_CANCEL_USER_TAG, ' ').replace(/\s{2,}/g, ' ').trim()
}

export function marcarCancelacionEnNota(
  lastPaymentNote: string | null | undefined,
  isoDate = new Date().toISOString()
): string {
  const base = limpiarCancelacionEnNota(lastPaymentNote)
  const tag = `[[CANCEL_AT_PERIOD_END:${isoDate}]]`
  return base ? `${base} ${tag}` : tag
}

export type EstadoSuscripcion = {
  modoCobro: BillingMode
  estadoEfectivo: PlanStatus
  bloqueada: boolean
  enGracia: boolean
  porVencer: boolean
  diasRestantes: number | null
  diasGraciaRestantes: number | null
  mensajeAviso: string | null
  canceladaAlFinPeriodo?: boolean
}

export type ContextoResidencia = {
  user: User
  residency: Residency | null
  suscripcion: EstadoSuscripcion | null
  esSuperAdmin: boolean
  interfaceMode: InterfaceMode
  esModeloDemo?: boolean
  modeloCookieSeleccionada?: boolean
  adminSoloGestion?: boolean
}

export function evaluarPlanEstado({
  isActive,
  planStatus,
  subscriptionEndsAt,
  modoCobro,
  canceladaAlFinPeriodo = false,
}: {
  isActive: boolean
  planStatus: PlanStatus
  subscriptionEndsAt: Date | null
  modoCobro: BillingMode
  canceladaAlFinPeriodo?: boolean
}): EstadoSuscripcion {
  const esIndividual = modoCobro === 'INDIVIDUAL'

  if (!isActive || planStatus === 'SUSPENDED') {
    return {
      modoCobro,
      estadoEfectivo: 'SUSPENDED',
      bloqueada: true,
      enGracia: false,
      porVencer: false,
      diasRestantes: 0,
      diasGraciaRestantes: 0,
      canceladaAlFinPeriodo,
      mensajeAviso: esIndividual
        ? 'Tu suscripción individual está suspendida. Solo tienes acceso de lectura hasta renovar tu plan en "Mi Suscripción".'
        : 'La suscripción mensual de esta residencia está suspendida. Solo se permite lectura de expedientes hasta renovar el plan.',
    }
  }

  if (!subscriptionEndsAt) {
    return {
      modoCobro,
      estadoEfectivo: planStatus,
      bloqueada: false,
      enGracia: planStatus === 'PAST_DUE',
      porVencer: false,
      diasRestantes: null,
      diasGraciaRestantes: null,
      canceladaAlFinPeriodo,
      mensajeAviso:
        planStatus === 'PAST_DUE'
          ? esIndividual
            ? 'Tu suscripción individual tiene un pago pendiente de activación.'
            : 'Pago mensual pendiente de confirmación.'
          : canceladaAlFinPeriodo
            ? 'Cancelación programada por el titular.'
            : null,
    }
  }

  const ahora = new Date()
  const vence = new Date(subscriptionEndsAt)
  const msPorDia = 1000 * 60 * 60 * 24

  if (ahora <= vence) {
    const diasRestantes = Math.max(1, Math.ceil((vence.getTime() - ahora.getTime()) / msPorDia))
    const porVencer = diasRestantes <= 5
    const esPrueba = planStatus === 'TRIAL'
    return {
      modoCobro,
      estadoEfectivo: esPrueba ? 'TRIAL' : 'ACTIVE',
      bloqueada: false,
      enGracia: false,
      porVencer: porVencer || canceladaAlFinPeriodo,
      diasRestantes,
      diasGraciaRestantes: null,
      canceladaAlFinPeriodo,
      mensajeAviso: canceladaAlFinPeriodo
        ? `Cancelación programada · Tendrás acceso completo hasta el ${fmtFechaCortaDo(vence)}. Luego tu cuenta pasará a solo lectura hasta renovar.`
        : porVencer
          ? esPrueba
            ? `Te quedan ${diasRestantes} día${diasRestantes === 1 ? '' : 's'} de prueba gratis. Suscríbete para seguir trabajando sin interrupciones.`
            : esIndividual
              ? `Tu suscripción individual vence en ${diasRestantes} día${diasRestantes === 1 ? '' : 's'}.`
              : `El plan mensual de esta residencia vence en ${diasRestantes} día${diasRestantes === 1 ? '' : 's'}.`
          : null,
    }
  }

  // El período de prueba (TRIAL) y las membresías canceladas voluntariamente pasan directo a solo lectura al vencer
  if (planStatus === 'TRIAL') {
    return {
      modoCobro,
      estadoEfectivo: 'SUSPENDED',
      bloqueada: true,
      enGracia: false,
      porVencer: false,
      diasRestantes: 0,
      diasGraciaRestantes: 0,
      canceladaAlFinPeriodo,
      mensajeAviso:
        'Tu período de prueba gratis de 15 días ha finalizado. Pasaste a modo solo lectura hasta suscribirte en "Mi Suscripción".',
    }
  }

  if (canceladaAlFinPeriodo) {
    return {
      modoCobro,
      estadoEfectivo: 'SUSPENDED',
      bloqueada: true,
      enGracia: false,
      porVencer: false,
      diasRestantes: 0,
      diasGraciaRestantes: 0,
      canceladaAlFinPeriodo: true,
      mensajeAviso:
        'Tu membresía cancelada llegó al final del período pagado. Pasaste a modo solo lectura hasta renovar tu plan.',
    }
  }

  const diasVencida = Math.floor((ahora.getTime() - vence.getTime()) / msPorDia)
  if (diasVencida <= DIAS_GRACIA) {
    const diasGraciaRestantes = Math.max(0, DIAS_GRACIA - diasVencida)
    return {
      modoCobro,
      estadoEfectivo: 'PAST_DUE',
      bloqueada: false,
      enGracia: true,
      porVencer: true,
      diasRestantes: 0,
      diasGraciaRestantes,
      canceladaAlFinPeriodo: false,
      mensajeAviso: esIndividual
        ? `Tu suscripción individual venció. Tienes ${diasGraciaRestantes} día(s) de gracia antes de pasar a solo lectura.`
        : `Suscripción vencida. Tienes ${diasGraciaRestantes} día(s) de gracia antes del paso a solo lectura.`,
    }
  }

  return {
    modoCobro,
    estadoEfectivo: 'SUSPENDED',
    bloqueada: true,
    enGracia: false,
    porVencer: false,
    diasRestantes: 0,
    diasGraciaRestantes: 0,
    canceladaAlFinPeriodo: false,
    mensajeAviso: esIndividual
      ? 'Tu período de gracia individual expiró. Pasaste a modo solo lectura hasta renovar tu suscripción.'
      : 'El período de gracia mensual expiró. La residencia pasó a modo solo lectura hasta registrar el pago.',
  }
}

export function evaluarSuscripcion(
  residency: Residency,
  user?: Pick<User, 'isActive' | 'planStatus' | 'subscriptionEndsAt' | 'lastPaymentNote'> | null
): EstadoSuscripcion {
  const cancelRes = extraerCancelacionResidencia(residency.surgicalStatsExtra)
  const estadoResidencia = evaluarPlanEstado({
    isActive: residency.isActive,
    planStatus: residency.planStatus,
    subscriptionEndsAt: residency.subscriptionEndsAt,
    modoCobro: 'RESIDENCY',
    canceladaAlFinPeriodo: cancelRes.cancelAtPeriodEnd,
  })

  if (residency.billingMode === 'INDIVIDUAL' && user) {
    // Si la residencia completa está suspendida administrativamente, prevalece el bloqueo global
    if (!residency.isActive || residency.planStatus === 'SUSPENDED') {
      return {
        ...estadoResidencia,
        modoCobro: 'INDIVIDUAL',
      }
    }

    const cancelUser = extraerCancelacionUsuario(user.lastPaymentNote)
    return evaluarPlanEstado({
      isActive: user.isActive,
      planStatus: user.planStatus,
      subscriptionEndsAt: user.subscriptionEndsAt,
      modoCobro: 'INDIVIDUAL',
      canceladaAlFinPeriodo: cancelUser.cancelAtPeriodEnd,
    })
  }

  return estadoResidencia
}

export function obtenerTarifaIndividualUsuario(
  residency: Pick<Residency, 'individualPriceUsd'>,
  user: Pick<User, 'individualPriceUsd'>
): number {
  return user.individualPriceUsd ?? residency.individualPriceUsd
}

export type GroupPricingConfig = {
  enabled: boolean
  basePriceUsd: number | null
  includedUsers: number
  pricePerUserUsd: number
}

export type TarifaGrupalCalculada = {
  totalUsd: number
  esDinamico: boolean
  activeUsersCount: number
  basePriceUsd: number
  includedUsers: number
  pricePerUserUsd: number
  usuariosAdicionales: number
  detalle: string
}

export function extraerConfigPrecioGrupal(surgicalStatsExtra: unknown): GroupPricingConfig {
  if (!surgicalStatsExtra || typeof surgicalStatsExtra !== 'object' || Array.isArray(surgicalStatsExtra)) {
    return { enabled: false, basePriceUsd: null, includedUsers: 0, pricePerUserUsd: 0 }
  }
  const raw = (surgicalStatsExtra as Record<string, unknown>).groupPricing
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { enabled: false, basePriceUsd: null, includedUsers: 0, pricePerUserUsd: 0 }
  }
  const gp = raw as Record<string, unknown>
  const enabled = gp.enabled === true
  const baseParsed =
    gp.basePriceUsd !== null && gp.basePriceUsd !== undefined && gp.basePriceUsd !== ''
      ? Number(gp.basePriceUsd)
      : null
  const basePriceUsd =
    baseParsed !== null && Number.isFinite(baseParsed) && baseParsed >= 0
      ? Math.round(baseParsed * 100) / 100
      : null
  const includedParsed = Number(gp.includedUsers ?? 0)
  const includedUsers =
    Number.isFinite(includedParsed) && includedParsed >= 0 ? Math.floor(includedParsed) : 0
  const perUserParsed = Number(gp.pricePerUserUsd ?? 0)
  const pricePerUserUsd =
    Number.isFinite(perUserParsed) && perUserParsed >= 0
      ? Math.round(perUserParsed * 100) / 100
      : 0

  return { enabled, basePriceUsd, includedUsers, pricePerUserUsd }
}

export function fusionarSurgicalStatsExtra(
  actual: unknown,
  patch: Record<string, unknown>
): Record<string, unknown> {
  const base =
    actual && typeof actual === 'object' && !Array.isArray(actual)
      ? { ...(actual as Record<string, unknown>) }
      : {}
  return { ...base, ...patch }
}

export async function actualizarSurgicalStatsExtraConLock<T = undefined>(
  residencyId: string,
  buildPatch: (
    actualExtra: unknown,
    residency: { monthlyPriceUsd: number; surgicalStatsExtra: Prisma.JsonValue }
  ) => {
    patch: Record<string, unknown>
    extraUpdate?: Prisma.ResidencyUpdateInput
    meta?: T
  }
): Promise<{ monthlyPriceUsd: number; surgicalStatsExtra: Prisma.JsonValue; meta: T | undefined } | null> {
  return prisma.$transaction(async (tx) => {
    if (typeof (tx as { $executeRawUnsafe?: unknown }).$executeRawUnsafe === 'function') {
      await tx.$executeRawUnsafe(
        'SELECT pg_advisory_xact_lock(hashtext($1))',
        `residency-extra:${residencyId}`
      )
    }

    const actual = await tx.residency.findUnique({
      where: { id: residencyId },
      select: { monthlyPriceUsd: true, surgicalStatsExtra: true },
    })
    if (!actual) return null

    const { patch, extraUpdate, meta } = buildPatch(actual.surgicalStatsExtra, actual)
    const nuevoExtra = fusionarSurgicalStatsExtra(actual.surgicalStatsExtra, patch)

    const updated = await tx.residency.update({
      where: { id: residencyId },
      data: {
        ...(extraUpdate ?? {}),
        surgicalStatsExtra: nuevoExtra as Prisma.InputJsonValue,
      },
      select: { monthlyPriceUsd: true, surgicalStatsExtra: true },
    })

    return { ...updated, meta }
  })
}

export function calcularTarifaGrupalResidencia(
  residency: Pick<Residency, 'monthlyPriceUsd' | 'surgicalStatsExtra'>,
  activeUsersCount: number
): TarifaGrupalCalculada {
  const cfg = extraerConfigPrecioGrupal(residency.surgicalStatsExtra)
  const baseFallback = Math.max(0, Number(residency.monthlyPriceUsd ?? 0))
  const usuariosActivos = Math.max(0, Math.floor(activeUsersCount))

  if (!cfg.enabled) {
    return {
      totalUsd: Math.round(baseFallback * 100) / 100,
      esDinamico: false,
      activeUsersCount: usuariosActivos,
      basePriceUsd: baseFallback,
      includedUsers: 0,
      pricePerUserUsd: 0,
      usuariosAdicionales: 0,
      detalle: 'Tarifa grupal fija mensual',
    }
  }

  const basePriceUsd = cfg.basePriceUsd !== null ? cfg.basePriceUsd : baseFallback
  const usuariosAdicionales = Math.max(0, usuariosActivos - cfg.includedUsers)
  const totalUsd =
    Math.round((basePriceUsd + usuariosAdicionales * cfg.pricePerUserUsd) * 100) / 100

  let detalle = ''
  if (cfg.includedUsers > 0) {
    detalle =
      usuariosAdicionales > 0
        ? `Base $${basePriceUsd.toFixed(2)} (hasta ${cfg.includedUsers} u.) + ${usuariosAdicionales} adicional(es) × $${cfg.pricePerUserUsd.toFixed(2)}`
        : `Base $${basePriceUsd.toFixed(2)} (incluye hasta ${cfg.includedUsers} usuarios · +$${cfg.pricePerUserUsd.toFixed(2)}/extra)`
  } else {
    detalle =
      basePriceUsd > 0
        ? `Base $${basePriceUsd.toFixed(2)} + ${usuariosActivos} usuario(s) × $${cfg.pricePerUserUsd.toFixed(2)}`
        : `${usuariosActivos} usuario(s) activo(s) × $${cfg.pricePerUserUsd.toFixed(2)}/u`
  }

  return {
    totalUsd,
    esDinamico: true,
    activeUsersCount: usuariosActivos,
    basePriceUsd,
    includedUsers: cfg.includedUsers,
    pricePerUserUsd: cfg.pricePerUserUsd,
    usuariosAdicionales,
    detalle,
  }
}

export async function contarUsuariosActivosResidencia(residencyId: string): Promise<number> {
  return prisma.user.count({
    where: {
      residencyId,
      isActive: true,
      role: { not: 'SUPERADMIN' },
    },
  })
}

export async function asegurarResidenciaPrincipal(): Promise<Residency> {
  let principal = await prisma.residency.findFirst({
    where: {
      OR: [{ slug: 'residencia-principal' }, { interfaceMode: 'HOSPITALIZACION' }],
    },
    orderBy: { createdAt: 'asc' },
  })

  if (!principal) {
    principal = await prisma.residency.create({
      data: {
        name: 'Residencia Principal (Hospital)',
        slug: 'residencia-principal',
        specialty: 'Nefrología / Medicina Hospitalaria',
        interfaceMode: 'HOSPITALIZACION',
        planName: 'Plan Residencia Mensual',
        billingMode: 'RESIDENCY',
        monthlyPriceUsd: 49,
        individualPriceUsd: 15,
        maxActiveUsers: 50,
        planStatus: 'ACTIVE',
        isActive: true,
      },
    })
  }

  await Promise.all([
    prisma.user.updateMany({
      where: { residencyId: null, role: { not: 'SUPERADMIN' } },
      data: { residencyId: principal.id },
    }),
    prisma.patient.updateMany({
      where: { residencyId: null },
      data: { residencyId: principal.id },
    }),
    prisma.episode.updateMany({
      where: { residencyId: null },
      data: { residencyId: principal.id },
    }),
  ])

  return principal
}

export async function obtenerContextoResidencia(): Promise<ContextoResidencia | null> {
  const session = await obtenerSesionSegura()
  if (!session?.user?.id) return null

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { residency: true },
  })

  if (!user || !user.isActive) return null

  const normalizarModoResidencia = async (res: Residency): Promise<Residency> => {
    if (res.interfaceMode === 'CONSULTAS' && esResidenciaPsiquiatria(res)) {
      await asegurarEnumPsiquiatria()
      await prisma.residency
        .update({
          where: { id: res.id },
          data: { interfaceMode: 'PSIQUIATRIA' },
        })
        .catch(() => null)
      return { ...res, interfaceMode: 'PSIQUIATRIA' }
    }
    return res
  }

  if (user.role === 'SUPERADMIN') {
    const residency = user.residency ? await normalizarModoResidencia(user.residency) : null
    return {
      user,
      residency,
      suscripcion: residency ? evaluarSuscripcion(residency, user) : null,
      esSuperAdmin: true,
      interfaceMode: residency?.interfaceMode ?? 'HOSPITALIZACION',
    }
  }

  const esModelo = esUsuarioModeloDemo(
    user.email,
    user.residency?.slug,
    user.residency?.surgicalStatsExtra
  )
  let residency = user.residency
  let modeloCookieSeleccionada = false

  if (esModelo) {
    let cookieRaw: string | undefined
    try {
      const cookieStore = await cookies()
      cookieRaw = cookieStore.get(MODELO_DEMO_COOKIE_NAME)?.value
    } catch {
      cookieRaw = undefined
    }

    const cookieResidencyId = verificarResidenciaModeloCookie(cookieRaw)
    if (cookieResidencyId) {
      const targetResidency = await prisma.residency
        .findUnique({ where: { id: cookieResidencyId } })
        .catch(() => null)
      if (
        targetResidency &&
        targetResidency.isActive &&
        esResidenciaModeloDemo(targetResidency.slug, targetResidency.surgicalStatsExtra)
      ) {
        residency = targetResidency
        modeloCookieSeleccionada = true
      }
    }

    if (!residency || !esResidenciaModeloDemo(residency.slug, residency.surgicalStatsExtra)) {
      await asegurarModeloPresentacionDemo()
      const defaultModelo =
        (await prisma.residency
          .findUnique({ where: { slug: 'modelo-demo-nefrologia' } })
          .catch(() => null)) ??
        (await prisma.residency
          .findFirst({
            where: { isActive: true, slug: { startsWith: 'modelo-demo-' } },
            orderBy: { createdAt: 'asc' },
          })
          .catch(() => null))
      if (defaultModelo) {
        residency = defaultModelo
      }
    }
  }

  if (!residency) {
    residency = await asegurarResidenciaPrincipal()
    await prisma.user.update({
      where: { id: user.id },
      data: { residencyId: residency.id },
    })
  } else {
    residency = await normalizarModoResidencia(residency)
  }

  let adminSoloGestion = false
  if (user.role === 'ADMIN' && !esModelo && !esModoPersonalUnico(residency)) {
    const usuariosActivos = await contarUsuariosActivosResidencia(residency.id)
    adminSoloGestion = usuariosActivos > 2
  }

  return {
    user,
    residency,
    suscripcion: evaluarSuscripcion(residency, user),
    esSuperAdmin: false,
    interfaceMode: residency.interfaceMode,
    esModeloDemo: esModelo,
    modeloCookieSeleccionada,
    adminSoloGestion,
  }
}

export async function verificarEscrituraResidencia(
  residencyId: string | null | undefined,
  userId?: string | null
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!residencyId) return { ok: true }
  const residency = await prisma.residency.findUnique({
    where: { id: residencyId },
  })
  if (!residency) return { ok: false, error: 'Residencia no encontrada.' }

  if (residency.billingMode === 'INDIVIDUAL') {
    if (!residency.isActive || residency.planStatus === 'SUSPENDED') {
      return {
        ok: false,
        error:
          'Esta residencia está suspendida temporalmente por administración de plataforma.',
      }
    }

    let targetUserId = userId ?? null
    if (!targetUserId) {
      const session = await obtenerSesionSegura()
      targetUserId = session?.user?.id ?? null
    }
    if (!targetUserId) {
      return { ok: false, error: 'Sesión inválida para validar suscripción individual.' }
    }

    const user = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { isActive: true, planStatus: true, subscriptionEndsAt: true, role: true },
    })
    if (!user || !user.isActive) {
      return { ok: false, error: 'Tu usuario se encuentra inactivo.' }
    }
    if (user.role === 'SUPERADMIN') return { ok: true }

    const estadoUsuario = evaluarPlanEstado({
      isActive: user.isActive,
      planStatus: user.planStatus,
      subscriptionEndsAt: user.subscriptionEndsAt,
      modoCobro: 'INDIVIDUAL',
    })
    if (estadoUsuario.bloqueada) {
      return {
        ok: false,
        error:
          'Tu suscripción individual está vencida o suspendida. Renuévala en "Mi Suscripción" para continuar registrando.',
      }
    }
    return { ok: true }
  }

  const estado = evaluarPlanEstado({
    isActive: residency.isActive,
    planStatus: residency.planStatus,
    subscriptionEndsAt: residency.subscriptionEndsAt,
    modoCobro: 'RESIDENCY',
  })
  if (estado.bloqueada) {
    return {
      ok: false,
      error:
        'La suscripción mensual de esta residencia está vencida o suspendida. Renueva el plan en "Suscripción" para continuar registrando.',
    }
  }
  return { ok: true }
}
