import { prisma } from '@/lib/prisma'
import { obtenerContextoResidencia } from '@/lib/tenant'
import {
  obtenerEstadoRecuperacionUsuario,
  PRESET_SECURITY_QUESTIONS,
} from '@/lib/account-recovery'
import { redirect } from 'next/navigation'
import {
  etiquetaInterfazResidencia,
  etiquetaPlanModalidad,
  extraerAutoBillAfterTrial,
  extraerPlanModalidad,
  resolverClaveTemaInterfaz,
} from '@/lib/especialidad-clinica'
import { esResidenciaModeloDemo } from '@/lib/modelo-demo-bootstrap'
import {
  extenderPruebaResidencia,
  iniciarCobroResidencia,
} from '@/app/dashboard/plataforma/actions'
import Link from 'next/link'
import { AlertTriangle, Bell, CheckCircle2, Clock } from 'lucide-react'
import { aceptarEntregaTurno } from '@/app/dashboard/turnos-pendientes/actions'
import { ConfiguracionRecuperacionCuenta } from '@/components/ConfiguracionRecuperacionCuenta'

export default async function NotificacionesPage() {
  const ctx = await obtenerContextoResidencia()
  if (!ctx?.user) redirect('/login')
  if (ctx.user.mustChangePassword) redirect('/dashboard/perfil?force=true')

  const nombreMedico = ctx.user.fullName || ''
  const emailMedico = ctx.user.email || ''
  const esModoSinTurnos =
    ctx.interfaceMode === 'CONSULTAS' ||
    ctx.interfaceMode === 'PSIQUIATRIA' ||
    ctx.interfaceMode === 'HEMODIALISIS' ||
    ctx.esSuperAdmin

  const hace30Dias = new Date()
  hace30Dias.setDate(hace30Dias.getDate() - 30)

  const [estadoRecuperacion, handoffs, residenciasTrialRaw, cancelacionesLogs] = await Promise.all([
    obtenerEstadoRecuperacionUsuario(ctx.user.id),
    esModoSinTurnos
      ? Promise.resolve([])
      : prisma.handoff.findMany({
          where: {
            status: 'PENDIENTE',
            ...(ctx.residency ? { episode: { residencyId: ctx.residency.id } } : {}),
            recibidoPor: { equals: emailMedico, mode: 'insensitive' },
          },
          include: {
            episode: {
              include: { patient: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
    ctx.esSuperAdmin
      ? prisma.residency.findMany({
          where: { planStatus: 'TRIAL' },
          select: {
            id: true,
            name: true,
            slug: true,
            specialty: true,
            interfaceMode: true,
            billingMode: true,
            planStatus: true,
            subscriptionEndsAt: true,
            surgicalStatsExtra: true,
          },
          orderBy: { subscriptionEndsAt: 'asc' },
        })
      : Promise.resolve([]),
    ctx.esSuperAdmin
      ? prisma.auditLog.findMany({
          where: {
            action: 'cancel_subscription',
            serverTs: { gte: hace30Dias },
          },
          orderBy: { serverTs: 'desc' },
          take: 25,
          select: {
            id: true,
            serverTs: true,
            reason: true,
            newValue: true,
          },
        })
      : Promise.resolve([]),
  ])

  const msPorDia = 1000 * 60 * 60 * 24
  const ahoraMs = new Date().getTime()
  const pruebasPorVencer = residenciasTrialRaw
    .filter((r) => !esResidenciaModeloDemo(r.slug, r.surgicalStatsExtra))
    .map((r) => {
      const diasRestantes = r.subscriptionEndsAt
        ? Math.ceil((r.subscriptionEndsAt.getTime() - ahoraMs) / msPorDia)
        : null
      const autoCobro = extraerAutoBillAfterTrial(r.surgicalStatsExtra)
      return { residency: r, diasRestantes, autoCobro }
    })
    .filter((item) => item.diasRestantes === null || item.diasRestantes <= 5)

  const avisoSuscripcionUsuario = !ctx.esSuperAdmin ? ctx.suscripcion?.mensajeAviso ?? null : null
  const recuperacionPendiente =
    !ctx.esModeloDemo && estadoRecuperacion.configuredMethodsCount === 0
  const totalNotificaciones =
    handoffs.length +
    (recuperacionPendiente ? 1 : 0) +
    pruebasPorVencer.length +
    cancelacionesLogs.length +
    (avisoSuscripcionUsuario ? 1 : 0)
  const backHref = ctx.esSuperAdmin ? '/dashboard/plataforma' : '/dashboard'
  const backLabel = ctx.esSuperAdmin ? '← Volver a Plataforma' : '← Volver al Dashboard'

  return (
    <div
      data-nexo-interface={resolverClaveTemaInterfaz(ctx.residency)}
      data-nexo-modelo={ctx.esModeloDemo && ctx.residency?.slug ? ctx.residency.slug : undefined}
      className="min-h-screen bg-slate-50 dark:bg-slate-900 p-4 md:p-8"
    >
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap justify-between items-start gap-4">
          <div>
            <Link
              href={backHref}
              className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline mb-2 inline-block"
            >
              {backLabel}
            </Link>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2.5">
              <Bell className="w-6 h-6 text-amber-500" />
              <span>Notificaciones</span>
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Avisos de seguridad y turnos pendientes para: {nombreMedico}
            </p>
          </div>

          <span
            className={`px-3 py-1 rounded-full text-xs font-bold border ${
              totalNotificaciones > 0
                ? 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800'
                : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
            }`}
          >
            {totalNotificaciones > 0
              ? `${totalNotificaciones} ${totalNotificaciones === 1 ? 'pendiente' : 'pendientes'}`
              : 'Todo al día'}
          </span>
        </div>

        {/* AVISO DE SUSCRIPCIÓN / PRUEBA PARA EL USUARIO */}
        {avisoSuscripcionUsuario && ctx.suscripcion && (
          <div
            className={`rounded-xl p-5 border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              ctx.suscripcion.bloqueada
                ? 'bg-red-50 dark:bg-red-950/35 border-red-300 dark:border-red-700 text-red-950 dark:text-red-100'
                : ctx.suscripcion.estadoEfectivo === 'TRIAL'
                  ? 'bg-sky-50 dark:bg-sky-950/35 border-sky-300 dark:border-sky-700 text-sky-950 dark:text-sky-100'
                  : 'bg-amber-50 dark:bg-amber-950/35 border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100'
            }`}
          >
            <div className="space-y-1">
              <p className="text-sm font-bold">
                {ctx.suscripcion.bloqueada
                  ? 'Cuenta en modo solo lectura'
                  : ctx.suscripcion.estadoEfectivo === 'TRIAL'
                    ? 'Aviso diario de prueba gratis'
                    : ctx.suscripcion.canceladaAlFinPeriodo
                      ? 'Cancelación programada'
                      : 'Recordatorio de suscripción'}
              </p>
              <p className="text-xs opacity-90">{avisoSuscripcionUsuario}</p>
            </div>
            <Link
              href="/dashboard/suscripcion"
              className={`shrink-0 px-3.5 py-2 rounded-lg text-xs font-bold text-white whitespace-nowrap ${
                ctx.suscripcion.bloqueada
                  ? 'bg-red-600 hover:bg-red-700'
                  : ctx.suscripcion.estadoEfectivo === 'TRIAL'
                    ? 'bg-sky-600 hover:bg-sky-700'
                    : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              {ctx.suscripcion.estadoEfectivo === 'TRIAL' ? 'Suscribirme ahora →' : 'Ir a Mi Suscripción →'}
            </Link>
          </div>
        )}

        {/* AVISO DE SEGURIDAD: RECUPERACIÓN AUTÓNOMA DE CUENTA */}
        {recuperacionPendiente && (
          <section className="space-y-4">
            <div className="bg-amber-50 dark:bg-amber-950/35 border-2 border-amber-300 dark:border-amber-700 rounded-xl p-5 flex items-start gap-3 shadow-xs">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-amber-950 dark:text-amber-100">
                    Acción requerida: Recuperación Autónoma de Cuenta
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-amber-200 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200 text-[10px] font-bold uppercase tracking-wide">
                    Pendiente
                  </span>
                </div>
                <p className="text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                  Ya puedes usar el sistema con normalidad, pero debes configurar <strong>al menos 1 método privado</strong> (PIN personal, códigos de respaldo o preguntas de seguridad) para recuperar tu acceso si algún día olvidas tu contraseña.{' '}
                  <strong>El signo de Notificaciones no se quitará hasta que completes este paso.</strong>
                </p>
              </div>
            </div>

            <ConfiguracionRecuperacionCuenta
              initialState={estadoRecuperacion}
              presetQuestions={PRESET_SECURITY_QUESTIONS}
              requiereAvisoPendiente
            />
          </section>
        )}

        {!recuperacionPendiente && (
          <div className="bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/70 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                Recuperación Autónoma de Cuenta configurada ({estadoRecuperacion.configuredMethodsCount}/3 métodos activos).
              </span>
            </div>
            <Link
              href="/dashboard/perfil"
              className="text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline whitespace-nowrap"
            >
              Gestionar en Mi Perfil →
            </Link>
          </div>
        )}

        {/* TURNOS PENDIENTES POR RECIBIR */}
        {(!esModoSinTurnos || handoffs.length > 0) && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                Turnos Pendientes por Recibir
              </h2>
              {handoffs.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 text-xs font-bold">
                  {handoffs.length}
                </span>
              )}
            </div>

            <div className="space-y-4">
              {handoffs.map((handoff) => (
                <div
                  key={handoff.id}
                  className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-amber-200 dark:border-amber-900/50"
                >
                  <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                    <div>
                      <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                        {handoff.episode.patient.firstName} {handoff.episode.patient.lastName}
                      </h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        Exp: {handoff.episode.patient.expedienteNumber} • Hab: {handoff.episode.room}
                      </p>
                      <p className="text-sm mt-2 text-slate-600 dark:text-slate-300">
                        Entregado por: <strong>{handoff.entregadoPor}</strong>
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Fecha:{' '}
                        {handoff.createdAt.toLocaleString('es-DO', {
                          timeZone: 'America/Santo_Domingo',
                        })}
                      </p>
                    </div>
                    <div className="flex flex-col sm:items-end gap-2 w-full sm:w-auto">
                      <span className="self-start sm:self-end bg-amber-100 text-amber-800 text-xs font-bold px-3 py-1 rounded-full border border-amber-200">
                        PENDIENTE
                      </span>

                      <form
                        action={async () => {
                          'use server'
                          const formData = new FormData()
                          formData.append('handoffId', handoff.id)
                          formData.append('episodeId', handoff.episodeId)
                          await aceptarEntregaTurno(formData)
                        }}
                      >
                        <button
                          type="submit"
                          className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors shadow-sm mt-1 cursor-pointer"
                        >
                          ✅ Aceptar Turno
                        </button>
                      </form>

                      <Link
                        href={`/dashboard/paciente/${handoff.episodeId}/turno`}
                        className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-800 mt-1"
                      >
                        Ver Reporte SBAR →
                      </Link>
                    </div>
                  </div>
                </div>
              ))}

              {handoffs.length === 0 && (
                <div className="text-center py-8 text-sm text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                  No tienes turnos pendientes por recibir.
                </div>
              )}
            </div>
          </section>
        )}

        {/* NOTIFICACIONES DE PERÍODOS DE PRUEBA PARA SUPER ADMIN */}
        {ctx.esSuperAdmin && pruebasPorVencer.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-500" />
              <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                Períodos de prueba próximos a finalizar
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 text-xs font-bold">
                {pruebasPorVencer.length}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Decide si deseas agregar más días de prueba o dejar que comience el cobro automático al finalizar los 15 días de prueba.
            </p>
            <div className="space-y-3">
              {pruebasPorVencer.map(({ residency: r, diasRestantes, autoCobro }) => (
                <div
                  key={r.id}
                  className="bg-white dark:bg-slate-800 p-4 rounded-xl border-2 border-amber-200 dark:border-amber-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {r.name}
                      </h3>
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[11px] font-bold tabular-nums">
                        {diasRestantes === null
                          ? 'Sin fecha límite'
                          : diasRestantes <= 0
                            ? 'Prueba finalizada'
                            : `${diasRestantes} día${diasRestantes === 1 ? '' : 's'} restante${diasRestantes === 1 ? '' : 's'}`}
                      </span>
                      {autoCobro && (
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          Cobro automático tras prueba activo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {etiquetaInterfazResidencia(r)} · {etiquetaPlanModalidad(extraerPlanModalidad(r))}
                      {r.subscriptionEndsAt
                        ? ` · Vence: ${r.subscriptionEndsAt.toLocaleDateString('es-DO', { timeZone: 'America/Santo_Domingo' })}`
                        : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <form action={extenderPruebaResidencia} className="inline-flex items-center gap-1">
                      <input type="hidden" name="residencyId" value={r.id} />
                      <input type="hidden" name="redirectTo" value="/dashboard/notificaciones" />
                      <input
                        name="dias"
                        type="number"
                        min={1}
                        max={365}
                        defaultValue={7}
                        className="w-14 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-bold tabular-nums"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        + días prueba
                      </button>
                    </form>

                    {!autoCobro && (
                      <form action={iniciarCobroResidencia}>
                        <input type="hidden" name="residencyId" value={r.id} />
                        <input type="hidden" name="modo" value="auto_tras_prueba" />
                        <input type="hidden" name="redirectTo" value="/dashboard/notificaciones" />
                        <button
                          type="submit"
                          className="px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          Cobrar al finalizar
                        </button>
                      </form>
                    )}

                    <form action={iniciarCobroResidencia}>
                      <input type="hidden" name="residencyId" value={r.id} />
                      <input type="hidden" name="modo" value="iniciar_ahora" />
                      <input type="hidden" name="redirectTo" value="/dashboard/notificaciones" />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        Empezar a cobrar
                      </button>
                    </form>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* CANCELACIONES DE MEMBRESÍA RECIENTES (SUPER ADMIN) */}
        {ctx.esSuperAdmin && cancelacionesLogs.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500" />
              <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                Cancelaciones de membresía recientes (30 días)
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-200 text-xs font-bold">
                {cancelacionesLogs.length}
              </span>
            </div>
            <div className="space-y-2.5">
              {cancelacionesLogs.map((log) => {
                const val =
                  log.newValue && typeof log.newValue === 'object' && !Array.isArray(log.newValue)
                    ? (log.newValue as Record<string, unknown>)
                    : null
                const residencyId = typeof val?.residencyId === 'string' ? val.residencyId : null
                const residencyName = typeof val?.residencyName === 'string' ? val.residencyName : null
                const userName = typeof val?.userName === 'string' ? val.userName : null
                const userEmail = typeof val?.userEmail === 'string' ? val.userEmail : null
                const endsAtStr =
                  typeof val?.subscriptionEndsAt === 'string' ? val.subscriptionEndsAt : null
                const endsAtLabel = endsAtStr
                  ? new Date(endsAtStr).toLocaleDateString('es-DO', {
                      timeZone: 'America/Santo_Domingo',
                    })
                  : null
                return (
                  <div
                    key={log.id}
                    className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-red-200 dark:border-red-800 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {residencyName || 'Residencia / Servicio'}
                        {userName ? ` · ${userName}` : ''}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {userEmail ? `${userEmail} · ` : ''}
                        {log.reason || 'Membresía cancelada por el titular'}
                      </p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        Fecha de solicitud:{' '}
                        {log.serverTs.toLocaleString('es-DO', {
                          timeZone: 'America/Santo_Domingo',
                        })}
                        {endsAtLabel ? ` · Acceso vigente hasta: ${endsAtLabel}` : ''}
                      </p>
                    </div>
                    {residencyId && (
                      <Link
                        href={`/dashboard/plataforma/residencia/${residencyId}`}
                        className="shrink-0 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100"
                      >
                        Ver residencia →
                      </Link>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {esModoSinTurnos &&
          !recuperacionPendiente &&
          !avisoSuscripcionUsuario &&
          handoffs.length === 0 &&
          pruebasPorVencer.length === 0 &&
          cancelacionesLogs.length === 0 && (
          <div className="text-center py-12 text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
            No tienes notificaciones pendientes en este momento.
          </div>
        )}
      </div>
    </div>
  )
}
