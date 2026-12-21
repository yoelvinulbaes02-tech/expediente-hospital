'use server'

import { randomInt } from 'crypto'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { logAudit } from '@/lib/audit'
import {
  actualizarSurgicalStatsExtraConLock,
  calcularTarifaGrupalResidencia,
  contarUsuariosActivosResidencia,
  fusionarSurgicalStatsExtra,
  limpiarCancelacionResidenciaExtra,
  obtenerContextoResidencia,
} from '@/lib/tenant'
import { revalidatePath } from 'next/cache'
import {
  ONBOARDING_REGISTRATION_FEE_USD,
  ONBOARDING_TRIAL_DAYS,
  extraerOnboardingBillingResidencia,
  fusionarOnboardingBillingResidenciaExtra,
  guardarOnboardingBillingUsuario,
  obtenerOnboardingBillingUsuario,
} from '@/lib/onboarding-billing'
import { redirect, unstable_rethrow } from 'next/navigation'
import type { BillingMode, InterfaceMode, PlanStatus, Prisma } from '@/generated/prisma'
import { asegurarEnumHemodialisis } from '@/lib/hemodialisis-bootstrap'
import { asegurarEnumCardiologia } from '@/lib/cardiologia-bootstrap'
import { asegurarEnumPsiquiatria } from '@/lib/psiquiatria-bootstrap'
import {
  type PlanModalidad,
  billingModeBaseDesdePlanModalidad,
  etiquetaPlanModalidad,
  extraerPlanModalidad,
  parsearSelectorInterfaz,
} from '@/lib/especialidad-clinica'
import {
  MODELO_DEMO_EMAIL,
  MODELO_DEMO_SLUG_PREFIX,
  PROTECTED_RESIDENCY_SLUGS,
  PROTECTED_SOURCE_EMAILS,
  asegurarModeloPresentacionDemo,
  esResidenciaModeloDemo,
  extraerMetaModeloDemo,
  listarResidenciasModeloDemo,
} from '@/lib/modelo-demo-bootstrap'
import {
  DEFAULT_PLATFORM_THEME,
  sanitizarTemaPlataforma,
  type PlatformThemeConfig,
} from '@/lib/platform-theme'
import { guardarTemaPlataformaEnDb } from '@/lib/platform-theme-db'
import {
  sanitizarUiLayout,
  type UiLayoutConfig,
  type UiLayoutStore,
} from '@/lib/ui-layout-config'
import { guardarUiLayoutInterfazEnDb } from '@/lib/ui-layout-db'
import { extraerUsuariosImportador } from '@/lib/importer-permissions'

async function exigirSuperAdmin() {
  const ctx = await obtenerContextoResidencia()
  if (!ctx?.user || ctx.user.role !== 'SUPERADMIN') {
    redirect('/dashboard')
  }
  if (ctx.user.mustChangePassword) {
    redirect('/dashboard/perfil?force=true')
  }
  return ctx.user
}

