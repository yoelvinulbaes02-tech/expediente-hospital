import { prisma } from '@/lib/prisma'
import type { ContextoResidencia } from '@/lib/tenant'

export function extraerUsuariosImportador(surgicalStatsExtra: unknown): string[] {
  if (!surgicalStatsExtra || typeof surgicalStatsExtra !== 'object' || Array.isArray(surgicalStatsExtra)) {
    return []
  }
  const raw = (surgicalStatsExtra as Record<string, unknown>).importerEnabledUserIds
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of raw) {
    if (typeof item === 'string') {
      const clean = item.trim()
      if (clean && !seen.has(clean)) {
        seen.add(clean)
        out.push(clean)
      }
    }
  }
  return out
}

export function usuarioEnListaImportador(surgicalStatsExtra: unknown, userId: string): boolean {
  if (!userId) return false
  return extraerUsuariosImportador(surgicalStatsExtra).includes(userId)
}

export type ResultadoAccesoImportador =
  | {
      allowed: true
      isSuperAdmin: true
      lockedResidencyId: null
    }
  | {
      allowed: true
      isSuperAdmin: false
      lockedResidencyId: string
    }
  | {
      allowed: false
      reason: 'unauthenticated' | 'password_change_required' | 'subscription_blocked' | 'forbidden'
    }

export async function verificarAccesoImportador(
  ctx: ContextoResidencia | null
): Promise<ResultadoAccesoImportador> {
  if (!ctx?.user || !ctx.user.isActive) {
    return { allowed: false, reason: 'unauthenticated' }
  }
  if (ctx.user.mustChangePassword) {
    return { allowed: false, reason: 'password_change_required' }
  }

  if (ctx.user.role === 'SUPERADMIN') {
    return {
      allowed: true,
      isSuperAdmin: true,
      lockedResidencyId: null,
    }
  }

  if (!ctx.residency) {
    return { allowed: false, reason: 'forbidden' }
  }

  if (ctx.adminSoloGestion) {
    return { allowed: false, reason: 'forbidden' }
  }

  if (ctx.suscripcion?.bloqueada) {
    return { allowed: false, reason: 'subscription_blocked' }
  }

  let permitido = usuarioEnListaImportador(ctx.residency.surgicalStatsExtra, ctx.user.id)

  if (!permitido && ctx.user.residencyId && ctx.user.residencyId !== ctx.residency.id) {
    const homeResidency = await prisma.residency
      .findUnique({
        where: { id: ctx.user.residencyId },
        select: { surgicalStatsExtra: true },
      })
      .catch(() => null)
    if (homeResidency) {
      permitido = usuarioEnListaImportador(homeResidency.surgicalStatsExtra, ctx.user.id)
    }
  }

  if (!permitido) {
    return { allowed: false, reason: 'forbidden' }
  }

  const lockedResidencyId = ctx.esModeloDemo
    ? ctx.residency.id
    : (ctx.user.residencyId ?? ctx.residency.id)

  return {
    allowed: true,
    isSuperAdmin: false,
    lockedResidencyId,
  }
}
