import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { asegurarEnumHemodialisis } from '@/lib/hemodialisis-bootstrap'
import { asegurarEnumCardiologia } from '@/lib/cardiologia-bootstrap'
import { asegurarEnumPsiquiatria } from '@/lib/psiquiatria-bootstrap'
import {
  resolverEspecialidadClinica,
  valorSelectorInterfaz,
  type EspecialidadClinica,
} from '@/lib/especialidad-clinica'
import type { InterfaceMode, Prisma } from '@/generated/prisma'

export const MODELO_DEMO_EMAIL = (process.env.NEXO_DEMO_MODEL_EMAIL || '')
  .trim()
  .toLowerCase()

export const MODELO_DEMO_PASSWORD = (
  process.env.NEXO_DEMO_MODEL_PASSWORD || ''
).trim()

export const MODELO_DEMO_COOKIE_NAME = 'nexo_modelo_residency_id'
export const MODELO_DEMO_SLUG_PREFIX = 'modelo-demo-'
const MODELO_SYSTEM_ACTOR = 'sistema@modelo.local'
const MODELO_ACTOR = MODELO_DEMO_EMAIL || MODELO_SYSTEM_ACTOR

/**
 * Cuentas y residencias protegidas que NUNCA deben modificarse,
 * leerse como plantilla ni tocarse bajo ningún concepto.
 */
export const PROTECTED_RESIDENCY_SLUGS = new Set([
  'residencia-principal',
])

export const PROTECTED_SOURCE_EMAILS = new Set([
  'hrjpp@minterna.com',
  'loydaparedes@psiquiatria.com',
  'admin@hospital.test',
  'superadmin@nexo.test',
])

export type ModeloInterfaceDef = {
  slug: string
  name: string
  shortLabel: string
  specialty: string
  interfaceMode: InterfaceMode
  sourceEmails: string[]
  isNewNephrology?: boolean
}

export const MODELO_INTERFACES: ModeloInterfaceDef[] = [
  {
    slug: 'modelo-demo-nefrologia',
    name: 'Modelo Demo — Nefrología (Hospitalización Nueva)',
    shortLabel: 'Nefrología',
    specialty: 'Nefrología Hospitalaria',
    interfaceMode: 'HOSPITALIZACION',
    sourceEmails: [], // Siempre nueva e independiente: nunca lee residencia-principal
    isNewNephrology: true,
  },
  {
    slug: 'modelo-demo-medicina-interna',
    name: 'Modelo Demo — Medicina Interna',
    shortLabel: 'Med. Interna',
    specialty: 'Medicina Interna',
    interfaceMode: 'MEDICINA_INTERNA',
    sourceEmails: ['admin@minterna.com'],
  },
  {
    slug: 'modelo-demo-consultas',
    name: 'Modelo Demo — Consulta de Nefrología',
    shortLabel: 'Consulta Nefro',
    specialty: 'Consulta Externa de Nefrología',
    interfaceMode: 'CONSULTAS',
    sourceEmails: ['admin.consulta@hospital.test'],
  },
  {
    slug: 'modelo-demo-cirugia',
    name: 'Modelo Demo — Cirugía',
    shortLabel: 'Cirugía',
    specialty: 'Cirugía General y Quirúrgicos',
    interfaceMode: 'CIRUGIA',
    sourceEmails: ['admin@cirugia.com', 'admin@quirurgicos.com'],
  },
  {
    slug: 'modelo-demo-ortopedia',
    name: 'Modelo Demo — Ortopedia',
    shortLabel: 'Ortopedia',
    specialty: 'Ortopedia y Traumatología',
    interfaceMode: 'ORTOPEDIA',
    sourceEmails: ['admin@ortopedia.com'],
  },
  {
    slug: 'modelo-demo-emergencia',
    name: 'Modelo Demo — Emergencia',
    shortLabel: 'Emergencia',
    specialty: 'Medicina de Emergencia y Trauma',
    interfaceMode: 'EMERGENCIA',
    sourceEmails: ['admin@emergencia.com'],
  },
  {
    slug: 'modelo-demo-hematologia',
    name: 'Modelo Demo — Hematología',
    shortLabel: 'Hematología',
    specialty: 'Hematología Clínica',
    interfaceMode: 'HEMATOLOGIA',
    sourceEmails: ['admin@hematologia.com'],
  },
  {
    slug: 'modelo-demo-hemodialisis',
    name: 'Modelo Demo — Hemodiálisis Ambulatoria',
    shortLabel: 'Hemodiálisis',
    specialty: 'Unidad de Hemodiálisis Ambulatoria',
    interfaceMode: 'HEMODIALISIS',
    sourceEmails: ['admin.hd@hospital.test', 'hd@hospital.test'],
  },
  {
    slug: 'modelo-demo-cardiologia',
    name: 'Modelo Demo — Cardiología',
    shortLabel: 'Cardiología',
    specialty: 'Cardiología Clínica / UCI Coronaria',
    interfaceMode: 'CARDIOLOGIA',
    sourceEmails: ['admin@cardiologia.com'],
  },
  {
    slug: 'modelo-demo-consulta-cardiologia',
    name: 'Modelo Demo — Consulta Cardiología',
    shortLabel: 'Consulta Cardio',
    specialty: 'Consulta Externa de Cardiología',
    interfaceMode: 'CONSULTAS',
    sourceEmails: ['admin@consultacardiologia.com'],
  },
  {
    slug: 'modelo-demo-psiquiatria',
    name: 'Modelo Demo — Psiquiatría',
    shortLabel: 'Psiquiatría',
    specialty: 'Psiquiatría Clínica',
    interfaceMode: 'PSIQUIATRIA',
    sourceEmails: ['admin@psiquiatria.com'],
  },
  {
    slug: 'modelo-demo-consulta-unico',
    name: 'Modelo Demo — Consulta Único',
    shortLabel: 'Consulta Único',
    specialty: 'Especialidad personalizable',
    interfaceMode: 'CONSULTAS',
    sourceEmails: [],
  },
]

const ALLOWED_SLUGS_SET = new Set(MODELO_INTERFACES.map((m) => m.slug))

export function extraerMetaModeloDemo(surgicalStatsExtra: unknown): {
  isDemoModelInterface?: boolean
  demoModelGroup?: string
  interfaceKey?: string
  demoShortLabel?: string
  demoDescription?: string
  demoOrigin?: {
    originalSlug?: string
    originalPlanName?: string
    originalBillingMode?: string
    originalMonthlyPriceUsd?: number
    originalIndividualPriceUsd?: number
    originalPlanStatus?: string
    originalBillingContactEmail?: string | null
    suspendedUserIds?: string[]
    movedAt?: string
  }
} {
  if (!surgicalStatsExtra || typeof surgicalStatsExtra !== 'object' || Array.isArray(surgicalStatsExtra)) {
    return {}
  }
  const obj = surgicalStatsExtra as Record<string, unknown>
  const rawOrigin =
    obj.demoOrigin && typeof obj.demoOrigin === 'object' && !Array.isArray(obj.demoOrigin)
      ? (obj.demoOrigin as Record<string, unknown>)
      : null

  return {
    isDemoModelInterface:
      typeof obj.isDemoModelInterface === 'boolean' ? obj.isDemoModelInterface : undefined,
    demoModelGroup: typeof obj.demoModelGroup === 'string' ? obj.demoModelGroup : undefined,
    interfaceKey: typeof obj.interfaceKey === 'string' ? obj.interfaceKey : undefined,
    demoShortLabel: typeof obj.demoShortLabel === 'string' ? obj.demoShortLabel : undefined,
    demoDescription: typeof obj.demoDescription === 'string' ? obj.demoDescription : undefined,
    demoOrigin: rawOrigin
      ? {
          originalSlug: typeof rawOrigin.originalSlug === 'string' ? rawOrigin.originalSlug : undefined,
          originalPlanName:
            typeof rawOrigin.originalPlanName === 'string' ? rawOrigin.originalPlanName : undefined,
          originalBillingMode:
            typeof rawOrigin.originalBillingMode === 'string' ? rawOrigin.originalBillingMode : undefined,
          originalMonthlyPriceUsd:
            typeof rawOrigin.originalMonthlyPriceUsd === 'number'
              ? rawOrigin.originalMonthlyPriceUsd
              : undefined,
          originalIndividualPriceUsd:
            typeof rawOrigin.originalIndividualPriceUsd === 'number'
              ? rawOrigin.originalIndividualPriceUsd
              : undefined,
          originalPlanStatus:
            typeof rawOrigin.originalPlanStatus === 'string' ? rawOrigin.originalPlanStatus : undefined,
          originalBillingContactEmail:
            typeof rawOrigin.originalBillingContactEmail === 'string' ||
            rawOrigin.originalBillingContactEmail === null
              ? rawOrigin.originalBillingContactEmail
              : undefined,
          suspendedUserIds: Array.isArray(rawOrigin.suspendedUserIds)
            ? rawOrigin.suspendedUserIds.filter((x): x is string => typeof x === 'string' && x.length > 0)
            : undefined,
          movedAt: typeof rawOrigin.movedAt === 'string' ? rawOrigin.movedAt : undefined,
        }
      : undefined,
  }
}

