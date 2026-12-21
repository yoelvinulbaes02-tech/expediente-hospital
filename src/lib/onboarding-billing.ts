import type { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import {
  calcularTarifaGrupalResidencia,
  contarUsuariosActivosResidencia,
  fusionarSurgicalStatsExtra,
  obtenerTarifaIndividualUsuario,
} from '@/lib/tenant'
import { esModoPersonalUnico, obtenerTarifaPlanUnico } from '@/lib/especialidad-clinica'
import type { Residency, User } from '@/generated/prisma'

export const ONBOARDING_REGISTRATION_FEE_USD = 1
export const ONBOARDING_TRIAL_DAYS = 15

export type OnboardingPeriodMonths = 1 | 3 | 6 | 12

export const ONBOARDING_PLAN_OPTIONS: ReadonlyArray<{
  months: OnboardingPeriodMonths
  label: string
  descripcion: string
}> = [
  { months: 1, label: '1 mes', descripcion: 'Renovación mensual automática' },
  { months: 3, label: '3 meses', descripcion: 'Renovación trimestral automática' },
  { months: 6, label: '6 meses', descripcion: 'Renovación semestral automática' },
  { months: 12, label: '1 año', descripcion: 'Renovación anual automática' },
]

export type OnboardingBillingConfig = {
  required: boolean
  registrationFeeUsd: number
  trialDays: number
  completed: boolean
  completedAt: string | null
  selectedMonths: OnboardingPeriodMonths | null
  subscriptionId: string | null
  completedBy: string | null
}

const DEFAULT_CONFIG: OnboardingBillingConfig = {
  required: false,
  registrationFeeUsd: ONBOARDING_REGISTRATION_FEE_USD,
  trialDays: ONBOARDING_TRIAL_DAYS,
  completed: false,
  completedAt: null,
  selectedMonths: null,
  subscriptionId: null,
  completedBy: null,
}

export function esPeriodoOnboardingValido(raw: unknown): raw is OnboardingPeriodMonths {
  return raw === 1 || raw === 3 || raw === 6 || raw === 12
}

export function etiquetaPeriodoOnboarding(months: OnboardingPeriodMonths | number): string {
  if (months === 12) return '1 año'
  if (months === 1) return '1 mes'
  return `${months} meses`
}

function normalizarConfig(raw: unknown): OnboardingBillingConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_CONFIG }
  }
  const obj = raw as Record<string, unknown>
  const feeRaw = Number(obj.registrationFeeUsd)
  const trialRaw = Number(obj.trialDays)
  const monthsRaw = Number(obj.selectedMonths)

  return {
    required: obj.required === true,
    registrationFeeUsd:
      Number.isFinite(feeRaw) && feeRaw > 0 ? Math.round(feeRaw * 100) / 100 : ONBOARDING_REGISTRATION_FEE_USD,
    trialDays:
      Number.isFinite(trialRaw) && trialRaw >= 1 ? Math.round(trialRaw) : ONBOARDING_TRIAL_DAYS,
    completed: obj.completed === true,
    completedAt: typeof obj.completedAt === 'string' ? obj.completedAt : null,
    selectedMonths: esPeriodoOnboardingValido(monthsRaw) ? monthsRaw : null,
    subscriptionId: typeof obj.subscriptionId === 'string' ? obj.subscriptionId : null,
    completedBy: typeof obj.completedBy === 'string' ? obj.completedBy : null,
  }
}

export function claveOnboardingUsuario(userId: string): string {
  return `user-onboarding-billing:${userId}`
}

export function extraerOnboardingBillingResidencia(
  surgicalStatsExtra: unknown
): OnboardingBillingConfig {
  if (!surgicalStatsExtra || typeof surgicalStatsExtra !== 'object' || Array.isArray(surgicalStatsExtra)) {
    return { ...DEFAULT_CONFIG }
  }
  const obj = surgicalStatsExtra as Record<string, unknown>
  return normalizarConfig(obj.onboardingBilling)
}

export function fusionarOnboardingBillingResidenciaExtra(
  surgicalStatsExtra: unknown,
  patch: Partial<OnboardingBillingConfig>
): Record<string, unknown> {
  const actual = extraerOnboardingBillingResidencia(surgicalStatsExtra)
  const siguiente: OnboardingBillingConfig = {
    ...actual,
    ...patch,
    registrationFeeUsd:
      patch.registrationFeeUsd && patch.registrationFeeUsd > 0
        ? Math.round(patch.registrationFeeUsd * 100) / 100
        : actual.registrationFeeUsd || ONBOARDING_REGISTRATION_FEE_USD,
    trialDays:
      patch.trialDays && patch.trialDays >= 1
        ? Math.round(patch.trialDays)
        : actual.trialDays || ONBOARDING_TRIAL_DAYS,
  }
  return fusionarSurgicalStatsExtra(surgicalStatsExtra, {
    onboardingBilling: siguiente,
  })
}

