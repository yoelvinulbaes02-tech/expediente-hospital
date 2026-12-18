import { prisma } from '@/lib/prisma'
import type { Prisma } from '@/generated/prisma'

type DbClient = Prisma.TransactionClient | typeof prisma

export function esResidenciaHRJPPDatos(
  residency?: {
    slug?: string | null
    name?: string | null
    billingContactEmail?: string | null
  } | null
): boolean {
  if (!residency) return false
  const slug = (residency.slug ?? '').toLowerCase()
  const name = (residency.name ?? '').toLowerCase()
  const email = (residency.billingContactEmail ?? '').toLowerCase()
  return slug.includes('hrjpp') || name.includes('hrjpp') || email.includes('hrjpp')
}

export async function esResidenciaHRJPPEnDb(
  residency?: {
    id: string
    slug?: string | null
    name?: string | null
    billingContactEmail?: string | null
  } | null
): Promise<boolean> {
  if (!residency?.id) return false
  if (esResidenciaHRJPPDatos(residency)) return true

  const usuarioHrjpp = await prisma.user
    .findFirst({
      where: {
        residencyId: residency.id,
        email: { contains: 'hrjpp', mode: 'insensitive' },
      },
      select: { id: true },
    })
    .catch(() => null)

  return Boolean(usuarioHrjpp)
}

export async function obtenerSiguienteNumeroExpedienteHRJPP(
  residencyId: string
): Promise<string> {
  const activosCount = await prisma.patient.count({
    where: {
      residencyId,
      episodes: { some: { status: 'active' } },
    },
  })
  return String(activosCount + 1)
}

function construirNumeroCerradoUnico(
  actual: string,
  ocupados: Set<string>
): string {
  const base = actual.replace(/\s*\(Cerrado(?:\s*#\d+)?\)$/i, '').trim() || 'EXP'
  const baseRecortado = base.slice(0, 26)
  const candidatoInicial = `${baseRecortado} (Cerrado)`
  if (!ocupados.has(candidatoInicial)) {
    return candidatoInicial
  }
  let idx = 2
  while (idx < 10000) {
    const candidato = `${baseRecortado} (Cerrado #${idx})`
    if (!ocupados.has(candidato)) return candidato
    idx++
  }
  return `${baseRecortado}-${Date.now().toString().slice(-6)}`
}

export async function sincronizarExpedientesHRJPP(
  db: DbClient,
  residencyId: string,
  options?: {
    forzarArchivarPatientIds?: string[]
  }
): Promise<{
  totalActivos: number
  siguienteNumero: string
  expedientesPorPaciente: Map<string, string>
}> {
  if (typeof (db as { $executeRawUnsafe?: unknown }).$executeRawUnsafe === 'function') {
    await (db as { $executeRawUnsafe: (sql: string, ...args: unknown[]) => Promise<unknown> }).$executeRawUnsafe(
      'SELECT pg_advisory_xact_lock(hashtext($1))',
      `hrjpp-expediente:${residencyId}`
    )
  }

  const pacientes = await db.patient.findMany({
    where: { residencyId },
    select: {
      id: true,
      expedienteNumber: true,
      createdAt: true,
      episodes: {
        where: { status: 'active' },
        orderBy: [{ admissionDate: 'asc' }, { createdAt: 'asc' }],
        take: 1,
        select: { id: true, admissionDate: true, createdAt: true },
      },
    },
  })

  const activos = pacientes
    .filter((p) => p.episodes.length > 0)
    .sort((a, b) => {
      const epA = a.episodes[0]!
      const epB = b.episodes[0]!
      const admDiff = epA.admissionDate.getTime() - epB.admissionDate.getTime()
      if (admDiff !== 0) return admDiff
      const epCreatedDiff = epA.createdAt.getTime() - epB.createdAt.getTime()
      if (epCreatedDiff !== 0) return epCreatedDiff
      const patCreatedDiff = a.createdAt.getTime() - b.createdAt.getTime()
      if (patCreatedDiff !== 0) return patCreatedDiff
      return a.id.localeCompare(b.id)
    })

  const inactivos = pacientes.filter((p) => p.episodes.length === 0)
  const forzarSet = new Set(options?.forzarArchivarPatientIds ?? [])
  const numerosActivosObjetivo = new Set(activos.map((_, idx) => String(idx + 1)))
  const ocupados = new Set(pacientes.map((p) => p.expedienteNumber))

  // 1. Liberar cualquier número secuencial en pacientes cerrados/inactivos
  for (const inactivo of inactivos) {
    const expActual = inactivo.expedienteNumber.trim()
    const esNumeroSecuencial = /^\d+$/.test(expActual)
    const debeArchivar =
      esNumeroSecuencial ||
      forzarSet.has(inactivo.id) ||
      numerosActivosObjetivo.has(expActual)

    if (!debeArchivar) continue
    if (/\(Cerrado(?:\s*#\d+)?\)$/i.test(expActual) && !numerosActivosObjetivo.has(expActual)) {
      continue
    }

    ocupados.delete(inactivo.expedienteNumber)
    const nuevoCerrado = construirNumeroCerradoUnico(expActual, ocupados)
    ocupados.add(nuevoCerrado)

    await db.patient.update({
      where: { id: inactivo.id },
      data: { expedienteNumber: nuevoCerrado },
    })
  }

  // 2. Re-numerar todos los pacientes activos 1..N en dos fases para evitar colisiones @@unique
  const cambiosActivos: Array<{ id: string; actual: string; objetivo: string }> = []
  const expedientesPorPaciente = new Map<string, string>()

  activos.forEach((p, idx) => {
    const objetivo = String(idx + 1)
    expedientesPorPaciente.set(p.id, objetivo)
    if (p.expedienteNumber !== objetivo) {
      cambiosActivos.push({ id: p.id, actual: p.expedienteNumber, objetivo })
    }
  })

  if (cambiosActivos.length > 0) {
    const tokenBase = Date.now().toString(36)
    for (let i = 0; i < cambiosActivos.length; i++) {
      const item = cambiosActivos[i]!
      if (item.actual.startsWith('__TMP_')) continue
      await db.patient.update({
        where: { id: item.id },
        data: { expedienteNumber: `__TMP_${tokenBase}_${i}_${item.id.slice(-6)}` },
      })
    }

    for (const item of cambiosActivos) {
      await db.patient.update({
        where: { id: item.id },
        data: { expedienteNumber: item.objetivo },
      })
    }
  }

  return {
    totalActivos: activos.length,
    siguienteNumero: String(activos.length + 1),
    expedientesPorPaciente,
  }
}

export async function sincronizarExpedientesHRJPPSiAplica(
  residencyId: string,
  options?: {
    forzarArchivarPatientIds?: string[]
  }
): Promise<boolean> {
  const residency = await prisma.residency.findUnique({
    where: { id: residencyId },
    select: {
      id: true,
      slug: true,
      name: true,
      billingContactEmail: true,
    },
  })
  if (!residency) return false

  const esHrjpp = await esResidenciaHRJPPEnDb(residency)
  if (!esHrjpp) return false

  await prisma.$transaction(async (tx) => {
    await sincronizarExpedientesHRJPP(tx, residencyId, options)
  })
  return true
}