export function esUsuarioModeloDemo(
  email?: string | null,
  residencySlug?: string | null,
  surgicalStatsExtra?: unknown
): boolean {
  if (esResidenciaModeloDemo(residencySlug, surgicalStatsExtra)) return true
  if (!email || !MODELO_DEMO_EMAIL) return false
  return email.trim().toLowerCase() === MODELO_DEMO_EMAIL
}

export function esResidenciaModeloDemo(
  slug?: string | null,
  surgicalStatsExtra?: unknown
): boolean {
  const meta = extraerMetaModeloDemo(surgicalStatsExtra)
  if (meta.isDemoModelInterface === true) return true
  if (meta.isDemoModelInterface === false) return false
  if (!slug) return false
  return ALLOWED_SLUGS_SET.has(slug) || slug.startsWith(MODELO_DEMO_SLUG_PREFIX)
}

const globalForModeloCookie = globalThis as typeof globalThis & {
  __nexoModeloCookieSecret?: string
}

function getCookieSecret(): string {
  const configured =
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    process.env.MODELO_DEMO_COOKIE_SECRET
  if (configured && configured.length >= 16) return configured
  if (!globalForModeloCookie.__nexoModeloCookieSecret) {
    globalForModeloCookie.__nexoModeloCookieSecret = crypto.randomBytes(32).toString('hex')
  }
  return globalForModeloCookie.__nexoModeloCookieSecret
}

export function firmarResidenciaModeloCookie(residencyId: string): string {
  const cleanId = residencyId.trim()
  const sig = crypto
    .createHmac('sha256', getCookieSecret())
    .update(cleanId)
    .digest('hex')
    .slice(0, 32)
  return `${cleanId}.${sig}`
}

export function verificarResidenciaModeloCookie(rawValue?: string | null): string | null {
  if (!rawValue) return null
  const idx = rawValue.indexOf('.')
  if (idx <= 0) return null
  const residencyId = rawValue.slice(0, idx).trim()
  const providedSig = rawValue.slice(idx + 1).trim()
  if (!residencyId || !/^[a-f0-9]{32}$/i.test(providedSig)) return null

  const expected = crypto
    .createHmac('sha256', getCookieSecret())
    .update(residencyId)
    .digest('hex')
    .slice(0, 32)

  try {
    const a = Buffer.from(providedSig, 'hex')
    const b = Buffer.from(expected, 'hex')
    if (a.length !== b.length) return null
    return crypto.timingSafeEqual(a, b) ? residencyId : null
  } catch {
    return null
  }
}

let bootstrapEnCurso: Promise<boolean> | null = null

export async function asegurarModeloPresentacionDemo(opts?: {
  forceResync?: boolean
  modelEmail?: string
  modelPassword?: string
}): Promise<boolean> {
  if (!process.env.DATABASE_URL) return false

  if (bootstrapEnCurso && !opts?.forceResync && !opts?.modelEmail && !opts?.modelPassword) {
    return bootstrapEnCurso
  }

  const run = async (): Promise<boolean> => {
    try {
      await Promise.all([
        asegurarEnumHemodialisis(),
        asegurarEnumCardiologia(),
        asegurarEnumPsiquiatria(),
      ])

      const emailObjetivo = (opts?.modelEmail || MODELO_DEMO_EMAIL).trim().toLowerCase()
      const passwordObjetivo = (opts?.modelPassword || MODELO_DEMO_PASSWORD).trim()
      const en365Dias = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)

      // 1. Garantizar las interfaces base aisladas del Modelo de Presentación (sin duplicar las pasadas a normal)
      const existentesModelo = await prisma.residency.findMany({
        select: { id: true, slug: true, surgicalStatsExtra: true },
      })
      const porSlug = new Map(existentesModelo.map((r) => [r.slug, r]))
      const porInterfaceKey = new Map<string, (typeof existentesModelo)[number]>()
      for (const r of existentesModelo) {
        const meta = extraerMetaModeloDemo(r.surgicalStatsExtra)
        if (meta.interfaceKey) {
          porInterfaceKey.set(meta.interfaceKey, r)
        }
      }

      const mapResidencias = new Map<string, string>()

      for (const def of MODELO_INTERFACES) {
        const extraBase: Record<string, unknown> = {
          isDemoModelInterface: true,
          demoModelGroup: 'PRESENTACION_COMPRADORES',
          interfaceKey: def.slug,
        }
        if (def.interfaceMode === 'PSIQUIATRIA') {
          extraBase.psiquiatriaSedes = {
            sede1: 'Clínica Semeco',
            sede2: 'Clínica San Cristóbal',
            sede3: 'Consulta Privada',
          }
          extraBase.planModalidad = 'UNICO'
        }
        if (def.slug === 'modelo-demo-consulta-unico') {
          extraBase.especialidadClinica = 'CONSULTA_UNICO'
          extraBase.planModalidad = 'UNICO'
          extraBase.consultaSedes = {
            sede1: 'Clínica 1',
            sede2: 'Clínica 2',
            sede3: 'Clínica 3',
          }
        }

        const existing = porSlug.get(def.slug) ?? porInterfaceKey.get(def.slug)

        if (existing) {
          const meta = extraerMetaModeloDemo(existing.surgicalStatsExtra)
          if (meta.isDemoModelInterface !== false) {
            mapResidencias.set(def.slug, existing.id)
          }
        } else {
          const created = await prisma.residency.create({
            data: {
              name: def.name,
              slug: def.slug,
              specialty: def.specialty,
              interfaceMode: def.interfaceMode,
              planName: 'Plan Presentación Comercial',
              billingMode: 'RESIDENCY',
              monthlyPriceUsd: 0,
              individualPriceUsd: 0,
              maxActiveUsers:
                def.interfaceMode === 'PSIQUIATRIA' || def.slug === 'modelo-demo-consulta-unico'
                  ? 1
                  : 25,
              planStatus: 'ACTIVE',
              isActive: true,
              subscriptionEndsAt: en365Dias,
              billingContactEmail: emailObjetivo || MODELO_SYSTEM_ACTOR,
              surgicalStatsExtra: extraBase as Prisma.InputJsonValue,
            },
            select: { id: true },
          })
          mapResidencias.set(def.slug, created.id)
        }
      }

      const nefroId =
        mapResidencias.get('modelo-demo-nefrologia') ??
        Array.from(mapResidencias.values())[0] ??
        existentesModelo.find((r) => esResidenciaModeloDemo(r.slug, r.surgicalStatsExtra))?.id

      // 2. Garantizar el usuario único del Modelo (si hay credenciales configuradas o ya existe en BD)
      const existingByResidency = await prisma.user.findFirst({
        where: {
          residency: { slug: { startsWith: MODELO_DEMO_SLUG_PREFIX } },
          role: { not: 'SUPERADMIN' },
          isActive: true,
        },
        select: { id: true, email: true, residencyId: true, mustChangePassword: true, isActive: true },
      })

      const existingByEmail = emailObjetivo
        ? await prisma.user.findFirst({
            where: { email: { equals: emailObjetivo, mode: 'insensitive' } },
            select: { id: true, email: true, residencyId: true, mustChangePassword: true, isActive: true },
          })
        : null

      const existingUser = existingByResidency ?? existingByEmail

      if (!existingUser) {
        if (emailObjetivo && passwordObjetivo && nefroId) {
          const passwordHash = await bcrypt.hash(passwordObjetivo, 12)
          await prisma.user.create({
            data: {
              email: emailObjetivo,
              passwordHash,
              fullName: 'Presentación Comercial NEXO',
              role: 'ADMIN',
              residencyId: nefroId,
              isActive: true,
              mustChangePassword: false,
              planStatus: 'ACTIVE',
              subscriptionEndsAt: en365Dias,
            },
          })
        }
      } else {
        const updateData: Prisma.UserUpdateInput = {}
        if (!existingUser.residencyId && nefroId) {
          updateData.residency = { connect: { id: nefroId } }
        }
        if (existingUser.mustChangePassword) {
          updateData.mustChangePassword = false
        }
        if (!existingUser.isActive) {
          updateData.isActive = true
        }
        if (opts?.modelEmail && emailObjetivo && emailObjetivo !== existingUser.email.toLowerCase()) {
          updateData.email = emailObjetivo
        }
        if (opts?.modelPassword && passwordObjetivo) {
          updateData.passwordHash = await bcrypt.hash(passwordObjetivo, 12)
        }
        if (Object.keys(updateData).length > 0) {
          await prisma.user.update({
            where: { id: existingUser.id },
            data: updateData,
          })
        }
      }

      // 3. Poblar interfaces vacías del Modelo (primero desde demos de referencia no protegidas, y si no hay datos, con casos clínicos realistas)
      for (const def of MODELO_INTERFACES) {
        const targetId = mapResidencias.get(def.slug)
        if (!targetId) continue

        const [epCount, conCount, hdOutCount] = await Promise.all([
          prisma.episode.count({ where: { residencyId: targetId } }),
          prisma.consultation.count({ where: { residencyId: targetId } }),
          prisma.outpatientHemodialysis.count({ where: { residencyId: targetId } }),
        ])

        if (epCount + conCount + hdOutCount > 0 && !opts?.forceResync) {
          continue
        }

        if (epCount + conCount + hdOutCount > 0 && opts?.forceResync) {
          // Si ya tenía registros, no duplicar en resincronización rápida
          continue
        }

        let copiado = false
        if (!def.isNewNephrology && def.sourceEmails.length > 0) {
          copiado = await copiarDatosDesdeFuenteSegura(def, targetId)
        }

        if (!copiado) {
          await sembrarDatosDemoInterfaz(def, targetId)
        }
      }

      return true
    } catch (err) {
      console.error('[modelo-demo-bootstrap] Error inicializando modelo de presentación:', err)
      return false
    }
  }

  bootstrapEnCurso = run().finally(() => {
    bootstrapEnCurso = null
  })
  return bootstrapEnCurso
}

