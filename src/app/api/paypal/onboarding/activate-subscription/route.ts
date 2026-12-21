import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { logAudit } from '@/lib/audit'
import type { Prisma } from '@/generated/prisma'
import {
  limpiarCancelacionEnNota,
  limpiarCancelacionResidenciaExtra,
  obtenerContextoResidencia,
} from '@/lib/tenant'
import {
  ONBOARDING_REGISTRATION_FEE_USD,
  ONBOARDING_TRIAL_DAYS,
  esPeriodoOnboardingValido,
  etiquetaPeriodoOnboarding,
  evaluarOnboardingBillingPendiente,
  fusionarOnboardingBillingResidenciaExtra,
  guardarOnboardingBillingUsuario,
  obtenerOnboardingBillingUsuario,
  validarOrigenMismoHost,
} from '@/lib/onboarding-billing'
import {
  estaPayPalConfigurado,
  obtenerDetallesPlanPayPal,
  obtenerSuscripcionPayPal,
} from '@/lib/paypal'

export async function POST(req: NextRequest) {
  try {
    if (!validarOrigenMismoHost(req)) {
      return NextResponse.json({ error: 'Origen de solicitud no permitido.' }, { status: 403 })
    }

    const ctx = await obtenerContextoResidencia()
    if (!ctx?.user || !ctx.residency) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
    }
    if (ctx.user.mustChangePassword) {
      return NextResponse.json(
        { error: 'Primero cambia tu contraseña temporal.' },
        { status: 403 }
      )
    }

    if (!estaPayPalConfigurado()) {
      return NextResponse.json(
        { error: 'PayPal aún no está configurado en el servidor.' },
        { status: 503 }
      )
    }

    const body = (await req.json().catch(() => ({}))) as { subscriptionID?: unknown }
    const subscriptionId = String(body.subscriptionID ?? '').trim()
    if (!subscriptionId || subscriptionId.length < 6) {
      return NextResponse.json(
        { error: 'Identificador de suscripción de PayPal inválido.' },
        { status: 400 }
      )
    }

    const evalOnboarding = await evaluarOnboardingBillingPendiente({
      residency: ctx.residency,
      user: ctx.user,
      esSuperAdmin: ctx.esSuperAdmin,
      esModeloDemo: ctx.esModeloDemo,
    })

    if (!evalOnboarding.pendiente) {
      return NextResponse.json({ ok: true, alreadyCompleted: true })
    }

    const sub = await obtenerSuscripcionPayPal(subscriptionId)
    if (sub.status !== 'ACTIVE' && sub.status !== 'APPROVED') {
      return NextResponse.json(
        { error: `La suscripción aún no fue aprobada en PayPal (estado: ${sub.status}).` },
        { status: 400 }
      )
    }

    const customParts = (sub.custom_id ?? '').trim().split('|')
    const tag = customParts[0]?.trim()
    const customScope = customParts[1]?.trim() === 'INDIVIDUAL' ? 'INDIVIDUAL' : 'RESIDENCY'
    const customResidencyId = customParts[2]?.trim()
    const customUserId = customParts[3]?.trim()
    const periodMonthsRaw = Number(customParts[4]?.trim())

    if (
      tag !== 'ONB' ||
      customResidencyId !== ctx.residency.id ||
      customUserId !== ctx.user.id ||
      customScope !== evalOnboarding.scope ||
      !esPeriodoOnboardingValido(periodMonthsRaw)
    ) {
      return NextResponse.json(
        { error: 'La suscripción recibida no coincide con esta cuenta o plan.' },
        { status: 403 }
      )
    }

    const expectedFee =
      evalOnboarding.config.registrationFeeUsd > 0
        ? evalOnboarding.config.registrationFeeUsd
        : ONBOARDING_REGISTRATION_FEE_USD
    const expectedTrialDays =
      evalOnboarding.config.trialDays >= 1
        ? evalOnboarding.config.trialDays
        : ONBOARDING_TRIAL_DAYS
    const expectedRecurringTotal =
      Math.round(evalOnboarding.monthlyPriceUsd * periodMonthsRaw * 100) / 100

    if (!sub.plan_id) {
      return NextResponse.json(
        { error: 'PayPal no devolvió el plan asociado a la suscripción.' },
        { status: 400 }
      )
    }

    const planDetails = await obtenerDetallesPlanPayPal(sub.plan_id)
    if (!planDetails) {
      return NextResponse.json(
        { error: 'No se pudo verificar el detalle del plan en PayPal.' },
        { status: 502 }
      )
    }

    if (
      planDetails.currencyCode !== 'USD' ||
      planDetails.intervalUnit !== 'MONTH' ||
      planDetails.intervalCount !== periodMonthsRaw ||
      planDetails.setupFeeValue + 0.01 < expectedFee ||
      Math.abs(planDetails.regularValue - expectedRecurringTotal) > 0.02
    ) {
      return NextResponse.json(
        { error: 'Los montos o periodicidad del plan de PayPal no coinciden con la tarifa asignada.' },
        { status: 400 }
      )
    }

    const residencyId = ctx.residency.id
    const userId = ctx.user.id
    const userEmail = ctx.user.email
    const userFullName = ctx.user.fullName
    const scope = evalOnboarding.scope
    const origen = evalOnboarding.origen
    const labelPeriodo = etiquetaPeriodoOnboarding(periodMonthsRaw)
    const now = new Date()
    const trialEndsAt = new Date(now.getTime() + expectedTrialDays * 24 * 60 * 60 * 1000)
    const refPagoRegistro = `${subscriptionId}-REG`
    const tagSub = `[SUB:${subscriptionId}]`

    const resultado = await prisma.$transaction(async (tx) => {
      if (typeof (tx as { $executeRawUnsafe?: unknown }).$executeRawUnsafe === 'function') {
        await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', refPagoRegistro)
      }

      const existe = await tx.subscriptionPayment.findFirst({
        where: {
          residencyId,
          reference: refPagoRegistro,
          status: 'APROBADO',
        },
        select: { id: true },
      })

      if (!existe) {
        await tx.subscriptionPayment.create({
          data: {
            residencyId,
            userId: scope === 'INDIVIDUAL' ? userId : null,
            billingScope: scope,
            amountUsd: expectedFee,
            periodMonths: periodMonthsRaw,
            method: 'paypal-registro',
            reference: refPagoRegistro,
            notes: `Pago por registro · Prueba gratis ${expectedTrialDays} días + plan ${labelPeriodo} ($${expectedRecurringTotal.toFixed(2)} USD) ${tagSub} · ${userFullName}`,
            status: 'APROBADO',
            requestedBy: userEmail,
            reviewedBy: 'paypal-onboarding',
            reviewedAt: now,
          },
        })
      }

      if (scope === 'INDIVIDUAL') {
        const currentUser = await tx.user.findUnique({
          where: { id: userId },
          select: { lastPaymentNote: true },
        })
        const notaLimpia = limpiarCancelacionEnNota(currentUser?.lastPaymentNote)
        await tx.user.update({
          where: { id: userId },
          data: {
            planStatus: 'TRIAL',
            subscriptionEndsAt: trialEndsAt,
            lastPaymentNote: `${notaLimpia ? `${notaLimpia} · ` : ''}Pago por registro ($${expectedFee.toFixed(2)} USD) · Plan ${labelPeriodo} ${tagSub}`,
          },
        })
      } else {
        const currentRes = await tx.residency.findUnique({
          where: { id: residencyId },
          select: { surgicalStatsExtra: true },
        })
        let nextExtra = limpiarCancelacionResidenciaExtra(currentRes?.surgicalStatsExtra)
        nextExtra = {
          ...nextExtra,
          autoBillAfterTrial: true,
        }
        if (origen === 'RESIDENCY') {
          nextExtra = fusionarOnboardingBillingResidenciaExtra(nextExtra, {
            required: true,
            completed: true,
            completedAt: now.toISOString(),
            selectedMonths: periodMonthsRaw,
            subscriptionId,
            completedBy: userEmail,
            registrationFeeUsd: expectedFee,
            trialDays: expectedTrialDays,
          })
        }
        await tx.residency.update({
          where: { id: residencyId },
          data: {
            planStatus: 'TRIAL',
            isActive: true,
            subscriptionEndsAt: trialEndsAt,
            lastPaymentNote: `Pago por registro ($${expectedFee.toFixed(2)} USD) · Plan ${labelPeriodo} ${tagSub}`,
            surgicalStatsExtra: nextExtra as Prisma.InputJsonValue,
          },
        })
      }

      // Si el bloqueo venia a nivel residencia en modo INDIVIDUAL, también marcarlo completado
      if (scope === 'INDIVIDUAL' && origen === 'RESIDENCY') {
        const currentRes = await tx.residency.findUnique({
          where: { id: residencyId },
          select: { surgicalStatsExtra: true },
        })
        const nextExtra = fusionarOnboardingBillingResidenciaExtra(currentRes?.surgicalStatsExtra, {
          required: true,
          completed: true,
          completedAt: now.toISOString(),
          selectedMonths: periodMonthsRaw,
          subscriptionId,
          completedBy: userEmail,
          registrationFeeUsd: expectedFee,
          trialDays: expectedTrialDays,
        })
        await tx.residency.update({
          where: { id: residencyId },
          data: {
            surgicalStatsExtra: nextExtra as Prisma.InputJsonValue,
          },
        })
      }

      return { createdPayment: !existe }
    })

    // Marcar también el flag de usuario si fue activado a nivel usuario
    if (origen === 'USER') {
      const actualUserCfg = await obtenerOnboardingBillingUsuario(userId)
      await guardarOnboardingBillingUsuario(userId, {
        ...actualUserCfg,
        required: true,
        completed: true,
        completedAt: now.toISOString(),
        selectedMonths: periodMonthsRaw,
        subscriptionId,
        completedBy: userEmail,
        registrationFeeUsd: expectedFee,
        trialDays: expectedTrialDays,
      })
    }

    await logAudit({
      actorId: userId,
      actorRole: String(ctx.user.role),
      action: 'create',
      entity: 'subscription_payment',
      entityId: refPagoRegistro,
      newValue: {
        subscriptionId,
        registrationFeeUsd: expectedFee,
        trialDays: expectedTrialDays,
        periodMonths: periodMonthsRaw,
        recurringAmountUsd: expectedRecurringTotal,
        scope,
        origen,
        trialEndsAt: trialEndsAt.toISOString(),
      },
      reason: `Pago por registro ($${expectedFee.toFixed(2)} USD) confirmado. Inicio de prueba gratis de ${expectedTrialDays} días con plan ${labelPeriodo}.`,
    }).catch(() => undefined)

    revalidatePath('/dashboard')
    revalidatePath('/dashboard/perfil')
    revalidatePath('/dashboard/suscripcion')
    revalidatePath('/dashboard/plataforma')
    revalidatePath(`/dashboard/plataforma/residencia/${residencyId}`)

    return NextResponse.json({
      ok: true,
      subscriptionID: subscriptionId,
      registrationFeeUsd: expectedFee,
      trialDays: expectedTrialDays,
      periodMonths: periodMonthsRaw,
      trialEndsAt: trialEndsAt.toISOString(),
      createdPayment: resultado.createdPayment,
    })
  } catch (err) {
    console.error('Error en /api/paypal/onboarding/activate-subscription:', err)
    return NextResponse.json(
      { error: 'No se pudo verificar y activar tu registro de plan en PayPal.' },
      { status: 500 }
    )
  }
}
