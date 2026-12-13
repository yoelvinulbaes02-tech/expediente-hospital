import { prisma } from '@/lib/prisma'

let enumPsiquiatriaAsegurado = false

export async function asegurarEnumPsiquiatria(): Promise<void> {
  if (!process.env.DATABASE_URL || enumPsiquiatriaAsegurado) return
  try {
    await prisma.$executeRawUnsafe(
      `ALTER TYPE "InterfaceMode" ADD VALUE IF NOT EXISTS 'PSIQUIATRIA'`
    )
    enumPsiquiatriaAsegurado = true
  } catch (err) {
    console.warn('[psiquiatria-bootstrap] No se pudo verificar enum PSIQUIATRIA:', err)
  }
}

export function esResidenciaPsiquiatria(
  residency?: {
    interfaceMode?: string | null
    name?: string | null
    specialty?: string | null
    slug?: string | null
  } | null
): boolean {
  if (!residency) return false
  if (residency.interfaceMode === 'PSIQUIATRIA') return true
  if (residency.interfaceMode !== 'CONSULTAS') return false
  const texto = `${residency.name ?? ''} ${residency.specialty ?? ''} ${residency.slug ?? ''}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
  return texto.includes('psiquiat') || texto.includes('psychiat')
}