function crearSlug(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

function parseBillingMode(raw: string): BillingMode {
  return raw === 'INDIVIDUAL' ? 'INDIVIDUAL' : 'RESIDENCY'
}

function parsePlanModalidad(raw: string): PlanModalidad {
  if (raw === 'INDIVIDUAL') return 'INDIVIDUAL'
  if (raw === 'UNICO') return 'UNICO'
  return 'GRUPAL'
}

function leerPlanModalidadDesdeForm(
  formData: FormData,
  fallbackBilling?: string | null
): PlanModalidad {
  const pmRaw = String(formData.get('planModalidad') ?? '').trim().toUpperCase()
  if (pmRaw === 'GRUPAL' || pmRaw === 'INDIVIDUAL' || pmRaw === 'UNICO') {
    return pmRaw
  }
  const bmRaw = String(formData.get('billingMode') ?? fallbackBilling ?? 'RESIDENCY')
    .trim()
    .toUpperCase()
  if (bmRaw === 'UNICO') return 'UNICO'
  if (bmRaw === 'INDIVIDUAL') return 'INDIVIDUAL'
  return 'GRUPAL'
}

function parsePlanStatus(raw: string): PlanStatus {
  if (['TRIAL', 'ACTIVE', 'PAST_DUE', 'SUSPENDED'].includes(raw)) {
    return raw as PlanStatus
  }
  return 'ACTIVE'
}

async function obtenerUsuarioPrincipalModelo(
  client: Prisma.TransactionClient | typeof prisma = prisma,
  excludeResidencyId?: string
) {
  const rows = await client.user.findMany({
    where: {
      isActive: true,
      role: { not: 'SUPERADMIN' },
      residencyId: { not: null },
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      residencyId: true,
      residency: {
        select: {
          id: true,
          slug: true,
          isActive: true,
          surgicalStatsExtra: true,
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  })

  const modeloUsers = rows.filter(
    (u) =>
      u.residency &&
      u.residency.isActive &&
      esResidenciaModeloDemo(u.residency.slug, u.residency.surgicalStatsExtra)
  )

  if (excludeResidencyId) {
    return modeloUsers.find((u) => u.residencyId !== excludeResidencyId) ?? modeloUsers[0] ?? null
  }
  return (
    modeloUsers.find((u) => u.residency?.slug === 'modelo-demo-nefrologia') ??
    modeloUsers[0] ??
    null
  )
}

export async function crearResidenciaConAdmin(formData: FormData): Promise<void> {
  const superAdmin = await exigirSuperAdmin()

  const targetGroup = String(formData.get('targetGroup') ?? 'NORMAL').trim() === 'MODELO' ? 'MODELO' : 'NORMAL'
  const name = String(formData.get('name') ?? '').trim()
  const specialty = String(formData.get('specialty') ?? '').trim() || 'General'
  const interfaceSelectorRaw = String(formData.get('interfaceMode') ?? 'CONSULTAS').trim()
  const parsedInterface = parsearSelectorInterfaz(interfaceSelectorRaw)
  const interfaceMode: InterfaceMode = parsedInterface.interfaceMode
  const especialidadClinica = parsedInterface.especialidadClinica

  if (targetGroup === 'MODELO') {
    if (name.length < 3) {
      redirect(
        '/dashboard/plataforma?error=' +
          encodeURIComponent('Ingresa un nombre válido de al menos 3 caracteres para la interfaz del Modelo.')
      )
    }

    const demoShortLabel =
      String(formData.get('demoShortLabel') ?? '').trim() ||
      name.replace(/^Modelo Demo\s*[—-]\s*/i, '').trim()
    const demoDescription = String(formData.get('demoDescription') ?? '').trim() || specialty

    if (interfaceMode === 'HEMODIALISIS') {
      await asegurarEnumHemodialisis()
    } else if (interfaceMode === 'CARDIOLOGIA') {
      await asegurarEnumCardiologia()
    } else if (interfaceMode === 'PSIQUIATRIA') {
      await asegurarEnumPsiquiatria()
    }

    await asegurarModeloPresentacionDemo().catch(() => false)
    const modeloUser = await obtenerUsuarioPrincipalModelo()

    const cleanBase =
      crearSlug(name)
        .replace(/^modelo-demo-/, '')
        .trim() || `interfaz-${Date.now()}`
    const slugBase = `${MODELO_DEMO_SLUG_PREFIX}${cleanBase}`
    const slugExiste = await prisma.residency.findUnique({ where: { slug: slugBase }, select: { id: true } })
    const slug = slugExiste ? `${slugBase}-${randomInt(100, 1000)}` : slugBase

    const planModalidadModelo: PlanModalidad = formData.has('planModalidad') || formData.has('billingMode')
      ? leerPlanModalidadDesdeForm(formData, 'RESIDENCY')
      : interfaceMode === 'PSIQUIATRIA' || especialidadClinica === 'CONSULTA_UNICO'
        ? 'UNICO'
        : 'GRUPAL'
    const billingModeModelo = billingModeBaseDesdePlanModalidad(planModalidadModelo)

    const extra: Record<string, unknown> = {
      isDemoModelInterface: true,
      demoModelGroup: 'PRESENTACION_COMPRADORES',
      demoShortLabel,
      demoDescription,
      planModalidad: planModalidadModelo,
    }
    if (especialidadClinica) {
      extra.especialidadClinica = especialidadClinica
    }
    if (interfaceMode === 'PSIQUIATRIA') {
      extra.psiquiatriaSedes = {
        sede1: 'Clínica Semeco',
        sede2: 'Clínica San Cristóbal',
        sede3: 'Consulta Privada',
      }
      extra.consultaSedes = {
        sede1: 'Clínica Semeco',
        sede2: 'Clínica San Cristóbal',
        sede3: 'Consulta Privada',
      }
    } else if (
      especialidadClinica === 'CONSULTA_UNICO' ||
      especialidadClinica === 'CONSULTA_MEDICINA_INTERNA'
    ) {
      extra.consultaSedes = {
        sede1: 'Clínica 1',
        sede2: 'Clínica 2',
        sede3: 'Consulta Privada',
      }
    }

    const creada = await prisma.residency.create({
      data: {
        name,
        slug,
        specialty,
        interfaceMode,
        planName:
          planModalidadModelo === 'UNICO'
            ? 'Plan Único Personal'
            : 'Plan Presentación Comercial',
        billingMode: billingModeModelo,
        monthlyPriceUsd: 0,
        individualPriceUsd: 0,
        maxActiveUsers: planModalidadModelo === 'UNICO' ? 1 : 25,
        planStatus: 'ACTIVE',
        isActive: true,
        subscriptionEndsAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        billingContactEmail: modeloUser?.email || MODELO_DEMO_EMAIL || 'sistema@modelo.local',
        surgicalStatsExtra: extra as Prisma.InputJsonValue,
      },
    })

    await logAudit({
      actorId: superAdmin.id,
      actorRole: 'SUPERADMIN',
      action: 'create',
      entity: 'residency_modelo_demo',
      entityId: creada.id,
      newValue: {
        name,
        slug,
        interfaceMode,
        specialty,
        demoShortLabel,
        adoptedCredential: modeloUser?.email || MODELO_DEMO_EMAIL || null,
      },
      reason: `Nueva interfaz "${name}" creada directamente dentro del Modelo Único de Presentación`,
    })

    revalidatePath('/dashboard/plataforma')
    revalidatePath('/dashboard')
    redirect(
      '/dashboard/plataforma?ok=' +
        encodeURIComponent(
          modeloUser?.email
            ? `Interfaz "${name}" creada dentro del Modelo Único de Presentación (adopta la credencial ${modeloUser.email}).`
            : `Interfaz "${name}" creada dentro del Modelo Único de Presentación (usará la credencial única del Modelo).`
        )
    )
  }

  const planModalidad = leerPlanModalidadDesdeForm(formData, 'RESIDENCY')
  const billingMode = billingModeBaseDesdePlanModalidad(planModalidad)
  const planNameDefault =
    planModalidad === 'UNICO'
      ? 'Plan Único Personal'
      : planModalidad === 'INDIVIDUAL'
        ? 'Plan Individual'
        : 'Plan Residencia Mensual'
  const planName = String(formData.get('planName') ?? planNameDefault).trim() || planNameDefault
  const monthlyPriceUsd = Math.max(0, parseInt(String(formData.get('monthlyPriceUsd') ?? '49'), 10) || 49)
  const individualPriceUsd = Math.max(
    0,
    parseInt(String(formData.get('individualPriceUsd') ?? '15'), 10) || 15
  )
  const maxUsersInput = parseInt(String(formData.get('maxActiveUsers') ?? '25'), 10) || 25
  const maxActiveUsers = planModalidad === 'UNICO' ? 1 : Math.max(1, maxUsersInput)
  const planStatusRaw = String(formData.get('planStatus') ?? 'ACTIVE').trim()
  const planStatus: PlanStatus = planStatusRaw === 'TRIAL' ? 'TRIAL' : 'ACTIVE'
  const diasVigenciaDefault = planStatus === 'TRIAL' ? '15' : '30'
  const diasVigencia = Math.max(
    1,
    parseInt(String(formData.get('diasVigencia') ?? diasVigenciaDefault), 10) || (planStatus === 'TRIAL' ? 15 : 30)
  )

  const adminName = String(formData.get('adminName') ?? '').trim()
  const adminEmail = String(formData.get('adminEmail') ?? '').trim().toLowerCase()
  const adminPassword = String(formData.get('adminPassword') ?? '')

  const passwordValida =
    adminPassword.length >= 8 && /[a-zA-Z]/.test(adminPassword) && /\d/.test(adminPassword)

  if (name.length < 3 || adminName.length < 3 || !adminEmail.includes('@') || !passwordValida) {
    redirect(
      '/dashboard/plataforma?error=' +
        encodeURIComponent(
          'Completa todos los campos (contraseña mínima de 8 caracteres con letras y números).'
        )
    )
  }

  const existeCorreo = await prisma.user.findFirst({
    where: { email: { equals: adminEmail, mode: 'insensitive' } },
    select: { id: true },
  })
  if (existeCorreo) {
    redirect(
      '/dashboard/plataforma?error=' +
        encodeURIComponent('Ya existe un usuario registrado con ese correo electrónico.')
    )
  }

  const groupPricingEnabled =
    String(formData.get('groupPricingEnabled') ?? '') === 'true' ||
    String(formData.get('groupPricingEnabled') ?? '') === 'on'
  const groupIncludedParsed = parseInt(String(formData.get('groupIncludedUsers') ?? '10'), 10)
  const groupIncludedUsers = Number.isFinite(groupIncludedParsed) ? Math.max(0, groupIncludedParsed) : 10
  const groupPerUserParsed = parseFloat(String(formData.get('groupPricePerUserUsd') ?? '5'))
  const groupPricePerUserUsd =
    Number.isFinite(groupPerUserParsed) && groupPerUserParsed >= 0
      ? Math.round(groupPerUserParsed * 100) / 100
      : 5

  const slugBase = crearSlug(name) || `residencia-${Date.now()}`
  const slugExiste = await prisma.residency.findUnique({ where: { slug: slugBase }, select: { id: true } })
  const slug = slugExiste ? `${slugBase}-${randomInt(100, 1000)}` : slugBase

  const passwordHash = await bcrypt.hash(adminPassword, 12)
  const subscriptionEndsAt = new Date(Date.now() + diasVigencia * 24 * 60 * 60 * 1000)

  if (interfaceMode === 'HEMODIALISIS') {
    await asegurarEnumHemodialisis()
  } else if (interfaceMode === 'CARDIOLOGIA') {
    await asegurarEnumCardiologia()
  } else if (interfaceMode === 'PSIQUIATRIA') {
    await asegurarEnumPsiquiatria()
  }

  const requireOnboardingBilling =
    String(formData.get('requireOnboardingBilling') ?? '') === 'true' ||
    String(formData.get('requireOnboardingBilling') ?? '') === 'on'

  const extraNormal: Record<string, unknown> = {
    planModalidad,
    ...(planStatus === 'TRIAL' || requireOnboardingBilling ? { autoBillAfterTrial: true } : {}),
    ...(requireOnboardingBilling
      ? {
          onboardingBilling: {
            required: true,
            registrationFeeUsd: ONBOARDING_REGISTRATION_FEE_USD,
            trialDays: ONBOARDING_TRIAL_DAYS,
            completed: false,
            completedAt: null,
            selectedMonths: null,
            subscriptionId: null,
            completedBy: null,
          },
        }
      : {}),
  }
  if (especialidadClinica) {
    extraNormal.especialidadClinica = especialidadClinica
  }
  if (
    especialidadClinica === 'CONSULTA_UNICO' ||
    especialidadClinica === 'CONSULTA_MEDICINA_INTERNA'
  ) {
    extraNormal.consultaSedes = {
      sede1: 'Clínica 1',
      sede2: 'Clínica 2',
      sede3: 'Consulta Privada',
    }
  } else if (interfaceMode === 'PSIQUIATRIA') {
    extraNormal.psiquiatriaSedes = {
      sede1: 'Clínica 1',
      sede2: 'Clínica 2',
      sede3: 'Consulta Privada',
    }
    extraNormal.consultaSedes = {
      sede1: 'Clínica 1',
      sede2: 'Clínica 2',
      sede3: 'Consulta Privada',
    }
  }
  if (groupPricingEnabled && planModalidad === 'GRUPAL') {
    extraNormal.groupPricing = {
      enabled: true,
      basePriceUsd: monthlyPriceUsd,
      includedUsers: groupIncludedUsers,
      pricePerUserUsd: groupPricePerUserUsd,
    }
  }

  const creada = await prisma.$transaction(async (tx) => {
    const res = await tx.residency.create({
      data: {
        name,
        slug,
        specialty,
        interfaceMode,
        billingMode,
        planName,
        monthlyPriceUsd,
        individualPriceUsd,
        maxActiveUsers,
        planStatus,
        subscriptionEndsAt,
        billingContactEmail: adminEmail,
        isActive: true,
        ...(Object.keys(extraNormal).length > 0
          ? {
              surgicalStatsExtra: extraNormal as Prisma.InputJsonValue,
            }
          : {}),
      },
    })

    const adminUser = await tx.user.create({
      data: {
        fullName: adminName,
        email: adminEmail,
        passwordHash,
        role: 'ADMIN',
        residencyId: res.id,
        mustChangePassword: true,
        planStatus,
        subscriptionEndsAt: billingMode === 'INDIVIDUAL' ? subscriptionEndsAt : null,
      },
    })

    return { res, adminUser }
  })

  await logAudit({
    actorId: superAdmin.id,
    actorRole: 'SUPERADMIN',
    action: 'create',
    entity: 'residency',
    entityId: creada.res.id,
    newValue: {
      name,
      interfaceMode,
      billingMode,
      specialty,
      monthlyPriceUsd,
      individualPriceUsd,
      maxActiveUsers,
      adminEmail,
    },
    reason: 'Alta de nueva residencia en plataforma multi-tenant',
  })

  revalidatePath('/dashboard/plataforma')
  redirect(
    '/dashboard/plataforma?ok=' +
      encodeURIComponent(`Residencia "${name}" creada con administrador ${adminEmail}.`)
  )
}

export async function actualizarResidencia(formData: FormData): Promise<void> {
  const superAdmin = await exigirSuperAdmin()

  const residencyId = String(formData.get('residencyId') ?? '')
  const rawName = formData.get('name')
  const rawSpecialty = formData.get('specialty')
  const cleanName =
    typeof rawName === 'string'
      ? rawName.replace(/[\u0000-\u001F\u007F<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 100)
      : ''
  const cleanSpecialty =
    typeof rawSpecialty === 'string'
      ? rawSpecialty
          .replace(/[\u0000-\u001F\u007F<>]/g, '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 80)
      : ''
  const interfaceSelectorRaw = String(formData.get('interfaceMode') ?? 'HOSPITALIZACION').trim()
  const parsedInterface = parsearSelectorInterfaz(interfaceSelectorRaw)
  const interfaceMode: InterfaceMode = parsedInterface.interfaceMode
  const especialidadClinica = parsedInterface.especialidadClinica
  const planModalidad = leerPlanModalidadDesdeForm(formData, 'RESIDENCY')
  const billingMode = billingModeBaseDesdePlanModalidad(planModalidad)
  const planStatus = parsePlanStatus(String(formData.get('planStatus') ?? 'ACTIVE'))

  const monthlyPriceParsed = parseInt(String(formData.get('monthlyPriceUsd') ?? '49'), 10)
  const monthlyPriceUsd = Number.isFinite(monthlyPriceParsed) ? Math.max(0, monthlyPriceParsed) : 49

  const individualPriceParsed = parseInt(String(formData.get('individualPriceUsd') ?? '15'), 10)
  const individualPriceUsd = Number.isFinite(individualPriceParsed)
    ? Math.max(0, individualPriceParsed)
    : 15

  const maxUsersRaw = formData.get('maxActiveUsers')
  const maxUsersParsed = maxUsersRaw !== null ? parseInt(String(maxUsersRaw), 10) : NaN
  const maxActiveUsers =
    planModalidad === 'UNICO'
      ? 1
      : Number.isFinite(maxUsersParsed)
        ? Math.max(1, maxUsersParsed)
        : 25

  const redirectTo = String(formData.get('redirectTo') ?? '').trim()

  if (!residencyId) return

  const targetErrorUrl = redirectTo.startsWith('/dashboard/plataforma')
    ? redirectTo
    : '/dashboard/plataforma'

  try {
    if (interfaceMode === 'HEMODIALISIS') {
      await asegurarEnumHemodialisis()
    } else if (interfaceMode === 'CARDIOLOGIA') {
      await asegurarEnumCardiologia()
    } else if (interfaceMode === 'PSIQUIATRIA') {
      await asegurarEnumPsiquiatria()
    }

    const actualRes = await prisma.residency.findUnique({
      where: { id: residencyId },
      select: { surgicalStatsExtra: true },
    })

    const patchExtra: Record<string, unknown> = {
      planModalidad,
    }
    if (especialidadClinica) {
      patchExtra.especialidadClinica = especialidadClinica
    }
    const prevExtraObj =
      actualRes?.surgicalStatsExtra &&
      typeof actualRes.surgicalStatsExtra === 'object' &&
      !Array.isArray(actualRes.surgicalStatsExtra)
        ? (actualRes.surgicalStatsExtra as Record<string, unknown>)
        : {}
    if (
      (especialidadClinica === 'CONSULTA_UNICO' ||
        especialidadClinica === 'CONSULTA_MEDICINA_INTERNA') &&
      !prevExtraObj.consultaSedes
    ) {
      patchExtra.consultaSedes = {
        sede1: 'Clínica 1',
        sede2: 'Clínica 2',
        sede3: 'Consulta Privada',
      }
    }

    const nuevoExtra = fusionarSurgicalStatsExtra(actualRes?.surgicalStatsExtra, patchExtra)

    await prisma.residency.update({
      where: { id: residencyId },
      data: {
        ...(cleanName.length >= 2 ? { name: cleanName } : {}),
        ...(cleanSpecialty.length >= 2 ? { specialty: cleanSpecialty } : {}),
        interfaceMode,
        billingMode,
        planStatus,
        monthlyPriceUsd,
        individualPriceUsd,
        maxActiveUsers,
        isActive: planStatus !== 'SUSPENDED',
        surgicalStatsExtra: nuevoExtra as Prisma.InputJsonValue,
      },
    })

    await logAudit({
      actorId: superAdmin.id,
      actorRole: 'SUPERADMIN',
      action: 'update',
      entity: 'residency',
      entityId: residencyId,
      newValue: {
        ...(cleanName.length >= 2 ? { name: cleanName } : {}),
        ...(cleanSpecialty.length >= 2 ? { specialty: cleanSpecialty } : {}),
        interfaceMode,
        interfaceSelector: interfaceSelectorRaw,
        especialidadClinica,
        planModalidad,
        billingMode,
        planStatus,
        monthlyPriceUsd,
        individualPriceUsd,
        maxActiveUsers,
      },
      reason: `Configuración de residencia actualizada (${etiquetaPlanModalidad(planModalidad)})`,
    })
  } catch (err) {
    unstable_rethrow(err)
    console.error('Error al actualizar residencia:', err)
    redirect(
      `${targetErrorUrl}?error=${encodeURIComponent(
        'No se pudo guardar la configuración. Verifica que hayas ejecutado npx prisma db push en la base de datos activa para habilitar todas las interfaces (EMERGENCIA, HEMATOLOGIA, HEMODIALISIS, etc.).'
      )}`
    )
  }

  revalidatePath('/dashboard/plataforma')
  revalidatePath(`/dashboard/plataforma/residencia/${residencyId}`)
  revalidatePath('/dashboard/suscripcion')
  revalidatePath('/dashboard/usuarios')
  revalidatePath('/dashboard')

  if (redirectTo.startsWith('/dashboard/plataforma')) {
    redirect(
      `${redirectTo}?ok=${encodeURIComponent('Configuración de cobro, interfaz y plan de la residencia actualizada.')}`
    )
  }
}

export async function actualizarTarifaGrupalDinamica(formData: FormData): Promise<void> {
  const superAdmin = await exigirSuperAdmin()
  const residencyId = String(formData.get('residencyId') ?? '').trim()
  if (!residencyId) return

  const actual = await prisma.residency.findUnique({
    where: { id: residencyId },
    select: { id: true, name: true, monthlyPriceUsd: true, surgicalStatsExtra: true },
  })
  if (!actual) return

  const enabled = String(formData.get('groupPricingEnabled') ?? '') === 'true'
  const baseParsed = parseFloat(String(formData.get('basePriceUsd') ?? actual.monthlyPriceUsd))
  const basePriceUsd =
    Number.isFinite(baseParsed) && baseParsed >= 0
      ? Math.round(baseParsed * 100) / 100
      : actual.monthlyPriceUsd
  const includedParsed = parseInt(String(formData.get('includedUsers') ?? '10'), 10)
  const includedUsers = Number.isFinite(includedParsed) ? Math.max(0, includedParsed) : 0
  const perUserParsed = parseFloat(String(formData.get('pricePerUserUsd') ?? '5'))
  const pricePerUserUsd =
    Number.isFinite(perUserParsed) && perUserParsed >= 0
      ? Math.round(perUserParsed * 100) / 100
      : 0

  const actualizada = await actualizarSurgicalStatsExtraConLock(residencyId, () => ({
    patch: {
      groupPricing: {
        enabled,
        basePriceUsd,
        includedUsers,
        pricePerUserUsd,
      },
    },
    extraUpdate: {
      monthlyPriceUsd: Math.round(basePriceUsd),
    },
  }))
  if (!actualizada) return

  const activos = await contarUsuariosActivosResidencia(residencyId)
  const calculo = calcularTarifaGrupalResidencia(actualizada, activos)

  await logAudit({
    actorId: superAdmin.id,
    actorRole: 'SUPERADMIN',
    action: 'update',
    entity: 'residency_group_pricing',
    entityId: residencyId,
    newValue: {
      enabled,
      basePriceUsd,
      includedUsers,
      pricePerUserUsd,
      activeUsersCount: activos,
      calculatedTotalUsd: calculo.totalUsd,
    },
    reason: enabled
      ? `Tarifa grupal dinámica activada para ${actual.name}: $${calculo.totalUsd.toFixed(2)} USD/mes (${activos} usuarios activos)`
      : `Tarifa grupal fija restaurada para ${actual.name}: $${calculo.totalUsd.toFixed(2)} USD/mes`,
  })

  revalidatePath('/dashboard/plataforma')
  revalidatePath(`/dashboard/plataforma/residencia/${residencyId}`)
  revalidatePath('/dashboard/suscripcion')
  revalidatePath('/dashboard/usuarios')
  revalidatePath('/dashboard')

  redirect(
    `/dashboard/plataforma/residencia/${residencyId}?ok=${encodeURIComponent(
      enabled
        ? `Tarifa grupal dinámica guardada: actualmente son $${calculo.totalUsd.toFixed(2)} USD/mes (${activos} usuario(s) activo(s)).`
        : `Tarifa grupal fija guardada: $${calculo.totalUsd.toFixed(2)} USD/mes.`
    )}`
  )
}

export async function extenderSuscripcion(formData: FormData): Promise<void> {
  const superAdmin = await exigirSuperAdmin()
  const residencyId = String(formData.get('residencyId') ?? '')
  const dias = Math.max(1, parseInt(String(formData.get('dias') ?? '30'), 10) || 30)

  const actual = await prisma.residency.findUnique({ where: { id: residencyId } })
  if (!actual) return

  const base =
    actual.subscriptionEndsAt && actual.subscriptionEndsAt.getTime() > Date.now()
      ? actual.subscriptionEndsAt.getTime()
      : Date.now()
  const nuevaFecha = new Date(base + dias * 24 * 60 * 60 * 1000)

  await prisma.residency.update({
    where: { id: residencyId },
    data: {
      planStatus: 'ACTIVE',
      isActive: true,
      subscriptionEndsAt: nuevaFecha,
      surgicalStatsExtra: limpiarCancelacionResidenciaExtra(
        actual.surgicalStatsExtra
      ) as Prisma.InputJsonValue,
    },
  })

  await logAudit({
    actorId: superAdmin.id,
    actorRole: 'SUPERADMIN',
    action: 'update',
    entity: 'residency',
    entityId: residencyId,
    newValue: { diasAgregados: dias, subscriptionEndsAt: nuevaFecha.toISOString() },
    reason: `Suscripción grupal extendida por ${dias} días`,
  })

  revalidatePath('/dashboard/plataforma')
  revalidatePath(`/dashboard/plataforma/residencia/${residencyId}`)
  revalidatePath('/dashboard/suscripcion')
}

export async function extenderPruebaResidencia(formData: FormData): Promise<void> {
  const superAdmin = await exigirSuperAdmin()
  const residencyId = String(formData.get('residencyId') ?? '').trim()
  const diasRaw = parseInt(String(formData.get('dias') ?? '7'), 10)
  const dias = Number.isFinite(diasRaw) ? Math.min(365, Math.max(1, diasRaw)) : 7
  const redirectToRaw = String(formData.get('redirectTo') ?? '').trim()
  const dest = redirectToRaw.startsWith('/dashboard/')
    ? redirectToRaw
    : '/dashboard/plataforma'

  if (!residencyId) return

  const actual = await prisma.residency.findUnique({
    where: { id: residencyId },
    select: {
      id: true,
      name: true,
      subscriptionEndsAt: true,
      surgicalStatsExtra: true,
    },
  })
  if (!actual) return

  const base =
    actual.subscriptionEndsAt && actual.subscriptionEndsAt.getTime() > Date.now()
      ? actual.subscriptionEndsAt.getTime()
      : Date.now()
  const nuevaFecha = new Date(base + dias * 24 * 60 * 60 * 1000)

  await prisma.residency.update({
    where: { id: residencyId },
    data: {
      planStatus: 'TRIAL',
      isActive: true,
      subscriptionEndsAt: nuevaFecha,
      surgicalStatsExtra: limpiarCancelacionResidenciaExtra(
        actual.surgicalStatsExtra
      ) as Prisma.InputJsonValue,
    },
  })

  await logAudit({
    actorId: superAdmin.id,
    actorRole: 'SUPERADMIN',
    action: 'update',
    entity: 'residency',
    entityId: residencyId,
    newValue: { diasPruebaAgregados: dias, subscriptionEndsAt: nuevaFecha.toISOString() },
    reason: `Período de prueba de ${actual.name} extendido por ${dias} día(s)`,
  })

  revalidatePath('/dashboard/plataforma')
  revalidatePath(`/dashboard/plataforma/residencia/${residencyId}`)
  revalidatePath('/dashboard/notificaciones')
  revalidatePath('/dashboard/suscripcion')
  revalidatePath('/dashboard')

  redirect(
    `${dest}?ok=${encodeURIComponent(
      `Se agregaron +${dias} día(s) de prueba a "${actual.name}".`
    )}`
  )
}

export async function iniciarCobroResidencia(formData: FormData): Promise<void> {
  const superAdmin = await exigirSuperAdmin()
  const residencyId = String(formData.get('residencyId') ?? '').trim()
  const modo = String(formData.get('modo') ?? 'iniciar_ahora').trim()
  const redirectToRaw = String(formData.get('redirectTo') ?? '').trim()
  const dest = redirectToRaw.startsWith('/dashboard/')
    ? redirectToRaw
    : '/dashboard/plataforma'

  if (!residencyId) return

  const actual = await prisma.residency.findUnique({
    where: { id: residencyId },
    select: {
      id: true,
      name: true,
      billingMode: true,
      monthlyPriceUsd: true,
      individualPriceUsd: true,
      planStatus: true,
      subscriptionEndsAt: true,
      surgicalStatsExtra: true,
    },
  })
  if (!actual) return

  const modalidad = extraerPlanModalidad(actual)
  const precioBaseFallback = modalidad === 'UNICO' ? 15 : 49
  const nuevoMonthlyPrice =
    actual.monthlyPriceUsd > 0
      ? actual.monthlyPriceUsd
      : actual.individualPriceUsd > 0 && modalidad === 'UNICO'
        ? actual.individualPriceUsd
        : precioBaseFallback

  const nuevoExtra = fusionarSurgicalStatsExtra(actual.surgicalStatsExtra, {
    autoBillAfterTrial: true,
    cancelAtPeriodEnd: false,
    cancelledAt: null,
    cancelledBy: null,
  })

  let mensaje = ''
  if (modo === 'auto_tras_prueba') {
    const fechaPrueba =
      actual.subscriptionEndsAt ?? new Date(Date.now() + 15 * 24 * 60 * 60 * 1000)
    await prisma.residency.update({
      where: { id: residencyId },
      data: {
        planStatus: 'TRIAL',
        isActive: true,
        subscriptionEndsAt: fechaPrueba,
        monthlyPriceUsd: nuevoMonthlyPrice,
        surgicalStatsExtra: nuevoExtra as Prisma.InputJsonValue,
      },
    })
    mensaje = `Cobro automático activado para "${actual.name}": comenzará a cobrar al finalizar sus días de prueba.`
  } else if (modo === 'iniciar_prueba_15') {
    const en15Dias = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000)
    await prisma.residency.update({
      where: { id: residencyId },
      data: {
        planStatus: 'TRIAL',
        isActive: true,
        subscriptionEndsAt: en15Dias,
        monthlyPriceUsd: nuevoMonthlyPrice,
        surgicalStatsExtra: nuevoExtra as Prisma.InputJsonValue,
      },
    })
    mensaje = `Prueba gratis de 15 días iniciada para "${actual.name}". Al finalizar comenzará el cobro automático.`
  } else {
    const ahora = new Date()
    await prisma.residency.update({
      where: { id: residencyId },
      data: {
        planStatus: 'PAST_DUE',
        isActive: true,
        subscriptionEndsAt: ahora,
        monthlyPriceUsd: nuevoMonthlyPrice,
        lastPaymentNote: 'Cobro iniciado por SuperAdmin (5 días de gracia)',
        surgicalStatsExtra: nuevoExtra as Prisma.InputJsonValue,
      },
    })
    mensaje = `Cobro iniciado para "${actual.name}" (5 días de gracia para completar el pago antes de solo lectura).`
  }

  await logAudit({
    actorId: superAdmin.id,
    actorRole: 'SUPERADMIN',
    action: 'update',
    entity: 'residency',
    entityId: residencyId,
    newValue: {
      modo,
      autoBillAfterTrial: true,
      monthlyPriceUsd: nuevoMonthlyPrice,
    },
    reason: mensaje,
  })

  revalidatePath('/dashboard/plataforma')
  revalidatePath(`/dashboard/plataforma/residencia/${residencyId}`)
  revalidatePath('/dashboard/notificaciones')
  revalidatePath('/dashboard/suscripcion')
  revalidatePath('/dashboard')

  redirect(`${dest}?ok=${encodeURIComponent(mensaje)}`)
}

export async function cambiarModalidadCobroResidencia(formData: FormData): Promise<void> {
  const superAdmin = await exigirSuperAdmin()
  const residencyId = String(formData.get('residencyId') ?? '').trim()
  const planModalidad = leerPlanModalidadDesdeForm(formData, 'RESIDENCY')
  const billingMode = billingModeBaseDesdePlanModalidad(planModalidad)
  const redirectToRaw = String(formData.get('redirectTo') ?? '').trim()
  if (!residencyId) return

  const actual = await prisma.residency.findUnique({
    where: { id: residencyId },
    select: {
      id: true,
      name: true,
      billingMode: true,
      maxActiveUsers: true,
      surgicalStatsExtra: true,
    },
  })
  if (!actual) return

  const modalidadAnterior = extraerPlanModalidad(actual)
  const nuevoExtra = fusionarSurgicalStatsExtra(actual.surgicalStatsExtra, {
    planModalidad,
  })
  const nuevoMaxUsers =
    planModalidad === 'UNICO'
      ? 1
      : actual.maxActiveUsers <= 1
        ? 25
        : actual.maxActiveUsers

  await prisma.residency.update({
    where: { id: residencyId },
    data: {
      billingMode,
      maxActiveUsers: nuevoMaxUsers,
      surgicalStatsExtra: nuevoExtra as Prisma.InputJsonValue,
    },
  })

  await logAudit({
    actorId: superAdmin.id,
    actorRole: 'SUPERADMIN',
    action: 'update',
    entity: 'residency',
    entityId: residencyId,
    oldValue: { billingMode: actual.billingMode, planModalidad: modalidadAnterior },
    newValue: { billingMode, planModalidad, maxActiveUsers: nuevoMaxUsers },
    reason: `Modalidad cambiada a ${etiquetaPlanModalidad(planModalidad)}`,
  })

  revalidatePath('/dashboard/plataforma')
  revalidatePath(`/dashboard/plataforma/residencia/${residencyId}`)
  revalidatePath('/dashboard/suscripcion')
  revalidatePath('/dashboard/usuarios')
  revalidatePath('/dashboard/perfil')
  revalidatePath('/dashboard')

  const dest = redirectToRaw.startsWith('/dashboard/plataforma')
    ? redirectToRaw
    : `/dashboard/plataforma/residencia/${residencyId}`

  redirect(
    `${dest}?ok=${encodeURIComponent(
      planModalidad === 'UNICO'
        ? `Plan ÚNICO (1 usuario titular · edición ilimitada) activado para ${actual.name}.`
        : planModalidad === 'INDIVIDUAL'
          ? `Cobro Individual ACTIVADO para ${actual.name}. Cada usuario verá ahora el botón "💳 Mi Suscripción".`
          : `Cobro Grupal ACTIVADO para ${actual.name}.`
    )}`
  )
}

export async function actualizarPrecioUsuario(formData: FormData): Promise<void> {
  const superAdmin = await exigirSuperAdmin()
  const residencyId = String(formData.get('residencyId') ?? '').trim()
  const userId = String(formData.get('userId') ?? '').trim()
  const limpiar = String(formData.get('limpiar') ?? '') === 'true'
  const precioRaw = String(formData.get('individualPriceUsd') ?? '').trim()

  if (!residencyId || !userId) return

  const usuario = await prisma.user.findFirst({
    where: {
      id: userId,
      residencyId,
      role: { not: 'SUPERADMIN' },
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      individualPriceUsd: true,
    },
  })
  if (!usuario) return

  let nuevoPrecio: number | null = null
  if (!limpiar && precioRaw !== '') {
    const parsed = parseInt(precioRaw, 10)
    if (!Number.isFinite(parsed) || parsed < 0) {
      redirect(
        `/dashboard/plataforma/residencia/${residencyId}?error=${encodeURIComponent(
          'Ingresa un precio válido en USD (0 o mayor).'
        )}`
      )
    }
    nuevoPrecio = parsed
  }

  await prisma.user.update({
    where: { id: usuario.id },
    data: { individualPriceUsd: nuevoPrecio },
  })

  await logAudit({
    actorId: superAdmin.id,
    actorRole: 'SUPERADMIN',
    action: 'update',
    entity: 'user_subscription_price',
    entityId: usuario.id,
    oldValue: { residencyId, individualPriceUsd: usuario.individualPriceUsd },
    newValue: { residencyId, individualPriceUsd: nuevoPrecio },
    reason:
      nuevoPrecio === null
        ? `Tarifa individual de ${usuario.fullName} restaurada a la tarifa base de la residencia`
        : `Tarifa individual personalizada de ${usuario.fullName} fijada en $${nuevoPrecio} USD/mes`,
  })

  revalidatePath(`/dashboard/plataforma/residencia/${residencyId}`)
  revalidatePath('/dashboard/plataforma')
  revalidatePath('/dashboard/suscripcion')
  revalidatePath('/dashboard/usuarios')
  revalidatePath('/dashboard/perfil')

  redirect(
    `/dashboard/plataforma/residencia/${residencyId}?ok=${encodeURIComponent(
      nuevoPrecio === null
        ? `${usuario.fullName} ahora usa la tarifa base de la residencia.`
        : `Tarifa individual de ${usuario.fullName} actualizada a $${nuevoPrecio} USD/mes.`
    )}`
  )
}

export async function actualizarSuscripcionUsuario(formData: FormData): Promise<void> {
  const superAdmin = await exigirSuperAdmin()
  const residencyId = String(formData.get('residencyId') ?? '').trim()
  const userId = String(formData.get('userId') ?? '').trim()
  const accion = String(formData.get('accion') ?? 'estado').trim()

  if (!residencyId || !userId) return

  // Aislamiento estricto: solo modifica si el usuario pertenece exactamente a esa residencia
  const usuario = await prisma.user.findFirst({
    where: {
      id: userId,
      residencyId,
      role: { not: 'SUPERADMIN' },
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      planStatus: true,
      subscriptionEndsAt: true,
    },
  })
  if (!usuario) return

  let nuevoEstado: PlanStatus = usuario.planStatus
  let nuevaFecha: Date | null = usuario.subscriptionEndsAt
  let nota = ''

  if (accion === 'extender_30' || accion === 'extender_7') {
    const dias = accion === 'extender_30' ? 30 : 7
    const base =
      usuario.subscriptionEndsAt && usuario.subscriptionEndsAt.getTime() > Date.now()
        ? usuario.subscriptionEndsAt.getTime()
        : Date.now()
    nuevaFecha = new Date(base + dias * 24 * 60 * 60 * 1000)
    nuevoEstado = 'ACTIVE'
    nota = `Extensión manual SuperAdmin (+${dias} días)`
  } else if (accion === 'prueba_15') {
    nuevaFecha = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000)
    nuevoEstado = 'TRIAL'
    nota = 'Prueba gratis de 15 días iniciada por SuperAdmin'
  } else if (accion === 'sin_vencimiento') {
    nuevoEstado = 'ACTIVE'
    nuevaFecha = null
    nota = 'Activado sin fecha límite por SuperAdmin'
  } else if (accion === 'iniciar_cobro') {
    nuevoEstado = 'PAST_DUE'
    nuevaFecha = new Date()
    nota = 'Inicio de período de gracia individual (5 días)'
  } else if (accion === 'suspender') {
    nuevoEstado = 'SUSPENDED'
    nota = 'Suscripción individual suspendida por SuperAdmin'
  } else {
    nuevoEstado = parsePlanStatus(String(formData.get('planStatus') ?? 'ACTIVE'))
    nota = `Estado cambiado manualmente a ${nuevoEstado}`
  }

  await prisma.user.update({
    where: { id: usuario.id },
    data: {
      planStatus: nuevoEstado,
      subscriptionEndsAt: nuevaFecha,
      lastPaymentNote: nota,
    },
  })

  await logAudit({
    actorId: superAdmin.id,
    actorRole: 'SUPERADMIN',
    action: 'update',
    entity: 'user_subscription',
    entityId: usuario.id,
    oldValue: {
      residencyId,
      email: usuario.email,
      planStatus: usuario.planStatus,
      subscriptionEndsAt: usuario.subscriptionEndsAt?.toISOString() ?? null,
    },
    newValue: {
      residencyId,
      email: usuario.email,
      planStatus: nuevoEstado,
      subscriptionEndsAt: nuevaFecha?.toISOString() ?? null,
      accion,
    },
    reason: `Control individual SuperAdmin (${usuario.fullName}): ${nota}`,
  })

  revalidatePath(`/dashboard/plataforma/residencia/${residencyId}`)
  revalidatePath('/dashboard/plataforma')
  revalidatePath('/dashboard/suscripcion')
  revalidatePath('/dashboard/usuarios')
  revalidatePath('/dashboard')

  redirect(
    `/dashboard/plataforma/residencia/${residencyId}?ok=${encodeURIComponent(
      `Suscripción de ${usuario.fullName} actualizada.`
    )}`
  )
}

export async function aplicarVigenciaATodosUsuarios(formData: FormData): Promise<void> {
  const superAdmin = await exigirSuperAdmin()
  const residencyId = String(formData.get('residencyId') ?? '').trim()
  const accion = String(formData.get('accion') ?? '').trim()

  if (!residencyId) return

  const usuarios = await prisma.user.findMany({
    where: {
      residencyId,
      isActive: true,
      role: { not: 'SUPERADMIN' },
    },
    select: { id: true, subscriptionEndsAt: true },
  })

  if (usuarios.length === 0) {
    redirect(`/dashboard/plataforma/residencia/${residencyId}`)
  }

  const ahora = Date.now()
  let mensaje = ''

  if (accion === 'extender_30_todos') {
    await prisma.$transaction(
      usuarios.map((u) => {
        const base =
          u.subscriptionEndsAt && u.subscriptionEndsAt.getTime() > ahora
            ? u.subscriptionEndsAt.getTime()
            : ahora
        return prisma.user.update({
          where: { id: u.id },
          data: {
            planStatus: 'ACTIVE',
            subscriptionEndsAt: new Date(base + 30 * 24 * 60 * 60 * 1000),
            lastPaymentNote: 'Activación grupal individual (+30 días) por SuperAdmin',
          },
        })
      })
    )
    mensaje = `Se agregaron +30 días individuales a ${usuarios.length} usuario(s) activo(s) de esta residencia.`
  } else if (accion === 'iniciar_cobro_sin_fecha') {
    const sinFecha = usuarios.filter((u) => !u.subscriptionEndsAt)
    if (sinFecha.length > 0) {
      await prisma.user.updateMany({
        where: { id: { in: sinFecha.map((u) => u.id) } },
        data: {
          planStatus: 'PAST_DUE',
          subscriptionEndsAt: new Date(ahora),
          lastPaymentNote: 'Cobro individual iniciado (5 días de gracia)',
        },
      })
    }
    mensaje =
      sinFecha.length > 0
        ? `Se inició el período de cobro individual (5 días de gracia) a ${sinFecha.length} usuario(s) sin fecha.`
        : 'Todos los usuarios activos ya tenían una fecha asignada.'
  }

  await logAudit({
    actorId: superAdmin.id,
    actorRole: 'SUPERADMIN',
    action: 'update',
    entity: 'residency_users_subscription',
    entityId: residencyId,
    newValue: { residencyId, accion, totalUsuarios: usuarios.length },
    reason: `Acción masiva controlada en residencia: ${mensaje}`,
  })

  revalidatePath(`/dashboard/plataforma/residencia/${residencyId}`)
  revalidatePath('/dashboard/plataforma')
  revalidatePath('/dashboard/suscripcion')
  revalidatePath('/dashboard/usuarios')
  revalidatePath('/dashboard')

  redirect(
    `/dashboard/plataforma/residencia/${residencyId}?ok=${encodeURIComponent(mensaje)}`
  )
}

export async function procesarPagoSuscripcion(formData: FormData): Promise<void> {
  const superAdmin = await exigirSuperAdmin()
  const paymentId = String(formData.get('paymentId') ?? '')
  const decision = String(formData.get('decision') ?? '') === 'APROBADO' ? 'APROBADO' : 'RECHAZADO'

  const pago = await prisma.subscriptionPayment.findUnique({
    where: { id: paymentId },
    include: { residency: true },
  })
  if (!pago || pago.status !== 'PENDIENTE') return

  if (decision === 'APROBADO') {
    if (pago.billingScope === 'INDIVIDUAL' && pago.userId) {
      const usuario = await prisma.user.findUnique({ where: { id: pago.userId } })
      const base =
        usuario?.subscriptionEndsAt && usuario.subscriptionEndsAt.getTime() > Date.now()
          ? usuario.subscriptionEndsAt.getTime()
          : Date.now()
      const nuevaFecha = new Date(base + pago.periodMonths * 30 * 24 * 60 * 60 * 1000)

      await prisma.$transaction([
        prisma.subscriptionPayment.update({
          where: { id: paymentId },
          data: {
            status: 'APROBADO',
            reviewedBy: superAdmin.email,
            reviewedAt: new Date(),
          },
        }),
        prisma.user.update({
          where: { id: pago.userId },
          data: {
            planStatus: 'ACTIVE',
            subscriptionEndsAt: nuevaFecha,
            lastPaymentNote: `Aprobado pago individual ${pago.reference ?? pago.id} (+${pago.periodMonths} mes/es)`,
          },
        }),
      ])
    } else {
      const base =
        pago.residency.subscriptionEndsAt && pago.residency.subscriptionEndsAt.getTime() > Date.now()
          ? pago.residency.subscriptionEndsAt.getTime()
          : Date.now()
      const nuevaFecha = new Date(base + pago.periodMonths * 30 * 24 * 60 * 60 * 1000)

      await prisma.$transaction([
        prisma.subscriptionPayment.update({
          where: { id: paymentId },
          data: {
            status: 'APROBADO',
            reviewedBy: superAdmin.email,
            reviewedAt: new Date(),
          },
        }),
        prisma.residency.update({
          where: { id: pago.residencyId },
          data: {
            planStatus: 'ACTIVE',
            isActive: true,
            subscriptionEndsAt: nuevaFecha,
            lastPaymentNote: `Aprobado pago ${pago.reference ?? pago.id} (+${pago.periodMonths} mes/es)`,
            surgicalStatsExtra: limpiarCancelacionResidenciaExtra(
              pago.residency.surgicalStatsExtra
            ) as Prisma.InputJsonValue,
          },
        }),
      ])
    }
  } else {
    await prisma.subscriptionPayment.update({
      where: { id: paymentId },
      data: {
        status: 'RECHAZADO',
        reviewedBy: superAdmin.email,
        reviewedAt: new Date(),
      },
    })
  }

  await logAudit({
    actorId: superAdmin.id,
    actorRole: 'SUPERADMIN',
    action: 'update',
    entity: 'subscription_payment',
    entityId: paymentId,
    newValue: { decision, residencyId: pago.residencyId, amountUsd: pago.amountUsd },
    reason: `Pago mensual ${decision.toLowerCase()} por propietario`,
  })

  revalidatePath('/dashboard/plataforma')
  revalidatePath(`/dashboard/plataforma/residencia/${pago.residencyId}`)
  revalidatePath('/dashboard/suscripcion')
}

export async function reiniciarPagosPrueba(): Promise<void> {
  const superAdmin = await exigirSuperAdmin()

  const ahora = new Date()
  const resultado = await prisma.subscriptionPayment.updateMany({
    where: { isTestReset: false },
    data: {
      isTestReset: true,
      resetAt: ahora,
      resetBy: superAdmin.email,
    },
  })

  await logAudit({
    actorId: superAdmin.id,
    actorRole: 'SUPERADMIN',
    action: 'update',
    entity: 'subscription_payment_reset',
    entityId: 'global',
    newValue: {
      pagosReiniciados: resultado.count,
      resetBy: superAdmin.email,
      resetAt: ahora.toISOString(),
    },
    reason: `Reinicio manual de pagos de prueba en SuperAdmin (${resultado.count} registro(s) archivado(s))`,
  })

  revalidatePath('/dashboard/plataforma', 'layout')
  revalidatePath('/dashboard/suscripcion')

  redirect(
    '/dashboard/plataforma?ok=' +
      encodeURIComponent(
        resultado.count > 0
          ? `Pagos recibidos reiniciados a $0.00 USD (${resultado.count} transacción/es de prueba archivadas).`
          : 'No había transacciones activas para reiniciar.'
      )
  )
}

export async function guardarUiLayoutInterfazAction(
  interfaceKey: string,
  payloadJson: string | null
): Promise<{
  ok: boolean
  error?: string
  store?: UiLayoutStore
}> {
  const superAdmin = await exigirSuperAdmin()
  const keyClean = String(interfaceKey ?? '').trim()
  if (!keyClean) {
    return { ok: false, error: 'Tipo de interfaz inválido.' }
  }
  if (!process.env.DATABASE_URL) {
    return { ok: false, error: 'No hay conexión a base de datos configurada.' }
  }

  try {
    const cleanConfig =
      payloadJson === null ? null : sanitizarUiLayout(JSON.parse(payloadJson) as unknown)
    const store = await guardarUiLayoutInterfazEnDb(keyClean, cleanConfig, superAdmin.email)

    await logAudit({
      actorId: superAdmin.id,
      actorRole: 'SUPERADMIN',
      action: 'update',
      entity: 'ui_layout_config',
      entityId: keyClean,
      newValue: { interfaceKey: keyClean, reset: cleanConfig === null },
      reason:
        cleanConfig === null
          ? `Restauración de diseño recomendado para interfaz ${keyClean}`
          : `Actualización de diseño y visibilidad de botones para todas las residencias de ${keyClean}`,
    })

    revalidatePath('/dashboard/plataforma')
    revalidatePath('/dashboard/paciente', 'layout')
    return { ok: true, store }
  } catch (err) {
    unstable_rethrow(err)
    console.error('[guardarUiLayoutInterfazAction]', err)
    return { ok: false, error: 'No se pudo guardar el diseño de la interfaz.' }
  }
}

export async function guardarUiLayoutResidenciaAction(
  residencyId: string,
  payloadJson: string | null
): Promise<{
  ok: boolean
  error?: string
  layout?: UiLayoutConfig | null
}> {
  const superAdmin = await exigirSuperAdmin()
  const idClean = String(residencyId ?? '').trim()
  if (!idClean) {
    return { ok: false, error: 'Residencia inválida.' }
  }

  try {
    const actual = await prisma.residency.findUnique({
      where: { id: idClean },
      select: { id: true, name: true, surgicalStatsExtra: true },
    })
    if (!actual) {
      return { ok: false, error: 'La residencia no existe.' }
    }

    const cleanConfig =
      payloadJson === null
        ? null
        : {
            ...sanitizarUiLayout(JSON.parse(payloadJson) as unknown),
            updatedAt: new Date().toISOString(),
            updatedBy: superAdmin.email,
          }

    const nuevoExtra = fusionarSurgicalStatsExtra(actual.surgicalStatsExtra, {
      uiLayoutConfig: cleanConfig,
    })

    await prisma.residency.update({
      where: { id: idClean },
      data: {
        surgicalStatsExtra: nuevoExtra as Prisma.InputJsonValue,
      },
    })

    await logAudit({
      actorId: superAdmin.id,
      actorRole: 'SUPERADMIN',
      action: 'update',
      entity: 'ui_layout_config',
      entityId: idClean,
      newValue: { residencyId: idClean, reset: cleanConfig === null },
      reason:
        cleanConfig === null
          ? `Se quitó el diseño personalizado de "${actual.name}" (vuelve a heredar la interfaz)`
          : `Actualización de diseño y visibilidad de botones exclusivo para "${actual.name}"`,
    })

    revalidatePath('/dashboard/plataforma')
    revalidatePath(`/dashboard/plataforma/residencia/${idClean}`)
    revalidatePath('/dashboard/paciente', 'layout')
    return { ok: true, layout: cleanConfig }
  } catch (err) {
    unstable_rethrow(err)
    console.error('[guardarUiLayoutResidenciaAction]', err)
    return { ok: false, error: 'No se pudo guardar el diseño para esta residencia.' }
  }
}

export async function guardarTemaPlataformaAction(payloadJson: string): Promise<{
  ok: boolean
  error?: string
  theme?: PlatformThemeConfig
}> {
  const superAdmin = await exigirSuperAdmin()

  if (!process.env.DATABASE_URL) {
    return {
      ok: false,
      error: 'No hay conexión a base de datos configurada para guardar el tema global.',
    }
  }

  try {
    const parsed = JSON.parse(payloadJson) as unknown
    const sanitized = sanitizarTemaPlataforma(parsed)
    const saved = await guardarTemaPlataformaEnDb(sanitized, superAdmin.email)

    await logAudit({
      actorId: superAdmin.id,
      actorRole: 'SUPERADMIN',
      action: 'update',
      entity: 'platform_theme',
      entityId: 'global_theme',
      newValue: {
        enabled: saved.enabled,
        presetId: saved.presetId,
        presetName: saved.presetName,
        brandPrimary: saved.brandPrimary,
        brandSecondary: saved.brandSecondary,
        primaryAccent: saved.primaryAccent,
        secondaryAccent: saved.secondaryAccent,
      },
      reason: saved.enabled
        ? `Actualización global de tema (${saved.presetName})`
        : 'Desactivación de tema personalizado (vuelta a Original NEXO)',
    })

    revalidatePath('/', 'layout')
    revalidatePath('/dashboard', 'layout')
    revalidatePath('/dashboard/plataforma')

    return { ok: true, theme: saved }
  } catch (err) {
    unstable_rethrow(err)
    console.error('[guardarTemaPlataformaAction]', err)
    return {
      ok: false,
      error: 'No se pudo guardar la configuración de colores. Verifica los valores e intenta nuevamente.',
    }
  }
}

export async function restaurarTemaOriginalAction(): Promise<{
  ok: boolean
  error?: string
  theme?: PlatformThemeConfig
}> {
  const superAdmin = await exigirSuperAdmin()

  if (!process.env.DATABASE_URL) {
    return {
      ok: false,
      error: 'No hay conexión a base de datos configurada para restaurar el tema.',
    }
  }

  try {
    const saved = await guardarTemaPlataformaEnDb(
      { ...DEFAULT_PLATFORM_THEME, enabled: false },
      superAdmin.email
    )

    await logAudit({
      actorId: superAdmin.id,
      actorRole: 'SUPERADMIN',
      action: 'update',
      entity: 'platform_theme',
      entityId: 'global_theme',
      newValue: { enabled: false, presetId: DEFAULT_PLATFORM_THEME.presetId },
      reason: 'Restauración de colores originales NEXO desde SuperAdmin',
    })

    revalidatePath('/', 'layout')
    revalidatePath('/dashboard', 'layout')
    revalidatePath('/dashboard/plataforma')

    return { ok: true, theme: saved }
  } catch (err) {
    unstable_rethrow(err)
    console.error('[restaurarTemaOriginalAction]', err)
    return {
      ok: false,
      error: 'Ocurrió un error al restaurar los colores originales.',
    }
  }
}

export async function sincronizarModeloDemoAction(formData?: FormData): Promise<void> {
  const superAdmin = await exigirSuperAdmin()
  const modelEmailRaw =
    typeof formData?.get('modelEmail') === 'string'
      ? String(formData.get('modelEmail')).trim().toLowerCase()
      : ''
  const modelPasswordRaw =
    typeof formData?.get('modelPassword') === 'string'
      ? String(formData.get('modelPassword')).trim()
      : ''

  if (modelEmailRaw && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(modelEmailRaw)) {
    redirect(
      '/dashboard/plataforma?error=' +
        encodeURIComponent('El correo para el Modelo Único de Presentación no es válido.')
    )
  }

  if (modelPasswordRaw && modelPasswordRaw.length < 8) {
    redirect(
      '/dashboard/plataforma?error=' +
        encodeURIComponent('La contraseña del Modelo Único debe tener al menos 8 caracteres.')
    )
  }

  const ok = await asegurarModeloPresentacionDemo({
    forceResync: true,
    ...(modelEmailRaw ? { modelEmail: modelEmailRaw } : {}),
    ...(modelPasswordRaw ? { modelPassword: modelPasswordRaw } : {}),
  })
  const modeloCount = ok ? (await listarResidenciasModeloDemo()).length : 0

  await logAudit({
    actorId: superAdmin.id,
    actorRole: 'SUPERADMIN',
    action: 'update',
    entity: 'modelo_presentacion_demo',
    entityId: 'modelo-demo-group',
    newValue: {
      ok,
      modeloCount,
      modelEmailUpdated: Boolean(modelEmailRaw),
      modelPasswordRotated: Boolean(modelPasswordRaw),
    },
    reason: modelPasswordRaw
      ? 'Actualización de credenciales y sincronización del Modelo Único de Presentación'
      : 'Verificación y sincronización manual del Modelo Único de Presentación para compradores',
  })

  revalidatePath('/dashboard/plataforma')
  revalidatePath('/dashboard')

  redirect(
    ok
      ? '/dashboard/plataforma?ok=' +
          encodeURIComponent(
            modelPasswordRaw
              ? `Credenciales del Modelo Único actualizadas de forma segura y ${modeloCount} interfaces sincronizadas.`
              : `Modelo Único de Presentación verificado y sincronizado (${modeloCount} interfaces activas sin alterar las cuentas protegidas).`
          )
      : '/dashboard/plataforma?error=' +
          encodeURIComponent('No se pudo inicializar el Modelo de Presentación.')
  )
}

export async function agregarResidenciaAModeloAction(params: {
  residencyId: string
  shortLabel?: string
  description?: string
}): Promise<{ ok: boolean; error?: string; message?: string }> {
  const superAdmin = await exigirSuperAdmin()
  const residencyId = String(params?.residencyId ?? '').trim()
  if (!residencyId) {
    return { ok: false, error: 'Residencia inválida.' }
  }

  const target = await prisma.residency.findUnique({
    where: { id: residencyId },
    include: {
      users: {
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          isActive: true,
        },
      },
    },
  })

  if (!target) {
    return { ok: false, error: 'La residencia no existe.' }
  }

  if (esResidenciaModeloDemo(target.slug, target.surgicalStatsExtra)) {
    return { ok: false, error: 'Esta interfaz ya pertenece al Modelo Único de Presentación.' }
  }

  if (PROTECTED_RESIDENCY_SLUGS.has(target.slug)) {
    return {
      ok: false,
      error: 'La residencia principal del sistema está protegida y no puede moverse al Modelo.',
    }
  }

  const tieneSuperAdmin = target.users.some((u) => u.role === 'SUPERADMIN')
  const tieneCorreoProtegido = target.users.some((u) =>
    PROTECTED_SOURCE_EMAILS.has(u.email.trim().toLowerCase())
  )
  if (tieneSuperAdmin || tieneCorreoProtegido) {
    return {
      ok: false,
      error: 'Esta residencia contiene cuentas protegidas y no puede moverse al Modelo.',
    }
  }

  await asegurarModeloPresentacionDemo().catch(() => false)
  const modeloUser = await obtenerUsuarioPrincipalModelo()

  const baseSuffix =
    target.slug.replace(/^modelo-demo-/, '').trim() || crearSlug(target.name) || `interfaz-${Date.now()}`
  let newSlug = `${MODELO_DEMO_SLUG_PREFIX}${baseSuffix}`
  const slugEnUso = await prisma.residency.findFirst({
    where: { slug: newSlug, id: { not: target.id } },
    select: { id: true },
  })
  if (slugEnUso) {
    newSlug = `${newSlug}-${randomInt(100, 1000)}`
  }

  const usersToSuspend = target.users
    .filter((u) => u.isActive && u.role !== 'SUPERADMIN' && (!modeloUser || u.id !== modeloUser.id))
    .map((u) => u.id)

  const prevMeta = extraerMetaModeloDemo(target.surgicalStatsExtra)
  const shortLabel =
    String(params?.shortLabel ?? '').trim() ||
    prevMeta.demoShortLabel ||
    target.name.replace(/^Modelo Demo\s*[—-]\s*/i, '').trim()
  const description =
    String(params?.description ?? '').trim() || prevMeta.demoDescription || target.specialty

  const demoOrigin = {
    originalSlug: target.slug,
    originalPlanName: target.planName,
    originalBillingMode: target.billingMode,
    originalMonthlyPriceUsd: target.monthlyPriceUsd,
    originalIndividualPriceUsd: target.individualPriceUsd,
    originalPlanStatus: target.planStatus,
    originalBillingContactEmail: target.billingContactEmail,
    suspendedUserIds: usersToSuspend,
    movedAt: new Date().toISOString(),
  }

  const nuevoExtra = fusionarSurgicalStatsExtra(target.surgicalStatsExtra, {
    isDemoModelInterface: true,
    demoModelGroup: 'PRESENTACION_COMPRADORES',
    demoShortLabel: shortLabel,
    demoDescription: description,
    demoOrigin,
  })

  try {
    await prisma.$transaction(async (tx) => {
      if (usersToSuspend.length > 0) {
        await tx.user.updateMany({
          where: { id: { in: usersToSuspend } },
          data: { isActive: false },
        })
      }

      await tx.residency.update({
        where: { id: target.id },
        data: {
          slug: newSlug,
          planName: 'Plan Presentación Comercial',
          billingMode: 'RESIDENCY',
          monthlyPriceUsd: 0,
          individualPriceUsd: 0,
          planStatus: 'ACTIVE',
          isActive: true,
          subscriptionEndsAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
          billingContactEmail: modeloUser?.email || MODELO_DEMO_EMAIL || 'sistema@modelo.local',
          surgicalStatsExtra: nuevoExtra as Prisma.InputJsonValue,
        },
      })
    })

    await logAudit({
      actorId: superAdmin.id,
      actorRole: 'SUPERADMIN',
      action: 'update',
      entity: 'residency_move_to_modelo',
      entityId: target.id,
      oldValue: {
        slug: target.slug,
        planName: target.planName,
        billingMode: target.billingMode,
        suspendedUsers: usersToSuspend.length,
      },
      newValue: {
        slug: newSlug,
        adoptedCredential: modeloUser?.email || MODELO_DEMO_EMAIL || null,
        shortLabel,
      },
      reason: `Residencia "${target.name}" movida exclusivamente al Modelo Único de Presentación (${usersToSuspend.length} cuenta(s) previa(s) pausada(s))`,
    })

    revalidatePath('/dashboard/plataforma')
    revalidatePath(`/dashboard/plataforma/residencia/${target.id}`)
    revalidatePath('/dashboard')
    revalidatePath('/dashboard/usuarios')
    revalidatePath('/dashboard/importar')
    revalidatePath('/dashboard/suscripcion')

    return {
      ok: true,
      message: modeloUser?.email
        ? `"${target.name}" ahora está exclusivamente dentro del Modelo de Presentación y usa la credencial ${modeloUser.email}.`
        : `"${target.name}" ahora está exclusivamente dentro del Modelo de Presentación.`,
    }
  } catch (err) {
    unstable_rethrow(err)
    console.error('[agregarResidenciaAModeloAction]', err)
    return {
      ok: false,
      error: 'Ocurrió un error al mover la interfaz al Modelo de Presentación.',
    }
  }
}

export async function sacarResidenciaDeModeloAction(params: {
  residencyId: string
  adminName?: string
  adminEmail?: string
  adminPassword?: string
  billingMode?: string
  monthlyPriceUsd?: number
  individualPriceUsd?: number
}): Promise<{ ok: boolean; error?: string; message?: string }> {
  const superAdmin = await exigirSuperAdmin()
  const residencyId = String(params?.residencyId ?? '').trim()
  if (!residencyId) {
    return { ok: false, error: 'Residencia inválida.' }
  }

  const target = await prisma.residency.findUnique({
    where: { id: residencyId },
    include: {
      users: {
        where: { role: { not: 'SUPERADMIN' } },
        select: { id: true, email: true, fullName: true, role: true, isActive: true },
      },
    },
  })

  if (!target) {
    return { ok: false, error: 'La interfaz no existe.' }
  }

  if (!esResidenciaModeloDemo(target.slug, target.surgicalStatsExtra)) {
    return { ok: false, error: 'Esta residencia ya es una residencia normal independiente.' }
  }

  const todasResidencias = await prisma.residency.findMany({
    where: { isActive: true },
    select: { id: true, slug: true, surgicalStatsExtra: true },
  })
  const otrasModelo = todasResidencias.filter(
    (r) => r.id !== target.id && esResidenciaModeloDemo(r.slug, r.surgicalStatsExtra)
  )
  if (otrasModelo.length === 0) {
    return {
      ok: false,
      error: 'No puedes convertir a normal la última interfaz activa del Modelo Único de Presentación.',
    }
  }

  const modeloUser = await obtenerUsuarioPrincipalModelo()
  const fallbackModelo =
    otrasModelo.find((r) => r.slug === 'modelo-demo-nefrologia') ?? otrasModelo[0]!

  const meta = extraerMetaModeloDemo(target.surgicalStatsExtra)
  const restorableIds = new Set(meta.demoOrigin?.suspendedUserIds ?? [])
  const usersToReactivate = target.users.filter(
    (u) => restorableIds.has(u.id) && (!modeloUser || u.id !== modeloUser.id)
  )
  const activeStandaloneUsers = target.users.filter(
    (u) => u.isActive && (!modeloUser || u.id !== modeloUser.id)
  )

  const adminName = String(params?.adminName ?? '').trim()
  const adminEmail = String(params?.adminEmail ?? '').trim().toLowerCase()
  const adminPassword = String(params?.adminPassword ?? '')
  const wantsNewAdmin =
    usersToReactivate.length === 0 && activeStandaloneUsers.length === 0

  if (wantsNewAdmin || adminEmail || adminName || adminPassword) {
    const passwordValida =
      adminPassword.length >= 8 && /[a-zA-Z]/.test(adminPassword) && /\d/.test(adminPassword)
    if (
      adminName.length < 3 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail) ||
      !passwordValida
    ) {
      return {
        ok: false,
        error:
          'Completa el nombre, correo válido y contraseña (mín. 8 caracteres con letras y números) del administrador inicial para convertirla en residencia normal.',
      }
    }

    const emailEnUso = await prisma.user.findFirst({
      where: { email: { equals: adminEmail, mode: 'insensitive' } },
      select: { id: true },
    })
    if (emailEnUso) {
      return {
        ok: false,
        error: 'Ya existe un usuario registrado con ese correo electrónico.',
      }
    }
  }

  const cleanNormalSlugBase =
    (meta.demoOrigin?.originalSlug && !meta.demoOrigin.originalSlug.startsWith(MODELO_DEMO_SLUG_PREFIX)
      ? meta.demoOrigin.originalSlug
      : target.slug.replace(/^modelo-demo-/, '').trim()) ||
    crearSlug(target.name) ||
    `residencia-${Date.now()}`

  let normalSlug = cleanNormalSlugBase
  const slugOcupado = await prisma.residency.findFirst({
    where: { slug: normalSlug, id: { not: target.id } },
    select: { id: true },
  })
  if (slugOcupado) {
    normalSlug = `${cleanNormalSlugBase}-${randomInt(100, 1000)}`
  }

  const hasOrigin = Boolean(meta.demoOrigin)
  const rawRequestedMode = String(params?.billingMode ?? 'RESIDENCY').trim().toUpperCase()
  const requestedPlanModalidad: PlanModalidad =
    rawRequestedMode === 'UNICO'
      ? 'UNICO'
      : rawRequestedMode === 'INDIVIDUAL'
        ? 'INDIVIDUAL'
        : 'GRUPAL'
  const restoredPlanModalidad: PlanModalidad =
    hasOrigin && meta.demoOrigin?.originalBillingMode
      ? parsePlanModalidad(
          extraerPlanModalidad({
            billingMode: meta.demoOrigin.originalBillingMode,
            surgicalStatsExtra: target.surgicalStatsExtra,
          })
        )
      : requestedPlanModalidad
  const restoredPlanName =
    meta.demoOrigin?.originalPlanName ||
    (restoredPlanModalidad === 'UNICO' ? 'Plan Único Personal' : 'Plan Residencia Mensual')
  const restoredBillingMode =
    hasOrigin && meta.demoOrigin?.originalBillingMode
      ? parseBillingMode(meta.demoOrigin.originalBillingMode)
      : billingModeBaseDesdePlanModalidad(restoredPlanModalidad)
  const restoredMonthlyPrice =
    hasOrigin && typeof meta.demoOrigin?.originalMonthlyPriceUsd === 'number'
      ? meta.demoOrigin.originalMonthlyPriceUsd
      : Math.max(0, Math.round(Number(params?.monthlyPriceUsd ?? 49) || 0))
  const restoredIndividualPrice =
    hasOrigin && typeof meta.demoOrigin?.originalIndividualPriceUsd === 'number'
      ? meta.demoOrigin.originalIndividualPriceUsd
      : Math.max(0, Math.round(Number(params?.individualPriceUsd ?? 15) || 0))
  const restoredPlanStatus =
    hasOrigin && meta.demoOrigin?.originalPlanStatus
      ? parsePlanStatus(meta.demoOrigin.originalPlanStatus)
      : 'ACTIVE'
  const restoredContactEmail =
    (adminEmail || meta.demoOrigin?.originalBillingContactEmail || usersToReactivate[0]?.email || activeStandaloneUsers[0]?.email) ??
    target.billingContactEmail

  const extraCopy =
    target.surgicalStatsExtra &&
    typeof target.surgicalStatsExtra === 'object' &&
    !Array.isArray(target.surgicalStatsExtra)
      ? { ...(target.surgicalStatsExtra as Record<string, unknown>) }
      : {}
  extraCopy.isDemoModelInterface = false
  extraCopy.planModalidad = restoredPlanModalidad
  delete extraCopy.demoModelGroup
  delete extraCopy.demoOrigin
  delete extraCopy.demoShortLabel
  delete extraCopy.demoDescription

  const cleanDisplayName = target.name.replace(/^Modelo Demo\s*[—-]\s*/i, '').trim() || target.name

  try {
    const newHash = adminEmail && adminPassword ? await bcrypt.hash(adminPassword, 12) : null
    const en30Dias = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)

    await prisma.$transaction(async (tx) => {
      // Si el usuario único del Modelo estaba apuntando a esta residencia, reubicarlo a otra interfaz del Modelo
      if (modeloUser && modeloUser.residencyId === target.id) {
        await tx.user.update({
          where: { id: modeloUser.id },
          data: { residencyId: fallbackModelo.id },
        })
      }

      if (usersToReactivate.length > 0) {
        await tx.user.updateMany({
          where: { id: { in: usersToReactivate.map((u) => u.id) } },
          data: { isActive: true },
        })
      }

      if (newHash && adminEmail && adminName) {
        await tx.user.create({
          data: {
            fullName: adminName,
            email: adminEmail,
            passwordHash: newHash,
            role: 'ADMIN',
            residencyId: target.id,
            isActive: true,
            mustChangePassword: true,
            planStatus: 'ACTIVE',
            subscriptionEndsAt: restoredBillingMode === 'INDIVIDUAL' ? en30Dias : null,
          },
        })
      }

      await tx.residency.update({
        where: { id: target.id },
        data: {
          name: cleanDisplayName,
          slug: normalSlug,
          planName: restoredPlanName,
          billingMode: restoredBillingMode,
          maxActiveUsers: restoredPlanModalidad === 'UNICO' ? 1 : target.maxActiveUsers,
          monthlyPriceUsd: restoredMonthlyPrice,
          individualPriceUsd: restoredIndividualPrice,
          planStatus: restoredPlanStatus,
          isActive: restoredPlanStatus !== 'SUSPENDED',
          subscriptionEndsAt: en30Dias,
          billingContactEmail: restoredContactEmail,
          surgicalStatsExtra: extraCopy as Prisma.InputJsonValue,
        },
      })
    })

    await logAudit({
      actorId: superAdmin.id,
      actorRole: 'SUPERADMIN',
      action: 'update',
      entity: 'residency_remove_from_modelo',
      entityId: target.id,
      oldValue: {
        slug: target.slug,
        name: target.name,
      },
      newValue: {
        slug: normalSlug,
        name: cleanDisplayName,
        billingMode: restoredBillingMode,
        reactivatedUsers: usersToReactivate.length,
        createdAdminEmail: adminEmail || null,
      },
      reason: `Interfaz "${target.name}" convertida a residencia normal independiente`,
    })

    revalidatePath('/dashboard/plataforma')
    revalidatePath(`/dashboard/plataforma/residencia/${target.id}`)
    revalidatePath('/dashboard')
    revalidatePath('/dashboard/usuarios')
    revalidatePath('/dashboard/importar')
    revalidatePath('/dashboard/suscripcion')

    return {
      ok: true,
      message:
        usersToReactivate.length > 0
          ? `"${cleanDisplayName}" volvió a ser una residencia normal (${usersToReactivate.length} usuario(s) previo(s) reactivado(s)).`
          : adminEmail
            ? `"${cleanDisplayName}" ahora es una residencia normal independiente con administrador ${adminEmail}.`
            : `"${cleanDisplayName}" ahora es una residencia normal independiente.`,
    }
  } catch (err) {
    unstable_rethrow(err)
    console.error('[sacarResidenciaDeModeloAction]', err)
    return {
      ok: false,
      error: 'Ocurrió un error al convertir la interfaz en residencia normal.',
    }
  }
}

export async function eliminarResidenciaCompletaAction(params: {
  residencyId: string
  superAdminPassword: string
}): Promise<{ ok: boolean; error?: string; message?: string }> {
  const superAdmin = await exigirSuperAdmin()

  const residencyId = String(params?.residencyId ?? '').trim()
  const password = String(params?.superAdminPassword ?? '')

  if (!residencyId) {
    return { ok: false, error: 'Residencia inválida.' }
  }
  if (!password) {
    return { ok: false, error: 'Ingresa la contraseña de SuperAdmin para confirmar.' }
  }

  const adminRecord = await prisma.user.findUnique({
    where: { id: superAdmin.id },
    select: { id: true, email: true, passwordHash: true, isActive: true, role: true },
  })

  if (!adminRecord || !adminRecord.isActive || adminRecord.role !== 'SUPERADMIN') {
    return { ok: false, error: 'Permisos de SuperAdmin inválidos.' }
  }

  const passwordValida = await bcrypt.compare(password, adminRecord.passwordHash)
  if (!passwordValida) {
    await logAudit({
      actorId: superAdmin.id,
      actorRole: 'SUPERADMIN',
      action: 'residency_delete_auth_failed',
      entity: 'residency',
      entityId: residencyId,
      reason: 'Intento fallido de eliminación de residencia por contraseña incorrecta de SuperAdmin',
    }).catch(() => null)
    return { ok: false, error: 'La contraseña de SuperAdmin es incorrecta.' }
  }

  const target = await prisma.residency.findUnique({
    where: { id: residencyId },
    select: {
      id: true,
      name: true,
      slug: true,
      interfaceMode: true,
      specialty: true,
      surgicalStatsExtra: true,
      _count: {
        select: {
          users: { where: { role: { not: 'SUPERADMIN' } } },
          patients: true,
          episodes: true,
          consultations: true,
          payments: true,
        },
      },
    },
  })

  if (!target) {
    return { ok: false, error: 'La residencia ya no existe o fue eliminada.' }
  }

  try {
    const esTargetModelo = esResidenciaModeloDemo(target.slug, target.surgicalStatsExtra)
    await prisma.$transaction(async (tx) => {
      if (esTargetModelo) {
        const todasActivas = await tx.residency.findMany({
          where: { isActive: true, id: { not: target.id } },
          select: { id: true, slug: true, surgicalStatsExtra: true },
        })
        const otraModelo =
          todasActivas.find((r) => r.slug === 'modelo-demo-nefrologia') ??
          todasActivas.find((r) => esResidenciaModeloDemo(r.slug, r.surgicalStatsExtra))

        if (otraModelo) {
          const modeloUserEnTarget = await tx.user.findFirst({
            where: {
              residencyId: target.id,
              isActive: true,
              role: { not: 'SUPERADMIN' },
            },
            select: { id: true },
          })
          if (modeloUserEnTarget) {
            await tx.user.update({
              where: { id: modeloUserEnTarget.id },
              data: { residencyId: otraModelo.id },
            })
          }
        }
      }

      const [usersRows, patientsRows, episodesRows] = await Promise.all([
        tx.user.findMany({
          where: { residencyId, role: { not: 'SUPERADMIN' } },
          select: { id: true },
        }),
        tx.patient.findMany({
          where: { residencyId },
          select: { id: true },
        }),
        tx.episode.findMany({
          where: { residencyId },
          select: { id: true },
        }),
      ])

      const userIds = usersRows.map((u) => u.id)
      const patientIds = patientsRows.map((p) => p.id)

      // Incluir episodios que apunten a pacientes de la residencia
      const extraEpisodes =
        patientIds.length > 0
          ? await tx.episode.findMany({
              where: { patientId: { in: patientIds } },
              select: { id: true },
            })
          : []
      const episodeIds = Array.from(
        new Set([...episodesRows.map((e) => e.id), ...extraEpisodes.map((e) => e.id)])
      )

      if (episodeIds.length > 0) {
        await tx.episodeDrainEntry.deleteMany({
          where: { drain: { episodeId: { in: episodeIds } } },
        })
        await tx.episodeDrain.deleteMany({ where: { episodeId: { in: episodeIds } } })
        await tx.baseDepartmentPlanEntry.deleteMany({ where: { episodeId: { in: episodeIds } } })
        await tx.episodeAntibiotic.deleteMany({ where: { episodeId: { in: episodeIds } } })
        await tx.surgicalProfile.deleteMany({ where: { episodeId: { in: episodeIds } } })
        await tx.internalMedicineProfile.deleteMany({ where: { episodeId: { in: episodeIds } } })
        await tx.hematologyProfile.deleteMany({ where: { episodeId: { in: episodeIds } } })
        await tx.emergencyProfile.deleteMany({ where: { episodeId: { in: episodeIds } } })
        await tx.importantAlert.deleteMany({ where: { episodeId: { in: episodeIds } } })
        await tx.gfrRecord.deleteMany({ where: { episodeId: { in: episodeIds } } })
        await tx.labReport.deleteMany({ where: { episodeId: { in: episodeIds } } })
        await tx.studyReport.deleteMany({ where: { episodeId: { in: episodeIds } } })
        await tx.vascularAccess.deleteMany({ where: { episodeId: { in: episodeIds } } })
        await tx.note.deleteMany({ where: { episodeId: { in: episodeIds } } })
        await tx.vitalSign.deleteMany({ where: { episodeId: { in: episodeIds } } })
        await tx.handoff.deleteMany({ where: { episodeId: { in: episodeIds } } })
        await tx.task.deleteMany({ where: { episodeId: { in: episodeIds } } })
      }

      await tx.woundCareLog.deleteMany({ where: { woundCare: { residencyId } } })
      await tx.woundCare.deleteMany({ where: { residencyId } })
      await tx.surgicalDevice.deleteMany({
        where: {
          OR: [
            { residencyId },
            ...(episodeIds.length > 0 ? [{ episodeId: { in: episodeIds } }] : []),
          ],
        },
      })

      if (episodeIds.length > 0 || patientIds.length > 0) {
        await tx.viralSerology.deleteMany({
          where: {
            OR: [
              ...(episodeIds.length > 0 ? [{ episodeId: { in: episodeIds } }] : []),
              ...(patientIds.length > 0 ? [{ patientId: { in: patientIds } }] : []),
            ],
          },
        })
        await tx.allergy.deleteMany({
          where: {
            OR: [
              ...(episodeIds.length > 0 ? [{ episodeId: { in: episodeIds } }] : []),
              ...(patientIds.length > 0 ? [{ patientId: { in: patientIds } }] : []),
            ],
          },
        })
      }

      if (patientIds.length > 0) {
        await tx.medicalHistory.deleteMany({ where: { patientId: { in: patientIds } } })
      }

      await tx.hemodialysisItem.deleteMany({ where: { residencyId } })
      await tx.biopsyRecord.deleteMany({
        where: {
          OR: [
            { residencyId },
            ...(patientIds.length > 0 ? [{ patientId: { in: patientIds } }] : []),
          ],
        },
      })
      await tx.outpatientHemodialysis.deleteMany({
        where: {
          OR: [
            { residencyId },
            ...(patientIds.length > 0 ? [{ patientId: { in: patientIds } }] : []),
          ],
        },
      })
      await tx.consultation.deleteMany({
        where: {
          OR: [
            { residencyId },
            ...(patientIds.length > 0 ? [{ patientId: { in: patientIds } }] : []),
            ...(userIds.length > 0 ? [{ doctorId: { in: userIds } }] : []),
          ],
        },
      })

      await tx.episode.deleteMany({
        where: {
          OR: [
            { residencyId },
            ...(episodeIds.length > 0 ? [{ id: { in: episodeIds } }] : []),
            ...(userIds.length > 0 ? [{ responsibleId: { in: userIds } }] : []),
          ],
        },
      })

      await tx.patient.deleteMany({
        where: {
          OR: [
            { residencyId },
            ...(patientIds.length > 0 ? [{ id: { in: patientIds } }] : []),
          ],
        },
      })

      await tx.subscriptionPayment.deleteMany({
        where: {
          OR: [
            { residencyId },
            ...(userIds.length > 0 ? [{ userId: { in: userIds } }] : []),
          ],
        },
      })

      // Limpiar logs de auditoría cuyos actores/pacientes/episodios pertenecían exclusivamente a la residencia eliminada
      if (userIds.length > 0 || patientIds.length > 0 || episodeIds.length > 0) {
        await tx.auditLog.deleteMany({
          where: {
            OR: [
              ...(userIds.length > 0 ? [{ actorId: { in: userIds } }] : []),
              ...(patientIds.length > 0 ? [{ patientId: { in: patientIds } }] : []),
              ...(episodeIds.length > 0 ? [{ episodeId: { in: episodeIds } }] : []),
            ],
          },
        })
      }

      // Nunca eliminar una cuenta SUPERADMIN si por alguna razón estaba ligada a la residencia
      await tx.user.updateMany({
        where: { residencyId, role: 'SUPERADMIN' },
        data: { residencyId: null },
      })

      await tx.user.deleteMany({
        where: { residencyId, role: { not: 'SUPERADMIN' } },
      })

      await tx.residency.delete({ where: { id: residencyId } })
    })

    await logAudit({
      actorId: superAdmin.id,
      actorRole: 'SUPERADMIN',
      action: 'delete',
      entity: 'residency',
      entityId: target.id,
      oldValue: {
        name: target.name,
        slug: target.slug,
        interfaceMode: target.interfaceMode,
        specialty: target.specialty,
        counts: target._count,
      },
      reason: `Eliminación completa de residencia "${target.name}" (${target.slug}) confirmada con contraseña de SuperAdmin`,
    })

    revalidatePath('/dashboard/plataforma')
    revalidatePath('/dashboard')

    return {
      ok: true,
      message: `Residencia "${target.name}" eliminada completamente (${target._count.users} usuario(s), ${target._count.patients} paciente(s) y ${target._count.episodes + target._count.consultations} registro(s) clínicos).`,
    }
  } catch (err) {
    unstable_rethrow(err)
    console.error('[eliminarResidenciaCompletaAction]', err)
    return {
      ok: false,
      error: 'Ocurrió un error al eliminar la residencia completa. Intenta nuevamente.',
    }
  }
}

async function aplicarPermisoImportadorUsuario(params: {
  superAdminId: string
  userId: string
  enabled: boolean
}): Promise<{
  ok: boolean
  error?: string
  message?: string
  residencyId?: string
  fullName?: string
  enabled?: boolean
}> {
  const userId = String(params.userId ?? '').trim()
  if (!userId) {
    return { ok: false, error: 'Selecciona un usuario válido.' }
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      isActive: true,
      residencyId: true,
      residency: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  })

  if (!targetUser || !targetUser.isActive) {
    return { ok: false, error: 'El usuario no existe o está desactivado.' }
  }

  if (targetUser.role === 'SUPERADMIN') {
    return { ok: false, error: 'El SuperAdmin ya tiene acceso total al importador.' }
  }

  if (!targetUser.residencyId || !targetUser.residency) {
    return { ok: false, error: 'El usuario no tiene una residencia asignada.' }
  }

  const residencyId = targetUser.residencyId
  const enabled = Boolean(params.enabled)

  await actualizarSurgicalStatsExtraConLock(residencyId, (actualExtra) => {
    const actuales = extraerUsuariosImportador(actualExtra)
    const siguiente = enabled
      ? Array.from(new Set([...actuales, targetUser.id]))
      : actuales.filter((id) => id !== targetUser.id)
    return {
      patch: {
        importerEnabledUserIds: siguiente,
      },
    }
  })

  await logAudit({
    actorId: params.superAdminId,
    actorRole: 'SUPERADMIN',
    action: 'update',
    entity: 'residency_importer_permission',
    entityId: targetUser.id,
    newValue: {
      userId: targetUser.id,
      email: targetUser.email,
      residencyId,
      residencyName: targetUser.residency.name,
      enabled,
    },
    reason: enabled
      ? `SuperAdmin habilitó el importador clínico a ${targetUser.fullName} (${targetUser.residency.name})`
      : `SuperAdmin revocó el importador clínico a ${targetUser.fullName} (${targetUser.residency.name})`,
  })

  revalidatePath('/dashboard/plataforma')
  revalidatePath(`/dashboard/plataforma/residencia/${residencyId}`)
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/importar')

  return {
    ok: true,
    residencyId,
    fullName: targetUser.fullName,
    enabled,
    message: enabled
      ? `Importador clínico habilitado para ${targetUser.fullName} (${targetUser.residency.name}).`
      : `Importador clínico revocado para ${targetUser.fullName} (${targetUser.residency.name}).`,
  }
}

