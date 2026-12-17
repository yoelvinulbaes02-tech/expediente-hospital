import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'

export const CARDIOLOGIA_DEMO_ADMIN_EMAIL = 'admin.cardio@hospital.test'
export const CARDIOLOGIA_DEMO_DOCTOR_EMAIL = 'cardio@hospital.test'
export const CARDIOLOGIA_DEMO_PASSWORD = (process.env.DEMO_SEED_PASSWORD || '').trim()

let enumCardioAsegurado = false

export async function asegurarEnumCardiologia(): Promise<void> {
  if (!process.env.DATABASE_URL || enumCardioAsegurado) return
  try {
    await prisma.$executeRawUnsafe(
      `ALTER TYPE "InterfaceMode" ADD VALUE IF NOT EXISTS 'CARDIOLOGIA'`
    )
    enumCardioAsegurado = true
  } catch (err) {
    console.warn('[cardiologia-bootstrap] No se pudo verificar enum CARDIOLOGIA:', err)
  }
}

export async function asegurarResidenciaCardiologiaDemo(): Promise<boolean> {
  if (!process.env.DATABASE_URL) return false

  try {
    await asegurarEnumCardiologia()

    const [cardioExistente, usuariosCardioExistentes] = await Promise.all([
      prisma.residency.findUnique({
        where: { slug: 'cardiologia' },
        select: { id: true, _count: { select: { users: true } } },
      }),
      prisma.user.count({
        where: {
          email: {
            in: [CARDIOLOGIA_DEMO_ADMIN_EMAIL, CARDIOLOGIA_DEMO_DOCTOR_EMAIL],
          },
        },
      }),
    ])

    if ((cardioExistente && cardioExistente._count.users > 0) || usuariosCardioExistentes > 0) {
      return true
    }

    if (!CARDIOLOGIA_DEMO_PASSWORD) {
      return false
    }

    const passwordHash = await bcrypt.hash(CARDIOLOGIA_DEMO_PASSWORD, 12)
    const en30Dias = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)

    const residenciaCardio =
      cardioExistente ??
      (await prisma.residency.upsert({
        where: { slug: 'cardiologia' },
        update: {
          interfaceMode: 'CARDIOLOGIA',
        },
        create: {
          name: 'Residencia de Cardiología',
          slug: 'cardiologia',
          specialty: 'Cardiología Clínica / UCI Coronaria',
          interfaceMode: 'CARDIOLOGIA',
          planName: 'Plan Residencia Mensual',
          monthlyPriceUsd: 49,
          maxActiveUsers: 40,
          planStatus: 'ACTIVE',
          subscriptionEndsAt: en30Dias,
          billingContactEmail: CARDIOLOGIA_DEMO_ADMIN_EMAIL,
        },
        select: { id: true, _count: { select: { users: true } } },
      }))

    await prisma.user.createMany({
      data: [
        {
          email: CARDIOLOGIA_DEMO_ADMIN_EMAIL,
          passwordHash,
          fullName: 'Admin Cardiología',
          role: 'ADMIN',
          residencyId: residenciaCardio.id,
        },
        {
          email: CARDIOLOGIA_DEMO_DOCTOR_EMAIL,
          passwordHash,
          fullName: 'Dr. Marcos Herrera (Cardiología)',
          role: 'DOCTOR',
          residencyId: residenciaCardio.id,
        },
      ],
      skipDuplicates: true,
    })

    return true
  } catch (err) {
    console.error('[cardiologia-bootstrap] Error creando residencia/cuentas Cardiología:', err)
    return false
  }
}