async function copiarDatosDesdeFuenteSegura(
  def: ModeloInterfaceDef,
  targetResidencyId: string
): Promise<boolean> {
  // Buscar usuario de origen solo entre correos explícitamente autorizados (nunca en lista protegida)
  const candidatos = def.sourceEmails
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e && !PROTECTED_SOURCE_EMAILS.has(e))

  if (candidatos.length === 0) return false

  let sourceResidencyId: string | null = null
  for (const correo of candidatos) {
    const u = await prisma.user.findFirst({
      where: { email: { equals: correo, mode: 'insensitive' } },
      select: {
        residencyId: true,
        residency: { select: { id: true, slug: true } },
      },
    })
    if (
      u?.residencyId &&
      u.residency &&
      !PROTECTED_RESIDENCY_SLUGS.has(u.residency.slug) &&
      !esResidenciaModeloDemo(u.residency.slug)
    ) {
      sourceResidencyId = u.residencyId
      break
    }
  }

  if (!sourceResidencyId) return false

  if (def.interfaceMode === 'CONSULTAS' || def.interfaceMode === 'PSIQUIATRIA') {
    const consultas = await prisma.consultation.findMany({
      where: { residencyId: sourceResidencyId },
      include: {
        patient: {
          include: {
            medicalHistory: true,
            allergies: true,
          },
        },
      },
      orderBy: { consultationDate: 'desc' },
      take: 14,
    })

    if (consultas.length === 0) return false

    const patientMap = new Map<string, string>()

    for (const c of consultas) {
      let targetPatientId = patientMap.get(c.patientId)
      if (!targetPatientId) {
        const expUnico = c.patient.expedienteNumber
        const existente = await prisma.patient.findUnique({
          where: {
            residencyId_expedienteNumber: {
              residencyId: targetResidencyId,
              expedienteNumber: expUnico,
            },
          },
          select: { id: true },
        })
        if (existente) {
          targetPatientId = existente.id
        } else {
          const creado = await prisma.patient.create({
            data: {
              residencyId: targetResidencyId,
              expedienteNumber: expUnico,
              cedula: c.patient.cedula,
              phone: c.patient.phone,
              firstName: c.patient.firstName,
              lastName: c.patient.lastName,
              birthDate: c.patient.birthDate,
              age: c.patient.age,
              sex: c.patient.sex,
              bloodType: c.patient.bloodType,
            },
            select: { id: true },
          })
          targetPatientId = creado.id

          if (c.patient.medicalHistory) {
            await prisma.medicalHistory.create({
              data: {
                patientId: targetPatientId,
                pathological: c.patient.medicalHistory.pathological,
                surgical: c.patient.medicalHistory.surgical,
                family: c.patient.medicalHistory.family,
                habits: c.patient.medicalHistory.habits,
                medications: c.patient.medicalHistory.medications,
                updatedBy: MODELO_ACTOR,
              },
            })
          }

          if (c.patient.allergies.length > 0) {
            await prisma.allergy.createMany({
              data: c.patient.allergies.map((a) => ({
                patientId: targetPatientId!,
                allergen: a.allergen,
                type: a.type,
                reaction: a.reaction,
                severity: a.severity,
                status: a.status,
                createdBy: MODELO_ACTOR,
              })),
            })
          }
        }
        patientMap.set(c.patientId, targetPatientId)
      }

      await prisma.consultation.create({
        data: {
          residencyId: targetResidencyId,
          patientId: targetPatientId,
          doctorName: c.doctorName,
          consultationDate: c.consultationDate,
          status: c.status,
          visitType: c.visitType,
          consultationType: c.consultationType,
          chiefComplaint: c.chiefComplaint,
          bloodPressure: c.bloodPressure,
          heartRate: c.heartRate,
          temperature: c.temperature,
          oxygenSat: c.oxygenSat,
          weight: c.weight,
          weightUnit: c.weightUnit,
          heightCm: c.heightCm,
          historyIllness: c.historyIllness,
          physicalExam: c.physicalExam,
          diagnosis: c.diagnosis,
          treatmentPlan: c.treatmentPlan,
          labOrders: c.labOrders,
          nextAppointment: c.nextAppointment,
          notes: c.notes,
          createdBy: MODELO_ACTOR,
        },
      })
    }

    return true
  }

  if (def.interfaceMode === 'HEMODIALISIS') {
    const hdRecords = await prisma.outpatientHemodialysis.findMany({
      where: { residencyId: sourceResidencyId },
      orderBy: { createdAt: 'desc' },
      take: 14,
    })
    if (hdRecords.length === 0) return false

    for (const h of hdRecords) {
      await prisma.outpatientHemodialysis.create({
        data: {
          residencyId: targetResidencyId,
          firstName: h.firstName,
          lastName: h.lastName,
          expedienteNumber: h.expedienteNumber,
          age: h.age,
          sex: h.sex,
          phone: h.phone,
          cedula: h.cedula,
          bloodType: h.bloodType,
          diagnosisAndTime: h.diagnosisAndTime,
          medications: h.medications,
          allergies: h.allergies,
          allergyReaction: h.allergyReaction,
          transfusions: h.transfusions,
          referredFromCenter: h.referredFromCenter,
          firstTimeInCenter: h.firstTimeInCenter,
          otherDialysisModality: h.otherDialysisModality,
          pathologicalHistory: h.pathologicalHistory,
          surgicalHistory: h.surgicalHistory,
          familyHistory: h.familyHistory,
          habitCoffee: h.habitCoffee,
          habitTobacco: h.habitTobacco,
          habitAlcohol: h.habitAlcohol,
          habitDrugs: h.habitDrugs,
          habitOther: h.habitOther,
          viralHiv: h.viralHiv,
          viralHbsag: h.viralHbsag,
          viralHvc: h.viralHvc,
          labHgb: h.labHgb,
          labHct: h.labHct,
          labUrea: h.labUrea,
          labCr: h.labCr,
          labK: h.labK,
          labBloodType: h.labBloodType,
          labOther: h.labOther,
          imagingSonography: h.imagingSonography,
          imagingCt: h.imagingCt,
          imagingOther: h.imagingOther,
          accessAvFistula: h.accessAvFistula,
          accessGraft: h.accessGraft,
          accessTunneledCatheter: h.accessTunneledCatheter,
          accessFavi: h.accessFavi,
          clinicalNotes: h.clinicalNotes,
          isActive: h.isActive,
          createdBy: MODELO_ACTOR,
          createdByName: 'Presentación Comercial NEXO',
          createdByRole: 'ADMIN',
        },
      })
    }
    return true
  }

  // Interfaces hospitalarias basadas en Episodios
  const episodios = await prisma.episode.findMany({
    where: { residencyId: sourceResidencyId, status: 'active' },
    include: {
      patient: { include: { medicalHistory: true } },
      allergies: true,
      tasks: { where: { status: 'pendiente' }, take: 8 },
      vitals: { orderBy: { createdAt: 'desc' }, take: 3 },
      labReports: { where: { isDeleted: false }, orderBy: { createdAt: 'desc' }, take: 6 },
      internalMedicineProfile: true,
      surgicalProfile: true,
      hematologyProfile: true,
      emergencyProfile: true,
    },
    orderBy: { createdAt: 'desc' },
    take: 14,
  })

  if (episodios.length === 0) return false

  const patientMap = new Map<string, string>()

  for (const ep of episodios) {
    let targetPatientId = patientMap.get(ep.patientId)
    if (!targetPatientId) {
      const exp = ep.patient.expedienteNumber
      const existente = await prisma.patient.findUnique({
        where: {
          residencyId_expedienteNumber: {
            residencyId: targetResidencyId,
            expedienteNumber: exp,
          },
        },
        select: { id: true },
      })
      if (existente) {
        targetPatientId = existente.id
      } else {
        const creado = await prisma.patient.create({
          data: {
            residencyId: targetResidencyId,
            expedienteNumber: exp,
            cedula: ep.patient.cedula,
            phone: ep.patient.phone,
            firstName: ep.patient.firstName,
            lastName: ep.patient.lastName,
            birthDate: ep.patient.birthDate,
            age: ep.patient.age,
            sex: ep.patient.sex,
            bloodType: ep.patient.bloodType,
          },
          select: { id: true },
        })
        targetPatientId = creado.id

        if (ep.patient.medicalHistory) {
          await prisma.medicalHistory.create({
            data: {
              patientId: targetPatientId,
              pathological: ep.patient.medicalHistory.pathological,
              surgical: ep.patient.medicalHistory.surgical,
              family: ep.patient.medicalHistory.family,
              habits: ep.patient.medicalHistory.habits,
              medications: ep.patient.medicalHistory.medications,
              updatedBy: MODELO_ACTOR,
            },
          })
        }
      }
      patientMap.set(ep.patientId, targetPatientId)
    }

    const nuevoEp = await prisma.episode.create({
      data: {
        residencyId: targetResidencyId,
        patientId: targetPatientId,
        serviceType: ep.serviceType,
        consultingDepartment: ep.consultingDepartment,
        consultingResident: ep.consultingResident,
        hospitalAdmissionDate: ep.hospitalAdmissionDate,
        admissionDate: ep.admissionDate,
        admissionType: ep.admissionType,
        chiefComplaint: ep.chiefComplaint,
        status: 'active',
        room: ep.room,
        bed: ep.bed,
        attendingDoctor: ep.attendingDoctor,
        admittingDoctor: ep.admittingDoctor,
        primaryDiagnosis: ep.primaryDiagnosis,
        secondaryDiagnoses: ep.secondaryDiagnoses,
        initialWeight: ep.initialWeight,
        initialWeightUnit: ep.initialWeightUnit,
        currentTreatment: ep.currentTreatment,
        baseDepartmentPlan: ep.baseDepartmentPlan,
      },
      select: { id: true },
    })

    if (ep.allergies.length > 0) {
      await prisma.allergy.createMany({
        data: ep.allergies.map((a) => ({
          patientId: targetPatientId!,
          episodeId: nuevoEp.id,
          allergen: a.allergen,
          type: a.type,
          reaction: a.reaction,
          severity: a.severity,
          status: a.status,
          createdBy: MODELO_ACTOR,
        })),
      })
    }

    if (ep.tasks.length > 0) {
      await prisma.task.createMany({
        data: ep.tasks.map((t) => ({
          episodeId: nuevoEp.id,
          title: t.title,
          category: t.category,
          dueAt: t.dueAt,
          status: 'pendiente',
          createdBy: MODELO_ACTOR,
        })),
      })
    }

    if (ep.vitals.length > 0) {
      await prisma.vitalSign.createMany({
        data: ep.vitals.map((v) => ({
          episodeId: nuevoEp.id,
          systolic: v.systolic,
          diastolic: v.diastolic,
          heartRate: v.heartRate,
          respiratoryRate: v.respiratoryRate,
          temperature: v.temperature,
          oxygenSat: v.oxygenSat,
          glucose: v.glucose,
          weight: v.weight,
          weightUnit: v.weightUnit,
          painScale: v.painScale,
          diuresis: v.diuresis,
          recordedBy: MODELO_ACTOR,
        })),
      })
    }

    if (ep.labReports.length > 0) {
      await prisma.labReport.createMany({
        data: ep.labReports.map((l) => ({
          episodeId: nuevoEp.id,
          category: l.category,
          testName: l.testName,
          sampleDate: l.sampleDate,
          result: l.result,
          createdBy: MODELO_ACTOR,
        })),
      })
    }

    if (ep.internalMedicineProfile) {
      await prisma.internalMedicineProfile.create({
        data: {
          episodeId: nuevoEp.id,
          clinicalStatus: ep.internalMedicineProfile.clinicalStatus,
          codeStatus: ep.internalMedicineProfile.codeStatus,
          isolationType: ep.internalMedicineProfile.isolationType,
          oxygenSupport: ep.internalMedicineProfile.oxygenSupport,
          thromboprophylaxis: ep.internalMedicineProfile.thromboprophylaxis,
          ulcerProphylaxis: ep.internalMedicineProfile.ulcerProphylaxis,
          invasiveDevices: ep.internalMedicineProfile.invasiveDevices,
          updatedBy: MODELO_ACTOR,
        },
      })
    }

    if (ep.surgicalProfile) {
      await prisma.surgicalProfile.create({
        data: {
          episodeId: nuevoEp.id,
          procedureName: ep.surgicalProfile.procedureName,
          surgeryDate: ep.surgicalProfile.surgeryDate,
          surgeryType: ep.surgicalProfile.surgeryType,
          surgicalSpecialty: ep.surgicalProfile.surgicalSpecialty,
          surgeonAndAssistants: ep.surgicalProfile.surgeonAndAssistants,
          surgeryStatus: ep.surgicalProfile.surgeryStatus,
          affectedLimb: ep.surgicalProfile.affectedLimb,
          managementType: ep.surgicalProfile.managementType,
          neurovascularStatus: ep.surgicalProfile.neurovascularStatus,
          weightBearingPlan: ep.surgicalProfile.weightBearingPlan,
          updatedBy: MODELO_ACTOR,
        },
      })
    }

    if (ep.hematologyProfile) {
      await prisma.hematologyProfile.create({
        data: {
          episodeId: nuevoEp.id,
          vitalSignsFrequency: ep.hematologyProfile.vitalSignsFrequency,
          bleedingWatch: ep.hematologyProfile.bleedingWatch,
          painWatch: ep.hematologyProfile.painWatch,
          temperatureWatch: ep.hematologyProfile.temperatureWatch,
          hemodynamicWatch: ep.hematologyProfile.hemodynamicWatch,
          pendingBloodProducts: ep.hematologyProfile.pendingBloodProducts,
          pendingStudies: ep.hematologyProfile.pendingStudies,
          isolationType: ep.hematologyProfile.isolationType,
          oxygenSupport: ep.hematologyProfile.oxygenSupport,
          hematologicSummary: ep.hematologyProfile.hematologicSummary,
          updatedBy: MODELO_ACTOR,
        },
      })
    }

    if (ep.emergencyProfile) {
      await prisma.emergencyProfile.create({
        data: {
          episodeId: nuevoEp.id,
          amc: ep.emergencyProfile.amc,
          specialty: ep.emergencyProfile.specialty,
          relevantLabsStudies: ep.emergencyProfile.relevantLabsStudies,
          interestsPending: ep.emergencyProfile.interestsPending,
          triageLevel: ep.emergencyProfile.triageLevel,
          clinicalStatus: ep.emergencyProfile.clinicalStatus,
          oxygenSupport: ep.emergencyProfile.oxygenSupport,
          dispositionPlan: ep.emergencyProfile.dispositionPlan,
          updatedBy: MODELO_ACTOR,
        },
      })
    }
  }

  return true
}