export async function togglePermisoImportadorUsuarioAction(params: {
  userId: string
  enabled: boolean
}): Promise<{ ok: boolean; error?: string; message?: string; enabled?: boolean }> {
  const superAdmin = await exigirSuperAdmin()
  const res = await aplicarPermisoImportadorUsuario({
    superAdminId: superAdmin.id,
    userId: params?.userId ?? '',
    enabled: Boolean(params?.enabled),
  })
  if (!res.ok) {
    return { ok: false, error: res.error }
  }
  return {
    ok: true,
    message: res.message,
    enabled: res.enabled,
  }
}

export async function togglePermisoImportadorFormAction(formData: FormData): Promise<void> {
  const superAdmin = await exigirSuperAdmin()
  const userId = String(formData.get('userId') ?? '').trim()
  const residencyId = String(formData.get('residencyId') ?? '').trim()
  const enabled = String(formData.get('enabled') ?? '') === 'true'
  const redirectTo = String(formData.get('redirectTo') ?? '').trim()

  const res = await aplicarPermisoImportadorUsuario({
    superAdminId: superAdmin.id,
    userId,
    enabled,
  })

  const fallbackUrl = residencyId
    ? `/dashboard/plataforma/residencia/${residencyId}`
    : '/dashboard/plataforma'
  const baseRedirect = redirectTo.startsWith('/dashboard/plataforma') ? redirectTo : fallbackUrl

  if (!res.ok) {
    redirect(`${baseRedirect}?error=${encodeURIComponent(res.error || 'Error al actualizar permiso.')}`)
  }

  redirect(`${baseRedirect}?ok=${encodeURIComponent(res.message || 'Permiso actualizado.')}`)
}

