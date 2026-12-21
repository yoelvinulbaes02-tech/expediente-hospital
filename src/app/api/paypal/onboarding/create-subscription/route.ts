import { NextRequest, NextResponse } from 'next/server'
import { obtenerContextoResidencia } from '@/lib/tenant'
import {
  ONBOARDING_REGISTRATION_FEE_USD,
  ONBOARDING_TRIAL_DAYS,
  esPeriodoOnboardingValido,
  evaluarOnboardingBillingPendiente,
  validarOrigenMismoHost,
} from '@/lib/onboarding-billing'
import {
  asegurarPlanOnboardingPayPal,
  crearSuscripcionPayPal,
  estaPayPalConfigurado,
} from '@/lib/paypal'
import { registrarAceptacionLegal } from '@/lib/legal'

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
        { error: 'Primero cambia tu contraseña temporal antes de elegir tu plan.' },
        { status: 403 }
      )
    }

    if (!estaPayPalConfigurado()) {
      return NextResponse.json(
        { error: 'PayPal aún no está configurado en el servidor.' },
        { status: 503 }
      )
    }

    const evalOnboarding = await evaluarOnboardingBillingPendiente({
      residency: ctx.residency,
      user: ctx.user,
      esSuperAdmin: ctx.esSuperAdmin,
      esModeloDemo: ctx.esModeloDemo,
    })

    if (!evalOnboarding.pendiente) {
      return NextResponse.json(
        { error: 'Tu cuenta no tiene un registro de plan inicial pendiente.' },
        { status: 400 }
      )
    }

    const body = (await req.json().catch(() => ({}))) as {
      periodMonths?: unknown
      acceptTerms?: unknown
      acceptPrivacy?: unknown
    }

    if (body.acceptTerms !== true || body.acceptPrivacy !== true) {
      return NextResponse.json(
        {
          error:
            'Debes aceptar los Términos, Política de Reembolso y Privacidad antes de registrar tu tarjeta o PayPal.',
        },
        { status: 400 }
      )
    }

    const periodRaw = Number(body.periodMonths)
    if (!esPeriodoOnboardingValido(periodRaw)) {
      return NextResponse.json(
        { error: 'Selecciona un plan válido: 1 mes, 3 meses, 6 meses o 1 año.' },
        { status: 400 }
      )
    }

    const monthlyPriceUsd = evalOnboarding.monthlyPriceUsd
    if (!Number.isFinite(monthlyPriceUsd) || monthlyPriceUsd <= 0) {
      return NextResponse.json(
        {
          error:
            'La tarifa mensual asignada a esta cuenta es $0 USD. Solicita a administración que asigne la tarifa antes de registrar tarjeta o PayPal.',
        },
        { status: 400 }
      )
    }

    const registrationFeeUsd =
      evalOnboarding.config.registrationFeeUsd > 0
        ? evalOnboarding.config.registrationFeeUsd
        : ONBOARDING_REGISTRATION_FEE_USD
    const trialDays =
      evalOnboarding.config.trialDays >= 1
        ? evalOnboarding.config.trialDays
        : ONBOARDING_TRIAL_DAYS

    const ipAddress =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim().slice(0, 64) ||
      req.headers.get('x-real-ip')?.trim().slice(0, 64) ||
      undefined
    const userAgent = req.headers.get('user-agent')?.trim().slice(0, 255) || undefined

    await registrarAceptacionLegal({
      actorId: ctx.user.id,
      actorRole: String(ctx.user.role),
      canal: 'suscripcion_checkout',
      ipAddress,
      userAgent,
      detalleExtra: {
        modalidad: 'onboarding_registro_plan',
        residencyId: ctx.residency.id,
        billingScope: evalOnboarding.scope,
        periodMonths: periodRaw,
        registrationFeeUsd,
        trialDays,
        recurringAmountUsd: Number((monthlyPriceUsd * periodRaw).toFixed(2)),
      },
    })

    const planId = await asegurarPlanOnboardingPayPal({
      monthlyPriceUsd,
      periodMonths: periodRaw,
      scopeLabel: evalOnboarding.scope,
      registrationFeeUsd,
      trialDays,
    })

    const origin = process.env.NEXTAUTH_URL?.replace(/\/$/, '') || req.nextUrl.origin
    const customId = `ONB|${evalOnboarding.scope}|${ctx.residency.id}|${ctx.user.id}|${periodRaw}`

    const suscripcion = await crearSuscripcionPayPal({
      planId,
      customId,
      subscriberEmail: ctx.user.email,
      subscriberName: ctx.user.fullName,
      returnUrl: `${origin}/dashboard/perfil`,
      cancelUrl: `${origin}/dashboard/perfil`,
    })

    return NextResponse.json({
      subscriptionID: suscripcion.id,
      periodMonths: periodRaw,
      registrationFeeUsd,
      trialDays,
      recurringAmountUsd: Number((monthlyPriceUsd * periodRaw).toFixed(2)),
    })
  } catch (err) {
    console.error('Error en /api/paypal/onboarding/create-subscription:', err)
    return NextResponse.json(
      { error: 'No se pudo iniciar el registro de plan con PayPal / Tarjeta.' },
      { status: 500 }
    )
  }
}
