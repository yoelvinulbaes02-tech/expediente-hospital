'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, CheckCircle2, CreditCard, ShieldCheck } from 'lucide-react'
import {
  ONBOARDING_PLAN_OPTIONS,
  type OnboardingPeriodMonths,
  etiquetaPeriodoOnboarding,
} from '@/lib/onboarding-billing-client'

type PayPalButtonsInstance = {
  render: (container: HTMLElement) => Promise<void>
  close?: () => Promise<void>
}

type PayPalButtonsOptions = {
  style?: Record<string, string | number>
  createSubscription: () => Promise<string>
  onApprove: (data: { subscriptionID?: string }) => Promise<void>
  onCancel?: () => void
  onError?: (err: unknown) => void
}

type PayPalNamespace = {
  Buttons: (options: PayPalButtonsOptions) => PayPalButtonsInstance
}

export function OnboardingPlanPayPalStep({
  monthlyPriceUsd,
  registrationFeeUsd = 1,
  trialDays = 15,
  residencyName,
  esPlanUnico = false,
  esIndividual = false,
  paypalClientId,
  paypalConfigurado,
  paypalEnv,
  habilitado = true,
}: {
  monthlyPriceUsd: number
  registrationFeeUsd?: number
  trialDays?: number
  residencyName: string
  esPlanUnico?: boolean
  esIndividual?: boolean
  paypalClientId: string
  paypalConfigurado: boolean
  paypalEnv: 'sandbox' | 'live'
  habilitado?: boolean
}) {
  const router = useRouter()
  const [selectedMonths, setSelectedMonths] = useState<OnboardingPeriodMonths>(1)
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [acceptPrivacy, setAcceptPrivacy] = useState(false)
  const [procesando, setProcesando] = useState(false)
  const [completado, setCompletado] = useState(false)
  const [sdkEstado, setSdkEstado] = useState<'idle' | 'loading' | 'ready'>('idle')
  const [estadoPago, setEstadoPago] = useState<{
    tipo: 'ok' | 'error' | 'info'
    texto: string
  } | null>(null)

  const selectedMonthsRef = useRef<OnboardingPeriodMonths>(selectedMonths)
  const acceptTermsRef = useRef(acceptTerms)
  const acceptPrivacyRef = useRef(acceptPrivacy)
  const contenedorRef = useRef<HTMLDivElement | null>(null)

  const totalRecurrente = Math.round(monthlyPriceUsd * selectedMonths * 100) / 100
  const consentimientoCompleto = acceptTerms && acceptPrivacy
  const paypalListo =
    habilitado && !completado && paypalConfigurado && paypalClientId.length > 0 && monthlyPriceUsd > 0

  useEffect(() => {
    if (!paypalListo) return

    let cancelado = false
    let instancia: PayPalButtonsInstance | null = null
    const nsKey = 'paypalSubscription'
    const scriptId = 'nexo-paypal-sdk-sub'
    const scriptSrc = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(
      paypalClientId
    )}&currency=USD&vault=true&intent=subscription`

    const renderizar = () => {
      if (cancelado || !contenedorRef.current) return
      const win = window as unknown as Record<string, PayPalNamespace | undefined>
      const ns = win[nsKey]
      if (!ns?.Buttons) {
        setEstadoPago({
          tipo: 'error',
          texto: 'No se pudieron inicializar los botones de PayPal / Tarjeta. Recarga la página e intenta nuevamente.',
        })
        return
      }

      contenedorRef.current.innerHTML = ''
      try {
        instancia = ns.Buttons({
          style: {
            layout: 'vertical',
            color: 'blue',
            shape: 'rect',
            label: 'subscribe',
            height: 45,
          },
          createSubscription: async () => {
            if (!acceptTermsRef.current || !acceptPrivacyRef.current) {
              const msg =
                'Marca las dos casillas de aceptación legal antes de registrar tu tarjeta o PayPal.'
              setEstadoPago({ tipo: 'error', texto: msg })
              throw new Error(msg)
            }
            setEstadoPago(null)
            const res = await fetch('/api/paypal/onboarding/create-subscription', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                periodMonths: selectedMonthsRef.current,
                acceptTerms: acceptTermsRef.current,
                acceptPrivacy: acceptPrivacyRef.current,
              }),
            })
            const json = (await res.json()) as { subscriptionID?: string; error?: string }
            if (!res.ok || !json.subscriptionID) {
              throw new Error(
                json.error || 'No se pudo iniciar el registro de plan con PayPal / Tarjeta.'
              )
            }
            return json.subscriptionID
          },
          onApprove: async (data) => {
            if (!data.subscriptionID) {
              setEstadoPago({
                tipo: 'error',
                texto: 'PayPal no devolvió el identificador de la suscripción.',
              })
              return
            }
            setProcesando(true)
            setEstadoPago({
              tipo: 'info',
              texto: `Verificando pago por registro ($${registrationFeeUsd.toFixed(2)} USD) y activando tus ${trialDays} días gratis...`,
            })
            try {
              const res = await fetch('/api/paypal/onboarding/activate-subscription', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ subscriptionID: data.subscriptionID }),
              })
              const json = (await res.json()) as {
                ok?: boolean
                error?: string
                trialDays?: number
                periodMonths?: number
              }
              if (!res.ok || !json.ok) {
                setEstadoPago({
                  tipo: 'error',
                  texto:
                    json.error ||
                    'Se aprobó el método de pago, pero falló la activación. Intenta nuevamente o contacta soporte.',
                })
                return
              }
              setCompletado(true)
              setEstadoPago({
                tipo: 'ok',
                texto: `¡Registro completado! Pago por registro ($${registrationFeeUsd.toFixed(2)} USD) confirmado. Iniciaron tus ${json.trialDays ?? trialDays} días gratis con plan ${etiquetaPeriodoOnboarding(json.periodMonths ?? selectedMonthsRef.current)}.`,
              })
              router.refresh()
            } finally {
              setProcesando(false)
            }
          },
          onCancel: () => {
            setProcesando(false)
            setEstadoPago({
              tipo: 'info',
              texto: 'Registro cancelado. No se realizó ningún cargo.',
            })
          },
          onError: (err) => {
            setProcesando(false)
            const msg =
              err instanceof Error
                ? err.message
                : 'Ocurrió un error al registrar tu tarjeta o PayPal.'
            setEstadoPago({ tipo: 'error', texto: msg })
          },
        })

        instancia.render(contenedorRef.current).catch((err: unknown) => {
          if (cancelado) return
          const msg = err instanceof Error ? err.message : 'No se pudieron mostrar los botones.'
          setEstadoPago({ tipo: 'error', texto: `Error PayPal: ${msg}` })
        })
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error inicializando PayPal.'
        setEstadoPago({ tipo: 'error', texto: `Error PayPal: ${msg}` })
      }
    }

    const win = window as unknown as Record<string, PayPalNamespace | undefined>
    if (win[nsKey]?.Buttons) {
      queueMicrotask(() => {
        if (!cancelado) setSdkEstado('ready')
      })
      renderizar()
      return () => {
        cancelado = true
        void instancia?.close?.()
      }
    }

    const existing = document.getElementById(scriptId) as HTMLScriptElement | null
    if (existing && existing.dataset.clientId !== paypalClientId) {
      existing.remove()
    }

    let script = document.getElementById(scriptId) as HTMLScriptElement | null
    if (script && script.dataset.sdkLoaded === 'true') {
      queueMicrotask(() => {
        if (cancelado) return
        setSdkEstado('ready')
        renderizar()
      })
      return () => {
        cancelado = true
        void instancia?.close?.()
      }
    }

    queueMicrotask(() => {
      if (!cancelado) setSdkEstado('loading')
    })

    if (!script) {
      script = document.createElement('script')
      script.id = scriptId
      script.dataset.clientId = paypalClientId
      script.dataset.namespace = nsKey
      script.src = scriptSrc
      script.async = true
      document.body.appendChild(script)
    }

    const onLoad = () => {
      if (script) script.dataset.sdkLoaded = 'true'
      if (cancelado) return
      setSdkEstado('ready')
      renderizar()
    }
    const onError = () => {
      if (cancelado) return
      setSdkEstado('idle')
      setEstadoPago({
        tipo: 'error',
        texto: 'No se pudo cargar la pasarela de PayPal y Tarjetas. Verifica tu conexión.',
      })
    }

    script.addEventListener('load', onLoad)
    script.addEventListener('error', onError)

    return () => {
      cancelado = true
      script?.removeEventListener('load', onLoad)
      script?.removeEventListener('error', onError)
      void instancia?.close?.()
    }
  }, [paypalClientId, paypalListo, registrationFeeUsd, router, trialDays])

  return (
    <div
      className={`bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border space-y-5 ${
        habilitado
          ? 'border-indigo-300 dark:border-indigo-700'
          : 'border-slate-200 dark:border-slate-700 opacity-75'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-3.5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
            Paso 2 de 2 · Obligatorio antes de entrar
          </p>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
            Elige tu plan y registra tarjeta o PayPal
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            {esPlanUnico
              ? `Plan Único (${residencyName})`
              : esIndividual
                ? `Plan Individual (${residencyName})`
                : `Plan Residencia (${residencyName})`}
            {' · '}
            Hoy se cobra <strong>${registrationFeeUsd.toFixed(2)} USD</strong> por registro y comienzan tus{' '}
            <strong>{trialDays} días gratis</strong>.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-200 dark:border-indigo-800 shrink-0">
          <CreditCard className="w-3.5 h-3.5" />
          Tarjeta / PayPal
        </span>
      </div>

      {!habilitado && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
          Primero completa el <strong>Paso 1 (Cambiar contraseña temporal)</strong> para habilitar la selección de plan y el registro de pago.
        </div>
      )}

      {/* SELECTOR DE PLANES */}
      <div className="grid grid-cols-2 gap-2.5">
        {ONBOARDING_PLAN_OPTIONS.map((op) => {
          const activo = selectedMonths === op.months
          const subtotal = (monthlyPriceUsd * op.months).toFixed(2)
          return (
            <button
              key={op.months}
              type="button"
              disabled={!habilitado || procesando || completado}
              onClick={() => {
                selectedMonthsRef.current = op.months
                setSelectedMonths(op.months)
                setEstadoPago(null)
              }}
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                activo
                  ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 ring-1 ring-indigo-600'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900/40'
              }`}
            >
              <p className="text-xs font-bold text-slate-900 dark:text-white">{op.label}</p>
              <p className="text-base font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums mt-0.5">
                {monthlyPriceUsd > 0 ? `$${subtotal} USD` : 'Sin tarifa'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                {op.descripcion}
              </p>
            </button>
          )
        })}
      </div>

      {/* RESUMEN DE COBRO */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-4 space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-600 dark:text-slate-300">Cargo hoy (Pago por registro):</span>
          <strong className="text-slate-900 dark:text-white tabular-nums">
            ${registrationFeeUsd.toFixed(2)} USD
          </strong>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-600 dark:text-slate-300">Período de prueba gratis:</span>
          <strong className="text-emerald-700 dark:text-emerald-400 tabular-nums">
            {trialDays} días ($0.00 USD)
          </strong>
        </div>
        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200 dark:border-slate-700">
          <span className="text-slate-700 dark:text-slate-200 font-semibold">
            Cobro automático después de los {trialDays} días:
          </span>
          <strong className="text-indigo-700 dark:text-indigo-300 tabular-nums">
            {monthlyPriceUsd > 0
              ? `$${totalRecurrente.toFixed(2)} USD / ${etiquetaPeriodoOnboarding(selectedMonths)}`
              : 'Tarifa pendiente'}
          </strong>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
          Puedes cancelar antes de que terminen los {trialDays} días gratis desde &quot;Mi Suscripción&quot;.
        </p>
      </div>

      {estadoPago && (
        <div
          className={`px-3.5 py-2.5 rounded-lg border text-xs font-medium ${
            estadoPago.tipo === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
              : estadoPago.tipo === 'error'
                ? 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200'
                : 'bg-blue-50 border-blue-200 text-blue-800 dark:bg-blue-950/40 dark:border-blue-800 dark:text-blue-200'
          }`}
        >
          {estadoPago.texto}
        </div>
      )}

      {completado ? (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-700 p-4 space-y-3">
          <div className="flex items-start gap-2 text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <p className="text-xs font-semibold">
              ¡Listo! Ya completaste el cambio de contraseña y el registro de tu plan. Ya puedes entrar al sistema.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-lg text-sm font-bold transition-colors"
          >
            <span>Entrar al Panel Principal</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : monthlyPriceUsd <= 0 ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-3.5 text-xs text-amber-900 dark:text-amber-200">
          Esta cuenta tiene configurada una tarifa de <strong>$0 USD</strong>. Solicita al administrador de la plataforma asignar la tarifa mensual antes de registrar tarjeta o PayPal.
        </div>
      ) : !paypalConfigurado ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-3.5 text-xs text-amber-900 dark:text-amber-200">
          La pasarela de <strong>PayPal / Tarjeta</strong> aún no está configurada en el servidor (faltan las variables{' '}
          <code className="font-mono">PAYPAL_CLIENT_ID</code> y{' '}
          <code className="font-mono">PAYPAL_CLIENT_SECRET</code>). Contacta al administrador para habilitar el cobro.
        </div>
      ) : habilitado ? (
        <div className="space-y-3.5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40 p-3.5 space-y-2">
            <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptTerms}
                disabled={procesando}
                onChange={(e) => {
                  acceptTermsRef.current = e.target.checked
                  setAcceptTerms(e.target.checked)
                }}
                className="mt-0.5 rounded border-slate-300"
              />
              <span>
                Acepto los{' '}
                <Link href="/terminos" target="_blank" className="text-blue-600 font-semibold hover:underline">
                  Términos y Condiciones
                </Link>{' '}
                y la{' '}
                <Link href="/reembolso" target="_blank" className="text-blue-600 font-semibold hover:underline">
                  Política de Reembolso
                </Link>
                , autorizando el cargo inmediato de ${registrationFeeUsd.toFixed(2)} USD por registro y la renovación automática luego de los {trialDays} días gratis.
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptPrivacy}
                disabled={procesando}
                onChange={(e) => {
                  acceptPrivacyRef.current = e.target.checked
                  setAcceptPrivacy(e.target.checked)
                }}
                className="mt-0.5 rounded border-slate-300"
              />
              <span>
                Acepto la{' '}
                <Link href="/privacidad" target="_blank" className="text-blue-600 font-semibold hover:underline">
                  Política de Privacidad
                </Link>{' '}
                y el uso de{' '}
                <Link href="/cookies" target="_blank" className="text-blue-600 font-semibold hover:underline">
                  Cookies esenciales
                </Link>{' '}
                para procesar mi suscripción.
              </span>
            </label>

            {!consentimientoCompleto && (
              <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                Marca ambas casillas para habilitar PayPal y Tarjeta de crédito/débito.
              </p>
            )}
          </div>

          <div className="space-y-1">
            {sdkEstado === 'loading' && (
              <p className="text-center text-xs text-slate-500 py-3">
                Cargando pasarela segura de PayPal y Tarjetas...
              </p>
            )}
            <div
              ref={contenedorRef}
              className={`min-h-14 transition-opacity ${
                consentimientoCompleto ? 'opacity-100' : 'opacity-40 pointer-events-none select-none'
              }`}
            />
            <p
              className={`text-center text-[10px] font-bold uppercase ${
                paypalEnv === 'live' ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {paypalEnv === 'live' ? 'Pago seguro en vivo (Producción)' : 'Modo pruebas (Sandbox)'}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  )
}