function generarClaveTemporalSuperAdmin(largo = 10): string {
  const letrasMayus = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const letrasMinus = 'abcdefghijkmnopqrstuvwxyz'
  const digitos = '23456789'
  const todos = letrasMayus + letrasMinus + digitos
  const chars = [
    letrasMayus[randomInt(letrasMayus.length)]!,
    letrasMinus[randomInt(letrasMinus.length)]!,
    digitos[randomInt(digitos.length)]!,
  ]
  while (chars.length < largo) {
    chars.push(todos[randomInt(todos.length)]!)
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    const tmp = chars[i]!
    chars[i] = chars[j]!
    chars[j] = tmp
  }
  return chars.join('')
}

export async function restablecerPasswordUsuarioSuperAdminAction(params: {
  userId: string
  newPassword?: string
  generateRandom?: boolean
  requireChange?: boolean
}): Promise<{
  ok: boolean
  error?: string
  message?: string
  password?: string
  fullName?: string
  email?: string
  role?: string
  residencyName?: string
  requireChange?: boolean
}> {
  const superAdmin = await exigirSuperAdmin()
  const userId = String(params?.userId ?? '').trim()
  if (!userId) {
    return { ok: false, error: 'Selecciona un usuario válido.' }
  }

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      isActive: true,
      residencyId: true,
      residency: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  })

  if (!target) {
    return { ok: false, error: 'Usuario no encontrado.' }
  }
  if (target.role === 'SUPERADMIN') {
    return {
      ok: false,
      error: 'No se puede restablecer una cuenta SUPERADMIN desde este formulario; usa "Mi Perfil".',
    }
  }

  const usarAleatoria = Boolean(params?.generateRandom)
  const rawPassword = String(params?.newPassword ?? '').trim()
  const passwordFinal = usarAleatoria || !rawPassword ? generarClaveTemporalSuperAdmin(10) : rawPassword

  if (
    passwordFinal.length < 8 ||
    !/[a-zA-Z]/.test(passwordFinal) ||
    !/\d/.test(passwordFinal)
  ) {
    return {
      ok: false,
      error: 'La contraseña debe tener al menos 8 caracteres, incluyendo letras y números.',
    }
  }

  const requireChange = params?.requireChange !== false
  const passwordHash = await bcrypt.hash(passwordFinal, 12)

  await prisma.user.update({
    where: { id: target.id },
    data: {
      passwordHash,
      mustChangePassword: requireChange,
    },
  })

  await logAudit({
    actorId: superAdmin.id,
    actorRole: 'SUPERADMIN',
    action: 'update',
    entity: 'user_password_reset',
    entityId: target.id,
    newValue: {
      userId: target.id,
      email: target.email,
      role: String(target.role),
      residencyId: target.residencyId,
      residencyName: target.residency?.name ?? null,
      requireChange,
      generatedRandom: usarAleatoria || !rawPassword,
    },
    reason: `SuperAdmin restableció la contraseña de ${target.fullName} (${target.email} · ${target.role})`,
  })

  revalidatePath('/dashboard/plataforma')
  if (target.residencyId) {
    revalidatePath(`/dashboard/plataforma/residencia/${target.residencyId}`)
  }
  revalidatePath('/dashboard/usuarios')

  return {
    ok: true,
    password: passwordFinal,
    fullName: target.fullName,
    email: target.email,
    role: String(target.role),
    residencyName: target.residency?.name ?? 'Sin residencia',
    requireChange,
    message: `Contraseña restablecida para ${target.fullName} (${target.email}).`,
  }
}

