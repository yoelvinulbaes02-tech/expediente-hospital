'use server'

import { revalidatePath } from 'next/cache'
import type { Prisma } from '@/generated/prisma'
import { prisma } from '@/lib/prisma'
import { logAudit } from '@/lib/audit'
import {
  fusionarSurgicalStatsExtra,
  marcarCancelacionEnNota,
  obtenerContextoResidencia,
} from '@/lib/tenant'
import { extraerPlanModalidad } from '@/lib/especialidad-clinica'
import {
  cancelarSuscripcionPayPal,
  estaPayPalConfigurado,
  extraerSuscripcionActivaDeNota,
  limpiarTagSuscripcionDeNota,
} from '@/lib/paypal'

export async function cancelarMembresiaAction(formData?: FormData): Promise<{
  ok: boolean
  error?: string
  accessUntilLabel?: string | null
}> {
  try {
    const ctx = await obtenerContextoResidencia()
    if (!ctx?.user || !ctx.residency) {
      return { ok: false, error: 'Debes iniciar sesión para cancelar tu membresía.' }
    }
    if (ctx.user.mustChangePassword) {
      return {
        ok: false,
        error: 'Debes cambiar tu contraseña temporal antes de gestionar tu suscripción.',
      }
    }

    const planModalidad = extraerPlanModalidad(ctx.residency)
    const esPlanUnico = planModalidad === 'UNICO'
    const esIndividual = ctx.residency.billingMode === 'INDIVIDUAL' && !esPlanUnico
    const esAdmin = ctx.user.role === 'ADMIN' || ctx.user.role === 'SUPERADMIN'

    if (!esIndividual && !esPlanUnico && !esAdmin) {
      return {
        ok: false,
        error: 'Solo el administrador de la residencia puede cancelar la membresía grupal.',
      }
    }

    const motivo = String(formData?.get('motivo') ?? '').trim().slice(0, 280)
    const notaActual = esIndividual ? ctx.user.lastPaymentNote : ctx.residency.lastPaymentNote
    const subId = extraerSuscripcionActivaDeNota(notaActual)

    // Si existe suscripción recurrente en PayPal, intentamos detenerla también
    if (subId && estaPayPalConfigurado()) {
      try {
        await cancelarSuscripcionPayPal(
          subId,
          `Cancelación solicitada por ${ctx.user.fullName} desde NEXO`
        )
      } catch (err) {
        console.error('[cancelarMembresiaAction] Error cancelando en PayPal:', err)
      }
    }

    const cancelledAt = new Date().toISOString()
    const notaLimpia = limpiarTagSuscripcionDeNota(notaActual)
    const notaBase = notaLimpia
      ? `${notaLimpia} · Membresía cancelada por el titular`
      : 'Membresía cancelada por el titular'
    const fechaFin = esIndividual
      ? ctx.user.subscriptionEndsAt
      : ctx.residency.subscriptionEndsAt

    if (esIndividual) {
      await prisma.user.update({
        where: { id: ctx.user.id },
        data: { lastPaymentNote: marcarCancelacionEnNota(notaBase, cancelledAt) },
      })
    } else {
      const nuevoExtra = fusionarSurgicalStatsExtra(ctx.residency.surgicalStatsExtra, {
        cancelAtPeriodEnd: true,
        cancelledAt,
        cancelledBy: `${ctx.user.fullName} (${ctx.user.email})`,
        ...(motivo ? { cancelReason: motivo } : {}),
      })
      await prisma.residency.update({
        where: { id: ctx.residency.id },
        data: {
          lastPaymentNote: notaBase,
          surgicalStatsExtra: nuevoExtra as Prisma.InputJsonValue,
        },
      })
    }

    await logAudit({
      actorId: ctx.user.id,
      actorRole: String(ctx.user.role),
      action: 'cancel_subscription',
      entity: 'subscription_cancellation',
      entityId: esIndividual ? ctx.user.id : ctx.residency.id,
      newValue: {
        billingScope: esIndividual ? 'INDIVIDUAL' : esPlanUnico ? 'UNICO' : 'RESIDENCY',
        residencyId: ctx.residency.id,
        residencyName: ctx.residency.name,
        userId: ctx.user.id,
        userName: ctx.user.fullName,
        userEmail: ctx.user.email,
        cancelledAt,
        motivo: motivo || null,
        subscriptionEndsAt: fechaFin ? fechaFin.toISOString() : null,
      },
      reason: `Cancelación de membresía solicitada por ${ctx.user.fullName} (${ctx.residency.name})${motivo ? ` · Motivo: ${motivo}` : ''}`,
    })

    revalidatePath('/dashboard')
    revalidatePath('/dashboard/suscripcion')
    revalidatePath('/dashboard/plataforma')
    revalidatePath(`/dashboard/plataforma/residencia/${ctx.residency.id}`)
    revalidatePath('/dashboard/notificaciones')

    const accessUntilLabel = fechaFin
      ? fechaFin.toLocaleDateString('es-DO', {
          timeZone: 'America/Santo_Domingo',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        })
      : null

    return { ok: true, accessUntilLabel }
  } catch (err) {
    console.error('[cancelarMembresiaAction]', err)
    return { ok: false, error: 'No se pudo procesar la cancelación de la membresía.' }
  }
}
