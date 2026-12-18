import {
  obtenerContextoResidencia,
  obtenerTarifaIndividualUsuario,
} from '@/lib/tenant'
import { obtenerUltimaAceptacionLegal } from '@/lib/legal'
import {
  obtenerEstadoRecuperacionUsuario,
  PRESET_SECURITY_QUESTIONS,
} from '@/lib/account-recovery'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { FormularioCambiarPassword } from '@/components/FormularioCambiarPassword'
import { ConfiguracionRecuperacionCuenta } from '@/components/ConfiguracionRecuperacionCuenta'
import { LegalFooter } from '@/components/LegalFooter'

const fmtFecha = (d: Date) =>
  d.toLocaleDateString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })

const fmtFechaHora = (iso: string) =>
  new Date(iso).toLocaleString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

export default async function PerfilPage({
  searchParams,
}: {
  searchParams: Promise<{ force?: string }>
}) {
  const ctx = await obtenerContextoResidencia()
  if (!ctx?.user) redirect('/login')

  const [{ force }, aceptacionLegal, estadoRecuperacion] = await Promise.all([
    searchParams,
    obtenerUltimaAceptacionLegal(ctx.user.id),
    obtenerEstadoRecuperacionUsuario(ctx.user.id),
  ])
  const cambioObligatorio = ctx.user.mustChangePassword
  const passwordOnboardingLista =
    cambioObligatorio && estadoRecuperacion.onboardingPasswordUpdated
  const recuperacionOnboardingLista = estadoRecuperacion.configuredMethodsCount >= 1
  const recienActualizada = force === 'true' && !ctx.user.mustChangePassword

  const esIndividual = ctx.residency?.billingMode === 'INDIVIDUAL'
  const tarifaPersonal = ctx.residency
    ? obtenerTarifaIndividualUsuario(ctx.residency, ctx.user)
    : null

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 p-4 md:p-8">
      <div className="max-w-md mx-auto space-y-5">
        <div>
          {!cambioObligatorio && (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-800 hover:underline mb-2"
            >
              ← Volver a la Página Principal
            </Link>
          )}
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Mi Perfil</h1>
          <p className="text-sm text-slate-500">Configuración de cuenta y suscripción</p>
        </div>

        {recienActualizada && (
          <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-300 dark:border-emerald-700 rounded-xl flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                Contraseña actualizada
              </p>
              <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">
                Ya puedes ingresar a la página principal de tu servicio.
              </p>
            </div>
            <Link
              href="/dashboard"
              className="shrink-0 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
            >
              Ir al Inicio →
            </Link>
          </div>
        )}

        {cambioObligatorio && (
          <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-300 dark:border-amber-700 rounded-xl space-y-2.5">
            <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
              Configuración obligatoria de primer acceso
            </p>
            <p className="text-xs text-amber-800 dark:text-amber-300">
              Antes de ingresar a los expedientes clínicos debes completar estos 2 pasos de seguridad:
            </p>
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2 rounded-lg bg-white/70 dark:bg-slate-900/40 px-3 py-1.5 border border-amber-200/80 dark:border-amber-800/60">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  1. Contraseña personal y condiciones legales
                </span>
                <span
                  className={`font-bold ${
                    passwordOnboardingLista
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {passwordOnboardingLista ? '✓ Completado' : 'Pendiente'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-lg bg-white/70 dark:bg-slate-900/40 px-3 py-1.5 border border-amber-200/80 dark:border-amber-800/60">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  2. Recuperación Autónoma de Cuenta (mín. 1 método)
                </span>
                <span
                  className={`font-bold ${
                    recuperacionOnboardingLista
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {recuperacionOnboardingLista ? '✓ Completado' : 'Pendiente'}
                </span>
              </div>
            </div>
          </div>
        )}

        {!cambioObligatorio && ctx.residency && ctx.suscripcion && !ctx.esSuperAdmin && (
          <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Estado de Suscripción
              </p>
              <span
                className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                  ctx.suscripcion.bloqueada
                    ? 'bg-red-100 text-red-800'
                    : ctx.suscripcion.enGracia
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {ctx.suscripcion.bloqueada
                  ? 'Suspendida'
                  : ctx.suscripcion.enGracia
                    ? `Gracia (${ctx.suscripcion.diasGraciaRestantes}d)`
                    : 'Activa'}
              </span>
            </div>

            {esIndividual ? (
              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <p>
                  Modalidad: <strong>Suscripción Individual por Usuario</strong>
                </p>
                <p className="tabular-nums">
                  Tu tarifa:{' '}
                  <strong>
                    {tarifaPersonal === 0 ? 'Exonerado ($0)' : `$${tarifaPersonal} USD / mes`}
                  </strong>
                </p>
                <p className="tabular-nums">
                  Vigencia:{' '}
                  <strong>
                    {ctx.user.subscriptionEndsAt
                      ? fmtFecha(ctx.user.subscriptionEndsAt)
                      : 'Sin fecha límite'}
                  </strong>
                </p>
                <div className="pt-2">
                  <Link
                    href="/dashboard/suscripcion"
                    className="inline-block w-full text-center px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-colors"
                  >
                    💳 Ir a Mi Suscripción y Pagos →
                  </Link>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <p>
                  Modalidad: <strong>Cobro Grupal ({ctx.residency.name})</strong>
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  La suscripción es administrada grupalmente por la jefatura/administración de tu residencia.
                </p>
              </div>
            )}
          </div>
        )}

        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
          <div className="mb-6 pb-4 border-b border-slate-200 dark:border-slate-700">
            <p className="text-sm font-medium text-slate-500">Usuario</p>
            <p className="text-lg font-bold text-slate-800 dark:text-slate-100">{ctx.user.fullName}</p>
            <p className="text-sm text-slate-500">{ctx.user.email}</p>
            {aceptacionLegal.aceptada && aceptacionLegal.fechaIso && (
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-1.5 tabular-nums">
                Términos y Privacidad (v{aceptacionLegal.version ?? '2026-11'}) aceptados el{' '}
                {fmtFechaHora(aceptacionLegal.fechaIso)}
              </p>
            )}
          </div>

          {passwordOnboardingLista && !recuperacionOnboardingLista ? (
            <div className="p-4 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 space-y-1">
              <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                ✓ Paso 1 completado: contraseña personal guardada
              </p>
              <p className="text-xs text-emerald-800 dark:text-emerald-300">
                Ahora completa el Paso 2 justo debajo para activar tu Recuperación Autónoma de Cuenta y habilitar tu acceso.
              </p>
            </div>
          ) : (
            <>
              <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-4">
                {cambioObligatorio ? 'Paso 1: Cambiar Contraseña' : 'Cambiar Contraseña'}
              </h2>

              <FormularioCambiarPassword requiereAceptacionLegal={!aceptacionLegal.aceptada} />

              <div className="mt-6 p-3.5 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                <p className="text-xs text-blue-800 dark:text-blue-300 text-center">
                  ¿Quieres evitar depender de un administrador si olvidas tu clave? Activa abajo tus métodos privados de recuperación autónoma.
                </p>
              </div>
            </>
          )}
        </div>

        <ConfiguracionRecuperacionCuenta
          initialState={estadoRecuperacion}
          presetQuestions={PRESET_SECURITY_QUESTIONS}
          requiereOnboarding={cambioObligatorio && !recuperacionOnboardingLista}
          passwordYaActualizada={passwordOnboardingLista}
        />

        <LegalFooter compact />
      </div>
    </div>
  )
}