export async function toggleOnboardingBillingResidencia(formData: FormData): Promise<void> {
  const superAdmin = await exigirSuperAdmin()
  const residencyId = String(formData.get('residencyId') ?? '').trim()
  const enabled = String(formData.get('enabled') ?? '') === 'true'
  const redirectTo = String(formData.get('redirectTo') ?? '/dashboard/plataforma').trim()
  const safeRedirect = redirectTo.startsWith('/dashboard/plataforma')
    ? redirectTo
    : '/dashboard/plataforma'

  if (!residencyId) return

  const actual = await prisma.residency.findUnique({
    where: { id: residencyId },
    select: { id: true, name: true, surgicalStatsExtra: true },
  })
  if (!actual) return

  const prev = extraerOnboardingBillingResidencia(actual.surgicalStatsExtra)
  const nextExtra = fusionarOnboardingBillingResidenciaExtra(actual.surgicalStatsExtra, {
    required: enabled,
    registrationFeeUsd: ONBOARDING_REGISTRATION_FEE_USD,
    trialDays: ONBOARDING_TRIAL_DAYS,
    completed: enabled ? false : prev.completed,
    ...(enabled
      ? { completedAt: null, selectedMonths: null, subscriptionId: null, completedBy: null }
      : {}),
  })

  await prisma.residency.update({
    where: { id: actual.id },
    data: {
      surgicalStatsExtra: {
        ...nextExtra,
        ...(enabled ? { autoBillAfterTrial: true } : {}),
      } as Prisma.InputJsonValue,
    },
  })

  await logAudit({
    actorId: superAdmin.id,
    actorRole: 'SUPERADMIN',
    action: 'update',
    entity: 'residency_onboarding_billing',
    entityId: actual.id,
    newValue: { required: enabled, registrationFeeUsd: ONBOARDING_REGISTRATION_FEE_USD, trialDays: ONBOARDING_TRIAL_DAYS },
    reason: enabled
      ? `SuperAdmin activó requisito de Plan + Pago de registro ($1 USD) + 15d prueba en "${actual.name}"`
      : `SuperAdmin desactivó requisito de Plan + Pago de registro en "${actual.name}"`,
  })

  revalidatePath('/dashboard/plataforma')
  revalidatePath(`/dashboard/plataforma/residencia/${actual.id}`)
  revalidatePath('/dashboard/perfil')
  revalidatePath('/dashboard')

  const sep = safeRedirect.includes('?') ? '&' : '?'
  redirect(
    `${safeRedirect}${sep}ok=${encodeURIComponent(
      enabled
        ? `Activado en "${actual.name}": al entrar por primera vez deberá elegir plan, registrar tarjeta/PayPal ($1 USD pago por registro) e iniciar 15 días gratis.`
        : `Desactivado en "${actual.name}": ya no exigirá plan ni pago de registro en el primer inicio.`
    )}`
  )
}

