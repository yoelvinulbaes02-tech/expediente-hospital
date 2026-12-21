import { prisma } from '@/lib/prisma'
import { obtenerSesionSegura, signOut } from '@/auth'
import {
  calcularTarifaGrupalResidencia,
  extraerCancelacionResidencia,
  obtenerContextoResidencia,
} from '@/lib/tenant'
import {
  obtenerAlertasCuentasCompartidas,
  registrarCierreSesionNonce,
} from '@/lib/session-control'
import { asegurarResidenciaHemodialisisDemo } from '@/lib/hemodialisis-bootstrap'
import { asegurarResidenciaCardiologiaDemo } from '@/lib/cardiologia-bootstrap'
import {
  MODELO_DEMO_EMAIL,
  MODELO_DEMO_SLUG_PREFIX,
  PROTECTED_RESIDENCY_SLUGS,
  PROTECTED_SOURCE_EMAILS,
  asegurarModeloPresentacionDemo,
  esResidenciaModeloDemo,
  extraerMetaModeloDemo,
} from '@/lib/modelo-demo-bootstrap'
import { obtenerTemaPlataforma } from '@/lib/platform-theme-db'
import { obtenerUiLayoutPlataforma } from '@/lib/ui-layout-db'
import { extraerUiLayoutDeExtra } from '@/lib/ui-layout-config'
import { SuperAdminThemeStudio } from '@/components/SuperAdminThemeStudio'
import { SuperAdminLayoutStudio } from '@/components/SuperAdminLayoutStudio'
import { SuperAdminImporter } from '@/components/SuperAdminImporter'
import { SuperAdminImporterAccessPanel } from '@/components/SuperAdminImporterAccessPanel'
import { SuperAdminAdminPasswordResetPanel } from '@/components/SuperAdminAdminPasswordResetPanel'
import { SuperAdminCrearResidenciaForm } from '@/components/SuperAdminCrearResidenciaForm'
import { SuperAdminModeloTransferButton } from '@/components/SuperAdminModeloTransferButton'
import { BotonEliminarResidencia } from '@/components/BotonEliminarResidencia'
import { extraerAreasMedicinaInterna } from '@/lib/medicina-interna-constants'
import { extraerUsuariosImportador } from '@/lib/importer-permissions'
import { isGeminiImporterConfigured } from '@/lib/importer-ai'
import {
  etiquetaInterfazResidencia,
  etiquetaPlanModalidad,
  extraerAutoBillAfterTrial,
  extraerPlanModalidad,
  obtenerTarifaPlanUnico,
  valorSelectorInterfaz,
} from '@/lib/especialidad-clinica'
import { extraerOnboardingBillingResidencia } from '@/lib/onboarding-billing'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { InputPassword } from '@/components/InputPassword'
import { ThemeToggle } from '@/components/ThemeToggle'
import { BarChart3, Bell, CheckCircle2, ChevronDown, Layers, LayoutTemplate, Palette, PlusCircle, ShieldAlert } from 'lucide-react'
import {
  marcarPasswordOnboardingUsuario,
  obtenerEstadoRecuperacionUsuario,
} from '@/lib/account-recovery'
import {
  actualizarResidencia,
  cambiarModalidadCobroResidencia,
  extenderPruebaResidencia,
  extenderSuscripcion,
  iniciarCobroResidencia,
  toggleOnboardingBillingResidencia,
  procesarPagoSuscripcion,
  reiniciarPagosPrueba,
  sincronizarModeloDemoAction,
} from './actions'

const NOMBRES_MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

function obtenerMesClaveDo(d: Date): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santo_Domingo',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(d)
  const y = partes.find((p) => p.type === 'year')?.value ?? String(d.getFullYear())
  const m = partes.find((p) => p.type === 'month')?.value ?? String(d.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

function formatearMesLabel(ym: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(ym)
  if (!match) return ym
  const year = match[1]
  const monthIdx = parseInt(match[2], 10) - 1
  const nombre = NOMBRES_MESES[monthIdx] ?? match[2]
  return `${nombre} ${year}`
}

function rangoMesDo(ym: string): { start: Date; end: Date } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(ym)
  if (!match) return null
  const y = parseInt(match[1], 10)
  const m = parseInt(match[2], 10)
  if (m < 1 || m > 12) return null
  const start = new Date(`${y}-${String(m).padStart(2, '0')}-01T00:00:00-04:00`)
  const ny = m === 12 ? y + 1 : y
  const nm = m === 12 ? 1 : m + 1
  const end = new Date(`${ny}-${String(nm).padStart(2, '0')}-01T00:00:00-04:00`)
  return { start, end }
}

const fmtFecha = (d: Date) =>
  d.toLocaleDateString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })

const fmtFechaHora = (d: Date) =>
  d.toLocaleString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