export async function obtenerOnboardingBillingUsuario(
  userId: string
): Promise<OnboardingBillingConfig> {
  const row = await prisma.platformConfig.findUnique({
    where: { key: claveOnboardingUsuario(userId) },
    select: { value: true },
  })
  if (!row?.value) return { ...DEFAULT_CONFIG }
  if (typeof row.value === 'string') {
    try {
      return normalizarConfig(JSON.parse(row.value))
    } catch {
      return { ...DEFAULT_CONFIG }
    }
  }
  return normalizarConfig(row.value)
}

export async function obtenerMapaOnboardingBillingUsuarios(
  userIds: string[]
): Promise<Map<string, OnboardingBillingConfig>> {
  const map = new Map<string, OnboardingBillingConfig>()
  if (userIds.length === 0) return map
  const keys = userIds.map((id) => claveOnboardingUsuario(id))
  const rows = await prisma.platformConfig.findMany({
    where: { key: { in: keys } },
    select: { key: true, value: true },
  })
  for (const row of rows) {
    const userId = row.key.replace(/^user-onboarding-billing:/, '')
    if (typeof row.value === 'string') {
      try {
        map.set(userId, normalizarConfig(JSON.parse(row.value)))
      } catch {
        map.set(userId, { ...DEFAULT_CONFIG })
      }
    } else {
      map.set(userId, normalizarConfig(row.value))
    }
  }
  return map
}

export async function guardarOnboardingBillingUsuario(
  userId: string,
  config: OnboardingBillingConfig
): Promise<void> {
  await prisma.platformConfig.upsert({
    where: { key: claveOnboardingUsuario(userId) },
    create: {
      key: claveOnboardingUsuario(userId),
      value: config,
    },
    update: {
      value: config,
    },
  })
}

export type EvaluacionOnboardingBilling = {
  pendiente: boolean
  origen: 'NONE' | 'USER' | 'RESIDENCY'
  scope: 'INDIVIDUAL' | 'RESIDENCY'
  esPlanUnico: boolean
  monthlyPriceUsd: number
  config: OnboardingBillingConfig
}

export async function evaluarOnboardingBillingPendiente({
  residency,
  user,
  esSuperAdmin,
  esModeloDemo,
}: {
  residency: Residency | null
  user: User
  esSuperAdmin: boolean
  esModeloDemo?: boolean
}): Promise<EvaluacionOnboardingBilling> {
  if (esSuperAdmin || esModeloDemo || !residency) {
    return {
      pendiente: false,
      origen: 'NONE',
      scope: 'RESIDENCY',
      esPlanUnico: false,
      monthlyPriceUsd: 0,
      config: { ...DEFAULT_CONFIG },
    }
  }

  const esPlanUnico = esModoPersonalUnico(residency)
  const esIndividual = residency.billingMode === 'INDIVIDUAL' && !esPlanUnico
  const userConfig = await obtenerOnboardingBillingUsuario(user.id)

  if (userConfig.required && !userConfig.completed) {
    const scope: 'INDIVIDUAL' | 'RESIDENCY' = esPlanUnico ? 'RESIDENCY' : 'INDIVIDUAL'
    const monthlyPriceUsd = esPlanUnico
      ? obtenerTarifaPlanUnico(residency)
      : obtenerTarifaIndividualUsuario(residency, user)
    return {
      pendiente: true,
      origen: 'USER',
      scope,
      esPlanUnico,
      monthlyPriceUsd,
      config: userConfig,
    }
  }

  const resConfig = extraerOnboardingBillingResidencia(residency.surgicalStatsExtra)
  if (resConfig.required && !resConfig.completed) {
    const aplicaAUsuario = esPlanUnico || esIndividual || user.role === 'ADMIN'
    if (aplicaAUsuario) {
      const scope: 'INDIVIDUAL' | 'RESIDENCY' = esIndividual ? 'INDIVIDUAL' : 'RESIDENCY'
      const monthlyPriceUsd = esPlanUnico
        ? obtenerTarifaPlanUnico(residency)
        : esIndividual
          ? obtenerTarifaIndividualUsuario(residency, user)
          : calcularTarifaGrupalResidencia(
              residency,
              await contarUsuariosActivosResidencia(residency.id)
            ).totalUsd
      return {
        pendiente: true,
        origen: 'RESIDENCY',
        scope,
        esPlanUnico,
        monthlyPriceUsd,
        config: resConfig,
      }
    }
  }

  return {
    pendiente: false,
    origen: 'NONE',
    scope: esIndividual ? 'INDIVIDUAL' : 'RESIDENCY',
    esPlanUnico,
    monthlyPriceUsd: 0,
    config: resConfig.required ? resConfig : userConfig,
  }
}

export function validarOrigenMismoHost(req: NextRequest): boolean {
  const origin = req.headers.get('origin')
  if (!origin) return true
  try {
    const originHost = new URL(origin).host.toLowerCase()
    const hostHeader = (
      req.headers.get('x-forwarded-host') ||
      req.headers.get('host') ||
      req.nextUrl.host
    )
      .split(',')[0]
      .trim()
      .toLowerCase()
    if (!hostHeader) return true
    return originHost === hostHeader
  } catch {
    return false
  }
}