export async function toggleOnboardingBillingUsuario(formData: FormData): Promise<void> {
  const superAdmin = await exigirSuperAdmin()
  const residencyId = String(formData.get('residencyId') ?? '').trim()
  const userId = String(formData.get('userId') ?? '').trim()
  const enabled = String(formData.get('enabled') ?? '') === 'true'
  const redirectTo = String(
    formData.get('redirectTo') ??
      (residencyId ? `/dashboard/plataforma/residencia/${residencyId}` : '/dashboard/plataforma')
  ).trim()
  const safeRedirect = redirectTo.startsWith('/dashboard/plataforma')
    ? redirectTo
    : '/dashboard/plataforma'

  if (!userId) return

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, fullName: true, email: true, residencyId: true, role: true },
  })
  if (!target || target.role === 'SUPERADMIN') return

  const prev = await obtenerOnboardingBillingUsuario(target.id)
  await guardarOnboardingBillingUsuario(target.id, {
    ...prev,
    required: enabled,
    registrationFeeUsd: ONBOARDING_REGISTRATION_FEE_USD,
    trialDays: ONBOARDING_TRIAL_DAYS,
    completed: enabled ? false : prev.completed,
    ...(enabled
      ? { completedAt: null, selectedMonths: null, subscriptionId: null, completedBy: null }
      : {}),
  })

  await logAudit({
    actorId: superAdmin.id,
    actorRole: 'SUPERADMIN',
    action: 'update',
    entity: 'user_onboarding_billing',
    entityId: target.id,
    newValue: { userId: target.id, email: target.email, required: enabled },
    reason: enabled
      ? `SuperAdmin activó requisito de Plan + Pago de registro ($1 USD) + 15d prueba para ${target.email}`
      : `SuperAdmin desactivó requisito de Plan + Pago de registro para ${target.email}`,
  })

  revalidatePath('/dashboard/plataforma')
  if (target.residencyId) {
    revalidatePath(`/dashboard/plataforma/residencia/${target.residencyId}`)
  }
  revalidatePath('/dashboard/perfil')
  revalidatePath('/dashboard')

  const sep = safeRedirect.includes('?') ? '&' : '?'
  redirect(
    `${safeRedirect}${sep}ok=${encodeURIComponent(
      enabled
        ? `Activado para ${target.fullName}: al iniciar sesión deberá elegir plan y registrar tarjeta/PayPal ($1 USD pago por registro) antes de entrar.`
        : `Desactivado para ${target.fullName}.`
    )}`
  )
}