export default async function PlataformaPage({
  searchParams,
}: {
  searchParams: Promise<{
    ok?: string
    error?: string
    resId?: string
    alcance?: string
    pq?: string
    mes?: string
    verPruebas?: string
  }>
}) {
  const ctx = await obtenerContextoResidencia()
  if (!ctx?.user) redirect('/login')
  const estadoRecuperacionAdmin = await obtenerEstadoRecuperacionUsuario(ctx.user.id)
  if (ctx.user.mustChangePassword) {
    if (estadoRecuperacionAdmin.onboardingPasswordUpdated) {
      await prisma.user.update({
        where: { id: ctx.user.id },
        data: { mustChangePassword: false },
      })
      await marcarPasswordOnboardingUsuario(ctx.user.id, false)
    } else {
      redirect('/dashboard/perfil?force=true')
    }
  }
  if (ctx.user.role !== 'SUPERADMIN') redirect('/dashboard')
  const notifRecuperacionPendiente = estadoRecuperacionAdmin.configuredMethodsCount === 0 ? 1 : 0

  const { ok, error, resId, alcance, pq, mes, verPruebas } = await searchParams
  const mesActual = obtenerMesClaveDo(new Date())
  const filtroMes =
    mes === 'todos' ? 'todos' : mes && /^\d{4}-\d{2}$/.test(mes) ? mes : mesActual
  const rangoMesSeleccionado = filtroMes === 'todos' ? null : rangoMesDo(filtroMes)
  const rangoMesActual = rangoMesDo(mesActual)!
  const viendoPruebas = verPruebas === '1'

  const filtroResidencia = (resId ?? '').trim()
  const filtroAlcance = alcance === 'INDIVIDUAL' || alcance === 'RESIDENCY' ? alcance : ''
  const filtroTextoPago = (pq ?? '').trim()

  const [tieneResidenciaHd, tieneResidenciaCardio] = await Promise.all([
    prisma.residency
      .findFirst({
        where: { OR: [{ slug: 'hemodialisis' }, { interfaceMode: 'HEMODIALISIS' }] },
        select: { id: true },
      })
      .catch(() => null),
    prisma.residency
      .findFirst({
        where: { OR: [{ slug: 'cardiologia' }, { interfaceMode: 'CARDIOLOGIA' }] },
        select: { id: true },
      })
      .catch(() => null),
  ])

  if (!tieneResidenciaHd || !tieneResidenciaCardio) {
    const esBaseDemo = await prisma.user
      .findFirst({
        where: {
          email: {
            in: ['admin@hospital.test', 'admin.consulta@hospital.test', 'superadmin@nexo.test'],
          },
        },
        select: { id: true },
      })
      .catch(() => null)
    if (esBaseDemo) {
      if (!tieneResidenciaHd) await asegurarResidenciaHemodialisisDemo()
      if (!tieneResidenciaCardio) await asegurarResidenciaCardiologiaDemo()
    }
  }

  // Asegurar que las 11 interfaces del Modelo Único de Presentación existan (idempotente y aislado)
  await asegurarModeloPresentacionDemo().catch(() => false)

  const hace30Dias = new Date()
  hace30Dias.setDate(hace30Dias.getDate() - 30)

  const [
    residencias,
    pagosPendientes,
    historialPagos,
    resumenIngresos,
    ingresosMesActual,
    ingresosMesFiltro,
    pagosAprobadosFechas,
    archivadosPruebaCount,
    todosUsuariosEmail,
    resumenCuentasCompartidas,
    temaActual,
    uiLayoutStore,
    modeloUsuarioActual,
    usuariosReset,
    cancelacionesLogs,
  ] = await Promise.all([
    prisma.residency.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        users: {
          where: { isActive: true, role: { not: 'SUPERADMIN' } },
          select: {
            id: true,
            fullName: true,
            email: true,
            role: true,
            planStatus: true,
            individualPriceUsd: true,
          },
          orderBy: { fullName: 'asc' },
        },
        payments: {
          where: { status: 'APROBADO', isTestReset: false },
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: {
            user: { select: { fullName: true } },
          },
        },
        _count: {
          select: {
            users: { where: { isActive: true, role: { not: 'SUPERADMIN' } } },
            patients: true,
            episodes: true,
            consultations: true,
            payments: { where: { status: 'APROBADO', isTestReset: false } },
          },
        },
      },
    }),
    prisma.subscriptionPayment.findMany({
      where: { status: 'PENDIENTE', isTestReset: false },
      include: {
        residency: { select: { name: true, slug: true } },
        user: { select: { fullName: true, email: true } },
      },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.subscriptionPayment.findMany({
      where: {
        isTestReset: viendoPruebas,
        ...(rangoMesSeleccionado
          ? { createdAt: { gte: rangoMesSeleccionado.start, lt: rangoMesSeleccionado.end } }
          : {}),
        ...(filtroResidencia ? { residencyId: filtroResidencia } : {}),
        ...(filtroAlcance ? { billingScope: filtroAlcance } : {}),
        ...(filtroTextoPago
          ? {
              OR: [
                { requestedBy: { contains: filtroTextoPago, mode: 'insensitive' } },
                { reference: { contains: filtroTextoPago, mode: 'insensitive' } },
                { notes: { contains: filtroTextoPago, mode: 'insensitive' } },
                { user: { fullName: { contains: filtroTextoPago, mode: 'insensitive' } } },
                { residency: { name: { contains: filtroTextoPago, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: {
        residency: { select: { id: true, name: true, slug: true } },
        user: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    prisma.subscriptionPayment.aggregate({
      where: { status: 'APROBADO', isTestReset: false },
      _sum: { amountUsd: true },
      _count: { _all: true },
    }),
    prisma.subscriptionPayment.aggregate({
      where: {
        status: 'APROBADO',
        isTestReset: false,
        createdAt: { gte: rangoMesActual.start, lt: rangoMesActual.end },
      },
      _sum: { amountUsd: true },
      _count: { _all: true },
    }),
    rangoMesSeleccionado
      ? prisma.subscriptionPayment.aggregate({
          where: {
            status: 'APROBADO',
            isTestReset: false,
            createdAt: { gte: rangoMesSeleccionado.start, lt: rangoMesSeleccionado.end },
          },
          _sum: { amountUsd: true },
          _count: { _all: true },
        })
      : prisma.subscriptionPayment.aggregate({
          where: { status: 'APROBADO', isTestReset: false },
          _sum: { amountUsd: true },
          _count: { _all: true },
        }),
    prisma.subscriptionPayment.findMany({
      where: { status: 'APROBADO', isTestReset: false },
      select: { createdAt: true, amountUsd: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.subscriptionPayment.count({
      where: { isTestReset: true },
    }),
    prisma.user.findMany({
      select: { email: true, fullName: true },
    }),
    obtenerAlertasCuentasCompartidas(),
    obtenerTemaPlataforma(),
    obtenerUiLayoutPlataforma(),
    prisma.user.findFirst({
      where: {
        isActive: true,
        residency: { isActive: true, slug: { startsWith: MODELO_DEMO_SLUG_PREFIX } },
        role: { not: 'SUPERADMIN' },
      },
      select: { email: true },
    }),
    prisma.user.findMany({
      where: {
        role: { not: 'SUPERADMIN' },
        residencyId: { not: null },
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        isActive: true,
        residencyId: true,
        residency: {
          select: {
            id: true,
            name: true,
            slug: true,
            interfaceMode: true,
            surgicalStatsExtra: true,
          },
        },
      },
      orderBy: [{ role: 'asc' }, { fullName: 'asc' }],
    }),
    prisma.auditLog.findMany({
      where: {
        action: 'cancel_subscription',
        serverTs: { gte: hace30Dias },
      },
      orderBy: { serverTs: 'desc' },
      take: 15,
      select: {
        id: true,
        serverTs: true,
        reason: true,
        newValue: true,
      },
    }),
  ])

  const modeloEmailActivo = modeloUsuarioActual?.email || MODELO_DEMO_EMAIL || null
  const residenciasModelo = residencias.filter((r) =>
    esResidenciaModeloDemo(r.slug, r.surgicalStatsExtra)
  )
  const residenciasNormales = residencias.filter(
    (r) => !esResidenciaModeloDemo(r.slug, r.surgicalStatsExtra)
  )
  const msPorDia = 1000 * 60 * 60 * 24
  const ahoraMs = new Date().getTime()
  const residenciasPruebaPorVencer = residenciasNormales
    .filter((r) => r.planStatus === 'TRIAL')
    .map((r) => {
      const diasRestantes = r.subscriptionEndsAt
        ? Math.ceil((r.subscriptionEndsAt.getTime() - ahoraMs) / msPorDia)
        : null
      const autoCobro = extraerAutoBillAfterTrial(r.surgicalStatsExtra)
      return { residency: r, diasRestantes, autoCobro }
    })
    .filter((item) => item.diasRestantes === null || item.diasRestantes <= 5)
    .sort((a, b) => (a.diasRestantes ?? -999) - (b.diasRestantes ?? -999))
  const totalNotifBadge =
    notifRecuperacionPendiente + residenciasPruebaPorVencer.length + cancelacionesLogs.length

  const usuariosPorResidenciaMap = new Map<string, { ids: Set<string>; hasProtectedEmail: boolean }>()
  for (const u of usuariosReset) {
    if (!u.residencyId) continue
    const entry = usuariosPorResidenciaMap.get(u.residencyId) ?? {
      ids: new Set<string>(),
      hasProtectedEmail: false,
    }
    entry.ids.add(u.id)
    if (PROTECTED_SOURCE_EMAILS.has(u.email.trim().toLowerCase())) {
      entry.hasProtectedEmail = true
    }
    usuariosPorResidenciaMap.set(u.residencyId, entry)
  }

  const mapaMeses = new Map<string, { total: number; count: number }>()
  mapaMeses.set(mesActual, { total: 0, count: 0 })
  for (const p of pagosAprobadosFechas) {
    const clave = obtenerMesClaveDo(p.createdAt)
    const prev = mapaMeses.get(clave) ?? { total: 0, count: 0 }
    mapaMeses.set(clave, { total: prev.total + p.amountUsd, count: prev.count + 1 })
  }
  if (filtroMes !== 'todos' && !mapaMeses.has(filtroMes)) {
    mapaMeses.set(filtroMes, { total: 0, count: 0 })
  }
  const mesesDisponibles = Array.from(mapaMeses.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([key, val]) => ({ key, label: formatearMesLabel(key), ...val }))

  const mapaNombrePorEmail = new Map(
    todosUsuariosEmail.map((u) => [u.email.toLowerCase(), u.fullName])
  )
  const totalIngresosUsd = resumenIngresos._sum.amountUsd ?? 0
  const totalPagosAprobados = resumenIngresos._count._all ?? 0
  const ingresosMesActualUsd = ingresosMesActual._sum.amountUsd ?? 0
  const pagosMesActualCount = ingresosMesActual._count._all ?? 0
  const ingresosFiltroUsd = ingresosMesFiltro._sum.amountUsd ?? 0
  const pagosFiltroCount = ingresosMesFiltro._count._all ?? 0

  const residenciasActivas = residencias.filter(
    (r) => r.isActive && r.planStatus !== 'SUSPENDED'
  )

  const mrrEstimado = residenciasActivas.reduce((acc, r) => {
    if (r.billingMode === 'INDIVIDUAL') {
      const sumaIndividual = r.users
        .filter((u) => u.planStatus === 'ACTIVE')
        .reduce((sum, u) => sum + (u.individualPriceUsd ?? r.individualPriceUsd), 0)
      return acc + sumaIndividual
    }
    if (r.planStatus === 'ACTIVE') {
      return acc + calcularTarifaGrupalResidencia(r, r._count.users).totalUsd
    }
    return acc
  }, 0)

  const totalUsuarios = residencias.reduce((acc, r) => acc + r._count.users, 0)

  async function cerrarSesion() {
    'use server'
    const sesionActual = await obtenerSesionSegura()
    if (sesionActual?.user?.id && sesionActual.sessionNonce) {
      await registrarCierreSesionNonce({
        actorId: sesionActual.user.id,
        actorRole: String(sesionActual.user.role ?? 'SUPERADMIN'),
        sessionNonce: sesionActual.sessionNonce,
      })
    }
    await signOut({ redirectTo: '/login' })
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <header className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-6 py-3 flex items-center justify-between gap-4 sticky top-0 z-20">
        <div>
          <h1 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
            NEXO Plataforma Multi-Tenant
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Control central de residencias, cobro grupal o individual y suscripciones mensuales B2B
          </p>
        </div>

        <div className="flex items-center gap-3">
          <a
            href="#tema-plataforma"
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:underline px-2 py-1"
          >
            <Palette className="w-3.5 h-3.5" />
            Colores de la App
          </a>
          <a
            href="#diseno-botones"
            className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:underline px-2 py-1"
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            Diseño y Botones
          </a>
          <ThemeToggle />
          <Link
            href="/dashboard/notificaciones"
            className="relative inline-flex items-center gap-1.5 bg-amber-400 text-slate-900 px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-amber-300 transition-colors shadow-sm whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Notificaciones</span>
            {totalNotifBadge > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-red-600 text-white text-[10px] font-bold min-w-5 h-5 px-1 flex items-center justify-center rounded-full border-2 border-white dark:border-slate-800 shadow-md">
                {totalNotifBadge}
              </span>
            )}
          </Link>
          <Link
            href="/dashboard/auditoria"
            className="text-xs font-semibold text-slate-700 dark:text-slate-200 hover:underline px-2 py-1"
          >
            Auditoría Global
          </Link>
          <form action={cerrarSesion}>
            <button
              type="submit"
              className="text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 px-3 py-1.5 rounded-lg cursor-pointer"
            >
              Salir
            </button>
          </form>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 md:p-8 space-y-6">
        {ok && (
          <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
            {ok}
          </div>
        )}
        {error && (
          <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm font-medium">
            {error}
          </div>
        )}

        {residenciasPruebaPorVencer.length > 0 && (
          <section className="bg-amber-50 dark:bg-amber-950/35 border-2 border-amber-300 dark:border-amber-700 rounded-xl p-4 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                <div>
                  <h2 className="text-sm font-extrabold text-amber-950 dark:text-amber-100">
                    Períodos de prueba próximos a finalizar ({residenciasPruebaPorVencer.length})
                  </h2>
                  <p className="text-xs text-amber-900/90 dark:text-amber-200/90">
                    ¿Quieres agregar más días de prueba o dejar que comience el cobro automático al finalizar?
                  </p>
                </div>
              </div>
              <Link
                href="/dashboard/notificaciones"
                className="text-xs font-bold text-amber-900 dark:text-amber-200 hover:underline whitespace-nowrap"
              >
                Ver en Notificaciones →
              </Link>
            </div>

            <div className="space-y-2">
              {residenciasPruebaPorVencer.map(({ residency: r, diasRestantes, autoCobro }) => (
                <div
                  key={`trial-alert-${r.id}`}
                  className="bg-white dark:bg-slate-900/70 border border-amber-200 dark:border-amber-800 rounded-lg p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {r.name}
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200 tabular-nums">
                        {diasRestantes === null
                          ? 'Prueba sin fecha'
                          : diasRestantes <= 0
                            ? 'Prueba finalizada'
                            : `${diasRestantes} día${diasRestantes === 1 ? '' : 's'} restante${diasRestantes === 1 ? '' : 's'}`}
                      </span>
                      {autoCobro && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                          Cobro automático tras prueba activo
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {etiquetaInterfazResidencia(r)} · {etiquetaPlanModalidad(extraerPlanModalidad(r))}
                      {r.subscriptionEndsAt ? ` · Fin de prueba: ${fmtFecha(r.subscriptionEndsAt)}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <form action={extenderPruebaResidencia} className="inline-flex items-center gap-1">
                      <input type="hidden" name="residencyId" value={r.id} />
                      <input type="hidden" name="redirectTo" value="/dashboard/plataforma" />
                      <input
                        name="dias"
                        type="number"
                        min={1}
                        max={365}
                        defaultValue={7}
                        title="Días de prueba a agregar"
                        className="w-14 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold tabular-nums"
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        + días prueba
                      </button>
                    </form>

                    {!autoCobro && (
                      <form action={iniciarCobroResidencia}>
                        <input type="hidden" name="residencyId" value={r.id} />
                        <input type="hidden" name="modo" value="auto_tras_prueba" />
                        <input type="hidden" name="redirectTo" value="/dashboard/plataforma" />
                        <button
                          type="submit"
                          className="px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          Cobrar al finalizar
                        </button>
                      </form>
                    )}

                    <form action={iniciarCobroResidencia}>
                      <input type="hidden" name="residencyId" value={r.id} />
                      <input type="hidden" name="modo" value="iniciar_ahora" />
                      <input type="hidden" name="redirectTo" value="/dashboard/plataforma" />
                      <button
                        type="submit"
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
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

        {cancelacionesLogs.length > 0 && (
          <section className="bg-red-50 dark:bg-red-950/30 border-2 border-red-300 dark:border-red-800 rounded-xl p-4 space-y-2.5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
                <div>
                  <h2 className="text-sm font-extrabold text-red-950 dark:text-red-100">
                    Cancelaciones de membresía recientes ({cancelacionesLogs.length})
                  </h2>
                  <p className="text-xs text-red-900/90 dark:text-red-200/90">
                    Las cuentas mantienen acceso hasta el fin de su período pagado y luego pasan automáticamente a solo lectura.
                  </p>
                </div>
              </div>
              <Link
                href="/dashboard/notificaciones"
                className="text-xs font-bold text-red-900 dark:text-red-200 hover:underline whitespace-nowrap"
              >
                Ver detalle →
              </Link>
            </div>
            <div className="space-y-1.5">
              {cancelacionesLogs.slice(0, 5).map((log) => {
                const val =
                  log.newValue && typeof log.newValue === 'object' && !Array.isArray(log.newValue)
                    ? (log.newValue as Record<string, unknown>)
                    : null
                const residencyId = typeof val?.residencyId === 'string' ? val.residencyId : null
                const residencyName = typeof val?.residencyName === 'string' ? val.residencyName : null
                const userName = typeof val?.userName === 'string' ? val.userName : null
                const endsAtStr =
                  typeof val?.subscriptionEndsAt === 'string' ? val.subscriptionEndsAt : null
                return (
                  <div
                    key={log.id}
                    className="bg-white dark:bg-slate-900/70 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <p className="text-slate-800 dark:text-slate-200 min-w-0">
                      <strong>{residencyName || 'Servicio'}</strong>
                      {userName ? ` · ${userName}` : ''}
                      <span className="text-slate-500 dark:text-slate-400">
                        {' '}
                        · Solicitada {fmtFecha(log.serverTs)}
                        {endsAtStr ? ` · Vigente hasta ${fmtFecha(new Date(endsAtStr))}` : ''}
                      </span>
                    </p>
                    {residencyId && (
                      <Link
                        href={`/dashboard/plataforma/residencia/${residencyId}`}
                        className="font-bold text-red-700 dark:text-red-300 hover:underline whitespace-nowrap"
                      >
                        Abrir →
                      </Link>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {/* METRICAS DE PLATAFORMA */}
        <details className="group bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
          <summary className="list-none cursor-pointer px-6 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-700/30 transition-colors">
            <div className="flex items-start gap-2.5">
              <BarChart3 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Métricas Generales de Plataforma
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Resumen ejecutivo de residencias activas, MRR estimado, pagos recibidos y usuarios.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs tabular-nums">
              <span className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-bold">
                {residenciasActivas.length} activas · {residencias.length} creadas
              </span>
              <span className="px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 font-bold">
                MRR: ${mrrEstimado.toFixed(2)}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-semibold">
                <ChevronDown className="w-4 h-4 transition-transform -rotate-90 group-open:rotate-0" />
                <span className="group-open:hidden">Expandir</span>
                <span className="hidden group-open:inline">Contraer</span>
              </span>
            </div>
          </summary>

          <div className="border-t border-slate-200 dark:border-slate-700 p-5">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Residencias activas</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                  {residenciasActivas.length}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  de {residencias.length} creadas · Sin límite
                </p>
              </div>
              <div className="bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">MRR mensual estimado</p>
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                  ${mrrEstimado.toFixed(2)} USD
                </p>
              </div>
              <div className="bg-slate-50/70 dark:bg-slate-900/50 border border-emerald-200 dark:border-emerald-800 rounded-xl p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {filtroMes === 'todos'
                    ? 'Pagos recibidos (histórico)'
                    : `Pagos recibidos (${formatearMesLabel(filtroMes)})`}
                </p>
                <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                  ${ingresosFiltroUsd.toFixed(2)} USD
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {pagosFiltroCount} pago(s) · Mes actual ({formatearMesLabel(mesActual)}): $
                  {ingresosMesActualUsd.toFixed(2)} ({pagosMesActualCount}) · Total acumulado: $
                  {totalIngresosUsd.toFixed(2)} ({totalPagosAprobados})
                </p>
              </div>
              <div className="bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Usuarios activos totales</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                  {totalUsuarios}
                </p>
              </div>
              <div className="bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Residencias cobro individual</p>
                <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1 tabular-nums">
                  {residencias.filter((r) => r.billingMode === 'INDIVIDUAL').length}
                </p>
              </div>
            </div>
          </div>
        </details>

        {/* MODELO ÚNICO DE PRESENTACIÓN PARA COMPRADORES */}
        <details className="group bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
          <summary className="list-none cursor-pointer px-6 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-700/30 transition-colors">
            <div className="flex items-start gap-2.5">
              <Layers className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Modelo Único de Presentación para Compradores ({residenciasModelo.length} interfaces unificadas)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Acceso demo unificado para compradores: crea nuevas interfaces aquí o pasa residencias existentes a normal o al Modelo.
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
              <ChevronDown className="w-4 h-4 transition-transform -rotate-90 group-open:rotate-0" />
              <span className="group-open:hidden">Expandir</span>
              <span className="hidden group-open:inline">Contraer</span>
            </span>
          </summary>

          <div className="border-t border-slate-200 dark:border-slate-700 p-6 space-y-5">
            <div className="space-y-1.5">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Acceso único con selector en vivo para cambiar entre todas las interfaces incluidas en el Modelo sin cerrar sesión. Las cuentas protegidas (Residencia Principal, HRJPP@minterna.com, loydaparedes@psiquiatria.com) y demás residencias normales permanecen aisladas.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-700 dark:text-slate-200">
                <span>
                  Correo activo:{' '}
                  <strong className="font-mono select-all">
                    {modeloEmailActivo || 'Sin configurar aún'}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-500 dark:text-slate-400">
                  Todas las interfaces listadas debajo adoptan automáticamente esta credencial única
                </span>
              </div>
            </div>

            <form
              action={sincronizarModeloDemoAction}
              className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end pt-3 border-t border-slate-200 dark:border-slate-700"
            >
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Correo del Modelo (opcional para actualizar)
                </label>
                <input
                  type="email"
                  name="modelEmail"
                  defaultValue={modeloEmailActivo || ''}
                  placeholder="correo@ejemplo.com"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nueva contraseña del Modelo (opcional · mín. 8 caracteres)
                </label>
                <InputPassword
                  name="modelPassword"
                  minLength={8}
                  placeholder="Dejar vacío para conservar actual"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="w-full md:w-auto px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-700 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  Guardar / Sincronizar Modelo
                </button>
              </div>
            </form>

            {/* CREAR NUEVA INTERFAZ DIRECTAMENTE DENTRO DEL MODELO */}
            <details className="rounded-xl border border-sky-200 dark:border-sky-800/80 bg-sky-50/40 dark:bg-sky-950/20 overflow-hidden">
              <summary className="list-none cursor-pointer px-4 py-3 flex items-center justify-between gap-2 text-xs font-bold text-sky-900 dark:text-sky-200 hover:bg-sky-50 dark:hover:bg-sky-950/40">
                <span className="inline-flex items-center gap-1.5">
                  <PlusCircle className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>Crear nueva interfaz directamente dentro del Modelo</span>
                </span>
                <span className="text-[11px] font-semibold opacity-80">Abrir formulario</span>
              </summary>
              <div className="p-4 border-t border-sky-200 dark:border-sky-800/80 bg-white dark:bg-slate-900/60">
                <SuperAdminCrearResidenciaForm
                  defaultTarget="MODELO"
                  modeloEmail={modeloEmailActivo}
                  compact
                />
              </div>
            </details>

            {/* INTERFACES ACTUALES DEL MODELO */}
            <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-100/80 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Interfaces activas dentro del Modelo ({residenciasModelo.length})
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Usa &quot;Poner normal&quot; para convertir cualquiera en residencia independiente con su propio acceso.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="px-4 py-2.5">Interfaz / Especialidad</th>
                      <th className="px-4 py-2.5">Módulo</th>
                      <th className="px-4 py-2.5">Plan</th>
                      <th className="px-4 py-2.5">Registros</th>
                      <th className="px-4 py-2.5 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                    {residenciasModelo.map((r) => {
                      const meta = extraerMetaModeloDemo(r.surgicalStatsExtra)
                      const planModalidadModelo = extraerPlanModalidad(r)
                      const userIdsSet = usuariosPorResidenciaMap.get(r.id)?.ids
                      const restorableIds = (meta.demoOrigin?.suspendedUserIds ?? []).filter((uid) =>
                        userIdsSet?.has(uid)
                      )
                      const esAgregadaDesdeNormal = Boolean(meta.demoOrigin)
                      const esBaseModelo = Boolean(meta.interfaceKey)

                      return (
                        <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-700/20">
                          <td className="px-4 py-2.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-slate-900 dark:text-white">{r.name}</span>
                              {meta.demoShortLabel && (
                                <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 text-[10px] font-bold">
                                  {meta.demoShortLabel}
                                </span>
                              )}
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  esAgregadaDesdeNormal
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                                    : esBaseModelo
                                      ? 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                                      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                                }`}
                              >
                                {esAgregadaDesdeNormal
                                  ? 'Movida desde normal'
                                  : esBaseModelo
                                    ? 'Base del Modelo'
                                    : 'Creada en Modelo'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {r.specialty} · <span className="font-mono">{r.slug}</span>
                            </p>
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-slate-700 dark:text-slate-200">
                            {etiquetaInterfazResidencia(r)}
                          </td>
                          <td className="px-4 py-2.5">
                            <form
                              key={`${r.id}-modelo-plan-${planModalidadModelo}`}
                              action={cambiarModalidadCobroResidencia}
                              className="flex flex-wrap items-center gap-1"
                            >
                              <input type="hidden" name="residencyId" value={r.id} />
                              <input type="hidden" name="redirectTo" value="/dashboard/plataforma" />
                              <select
                                name="planModalidad"
                                defaultValue={planModalidadModelo}
                                title="Modalidad del plan en esta interfaz modelo"
                                className="px-1.5 py-1 border rounded text-[11px] bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold"
                              >
                                <option value="GRUPAL">Grupal</option>
                                <option value="INDIVIDUAL">Individual</option>
                                <option value="UNICO">Único (1 usuario)</option>
                              </select>
                              <button
                                type="submit"
                                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Guardar
                              </button>
                            </form>
                            <span
                              className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                planModalidadModelo === 'UNICO'
                                  ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                                  : planModalidadModelo === 'INDIVIDUAL'
                                    ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                                    : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                              }`}
                            >
                              {etiquetaPlanModalidad(planModalidadModelo)}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 tabular-nums text-slate-600 dark:text-slate-300">
                            {r._count.patients} pac. ·{' '}
                            {r.interfaceMode === 'CONSULTAS' || r.interfaceMode === 'PSIQUIATRIA'
                              ? `${r._count.consultations} cons.`
                              : `${r._count.episodes} ep.`}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              <Link
                                href={`/dashboard/plataforma/residencia/${r.id}`}
                                className="px-2.5 py-1 rounded border border-blue-300 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-bold whitespace-nowrap"
                              >
                                Gestionar
                              </Link>
                              <SuperAdminModeloTransferButton
                                mode="TO_NORMAL"
                                residencyId={r.id}
                                residencyName={r.name}
                                residencySlug={r.slug}
                                hasRestorableUsers={restorableIds.length > 0}
                                restorableUsersCount={restorableIds.length}
                                isLastModeloInterface={residenciasModelo.length <= 1}
                              />
                              {residenciasModelo.length > 1 && (
                                <BotonEliminarResidencia
                                  residencyId={r.id}
                                  residencyName={r.name}
                                  residencySlug={r.slug}
                                  usersCount={r._count.users}
                                  patientsCount={r._count.patients}
                                  episodesCount={r._count.episodes}
                                  consultationsCount={r._count.consultations}
                                />
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </details>

        {/* RESTABLECER CONTRASEÑAS DE ADMINISTRADORES DE INTERFACES */}
        <SuperAdminAdminPasswordResetPanel
          residencias={residencias.map((r) => ({
            id: r.id,
            name: r.name,
            slug: r.slug,
            interfaceMode: r.interfaceMode,
            isDemoModel: esResidenciaModeloDemo(r.slug, r.surgicalStatsExtra),
          }))}
          users={usuariosReset
            .filter((u) => u.residency && u.residencyId)
            .map((u) => ({
              id: u.id,
              fullName: u.fullName,
              email: u.email,
              role: String(u.role),
              isActive: u.isActive,
              residencyId: u.residencyId!,
              residencyName: u.residency!.name,
              interfaceMode: u.residency!.interfaceMode,
              isDemoModel: esResidenciaModeloDemo(
                u.residency!.slug,
                u.residency!.surgicalStatsExtra
              ),
            }))}
        />

        {/* PERMISOS DELEGADOS DE IMPORTACIÓN POR USUARIO */}
        <SuperAdminImporterAccessPanel
          residencias={residencias.map((r) => ({
            id: r.id,
            name: r.name,
            slug: r.slug,
            interfaceMode: r.interfaceMode,
            isDemoModel: esResidenciaModeloDemo(r.slug, r.surgicalStatsExtra),
          }))}
          initialUsers={residencias.flatMap((r) => {
            const enabledIds = new Set(extraerUsuariosImportador(r.surgicalStatsExtra))
            const isDemo = esResidenciaModeloDemo(r.slug, r.surgicalStatsExtra)
            return r.users.map((u) => ({
              id: u.id,
              fullName: u.fullName,
              email: u.email,
              role: String(u.role),
              residencyId: r.id,
              residencyName: r.name,
              interfaceMode: r.interfaceMode,
              isDemoModel: isDemo,
              enabled: enabledIds.has(u.id),
            }))
          })}
        />

        {/* IMPORTADOR CLÍNICO UNIVERSAL: ONEDRIVE + ARCHIVOS + IMÁGENES IA + MANUAL */}
        <SuperAdminImporter
          aiConfigured={isGeminiImporterConfigured()}
          residencias={residencias.map((r) => ({
            id: r.id,
            name: r.name,
            slug: r.slug,
            specialty: r.specialty,
            interfaceMode: r.interfaceMode,
            isDemoModel: esResidenciaModeloDemo(r.slug, r.surgicalStatsExtra),
            medicinaInternaAreas:
              r.interfaceMode === 'MEDICINA_INTERNA'
                ? extraerAreasMedicinaInterna(r.surgicalStatsExtra)
                : [],
          }))}
        />

        {/* ESTUDIO GLOBAL DE COLORES DE LA APP */}
        <SuperAdminThemeStudio
          initialTheme={temaActual}
          modeloInterfaces={residenciasModelo
            .filter((r) => r.isActive && r.slug.startsWith(MODELO_DEMO_SLUG_PREFIX))
            .map((r) => {
              const cleanShort = r.name
                .replace(/^Modelo\s*[·\-:]\s*/i, '')
                .replace(/^Modelo\s+/i, '')
                .trim()
              const baseLabel = etiquetaInterfazResidencia(r)
              return {
                slug: r.slug,
                label: r.name,
                shortLabel: cleanShort || baseLabel,
                description: `${baseLabel}${r.specialty ? ` · ${r.specialty}` : ''} (Exclusiva del Modelo de Presentación)`,
                interfaceSelector: valorSelectorInterfaz(r),
              }
            })
            .sort((a, b) => a.shortLabel.localeCompare(b.shortLabel, 'es'))}
        />

        {/* EDITOR DE DISEÑO, POSICIÓN Y VISIBILIDAD DE BOTONES */}
        <SuperAdminLayoutStudio
          initialStore={uiLayoutStore}
          residencies={residencias
            .filter((r) => {
              const sel = valorSelectorInterfaz(r)
              return (
                sel !== 'CONSULTAS' &&
                sel !== 'CONSULTAS_MEDICINA_INTERNA' &&
                sel !== 'CONSULTAS_NEUROLOGIA' &&
                sel !== 'CONSULTAS_COSMIATRIA' &&
                sel !== 'CONSULTAS_UNICO' &&
                sel !== 'PSIQUIATRIA'
              )
            })
            .map((r) => ({
              id: r.id,
              name: r.name,
              slug: r.slug,
              interfaceKey: valorSelectorInterfaz(r),
              interfaceLabel: etiquetaInterfazResidencia(r),
              isModel: esResidenciaModeloDemo(r.slug, r.surgicalStatsExtra),
              customLayout: extraerUiLayoutDeExtra(r.surgicalStatsExtra),
            }))
            .sort((a, b) => a.name.localeCompare(b.name, 'es'))}
        />

        {/* MONITOR ANTI-CUENTAS COMPARTIDAS */}
        <details className="group bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
          <summary className="list-none cursor-pointer px-6 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-700/30 transition-colors">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Monitor Anti-Cuentas Compartidas (Límite: 2 sesiones por usuario)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Detecta cuentas con expulsiones automáticas de sesión (&gt;2 sesiones simultáneas) o múltiples IPs/dispositivos en las últimas 24 horas y 7 días.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
              <span
                className={`px-2.5 py-1 rounded-lg font-bold border ${
                  resumenCuentasCompartidas.totalExpulsiones24h > 0
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : 'bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700'
                }`}
              >
                Expulsiones 24h: {resumenCuentasCompartidas.totalExpulsiones24h}
              </span>
              <span
                className={`px-2.5 py-1 rounded-lg font-bold border ${
                  resumenCuentasCompartidas.alertas.length > 0
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                Alertas activas: {resumenCuentasCompartidas.alertas.length}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-semibold">
                <ChevronDown className="w-4 h-4 transition-transform -rotate-90 group-open:rotate-0" />
                <span className="group-open:hidden">Expandir</span>
                <span className="hidden group-open:inline">Contraer</span>
              </span>
            </div>
          </summary>

          <div className="border-t border-slate-200 dark:border-slate-700">
            {resumenCuentasCompartidas.alertas.length === 0 ? (
              <div className="px-6 py-5 flex items-center gap-2.5 text-xs text-emerald-800 dark:text-emerald-300 bg-emerald-50/60 dark:bg-emerald-950/20">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Sin indicios recientes de uso compartido. Ninguna cuenta ha superado el límite de 2 sesiones simultáneas ni ha presentado actividad anómala de dispositivos.
                </span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="px-4 py-3">Usuario / Rol</th>
                      <th className="px-4 py-3">Residencia / Cobro</th>
                      <th className="px-4 py-3">Expulsiones (&gt;2 sesiones)</th>
                      <th className="px-4 py-3">IPs y Dispositivos (24h)</th>
                      <th className="px-4 py-3">Último evento</th>
                      <th className="px-4 py-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                    {resumenCuentasCompartidas.alertas.map((alerta) => (
                      <tr key={alerta.userId} className="hover:bg-amber-50/40 dark:hover:bg-slate-700/30">
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-900 dark:text-white">{alerta.fullName}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {alerta.email} · <span className="font-semibold">{alerta.role}</span>
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-800 dark:text-slate-200">
                            {alerta.residencyName}
                          </p>
                          <span
                            className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              alerta.billingMode === 'INDIVIDUAL'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {alerta.billingMode === 'INDIVIDUAL' ? 'Individual' : 'Grupal'}
                          </span>
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          <span
                            className={`px-2 py-0.5 rounded font-bold ${
                              alerta.evictions24h > 0
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            24h: {alerta.evictions24h} · 7d: {alerta.evictions7d}
                          </span>
                          <span className="block text-[11px] text-slate-500 mt-0.5">
                            Accesos 24h: {alerta.logins24h}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                            {alerta.uniqueIps24h} IP(s) · {alerta.uniqueDevices24h} equipo(s)
                          </p>
                          {alerta.dispositivos24h.length > 0 && (
                            <p className="text-[11px] text-slate-500 truncate max-w-xs" title={alerta.dispositivos24h.join(', ')}>
                              {alerta.dispositivos24h.join(', ')}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                          <span>{fmtFechaHora(new Date(alerta.lastEventAt))}</span>
                          <span className="block font-mono text-[11px] text-slate-400">
                            {alerta.lastIp ?? 'IP no disponible'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {alerta.residencyId ? (
                            <Link
                              href={`/dashboard/plataforma/residencia/${alerta.residencyId}`}
                              className="inline-block px-2.5 py-1 rounded border border-blue-300 bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold whitespace-nowrap"
                            >
                              Ver usuarios →
                            </Link>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </details>

        {/* COLA DE PAGOS PENDIENTES (SI EXISTIERA ALGUNO LEGACY) */}
        {pagosPendientes.length > 0 && (
          <details open className="group bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 rounded-xl overflow-hidden">
            <summary className="list-none cursor-pointer px-6 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-amber-50/40 dark:hover:bg-slate-700/30 transition-colors">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Pagos pendientes de aprobación ({pagosPendientes.length})
              </h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-slate-900 text-xs font-semibold text-amber-900 dark:text-amber-200 shrink-0">
                <ChevronDown className="w-4 h-4 transition-transform -rotate-90 group-open:rotate-0" />
                <span className="group-open:hidden">Expandir</span>
                <span className="hidden group-open:inline">Contraer</span>
              </span>
            </summary>
            <div className="border-t border-amber-200 dark:border-amber-800 px-6 py-4 divide-y divide-slate-200 dark:divide-slate-700">
              {pagosPendientes.map((pago) => (
                <div
                  key={pago.id}
                  className="py-3 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="text-xs space-y-0.5">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {pago.residency.name}
                      {pago.user ? ` · ${pago.user.fullName}` : ''} ·{' '}
                      <span className="text-emerald-700 tabular-nums">
                        ${pago.amountUsd.toFixed(2)} USD ({pago.periodMonths} mes/es)
                      </span>
                    </p>
                    <p className="text-slate-600 dark:text-slate-300">
                      Método: <strong>{pago.method}</strong> · Ref:{' '}
                      <span className="font-mono">{pago.reference ?? '—'}</span> · Reportó:{' '}
                      {pago.requestedBy}
                    </p>
                    {pago.notes && <p className="text-slate-500">{pago.notes}</p>}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <form action={procesarPagoSuscripcion}>
                      <input type="hidden" name="paymentId" value={pago.id} />
                      <input type="hidden" name="decision" value="APROBADO" />
                      <button
                        type="submit"
                        className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                      >
                        ✓ Aprobar y activar +{pago.periodMonths} mes(es)
                      </button>
                    </form>
                    <form action={procesarPagoSuscripcion}>
                      <input type="hidden" name="paymentId" value={pago.id} />
                      <input type="hidden" name="decision" value="RECHAZADO" />
                      <button
                        type="submit"
                        className="px-3 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold cursor-pointer"
                      >
                        Rechazar
                      </button>
                    </form>
                  </div>
                </div>
              ))}
            </div>
          </details>
        )}

        {/* HISTORIAL GLOBAL DE PAGOS RECIBIDOS (MENSUAL AUTOMÁTICO + FILTRO POR MES + REINICIO DE PRUEBAS) */}
        <details
          open={Boolean(
            filtroResidencia ||
              filtroAlcance ||
              filtroTextoPago ||
              filtroMes !== mesActual ||
              viendoPruebas
          )}
          className="group bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden"
        >
          <summary className="list-none cursor-pointer px-6 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-700/30 transition-colors">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                💳 Pagos Recibidos en la Plataforma ({historialPagos.length})
                {viendoPruebas && (
                  <span className="ml-2 text-[11px] px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                    Viendo pruebas archivadas
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Se reinicia automáticamente en $0.00 cada 1ro de mes conservando el historial de todos los meses anteriores para consulta por mes.
              </p>
            </div>

            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
              <ChevronDown className="w-4 h-4 transition-transform -rotate-90 group-open:rotate-0" />
              <span className="group-open:hidden">Expandir</span>
              <span className="hidden group-open:inline">Contraer</span>
            </span>
          </summary>

          <div className="border-t border-slate-200 dark:border-slate-700">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 space-y-3">
              <div className="flex flex-wrap items-center justify-end gap-2">
                {archivadosPruebaCount > 0 && (
                  <Link
                    href={
                      viendoPruebas
                        ? `/dashboard/plataforma?mes=${filtroMes}`
                        : `/dashboard/plataforma?mes=todos&verPruebas=1`
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    {viendoPruebas
                      ? '← Volver a pagos reales'
                      : `Ver pruebas archivadas (${archivadosPruebaCount})`}
                  </Link>
                )}

                <details className="relative inline-block">
                  <summary className="list-none cursor-pointer px-3 py-1.5 rounded-lg border border-red-300 bg-red-50 hover:bg-red-100 text-red-800 text-xs font-bold">
                    ↺ Reiniciar pagos de prueba
                  </summary>
                  <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-red-200 dark:border-red-800 rounded-xl shadow-xl p-4 z-30 text-left space-y-2.5">
                    <p className="text-xs font-bold text-red-900 dark:text-red-200">
                      ¿Reiniciar Pagos Recibidos a $0.00 USD?
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      Archiva los pagos de prueba actuales para que el contador mensual, el histórico real, &quot;Últ. pago&quot; y la tabla de transacciones queden limpios en <strong>$0.00</strong> antes de comenzar a cobrar en producción. La auditoría interna se conserva intacta.
                    </p>
                    <form action={reiniciarPagosPrueba}>
                      <button
                        type="submit"
                        className="w-full py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Confirmar reinicio a $0.00
                      </button>
                    </form>
                  </div>
                </details>
              </div>

              {/* BARRA DE MESES CON INGRESOS + FILTROS */}
              {mesesDisponibles.length > 0 && !viendoPruebas && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mr-1">
                    Cierre por mes:
                  </span>
                  {mesesDisponibles.map((m) => {
                    const activo = filtroMes === m.key
                    return (
                      <Link
                        key={m.key}
                        href={`/dashboard/plataforma?mes=${m.key}${
                          filtroResidencia ? `&resId=${encodeURIComponent(filtroResidencia)}` : ''
                        }${filtroAlcance ? `&alcance=${filtroAlcance}` : ''}${
                          filtroTextoPago ? `&pq=${encodeURIComponent(filtroTextoPago)}` : ''
                        }`}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors tabular-nums ${
                          activo
                            ? 'bg-emerald-600 text-white border-emerald-700'
                            : 'bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {m.label}
                        {m.key === mesActual ? ' (Actual)' : ''}: ${m.total.toFixed(2)} ({m.count})
                      </Link>
                    )
                  })}
                  <Link
                    href={`/dashboard/plataforma?mes=todos${
                      filtroResidencia ? `&resId=${encodeURIComponent(filtroResidencia)}` : ''
                    }${filtroAlcance ? `&alcance=${filtroAlcance}` : ''}${
                      filtroTextoPago ? `&pq=${encodeURIComponent(filtroTextoPago)}` : ''
                    }`}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                      filtroMes === 'todos'
                        ? 'bg-slate-800 text-white border-slate-900'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Todos los meses (${totalIngresosUsd.toFixed(2)})
                  </Link>
                </div>
              )}

              <form method="get" action="/dashboard/plataforma" className="flex flex-wrap items-center gap-2">
                <select
                  name="mes"
                  defaultValue={filtroMes}
                  className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold"
                >
                  {mesesDisponibles.map((m) => (
                    <option key={m.key} value={m.key}>
                      {m.label}
                      {m.key === mesActual ? ' (Mes actual)' : ''} · ${m.total.toFixed(2)} ({m.count})
                    </option>
                  ))}
                  <option value="todos">Todos los meses (Histórico)</option>
                </select>

                <select
                  name="resId"
                  defaultValue={filtroResidencia}
                  className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                >
                  <option value="">Todas las residencias</option>
                  {residencias.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>

                <select
                  name="alcance"
                  defaultValue={filtroAlcance}
                  className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                >
                  <option value="">Todos los alcances</option>
                  <option value="INDIVIDUAL">Solo Individual</option>
                  <option value="RESIDENCY">Solo Grupal</option>
                </select>

                <input
                  name="pq"
                  defaultValue={filtroTextoPago}
                  placeholder="🔍 Buscar usuario, correo o ref..."
                  className="px-3 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white w-52 outline-none focus:ring-2 focus:ring-blue-500"
                />

                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer"
                >
                  Filtrar
                </button>
                {(filtroResidencia || filtroAlcance || filtroTextoPago || filtroMes !== mesActual || viendoPruebas) && (
                  <Link
                    href="/dashboard/plataforma"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    Mes actual
                  </Link>
                )}
              </form>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs">
                  <tr>
                    <th className="px-4 py-3">Fecha y Hora</th>
                    <th className="px-4 py-3">Residencia</th>
                    <th className="px-4 py-3">Quién Pagó / Alcance</th>
                    <th className="px-4 py-3">Período</th>
                    <th className="px-4 py-3">Monto</th>
                    <th className="px-4 py-3">Método y Referencia</th>
                    <th className="px-4 py-3">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {historialPagos.map((p) => {
                    const nombrePagador =
                      p.user?.fullName ??
                      mapaNombrePorEmail.get(p.requestedBy.toLowerCase()) ??
                      p.requestedBy

                    return (
                      <tr key={p.id}>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                          {fmtFechaHora(p.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <Link
                            href={`/dashboard/plataforma/residencia/${p.residency.id}`}
                            className="font-bold text-blue-700 dark:text-blue-400 hover:underline"
                          >
                            {p.residency.name}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${
                                p.billingScope === 'INDIVIDUAL'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {p.billingScope === 'INDIVIDUAL' ? 'Individual' : 'Grupal'}
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {nombrePagador}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {p.requestedBy}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs tabular-nums whitespace-nowrap">
                          {p.periodMonths} mes(es)
                        </td>
                        <td className="px-4 py-3 text-xs font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                          ${p.amountUsd.toFixed(2)} USD
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <span className="capitalize font-semibold text-slate-800 dark:text-slate-200">
                            {p.method}
                          </span>
                          <span className="block font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {p.reference ?? '—'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <span
                            className={`px-2 py-0.5 rounded font-bold ${
                              p.status === 'APROBADO'
                                ? 'bg-emerald-100 text-emerald-800'
                                : p.status === 'RECHAZADO'
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {p.status}
                          </span>
                          {p.reviewedBy === 'paypal-automatico' && (
                            <span className="block text-[10px] text-slate-400 mt-0.5">
                              Automático
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                  {historialPagos.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-xs text-slate-500">
                        No hay pagos registrados con los filtros actuales.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </details>

        {/* DAR DE ALTA NUEVA RESIDENCIA + ADMIN INICIAL O INTERFAZ DEL MODELO */}
        <details className="group bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
          <summary className="list-none cursor-pointer px-6 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-700/30 transition-colors">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Registrar Nueva Residencia / Servicio
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Crea una residencia independiente con su administrador y cobro, o crea una interfaz directamente dentro del Modelo de Presentación.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
              <ChevronDown className="w-4 h-4 transition-transform -rotate-90 group-open:rotate-0" />
              <span className="group-open:hidden">Expandir</span>
              <span className="hidden group-open:inline">Contraer</span>
            </span>
          </summary>

          <div className="border-t border-slate-200 dark:border-slate-700 p-6">
            <SuperAdminCrearResidenciaForm defaultTarget="NORMAL" modeloEmail={modeloEmailActivo} />
          </div>
        </details>

        {/* LISTADO DE RESIDENCIAS NORMALES */}
        <details className="group bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
          <summary className="list-none cursor-pointer px-6 py-4 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50/70 dark:hover:bg-slate-700/30 transition-colors">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Residencias y Servicios Registrados ({residenciasNormales.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cada residencia normal mantiene sus usuarios, pagos y modalidad aislados. También puedes mover cualquiera al Modelo Único de Presentación.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
              <ChevronDown className="w-4 h-4 transition-transform -rotate-90 group-open:rotate-0" />
              <span className="group-open:hidden">Expandir</span>
              <span className="hidden group-open:inline">Contraer</span>
            </span>
          </summary>

          <div className="border-t border-slate-200 dark:border-slate-700 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs">
              <tr>
                <th className="px-4 py-3">Residencia / Especialidad</th>
                <th className="px-4 py-3">Actividad</th>
                <th className="px-4 py-3">Interfaz, Cobro y Plan</th>
                <th className="px-4 py-3">Vigencia Grupal</th>
                <th className="px-4 py-3 text-right">Control por Residencia</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {residenciasNormales.map((r) => {
                const planModalidad = extraerPlanModalidad(r)
                const esPlanUnico = planModalidad === 'UNICO'
                const esIndividual = r.billingMode === 'INDIVIDUAL' && !esPlanUnico
                const usuariosVigentes = r.users.filter((u) => u.planStatus === 'ACTIVE').length
                const tarifaGrupal = calcularTarifaGrupalResidencia(r, r._count.users)
                const esProtegida =
                  PROTECTED_RESIDENCY_SLUGS.has(r.slug) ||
                  Boolean(usuariosPorResidenciaMap.get(r.id)?.hasProtectedEmail)
                return (
                  <tr key={r.id}>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-bold text-slate-900 dark:text-white">{r.name}</p>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                            esPlanUnico
                              ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                              : esIndividual
                                ? 'bg-blue-50 text-blue-800 border-blue-200'
                                : tarifaGrupal.esDinamico
                                  ? 'bg-teal-50 text-teal-800 border-teal-200'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {esPlanUnico
                            ? `Plan Único (1 usuario · $${obtenerTarifaPlanUnico(r)})`
                            : esIndividual
                              ? `Individual ($${r.individualPriceUsd}/u)`
                              : tarifaGrupal.esDinamico
                                ? `Grupal dinámico ($${tarifaGrupal.totalUsd.toFixed(2)} · ${r._count.users}u)`
                                : `Grupal ($${r.monthlyPriceUsd})`}
                        </span>
                        {r.planStatus === 'TRIAL' && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-sky-50 text-sky-800 border-sky-200 tabular-nums">
                            {(() => {
                              if (!r.subscriptionEndsAt) return 'Prueba'
                              const d = Math.ceil((r.subscriptionEndsAt.getTime() - ahoraMs) / msPorDia)
                              return d > 0 ? `Prueba · ${d}d rest.` : 'Prueba vencida'
                            })()}
                          </span>
                        )}
                        {(() => {
                          const onb = extraerOnboardingBillingResidencia(r.surgicalStatsExtra)
                          if (!onb.required) return null
                          return (
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                onb.completed
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                              }`}
                            >
                              {onb.completed ? 'Registro $1 listo' : 'Exige $1 + Plan al entrar'}
                            </span>
                          )
                        })()}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {r.specialty} · <span className="font-mono">{r.slug}</span>
                      </p>
                    </td>

                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      <p>
                        Usuarios: {r._count.users} / {r.maxActiveUsers}
                      </p>
                      {esIndividual && (
                        <p className="text-blue-700 dark:text-blue-300 font-semibold">
                          Con plan activo: {usuariosVigentes}
                        </p>
                      )}
                      <p>Pacientes: {r._count.patients}</p>
                      <p>
                        {r.interfaceMode === 'CONSULTAS' || r.interfaceMode === 'PSIQUIATRIA'
                          ? `Consultas: ${r._count.consultations}`
                          : r.interfaceMode === 'HEMODIALISIS'
                            ? `Unidad Hemodiálisis`
                            : `Episodios: ${r._count.episodes}`}
                      </p>
                    </td>

                    <td className="px-4 py-3">
                      <form
                        key={`${r.id}-${valorSelectorInterfaz(r)}-${planModalidad}-${r.billingMode}-${r.planStatus}-${r.monthlyPriceUsd}-${r.individualPriceUsd}-${r.maxActiveUsers}`}
                        action={actualizarResidencia}
                        className="flex flex-wrap items-center gap-1.5"
                      >
                        <input type="hidden" name="residencyId" value={r.id} />
                        <input type="hidden" name="redirectTo" value="/dashboard/plataforma" />
                        <select
                          name="interfaceMode"
                          defaultValue={valorSelectorInterfaz(r)}
                          title="Interfaz asignada"
                          className="px-2 py-1 border rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        >
                          <option value="HOSPITALIZACION">Hospitalización / Nefrología</option>
                          <option value="HOSP_NEUROLOGIA">Neurología (Hospitalización)</option>
                          <option value="HOSP_COSMIATRIA">Medicina Estética (Clínica / Cabina)</option>
                          <option value="MEDICINA_INTERNA">Medicina Interna</option>
                          <option value="CIRUGIA">Cirugía</option>
                          <option value="ORTOPEDIA">Ortopedia y Traumatología</option>
                          <option value="EMERGENCIA">Emergencia</option>
                          <option value="HEMATOLOGIA">Hematología</option>
                          <option value="HEMODIALISIS">Hemodiálisis (Ambulatoria)</option>
                          <option value="CARDIOLOGIA">Cardiología</option>
                          <option value="CONSULTAS">Consulta de Nefrología</option>
                          <option value="CONSULTAS_MEDICINA_INTERNA">Consulta de Medicina Interna</option>
                          <option value="CONSULTAS_NEUROLOGIA">Consulta de Neurología</option>
                          <option value="CONSULTAS_COSMIATRIA">Consulta de Medicina Estética</option>
                          <option value="CONSULTAS_UNICO">Consulta Único (Personalizable)</option>
                          <option value="PSIQUIATRIA">Psiquiatría</option>
                        </select>
                        <select
                          name="planModalidad"
                          defaultValue={planModalidad}
                          title="Modalidad del plan"
                          className="px-2 py-1 border rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold"
                        >
                          <option value="GRUPAL">Grupal</option>
                          <option value="INDIVIDUAL">Individual</option>
                          <option value="UNICO">Único (1 usuario)</option>
                        </select>
                        <select
                          name="planStatus"
                          defaultValue={r.planStatus}
                          title="Estado global de la residencia"
                          className="px-2 py-1 border rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        >
                          <option value="ACTIVE">Activa</option>
                          <option value="TRIAL">Prueba</option>
                          <option value="PAST_DUE">Gracia</option>
                          <option value="SUSPENDED">Suspendida</option>
                        </select>
                        <input
                          name="monthlyPriceUsd"
                          type="number"
                          min={0}
                          defaultValue={r.monthlyPriceUsd}
                          className="w-16 px-2 py-1 border rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                          title="USD mensuales (Grupal)"
                        />
                        <input
                          name="individualPriceUsd"
                          type="number"
                          min={0}
                          defaultValue={r.individualPriceUsd}
                          className="w-16 px-2 py-1 border rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                          title="USD mensuales (Individual por usuario)"
                        />
                        <input
                          name="maxActiveUsers"
                          type="number"
                          min={1}
                          defaultValue={r.maxActiveUsers}
                          className="w-14 px-2 py-1 border rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                          title="Máximo usuarios"
                        />
                        <button
                          type="submit"
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                        >
                          Guardar
                        </button>
                      </form>
                    </td>

                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      {esIndividual ? (
                        <span className="text-blue-700 dark:text-blue-300 font-semibold block">
                          Por cada usuario
                        </span>
                      ) : r.subscriptionEndsAt ? (
                        <span className="font-semibold block">{fmtFecha(r.subscriptionEndsAt)}</span>
                      ) : (
                        <span className="block">Sin fecha</span>
                      )}
                      {extraerCancelacionResidencia(r.surgicalStatsExtra).cancelAtPeriodEnd && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-200 text-[10px] font-bold">
                          Cancelada al vencer
                        </span>
                      )}
                      {r.payments[0] && (
                        <span className="block text-[10px] text-emerald-700 dark:text-emerald-400 mt-1">
                          Últ. pago: ${r.payments[0].amountUsd.toFixed(2)} (
                          {r.payments[0].user?.fullName ??
                            mapaNombrePorEmail.get(r.payments[0].requestedBy.toLowerCase()) ??
                            r.payments[0].requestedBy}
                          ) · {fmtFecha(r.payments[0].createdAt)}
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <Link
                          href={`/dashboard/plataforma/residencia/${r.id}`}
                          className="px-2.5 py-1 rounded border border-blue-300 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-bold whitespace-nowrap"
                        >
                          👤 Gestionar Usuarios ({r._count.users})
                        </Link>
                        {(!r.subscriptionEndsAt || r.planStatus === 'TRIAL' || r.payments.length === 0) && (
                          <form action={iniciarCobroResidencia} className="inline-flex">
                            <input type="hidden" name="residencyId" value={r.id} />
                            <input type="hidden" name="modo" value="iniciar_ahora" />
                            <input type="hidden" name="redirectTo" value="/dashboard/plataforma" />
                            <button
                              type="submit"
                              className="px-2.5 py-1 rounded border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold cursor-pointer whitespace-nowrap"
                            >
                              Empezar a cobrar
                            </button>
                          </form>
                        )}
                        <form action={iniciarCobroResidencia} className="inline-flex">
                          <input type="hidden" name="residencyId" value={r.id} />
                          <input type="hidden" name="modo" value="iniciar_prueba_15" />
                          <input type="hidden" name="redirectTo" value="/dashboard/plataforma" />
                          <button
                            type="submit"
                            className="px-2.5 py-1 rounded border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-900 text-xs font-bold cursor-pointer whitespace-nowrap"
                          >
                            15 días de prueba
                          </button>
                        </form>
                        {(() => {
                          const onb = extraerOnboardingBillingResidencia(r.surgicalStatsExtra)
                          const activoPendiente = onb.required && !onb.completed
                          return (
                            <form action={toggleOnboardingBillingResidencia} className="inline-flex">
                              <input type="hidden" name="residencyId" value={r.id} />
                              <input
                                type="hidden"
                                name="enabled"
                                value={activoPendiente ? 'false' : 'true'}
                              />
                              <input type="hidden" name="redirectTo" value="/dashboard/plataforma" />
                              <button
                                type="submit"
                                title="Al entrar por primera vez exige cambiar contraseña, elegir plan (1/3/6/12 meses) y registrar tarjeta o PayPal ($1 USD pago por registro + 15 días gratis)"
                                className={`px-2.5 py-1 rounded border text-xs font-bold cursor-pointer whitespace-nowrap ${
                                  activoPendiente
                                    ? 'border-indigo-400 bg-indigo-100 hover:bg-indigo-200 text-indigo-900'
                                    : 'border-indigo-200 bg-white hover:bg-indigo-50 text-indigo-800'
                                }`}
                              >
                                {activoPendiente ? '✕ Quitar $1 + Plan' : 'Exigir $1 + Plan'}
                              </button>
                            </form>
                          )
                        })()}
                        {r.planStatus === 'TRIAL' && (
                          <form action={extenderPruebaResidencia} className="inline-flex items-center gap-1">
                            <input type="hidden" name="residencyId" value={r.id} />
                            <input type="hidden" name="redirectTo" value="/dashboard/plataforma" />
                            <input
                              name="dias"
                              type="number"
                              min={1}
                              max={365}
                              defaultValue={7}
                              title="Días de prueba a agregar"
                              className="w-12 px-1.5 py-1 border rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                            />
                            <button
                              type="submit"
                              className="px-2 py-1 rounded border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold cursor-pointer whitespace-nowrap"
                            >
                              +d prueba
                            </button>
                          </form>
                        )}
                        {!esIndividual && (
                          <form action={extenderSuscripcion} className="inline-flex">
                            <input type="hidden" name="residencyId" value={r.id} />
                            <input type="hidden" name="dias" value="30" />
                            <button
                              type="submit"
                              className="px-2.5 py-1 rounded border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold cursor-pointer whitespace-nowrap"
                            >
                              +30 días
                            </button>
                          </form>
                        )}
                        {!esProtegida && (
                          <SuperAdminModeloTransferButton
                            mode="TO_MODELO"
                            residencyId={r.id}
                            residencyName={r.name}
                            residencySlug={r.slug}
                            modeloEmail={modeloEmailActivo}
                          />
                        )}
                        <BotonEliminarResidencia
                          residencyId={r.id}
                          residencyName={r.name}
                          residencySlug={r.slug}
                          usersCount={r._count.users}
                          patientsCount={r._count.patients}
                          episodesCount={r._count.episodes}
                          consultationsCount={r._count.consultations}
                        />
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          </div>
        </details>
      </main>
    </div>
  )
}