type SeedPacienteDemo = {
  exp: string
  firstName: string
  lastName: string
  age: number
  sex: string
  room: string
  bed: string
  serviceType: 'propio' | 'interconsulta'
  dept?: string
  dx: string
  dxSec?: string
  treatment: string
  allergy?: string
  tasks: string[]
  vitals?: { sys: number; dia: number; hr: number; rr: number; temp: number; spo2: number }
  lab?: { category: string; testName: string; result: string }
  extra?: Record<string, string>
}

async function sembrarDatosDemoInterfaz(
  def: ModeloInterfaceDef,
  residencyId: string
): Promise<void> {
  const ahora = Date.now()
  const haceDias = (d: number) => new Date(ahora - d * 24 * 60 * 60 * 1000)

  if (def.interfaceMode === 'CONSULTAS' || def.interfaceMode === 'PSIQUIATRIA') {
    const esPsiquiatria = def.interfaceMode === 'PSIQUIATRIA'
    const esConsultaUnico = def.slug === 'modelo-demo-consulta-unico'
    const esConsultaCardio = def.slug === 'modelo-demo-consulta-cardiologia'

    const lista = esConsultaUnico
      ? [
          {
            exp: '1',
            firstName: 'Lucía',
            lastName: 'Fernández Gómez',
            age: 38,
            sex: 'Femenino',
            clinic: 'Consulta',
            status: 'EN_SALA',
            visit: 'Subsecuente',
            complaint: 'Control clínico general y revisión de analíticas',
            dx: 'Evolución clínica estable en seguimiento',
            plan: 'Continuar indicaciones actuales y repetir estudios en 3 semanas.',
            history: 'Sin antecedentes quirúrgicos relevantes.',
            familyHistory: 'Sin antecedentes familiares de importancia.',
          },
          {
            exp: '2',
            firstName: 'Mateo',
            lastName: 'Herrera Díaz',
            age: 45,
            sex: 'Masculino',
            clinic: 'Consulta · Sede 2',
            status: 'PROGRAMADA',
            visit: 'Primera vez',
            complaint: 'Evaluación integral inicial',
            dx: 'En evaluación diagnóstica',
            plan: 'Solicitar perfil metabólico basal y reevaluar con resultados.',
            history: 'Sin alergias medicamentosas conocidas.',
            familyHistory: 'Antecedente familiar de hipertensión arterial.',
          },
        ]
      : esPsiquiatria
      ? [
          {
            exp: 'PSI-MOD-101',
            firstName: 'Sofía',
            lastName: 'Méndez Almonte',
            age: 34,
            sex: 'Femenino',
            clinic: 'Clínica Semeco',
            status: 'EN_SALA',
            visit: 'Subsecuente',
            complaint: 'Insomnio de conciliación y ansiedad anticipatoria',
            dx: 'Trastorno de ansiedad generalizada (F41.1)',
            plan: 'Escitalopram 10 mg VO c/24h · Higiene del sueño · Control en 3 semanas',
            history: 'Episodio depresivo leve en 2023 tratado con buena respuesta.',
            familyHistory: 'Madre con antecedente de trastorno ansioso.',
          },
          {
            exp: 'PSI-MOD-102',
            firstName: 'Gabriel',
            lastName: 'Peralta Díaz',
            age: 29,
            sex: 'Masculino',
            clinic: 'Clínica San Cristóbal',
            status: 'PROGRAMADA',
            visit: 'Primera vez',
            complaint: 'Ánimo depresivo persistente y fatiga diurna',
            dx: 'Episodio depresivo moderado en evaluación',
            plan: 'Evaluación psicométrica basal y descartar hipotiroidismo (TSH/T4L).',
            history: 'Sin hospitalizaciones psiquiátricas previas.',
            familyHistory: 'Niega antecedentes familiares psiquiátricos.',
          },
          {
            exp: 'PSI-MOD-103',
            firstName: 'Carmen',
            lastName: 'Reyes Valerio',
            age: 48,
            sex: 'Femenino',
            clinic: 'Consulta Privada',
            status: 'COMPLETADA',
            visit: 'Subsecuente',
            complaint: 'Seguimiento farmacológico estable',
            dx: 'Trastorno afectivo bipolar tipo II en eutimia',
            plan: 'Continuar Lamotrigina 100 mg/día. Próximo control en 30 días.',
            history: 'Eutímica últimos 8 meses con adherencia completa.',
            familyHistory: 'Tía materna con trastorno del ánimo.',
          },
        ]
      : esConsultaCardio
        ? [
            {
              exp: 'CCARD-MOD-201',
              firstName: 'Héctor',
              lastName: 'Núñez Batista',
              age: 62,
              sex: 'Masculino',
              clinic: 'Consulta general',
              status: 'EN_SALA',
              visit: 'Subsecuente',
              complaint: 'Control de HTA crónica y disnea de esfuerzo leve',
              dx: 'Cardiopatía hipertensiva compensada · FEVI 52%',
              plan: 'Losartán 50 mg c/12h + Bisoprolol 5 mg/día + Ecocardiograma control.',
              history: 'HTA de 12 años de evolución, dislipidemia mixta.',
              familyHistory: 'Padre con cardiopatía isquémica.',
            },
            {
              exp: 'CCARD-MOD-202',
              firstName: 'Mercedes',
              lastName: 'Polanco Cruz',
              age: 55,
              sex: 'Femenino',
              clinic: 'Consulta general',
              status: 'PROGRAMADA',
              visit: 'Primera vez',
              complaint: 'Palpitaciones paroxísticas nocturnas',
              dx: 'Taquiarritmia en estudio · Descartar FA paroxística',
              plan: 'Holter 24 horas + TSH + Electrolitos séricos.',
              history: 'Niega síncope o dolor torácico típico.',
              familyHistory: 'Hermana hipertensa.',
            },
          ]
        : [
            {
              exp: 'CNEF-MOD-301',
              firstName: 'Rafael',
              lastName: 'Guzmán Paredes',
              age: 58,
              sex: 'Masculino',
              clinic: 'Consulta general',
              status: 'EN_SALA',
              visit: 'Subsecuente',
              complaint: 'Seguimiento ERC estadio 3b y proteinuria',
              dx: 'Enfermedad Renal Crónica G3b A2 secundaria a nefropatía diabética',
              plan: 'Dapagliflozina 10 mg/día + Irbesartán 150 mg/día + Perfil renal en 4 semanas.',
              history: 'DM2 14 años, HTA controlada.',
              familyHistory: 'Madre diabética.',
            },
            {
              exp: 'CNEF-MOD-302',
              firstName: 'Altagracia',
              lastName: 'Taveras Peña',
              age: 44,
              sex: 'Femenino',
              clinic: 'Consulta general',
              status: 'PROGRAMADA',
              visit: 'Primera vez',
              complaint: 'Evaluación por microhematuria persistente',
              dx: 'Síndrome nefrítico leve en estudio',
              plan: 'Solicitar ANA, C3, C4, ANCA, proteinuria 24h y sonografía renal.',
              history: 'Infección respiratoria hace 3 semanas.',
              familyHistory: 'Niega nefropatía familiar.',
            },
          ]

    for (const item of lista) {
      const pat = await prisma.patient.create({
        data: {
          residencyId,
          expedienteNumber: item.exp,
          firstName: item.firstName,
          lastName: item.lastName,
          age: item.age,
          sex: item.sex,
          phone: '809-555-0100',
        },
        select: { id: true },
      })

      await prisma.medicalHistory.create({
        data: {
          patientId: pat.id,
          pathological: item.history,
          family: item.familyHistory,
          updatedBy: MODELO_ACTOR,
        },
      })

      await prisma.consultation.create({
        data: {
          residencyId,
          patientId: pat.id,
          doctorName: esPsiquiatria ? 'Dra. Demo Psiquiatría' : 'Dr. Demo Consulta',
          consultationDate: new Date(),
          status: item.status,
          visitType: item.visit,
          consultationType: item.clinic,
          chiefComplaint: item.complaint,
          bloodPressure: '122/78',
          heartRate: 76,
          temperature: 36.6,
          oxygenSat: 98,
          weight: 70,
          diagnosis: item.dx,
          treatmentPlan: item.plan,
          nextAppointment: new Date(ahora + 14 * 24 * 60 * 60 * 1000),
          createdBy: MODELO_ACTOR,
        },
      })
    }
    return
  }

  if (def.interfaceMode === 'HEMODIALISIS') {
    const pacientesHd = [
      {
        firstName: 'Ramón',
        lastName: 'Castillo Lora',
        exp: 'HD-MOD-001',
        age: 61,
        sex: 'Masculino',
        dx: 'ERC Estadio 5 en Hemodiálisis L-M-V (4 años)',
        access: 'Fístula AV braquiocefálica izquierda funcional',
        hgb: '10.8',
        cr: '7.4',
        k: '4.9',
      },
      {
        firstName: 'Yolanda',
        lastName: 'Vásquez Mora',
        exp: 'HD-MOD-002',
        age: 53,
        sex: 'Femenino',
        dx: 'ERC Estadio 5 secundaria a LES en Hemodiálisis M-J-S',
        access: 'Catéter tunelizado yugular derecho sin signos de infección',
        hgb: '9.9',
        cr: '6.8',
        k: '5.1',
      },
    ]

    for (const h of pacientesHd) {
      await prisma.outpatientHemodialysis.create({
        data: {
          residencyId,
          firstName: h.firstName,
          lastName: h.lastName,
          expedienteNumber: h.exp,
          age: h.age,
          sex: h.sex,
          bloodType: 'O+',
          diagnosisAndTime: h.dx,
          medications: 'Eritropoyetina 4000 UI post-HD, Carbonato de calcio 500 mg c/8h, Ácido fólico 5 mg/día',
          allergies: 'Niega alergias',
          viralHiv: 'Negativo',
          viralHbsag: 'Negativo',
          viralHvc: 'Negativo',
          labHgb: h.hgb,
          labCr: h.cr,
          labK: h.k,
          accessAvFistula: h.access,
          clinicalNotes: 'Tolera ultrafiltración sin hipotensión intradiálisis.',
          isActive: true,
          createdBy: MODELO_ACTOR,
          createdByName: 'Presentación Comercial NEXO',
          createdByRole: 'ADMIN',
        },
      })
    }
    return
  }

  // Semillas hospitalarias específicas por interfaz (incluyendo Nefrología Nueva)
  const porModo: Record<string, SeedPacienteDemo[]> = {
    HOSPITALIZACION: [
      {
        exp: 'NEF-MOD-01',
        firstName: 'Elena',
        lastName: 'Morales Rosario',
        age: 59,
        sex: 'Femenino',
        room: '302',
        bed: 'Cama 1',
        serviceType: 'propio',
        dx: 'Lesión Renal Aguda KDIGO III sobre ERC G3b · Hiperkalemia leve',
        dxSec: 'Hipertensión Arterial Sistémica · Diabetes Mellitus tipo 2',
        treatment: 'Furosemida 40 mg IV c/8h · Control estricto de diuresis horaria · Dieta hiposódica e hipokalémica',
        allergy: 'AINES (Broncoespasmo)',
        tasks: ['Electrolitos y creatinina de control 6:00 AM', 'Cuantificar diuresis de 24 horas', 'Valorar necesidad de terapia dialítica'],
        vitals: { sys: 148, dia: 88, hr: 84, rr: 19, temp: 36.7, spo2: 97 },
        lab: { category: 'Química', testName: 'Creatinina sérica', result: '4.2 mg/dL (K+ 5.4 mEq/L)' },
      },
      {
        exp: 'NEF-MOD-02',
        firstName: 'Carlos',
        lastName: 'Jiménez Santana',
        age: 47,
        sex: 'Masculino',
        room: '305',
        bed: 'Cama 2',
        serviceType: 'propio',
        dx: 'Síndrome Nefrótico primario en estudio',
        dxSec: 'Dislipidemia severa · Edema anasarca en resolución',
        treatment: 'Prednisona 60 mg VO c/24h · Albúmina 20% IV según balance · Atorvastatina 40 mg/día',
        tasks: ['Recoger resultado de proteinuria en 24h', 'Programar biopsia renal guiada por sonografía'],
        vitals: { sys: 126, dia: 78, hr: 74, rr: 18, temp: 36.5, spo2: 98 },
        lab: { category: 'Orina', testName: 'Proteinuria 24h', result: '5.8 g / 24 horas' },
      },
      {
        exp: 'NEF-MOD-03',
        firstName: 'Marta',
        lastName: 'De León Cabrera',
        age: 66,
        sex: 'Femenino',
        room: '214',
        bed: 'Cama 1',
        serviceType: 'interconsulta',
        dept: 'Medicina Interna',
        dx: 'Síndrome Cardiorrenal tipo 1 · Sobrecarga hídrica',
        treatment: 'Infusión continua de Furosemida 10 mg/h · Ajuste de dosis renal de antibióticos',
        tasks: ['Seguimiento conjunto con Cardiología', 'Control de peso diario'],
        vitals: { sys: 132, dia: 80, hr: 90, rr: 21, temp: 36.6, spo2: 95 },
      },
    ],
    MEDICINA_INTERNA: [
      {
        exp: 'MI-MOD-01',
        firstName: 'Francisco',
        lastName: 'Vargas Tejada',
        age: 68,
        sex: 'Masculino',
        room: '401',
        bed: 'Cama A',
        serviceType: 'propio',
        dx: 'Neumonía adquirida en la comunidad multilobar (CURB-65: 3)',
        dxSec: 'EPOC Gold B · HTA controlada',
        treatment: 'Ceftriaxona 2 g IV c/24h + Claritromicina 500 mg IV c/12h · Oxígeno por cánula nasal a 2 L/min',
        tasks: ['Hemocultivos pendientes de resultado 48h', 'Radiografía de tórax evolutiva mañana'],
        vitals: { sys: 124, dia: 76, hr: 92, rr: 22, temp: 37.8, spo2: 94 },
        lab: { category: 'Hemograma', testName: 'Leucocitos', result: '15,400 /mm3 (Neutrófilos 84%)' },
      },
      {
        exp: 'MI-MOD-02',
        firstName: 'Lucía',
        lastName: 'Brito Encarnación',
        age: 54,
        sex: 'Femenino',
        room: '406',
        bed: 'Cama B',
        serviceType: 'interconsulta',
        dept: 'Cirugía General',
        dx: 'Cetoacidosis diabética leve resuelta · Pie diabético Wagner II',
        treatment: 'Insulina Glargina 22 UI SC nocturna + esquema móvil preprandial',
        tasks: ['Glicemias capilares c/6h', 'Coordinar curación con Cirugía'],
        vitals: { sys: 130, dia: 82, hr: 80, rr: 18, temp: 36.8, spo2: 98 },
      },
    ],
    CIRUGIA: [
      {
        exp: 'CX-MOD-01',
        firstName: 'Andrés',
        lastName: 'Pichardo Gómez',
        age: 39,
        sex: 'Masculino',
        room: 'Qx-201',
        bed: 'Cama 1',
        serviceType: 'propio',
        dx: 'Post-quirúrgico inmediato de Apendicectomía laparoscópica (Apendicitis aguda flegmonosa)',
        treatment: 'Cefazolina 1 g IV c/8h · Ketorolaco 30 mg IV c/8h · Deambulación asistida',
        tasks: ['Vigilar herida quirúrgica y tolerancia vía oral', 'Retiro de drenaje si débito < 20 mL'],
        vitals: { sys: 118, dia: 74, hr: 78, rr: 17, temp: 36.7, spo2: 99 },
        extra: { procedureName: 'Apendicectomía Laparoscópica', surgeryType: 'emergencia', surgeryStatus: 'realizada' },
      },
      {
        exp: 'CX-MOD-02',
        firstName: 'Rosa',
        lastName: 'Estévez Abreu',
        age: 51,
        sex: 'Femenino',
        room: 'Qx-204',
        bed: 'Cama 2',
        serviceType: 'propio',
        dx: 'Colelitiasis sintomática programada para colecistectomía',
        treatment: 'NPO desde las 10:00 PM · Hidratación parenteral Ringer Lactato 80 mL/h',
        tasks: ['Confirmar consentimiento informado y reserva de quirófano 8:00 AM'],
        vitals: { sys: 122, dia: 78, hr: 72, rr: 16, temp: 36.5, spo2: 99 },
        extra: { procedureName: 'Colecistectomía Laparoscópica', surgeryType: 'electiva', surgeryStatus: 'pendiente' },
      },
    ],
    ORTOPEDIA: [
      {
        exp: 'ORT-MOD-01',
        firstName: 'Luis',
        lastName: 'Alcántara Peña',
        age: 31,
        sex: 'Masculino',
        room: 'Ort-102',
        bed: 'Cama 1',
        serviceType: 'propio',
        dx: 'Fractura diafisaria cerrada de tibia derecha (AO 42-A2)',
        treatment: 'Inmovilización con férula inguinopédica · Enoxaparina 40 mg SC/día · Analgesia multimodal',
        tasks: ['Vigilancia neurovascular distal c/4h', 'Programar osteosíntesis con clavo endomedular'],
        vitals: { sys: 120, dia: 76, hr: 82, rr: 18, temp: 36.6, spo2: 99 },
        extra: { procedureName: 'Reducción cerrada + Clavo endomedular de tibia', surgeryType: 'electiva', surgeryStatus: 'pendiente', affectedLimb: 'Miembro inferior derecho' },
      },
    ],
    EMERGENCIA: [
      {
        exp: 'EMG-MOD-01',
        firstName: 'Pedro',
        lastName: 'Félix Marte',
        age: 57,
        sex: 'Masculino',
        room: 'Observación',
        bed: 'Cubículo 3',
        serviceType: 'propio',
        dx: 'Dolor torácico en estudio · Crisis hipertensiva urgencia',
        treatment: 'Captopril 25 mg VO · Monitoreo electrocardiográfico continuo · Troponina seriada',
        tasks: ['Segunda troponina I en 3 horas', 'Evaluación por Cardiología de guardia'],
        vitals: { sys: 178, dia: 102, hr: 94, rr: 20, temp: 36.6, spo2: 96 },
      },
    ],
    HEMATOLOGIA: [
      {
        exp: 'HEM-MOD-01',
        firstName: 'Ana',
        lastName: 'Cordero Paulino',
        age: 42,
        sex: 'Femenino',
        room: 'Hem-501',
        bed: 'Cama 1',
        serviceType: 'propio',
        dx: 'Púrpura Trombocitopénica Inmune severa (Plaquetas 14,000/mm3)',
        treatment: 'Dexametasona 40 mg IV c/24h x 4 días · Vigilancia estricta de sangrado mucocutáneo',
        tasks: ['Hemograma de control cada 12 horas', 'Reserva de 1 aféresis plaquetaria si sangrado activo'],
        vitals: { sys: 114, dia: 70, hr: 86, rr: 18, temp: 36.8, spo2: 98 },
        lab: { category: 'Hemograma', testName: 'Plaquetas', result: '14,000 /mm3' },
      },
    ],
    CARDIOLOGIA: [
      {
        exp: 'CARD-MOD-01',
        firstName: 'Roberto',
        lastName: 'Medina Acosta',
        age: 64,
        sex: 'Masculino',
        room: 'UCI-Cor',
        bed: 'Cama 2',
        serviceType: 'propio',
        dx: 'Síndrome Coronario Agudo SEST · Insuficiencia Cardíaca FEVI 40%',
        treatment: 'ASA 100 mg + Clopidogrel 75 mg + Atorvastatina 80 mg + Furosemida IV',
        tasks: ['Coordinar coronariografía diagnóstica', 'Ecocardiograma transtorácico completo'],
        vitals: { sys: 128, dia: 78, hr: 76, rr: 19, temp: 36.5, spo2: 96 },
      },
    ],
  }

  const lista = porModo[def.interfaceMode] ?? porModo.HOSPITALIZACION

  for (let idx = 0; idx < lista.length; idx++) {
    const item = lista[idx]
    const patient = await prisma.patient.create({
      data: {
        residencyId,
        expedienteNumber: item.exp,
        firstName: item.firstName,
        lastName: item.lastName,
        age: item.age,
        sex: item.sex,
      },
      select: { id: true },
    })

    const episode = await prisma.episode.create({
      data: {
        residencyId,
        patientId: patient.id,
        serviceType: item.serviceType,
        consultingDepartment: item.dept ?? null,
        admissionDate: haceDias(idx + 1),
        admissionType: item.serviceType === 'interconsulta' ? 'Interconsulta' : 'Sala / Urgencia',
        status: 'active',
        room: item.room,
        bed: item.bed,
        primaryDiagnosis: item.dx,
        secondaryDiagnoses: item.dxSec ?? null,
        currentTreatment: item.treatment,
        attendingDoctor: 'Dr. Demo Guardia',
      },
      select: { id: true },
    })

    if (item.allergy) {
      await prisma.allergy.create({
        data: {
          patientId: patient.id,
          episodeId: episode.id,
          allergen: item.allergy,
          type: 'medicamento',
          status: 'evaluada',
          createdBy: MODELO_ACTOR,
        },
      })
    }

    if (item.tasks.length > 0) {
      await prisma.task.createMany({
        data: item.tasks.map((title) => ({
          episodeId: episode.id,
          title,
          category: 'pendiente',
          status: 'pendiente',
          createdBy: MODELO_ACTOR,
        })),
      })
    }

    if (item.vitals) {
      await prisma.vitalSign.create({
        data: {
          episodeId: episode.id,
          systolic: item.vitals.sys,
          diastolic: item.vitals.dia,
          heartRate: item.vitals.hr,
          respiratoryRate: item.vitals.rr,
          temperature: item.vitals.temp,
          oxygenSat: item.vitals.spo2,
          recordedBy: MODELO_ACTOR,
        },
      })
    }

    if (item.lab) {
      await prisma.labReport.create({
        data: {
          episodeId: episode.id,
          category: item.lab.category,
          testName: item.lab.testName,
          result: item.lab.result,
          sampleDate: haceDias(0),
          createdBy: MODELO_ACTOR,
        },
      })
    }

    if (def.interfaceMode === 'MEDICINA_INTERNA') {
      await prisma.internalMedicineProfile.create({
        data: {
          episodeId: episode.id,
          clinicalStatus: 'Estable',
          codeStatus: 'Full Code',
          isolationType: 'Sin aislamiento',
          oxygenSupport: idx === 0 ? 'Cánula nasal 2 L/min' : 'Aire ambiente',
          thromboprophylaxis: 'Enoxaparina 40 mg SC/día',
          ulcerProphylaxis: 'Omeprazol 40 mg IV/día',
          updatedBy: MODELO_ACTOR,
        },
      })
    } else if (def.interfaceMode === 'CIRUGIA' || def.interfaceMode === 'ORTOPEDIA') {
      await prisma.surgicalProfile.create({
        data: {
          episodeId: episode.id,
          procedureName: item.extra?.procedureName ?? null,
          surgeryType: item.extra?.surgeryType ?? 'electiva',
          surgeryStatus: item.extra?.surgeryStatus ?? 'pendiente',
          affectedLimb: item.extra?.affectedLimb ?? null,
          neurovascularStatus: def.interfaceMode === 'ORTOPEDIA' ? 'Pulsos distales presentes, llenado capilar < 2s' : null,
          updatedBy: MODELO_ACTOR,
        },
      })
    } else if (def.interfaceMode === 'EMERGENCIA') {
      await prisma.emergencyProfile.create({
        data: {
          episodeId: episode.id,
          triageLevel: 'Urgencia Alta (Nivel II)',
          clinicalStatus: 'En observación',
          oxygenSupport: 'Aire ambiente',
          relevantLabsStudies: 'EKG basal sin elevación del ST · Primera troponina negativa',
          interestsPending: 'Segunda troponina y valoración por Cardiología',
          updatedBy: MODELO_ACTOR,
        },
      })
    } else if (def.interfaceMode === 'HEMATOLOGIA') {
      await prisma.hematologyProfile.create({
        data: {
          episodeId: episode.id,
          vitalSignsFrequency: 'c/6 horas',
          bleedingWatch: 'Vigilar petequias, gingivorragia o epistaxis',
          pendingBloodProducts: '1 unidad de aféresis plaquetaria en reserva',
          isolationType: 'Precaución estándar',
          oxygenSupport: 'Aire ambiente',
          updatedBy: MODELO_ACTOR,
        },
      })
    }
  }

  // En Nefrología nueva agregar también ítems de unidad HD y biopsia para mostrar todas las pestañas ricas
  if (def.isNewNephrology) {
    await prisma.hemodialysisItem.createMany({
      data: [
        {
          residencyId,
          section: 'novedad',
          patientName: 'Elena Morales Rosario',
          title: 'Valorar catéter temporal si persiste anuria',
          details: 'Controlar K+ sérico de las 6:00 AM antes de sesión.',
          shiftLabel: 'Turno Mañana',
          isPriority: true,
          isActive: true,
          createdBy: MODELO_ACTOR,
          createdByName: 'Presentación Comercial NEXO',
          createdByRole: 'ADMIN',
        },
        {
          residencyId,
          section: 'antibiotico',
          patientName: 'Paciente Sala 304',
          title: 'Vancomicina 1 g post-HD (Día 4/14)',
          details: 'Ajustado a tasa de filtración glomerular.',
          durationDays: 14,
          isPriority: false,
          isActive: true,
          createdBy: MODELO_ACTOR,
          createdByName: 'Presentación Comercial NEXO',
          createdByRole: 'ADMIN',
        },
      ],
    })

    await prisma.biopsyRecord.create({
      data: {
        residencyId,
        status: 'agendada',
        patientName: 'Carlos Jiménez Santana',
        phone: '809-555-0144',
        labsStatus: 'TP/TPT y Plaquetas en rango normal',
        needleStatus: 'Aguja automática 16G disponible',
        kitStatus: 'Kit estéril listo',
        scheduledDate: new Date(ahora + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        highlightTag: 'programada',
        createdBy: MODELO_ACTOR,
        createdByName: 'Presentación Comercial NEXO',
        createdByRole: 'ADMIN',
      },
    })
  }
}

export type ModeloInterfaceResumen = {
  residencyId: string
  slug: string
  shortLabel: string
  name: string
  specialty: string
  description?: string
  interfaceMode: InterfaceMode
  interfaceSelector: string
  especialidadClinica: EspecialidadClinica
  isNewNephrology?: boolean
  isCustom?: boolean
}

export async function listarResidenciasModeloDemo(): Promise<ModeloInterfaceResumen[]> {
  if (!process.env.DATABASE_URL) return []
  const rows = await prisma.residency.findMany({
    where: {
      isActive: true,
      slug: { startsWith: MODELO_DEMO_SLUG_PREFIX },
    },
    select: {
      id: true,
      slug: true,
      name: true,
      specialty: true,
      interfaceMode: true,
      surgicalStatsExtra: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'asc' },
  })

  const activeModelRows = rows.filter((r) => esResidenciaModeloDemo(r.slug, r.surgicalStatsExtra))
  const bySlug = new Map(activeModelRows.map((r) => [r.slug, r]))
  const usedIds = new Set<string>()
  const out: ModeloInterfaceResumen[] = []

  for (const def of MODELO_INTERFACES) {
    const row = bySlug.get(def.slug)
    if (!row) continue
    usedIds.add(row.id)
    const meta = extraerMetaModeloDemo(row.surgicalStatsExtra)
    out.push({
      residencyId: row.id,
      slug: row.slug,
      shortLabel: meta.demoShortLabel || def.shortLabel,
      name: row.name,
      specialty: row.specialty,
      description: meta.demoDescription,
      interfaceMode: row.interfaceMode,
      interfaceSelector: valorSelectorInterfaz(row),
      especialidadClinica: resolverEspecialidadClinica(row),
      isNewNephrology: def.isNewNephrology,
      isCustom: false,
    })
  }

  const customRows = activeModelRows
    .filter((r) => !usedIds.has(r.id))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))

  for (const row of customRows) {
    const meta = extraerMetaModeloDemo(row.surgicalStatsExtra)
    const limpio = row.name.replace(/^Modelo Demo\s*[—-]\s*/i, '').trim() || row.name
    out.push({
      residencyId: row.id,
      slug: row.slug,
      shortLabel: meta.demoShortLabel || limpio,
      name: row.name,
      specialty: row.specialty,
      description: meta.demoDescription || row.specialty,
      interfaceMode: row.interfaceMode,
      interfaceSelector: valorSelectorInterfaz(row),
      especialidadClinica: resolverEspecialidadClinica(row),
      isCustom: true,
    })
  }

  return out
}

