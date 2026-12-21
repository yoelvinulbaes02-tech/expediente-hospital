import { prisma } from '@/lib/prisma'
import {
  calcularTarifaGrupalResidencia,
  evaluarPlanEstado,
  extraerCancelacionUsuario,
  extraerConfigPrecioGrupal,
  limpiarCancelacionEnNota,
  obtenerContextoResidencia,
  obtenerTarifaIndividualUsuario,
} from '@/lib/tenant'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { SearchInput } from '@/components/SearchInput'
import { ThemeToggle } from '@/components/ThemeToggle'
import {
  actualizarPrecioUsuario,
  actualizarResidencia,
  actualizarSuscripcionUsuario,
  actualizarTarifaGrupalDinamica,
  aplicarVigenciaATodosUsuarios,
  cambiarModalidadCobroResidencia,
  extenderPruebaResidencia,
  iniciarCobroResidencia,
  toggleOnboardingBillingResidencia,
  toggleOnboardingBillingUsuario,
  togglePermisoImportadorFormAction,
} from '../../actions'
import {
  extraerOnboardingBillingResidencia,
  obtenerMapaOnboardingBillingUsuarios,
} from '@/lib/onboarding-billing'
import { usuarioEnListaImportador } from '@/lib/importer-permissions'
import { SuperAdminUserPasswordButton } from '@/components/SuperAdminUserPasswordButton'
import { SuperAdminModeloTransferButton } from '@/components/SuperAdminModeloTransferButton'
import {
  MODELO_DEMO_EMAIL,
  MODELO_DEMO_SLUG_PREFIX,
  PROTECTED_RESIDENCY_SLUGS,
  PROTECTED_SOURCE_EMAILS,
  esResidenciaModeloDemo,
  extraerMetaModeloDemo,
} from '@/lib/modelo-demo-bootstrap'
import {
  extraerAutoBillAfterTrial,
  extraerPlanModalidad,
  valorSelectorInterfaz,
} from '@/lib/especialidad-clinica'

const INTERFACES_DISPONIBLES = [
  {
    id: 'HOSPITALIZACION',
    nombre: 'Hospitalización / Nefrología',
    descripcion: 'Pacientes ingresados, TFG, accesos vasculares, serología e interconsultas.',
  },
  {
    id: 'MEDICINA_INTERNA',
    nombre: 'Medicina Interna',
    descripcion: 'Hospitalización con perfil clínico MI, antropometría (IMC), equipo de guardia y pase clínico.',
  },
  {
    id: 'CIRUGIA',
    nombre: 'Cirugía',
    descripcion: 'Quirúrgica: información operatoria, drenajes, antibióticos por días, catéteres, curas y censos.',
  },
  {
    id: 'ORTOPEDIA',
    nombre: 'Ortopedia y Traumatología',
    descripcion: 'Trauma y ortopedia: lateralidad, osteosíntesis/manejo conservador, yesos/férulas/tracciones, neurovascular distal, carga y curas.',
  },
  {
    id: 'EMERGENCIA',
    nombre: 'Emergencia',
    descripcion: 'Entrega de guardia de emergencia, procedimientos, tabla de camas/TS, AMC, especialidades y triaje.',
  },
  {
    id: 'HEMATOLOGIA',
    nombre: 'Hematología',
    descripcion: 'Sala de hematología, pase de visita con diagnósticos, vigilancia clínica, hemocomponentes y estudios pendientes.',
  },
  {
    id: 'HEMODIALISIS',
    nombre: 'Unidad de Hemodiálisis Ambulatoria',
    descripcion: 'Expediente exclusivo de pacientes en hemodiálisis crónica: antecedentes, virales, labs, accesos vasculares e historial.',
  },
  {
    id: 'CARDIOLOGIA',
    nombre: 'Cardiología',
    descripcion: 'Sala y pase de visita de Cardiología (UCI, Planta, Observación), FEVI (%), virales, tipificación, entrega de guardia e interconsultas.',
  },
  {
    id: 'CONSULTAS',
    nombre: 'Consulta de Nefrología',
    descripcion: 'Agenda ambulatoria nefrológica, estudios, analíticas renales y seguimiento clínico.',
  },
  {
    id: 'CONSULTAS_MEDICINA_INTERNA',
    nombre: 'Consulta de Medicina Interna',
    descripcion: 'Consulta externa de medicina interna con clínicas editables, numeración independiente, laboratorios, imágenes y seguimiento.',
  },
  {
    id: 'CONSULTAS_NEUROLOGIA',
    nombre: 'Consulta de Neurología',
    descripcion: 'Agenda ambulatoria neurológica: cefaleas, epilepsia, ACV, neuroimagen, EEG y recetas neurológicas.',
  },
  {
    id: 'HOSP_NEUROLOGIA',
    nombre: 'Neurología (Hospitalización)',
    descripcion: 'Sala neurológica con Glasgow, focalidad/NIHSS, neuroimagen/EEG, tipificación y recetas neurológicas.',
  },
  {
    id: 'CONSULTAS_COSMIATRIA',
    nombre: 'Consulta de Medicina Estética',
    descripcion: 'Evaluación facial/cutánea, fototipo, protocolos estéticos, peelings, acné y registro fotográfico.',
  },
  {
    id: 'HOSP_COSMIATRIA',
    nombre: 'Medicina Estética (Clínica / Cabina)',
    descripcion: 'Seguimiento por sesiones de cabina, fototipo, zonas a tratar y controles fotográficos clínicos.',
  },
  {
    id: 'CONSULTAS_UNICO',
    nombre: 'Consulta Único (Personalizable)',
    descripcion: 'Consulta personal de 1 usuario titular con centros editables, nombres configurables, edición ilimitada y agenda de seguimiento.',
  },
  {
    id: 'PSIQUIATRIA',
    nombre: 'Psiquiatría',
    descripcion: 'Consulta psiquiátrica unipersonal: examen mental, psicofarmacología, seguimiento semanal y edición libre.',
  },
] as const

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

export default async function ControlResidenciaSuperAdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ q?: string; ok?: string; error?: string }>
}) {
  const ctx = await obtenerContextoResidencia()
  if (!ctx?.user) redirect('/login')
  if (ctx.user.mustChangePassword) redirect('/dashboard/perfil?force=true')
  if (ctx.user.role !== 'SUPERADMIN') redirect('/dashboard')

  const { id } = await params
  const { q, ok, error } = await searchParams
  const busqueda = (q ?? '').trim()

  const residency = await prisma.residency.findUnique({
    where: { id },
  })
  if (!residency) {
    redirect('/dashboard/plataforma?error=' + encodeURIComponent('Residencia no encontrada.'))
  }

  const [usuarios, pagos, modeloUsuarioActual, activasResidencias, usuariosBaseResidencia] =
    await Promise.all([
      prisma.user.findMany({
        where: {
          residencyId: residency.id,
          role: { not: 'SUPERADMIN' },
          ...(busqueda
            ? {
                OR: [
                  { fullName: { contains: busqueda, mode: 'insensitive' } },
                  { email: { contains: busqueda, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
        orderBy: [{ isActive: 'desc' }, { fullName: 'asc' }],
      }),
      prisma.subscriptionPayment.findMany({
        where: { residencyId: residency.id, isTestReset: false },
        include: {
          user: { select: { fullName: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
      prisma.user.findFirst({
        where: {
          isActive: true,
          residency: { isActive: true, slug: { startsWith: MODELO_DEMO_SLUG_PREFIX } },
          role: { not: 'SUPERADMIN' },
        },
        select: { email: true },
      }),
      prisma.residency.findMany({
        where: { isActive: true },
        select: { id: true, slug: true, surgicalStatsExtra: true },
      }),
      prisma.user.findMany({
        where: { residencyId: residency.id, role: { not: 'SUPERADMIN' } },
        select: { id: true, email: true },
      }),
    ])

  const ultimoPagoPorUsuario = new Map<string, { amountUsd: number; createdAt: Date; method: string }>()
  for (const p of pagos) {
    if (p.status === 'APROBADO' && p.userId && !ultimoPagoPorUsuario.has(p.userId)) {
      ultimoPagoPorUsuario.set(p.userId, {
        amountUsd: p.amountUsd,
        createdAt: p.createdAt,
        method: p.method,
      })
    }
  }

  const todosActivos = usuarios.filter((u) => u.isActive)
  let alDiaCount = 0
  let graciaCount = 0
  let suspendidosCount = 0

  todosActivos.forEach((u) => {
    const cancelUser = extraerCancelacionUsuario(u.lastPaymentNote)
    const est = evaluarPlanEstado({
      isActive: u.isActive,
      planStatus: u.planStatus,
      subscriptionEndsAt: u.subscriptionEndsAt,
      modoCobro: 'INDIVIDUAL',
      canceladaAlFinPeriodo: cancelUser.cancelAtPeriodEnd,
    })
    if (est.bloqueada) suspendidosCount++
    else if (est.enGracia) graciaCount++
    else alDiaCount++
  })

  const planModalidad = extraerPlanModalidad(residency)
  const esPlanUnico = planModalidad === 'UNICO'
  const esIndividual = residency.billingMode === 'INDIVIDUAL' && !esPlanUnico
  const activosTotalResidencia = await prisma.user.count({
    where: { residencyId: residency.id, isActive: true, role: { not: 'SUPERADMIN' } },
  })
  const configGrupal = extraerConfigPrecioGrupal(residency.surgicalStatsExtra)
  const tarifaGrupal = calcularTarifaGrupalResidencia(residency, activosTotalResidencia)

  const esModeloActual = esResidenciaModeloDemo(residency.slug, residency.surgicalStatsExtra)
  const metaModelo = extraerMetaModeloDemo(residency.surgicalStatsExtra)
  const onboardingResidencia = extraerOnboardingBillingResidencia(residency.surgicalStatsExtra)
  const onboardingUsuariosMap = await obtenerMapaOnboardingBillingUsuarios(
    usuarios.map((u) => u.id)
  )
  const modeloEmailActivo = modeloUsuarioActual?.email || MODELO_DEMO_EMAIL || null
  const userIdsSet = new Set(usuariosBaseResidencia.map((u) => u.id))
  const restorableIds = (metaModelo.demoOrigin?.suspendedUserIds ?? []).filter((uid) =>
    userIdsSet.has(uid)
  )
  const totalModeloActivas = activasResidencias.filter((r) =>
    esResidenciaModeloDemo(r.slug, r.surgicalStatsExtra)
  ).length
  const esProtegida =
    PROTECTED_RESIDENCY_SLUGS.has(residency.slug) ||
    usuariosBaseResidencia.some((u) => PROTECTED_SOURCE_EMAILS.has(u.email.trim().toLowerCase()))

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <header className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-6 py-3 flex items-center justify-between gap-4 sticky top-0 z-20">
        <div>
          <Link
            href="/dashboard/plataforma"
            className="text-xs font-semibold text-blue-600 hover:underline inline-block mb-0.5"
          >
            ← Volver a Plataforma Multi-Tenant
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
              {residency.name}
            </h1>
            <span
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                esPlanUnico
                  ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                  : esIndividual
                    ? 'bg-blue-50 text-blue-800 border-blue-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              {esPlanUnico
                ? '⭐ Plan Único (1 usuario)'
                : esIndividual
                  ? '👤 Cobro Individual por Usuario'
                  : '🏢 Cobro Grupal por Residencia'}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {residency.specialty} · <span className="font-mono">{residency.slug}</span> · Panel aislado exclusivamente para esta residencia
          </p>
        </div>

        <ThemeToggle />
      </header>

      <main className="max-w-7xl mx-auto p-4 md:p-8 space-y-6">
        {ok && (
          <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
            {ok}
          </div>
        )}
        {error && (
          <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm font-medium">
            ⚠️ {error}
          </div>
        )}

        {/* ESTADO EN MODELO DE PRESENTACIÓN VS RESIDENCIA NORMAL */}
        <div
          className={`rounded-xl border p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
            esModeloActual
              ? 'bg-sky-50/70 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800'
              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
          }`}
        >
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Ubicación en Plataforma
            </p>
            <h2 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              {esModeloActual
                ? '🎭 Pertenece al Modelo Único de Presentación'
                : '🏥 Residencia Normal Independiente'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              {esModeloActual
                ? `Solo aparece en el Modelo para compradores y adopta automáticamente la credencial ${modeloEmailActivo || 'del Modelo'}. Puedes convertirla en residencia normal cuando lo desees.`
                : esProtegida
                  ? 'Esta residencia contiene cuentas protegidas del sistema y permanece independiente.'
                  : `Funciona de forma independiente con sus propios usuarios. Si deseas, puedes pasarla al Modelo de Presentación para que quede solo en el Modelo y adopte la credencial ${modeloEmailActivo || 'del Modelo'}.`}
            </p>
          </div>

          {!esProtegida && (
            <div className="shrink-0">
              {esModeloActual ? (
                <SuperAdminModeloTransferButton
                  mode="TO_NORMAL"
                  residencyId={residency.id}
                  residencyName={residency.name}
                  residencySlug={residency.slug}
                  hasRestorableUsers={restorableIds.length > 0}
                  restorableUsersCount={restorableIds.length}
                  isLastModeloInterface={totalModeloActivas <= 1}
                />
              ) : (
                <SuperAdminModeloTransferButton
                  mode="TO_MODELO"
                  residencyId={residency.id}
                  residencyName={residency.name}
                  residencySlug={residency.slug}
                  modeloEmail={modeloEmailActivo}
                />
              )}
            </div>
          )}
        </div>

        {/* SELECTOR RÁPIDO DE MODALIDAD DE PLAN */}
        <div
          className={`rounded-xl border p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
            esPlanUnico
              ? 'bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-800'
              : esIndividual
                ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
          }`}
        >
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Modalidad actual de {residency.name}
            </p>
            <h2 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              {esPlanUnico
                ? '⭐ Plan Único ACTIVO (1 usuario titular con edición ilimitada)'
                : esIndividual
                  ? '👤 Cobro Individual ACTIVADO (Cada usuario paga su propia suscripción)'
                  : '🏢 Cobro Grupal ACTIVO (Solo paga el Administrador para toda la residencia)'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              {esPlanUnico
                ? 'Modo personal de un solo usuario. La página de suscripción oculta cupos de equipo B2B y muestra la información de prueba gratis de 15 días.'
                : esIndividual
                  ? 'Todos los usuarios activos de esta residencia ven el botón "💳 Mi Suscripción" y pagan su tarifa asignada en esta tabla.'
                  : 'Los médicos/usuarios normales no ven botón de pago porque la residencia paga en grupo. Cambia la modalidad cuando lo necesites.'}
            </p>
          </div>

          <form
            key={`${residency.id}-quick-modalidad-${planModalidad}`}
            action={cambiarModalidadCobroResidencia}
            className="flex flex-wrap items-center gap-2 shrink-0"
          >
            <input type="hidden" name="residencyId" value={residency.id} />
            <input
              type="hidden"
              name="redirectTo"
              value={`/dashboard/plataforma/residencia/${residency.id}`}
            />
            <select
              name="planModalidad"
              defaultValue={planModalidad}
              className="px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
            >
              <option value="GRUPAL">Grupal (Equipo / Residencia)</option>
              <option value="INDIVIDUAL">Individual (Por Usuario)</option>
              <option value="UNICO">Único (1 usuario titular)</option>
            </select>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 cursor-pointer shadow-sm"
            >
              Aplicar modalidad
            </button>
          </form>
        </div>

        {/* CONTROL DE PERÍODO DE PRUEBA (15 DÍAS) Y COBRO AUTOMÁTICO */}
        {(() => {
          const enPruebaRes = residency.planStatus === 'TRIAL'
          const autoCobro = extraerAutoBillAfterTrial(residency.surgicalStatsExtra)
          const diasRestPrueba = residency.subscriptionEndsAt
            ? Math.ceil((residency.subscriptionEndsAt.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
            : null
          return (
            <div className="rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-sky-800 dark:text-sky-300">
                  Prueba gratis (15 días) y cobro automático
                </p>
                <h2 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                  {enPruebaRes
                    ? diasRestPrueba !== null && diasRestPrueba > 0
                      ? `En período de prueba · ${diasRestPrueba} día(s) restante(s)`
                      : 'Período de prueba finalizado o sin fecha límite'
                    : 'Plan fuera de período de prueba'}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  {residency.subscriptionEndsAt
                    ? `Vigencia actual hasta: ${fmtFecha(residency.subscriptionEndsAt)}. `
                    : 'Sin fecha de vencimiento configurada. '}
                  {autoCobro
                    ? 'Al terminar la prueba comenzará el cobro automático (5 días de gracia y luego solo lectura).'
                    : 'Puedes activar el cobro automático tras la prueba, sumar más días de prueba o empezar a cobrar hoy.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <form action={toggleOnboardingBillingResidencia} className="inline-flex">
                  <input type="hidden" name="residencyId" value={residency.id} />
                  <input
                    type="hidden"
                    name="enabled"
                    value={onboardingResidencia.required && !onboardingResidencia.completed ? 'false' : 'true'}
                  />
                  <input
                    type="hidden"
                    name="redirectTo"
                    value={`/dashboard/plataforma/residencia/${residency.id}`}
                  />
                  <button
                    type="submit"
                    className={`px-3 py-2 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap ${
                      onboardingResidencia.required && !onboardingResidencia.completed
                        ? 'border-indigo-400 bg-indigo-100 hover:bg-indigo-200 text-indigo-900'
                        : 'border-indigo-300 bg-white hover:bg-indigo-50 text-indigo-800'
                    }`}
                  >
                    {onboardingResidencia.required && !onboardingResidencia.completed
                      ? '✕ Quitar $1 + Plan al entrar'
                      : 'Exigir $1 + Plan al entrar'}
                  </button>
                </form>
                <form action={extenderPruebaResidencia} className="inline-flex items-center gap-1.5">
                  <input type="hidden" name="residencyId" value={residency.id} />
                  <input
                    type="hidden"
                    name="redirectTo"
                    value={`/dashboard/plataforma/residencia/${residency.id}`}
                  />
                  <input
                    name="dias"
                    type="number"
                    min={1}
                    max={365}
                    defaultValue={15}
                    className="w-16 px-2.5 py-2 rounded-lg border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-900 text-xs font-bold tabular-nums"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    + Agregar días de prueba
                  </button>
                </form>

                {!enPruebaRes && (
                  <form action={iniciarCobroResidencia}>
                    <input type="hidden" name="residencyId" value={residency.id} />
                    <input type="hidden" name="modo" value="iniciar_prueba_15" />
                    <input
                      type="hidden"
                      name="redirectTo"
                      value={`/dashboard/plataforma/residencia/${residency.id}`}
                    />
                    <button
                      type="submit"
                      className="px-3 py-2 rounded-lg border border-sky-300 bg-white hover:bg-sky-100 text-sky-900 text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      Iniciar prueba 15d
                    </button>
                  </form>
                )}

                {enPruebaRes && !autoCobro && (
                  <form action={iniciarCobroResidencia}>
                    <input type="hidden" name="residencyId" value={residency.id} />
                    <input type="hidden" name="modo" value="auto_tras_prueba" />
                    <input
                      type="hidden"
                      name="redirectTo"
                      value={`/dashboard/plataforma/residencia/${residency.id}`}
                    />
                    <button
                      type="submit"
                      className="px-3 py-2 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      Cobro automático al finalizar
                    </button>
                  </form>
                )}

                <form action={iniciarCobroResidencia}>
                  <input type="hidden" name="residencyId" value={residency.id} />
                  <input type="hidden" name="modo" value="iniciar_ahora" />
                  <input
                    type="hidden"
                    name="redirectTo"
                    value={`/dashboard/plataforma/residencia/${residency.id}`}
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Empezar a cobrar ahora
                  </button>
                </form>
              </div>
            </div>
          )
        })()}

        {/* CONFIGURACIÓN DE INTERFAZ Y TARIFAS BASE DE ESTA RESIDENCIA */}
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5 space-y-4">
          <div className="border-b border-slate-200 dark:border-slate-700 pb-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Interfaz Clínica y Tarifas Base de {residency.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Interfaces clínicas disponibles actualmente en NEXO: {INTERFACES_DISPONIBLES.length} módulos completos. Selecciona cuál usa esta residencia.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2 mt-3">
              {INTERFACES_DISPONIBLES.map((iface) => {
                const activa = valorSelectorInterfaz(residency) === iface.id
                return (
                  <div
                    key={iface.id}
                    className={`rounded-lg border px-3 py-2 text-xs ${
                      activa
                        ? 'bg-teal-50 dark:bg-teal-950/30 border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200'
                        : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <p className="font-bold">
                      {activa ? '✓ ' : ''}
                      {iface.nombre}
                    </p>
                    <p className="text-[11px] opacity-85 mt-0.5">{iface.descripcion}</p>
                  </div>
                )
              })}
            </div>
          </div>

          <form
            action={actualizarResidencia}
            className="grid grid-cols-2 md:grid-cols-6 gap-3 items-end"
          >
            <input type="hidden" name="residencyId" value={residency.id} />
            <input
              type="hidden"
              name="redirectTo"
              value={`/dashboard/plataforma/residencia/${residency.id}`}
            />

            <div className="col-span-2 md:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Nombre de la residencia / interfaz
              </label>
              <input
                name="name"
                type="text"
                minLength={2}
                maxLength={100}
                defaultValue={residency.name}
                placeholder="Ej. Medicina Estética"
                className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold"
              />
            </div>

            <div className="col-span-2 md:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Especialidad
              </label>
              <input
                name="specialty"
                type="text"
                minLength={2}
                maxLength={80}
                defaultValue={residency.specialty}
                placeholder="Ej. Medicina Estética"
                className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Modalidad del plan
              </label>
              <select
                name="planModalidad"
                defaultValue={planModalidad}
                className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
              >
                <option value="GRUPAL">Grupal (Residencia)</option>
                <option value="INDIVIDUAL">Individual (Por Usuario)</option>
                <option value="UNICO">Único (1 usuario titular)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Interfaz asignada
              </label>
              <select
                name="interfaceMode"
                defaultValue={valorSelectorInterfaz(residency)}
                className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                <option value="HOSPITALIZACION">Hospitalización / Nefrología</option>
                <option value="HOSP_NEUROLOGIA">Neurología (Hospitalización)</option>
                <option value="HOSP_COSMIATRIA">Medicina Estética (Clínica / Cabina)</option>
                <option value="MEDICINA_INTERNA">Medicina Interna</option>
                <option value="CIRUGIA">Cirugía</option>
                <option value="ORTOPEDIA">Ortopedia y Traumatología</option>
                <option value="EMERGENCIA">Emergencia</option>
                <option value="HEMATOLOGIA">Hematología</option>
                <option value="HEMODIALISIS">Unidad de Hemodiálisis Ambulatoria</option>
                <option value="CARDIOLOGIA">Cardiología</option>
                <option value="CONSULTAS">Consulta de Nefrología</option>
                <option value="CONSULTAS_MEDICINA_INTERNA">Consulta de Medicina Interna</option>
                <option value="CONSULTAS_NEUROLOGIA">Consulta de Neurología</option>
                <option value="CONSULTAS_COSMIATRIA">Consulta de Medicina Estética</option>
                <option value="CONSULTAS_UNICO">Consulta Único (Personalizable)</option>
                <option value="PSIQUIATRIA">Psiquiatría</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Estado residencia
              </label>
              <select
                name="planStatus"
                defaultValue={residency.planStatus}
                className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                <option value="ACTIVE">Activa</option>
                <option value="TRIAL">Prueba</option>
                <option value="PAST_DUE">Gracia</option>
                <option value="SUSPENDED">Suspendida</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                USD Grupal / mes
              </label>
              <input
                name="monthlyPriceUsd"
                type="number"
                min={0}
                defaultValue={residency.monthlyPriceUsd}
                className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Tarifa base Individual ($/u)
              </label>
              <input
                name="individualPriceUsd"
                type="number"
                min={0}
                defaultValue={residency.individualPriceUsd}
                className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
              />
            </div>

            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Máx. users
                </label>
                <input
                  name="maxActiveUsers"
                  type="number"
                  min={1}
                  defaultValue={residency.maxActiveUsers}
                  className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                Guardar
              </button>
            </div>
          </form>

          {/* TARIFA GRUPAL DINÁMICA POR USUARIOS ACTIVOS */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                  Tarifa Grupal Dinámica por Cantidad de Usuarios Activos
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ejemplo: $50 base hasta 10 usuarios y +$5 por cada usuario adicional (11 usuarios = $55/mes). Si pones 0 en incluidos y $0 en base, cobra exclusivamente por cada usuario activo.
                </p>
              </div>
              <div className="px-3 py-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs font-bold text-teal-900 dark:text-teal-200 tabular-nums">
                Total actual ({activosTotalResidencia} activos): ${tarifaGrupal.totalUsd.toFixed(2)} USD/mes
              </div>
            </div>

            <form
              action={actualizarTarifaGrupalDinamica}
              className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 items-end"
            >
              <input type="hidden" name="residencyId" value={residency.id} />

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Modo de tarifa grupal
                </label>
                <select
                  name="groupPricingEnabled"
                  defaultValue={configGrupal.enabled ? 'true' : 'false'}
                  className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold"
                >
                  <option value="true">Dinámica (escala por usuarios)</option>
                  <option value="false">Fija (USD Grupal / mes)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Precio base ($ USD)
                </label>
                <input
                  name="basePriceUsd"
                  type="number"
                  step="0.01"
                  min={0}
                  defaultValue={configGrupal.basePriceUsd ?? residency.monthlyPriceUsd}
                  className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Usuarios incluidos en base
                </label>
                <input
                  name="includedUsers"
                  type="number"
                  min={0}
                  defaultValue={configGrupal.enabled ? configGrupal.includedUsers : 10}
                  className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  $ USD por usuario adicional
                </label>
                <input
                  name="pricePerUserUsd"
                  type="number"
                  step="0.01"
                  min={0}
                  defaultValue={configGrupal.enabled ? configGrupal.pricePerUserUsd : 5}
                  className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                />
              </div>

              <div>
                <button
                  type="submit"
                  className="w-full px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                >
                  Guardar Tarifa Dinámica
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* MÉTRICAS DE USUARIOS DE ESTA RESIDENCIA */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Usuarios en esta residencia</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {todosActivos.length} / {residency.maxActiveUsers}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Suscripción individual al día</p>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
              {alDiaCount}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">En período de gracia</p>
            <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
              {graciaCount}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Suspendidos / vencidos</p>
            <p className="text-2xl font-bold text-red-600 dark:text-red-400 mt-1 tabular-nums">
              {suspendidosCount}
            </p>
          </div>
        </div>

        {/* GUÍA CLARA DEL COBRO AUTOMÁTICO VS BOTONES MANUALES */}
        <div className="bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-xs text-slate-700 dark:text-slate-300 space-y-1">
          <p className="font-bold text-slate-900 dark:text-white">
            ℹ️ ¿Cómo funciona el cobro automático vs los botones manuales?
          </p>
          <p>
            • <strong>Automático:</strong> Todo usuario con una fecha en <em>Vigencia</em> recibe automáticamente avisos 5 días antes de vencer, luego <strong>5 días automáticos de gracia</strong> al vencer y pasa automáticamente a <strong>Solo lectura</strong> en el día 6 hasta que pague por PayPal o Tarjeta.
          </p>
          <p>
            • <strong>Botón &quot;Iniciar cobro (5d)&quot;:</strong> Solo sirve para usuarios antiguos que dicen <em>&quot;Sin fecha límite&quot;</em> y a los que decides empezar a cobrar desde hoy (les fija la fecha de vencimiento hoy para activar su cuenta regresiva automática de 5 días de gracia).
          </p>
        </div>

        {/* ACCIONES CONTROLADAS PARA ESTA RESIDENCIA + BUSCADOR */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="w-full md:w-80">
            <SearchInput
              defaultValue={busqueda}
              placeholder="🔍 Buscar usuario en esta residencia..."
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form action={aplicarVigenciaATodosUsuarios}>
              <input type="hidden" name="residencyId" value={residency.id} />
              <input type="hidden" name="accion" value="extender_30_todos" />
              <button
                type="submit"
                className="px-3 py-2 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold cursor-pointer"
              >
                +30 días a todos los activos
              </button>
            </form>
            <form action={aplicarVigenciaATodosUsuarios}>
              <input type="hidden" name="residencyId" value={residency.id} />
              <input type="hidden" name="accion" value="iniciar_cobro_sin_fecha" />
              <button
                type="submit"
                className="px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold cursor-pointer"
              >
                Iniciar cobro hoy (5d gracia) a usuarios sin fecha
              </button>
            </form>
          </div>
        </div>

        {/* TABLA DE USUARIOS DE ESTA RESIDENCIA */}
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-x-auto">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Control y Tarifa Individual por Usuario ({usuarios.length})
            </h2>
          </div>

          <table className="w-full text-sm text-left">
            <thead className="bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs">
              <tr>
                <th className="px-4 py-3">Usuario</th>
                <th className="px-4 py-3">Rol / Cuenta</th>
                <th className="px-4 py-3">Precio Mensual (USD)</th>
                <th className="px-4 py-3">Suscripción Individual</th>
                <th className="px-4 py-3">Vigencia</th>
                <th className="px-4 py-3 text-right">Acciones SuperAdmin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {usuarios.map((u) => {
                const cancelUser = extraerCancelacionUsuario(u.lastPaymentNote)
                const notaLimpia = limpiarCancelacionEnNota(u.lastPaymentNote)
                const est = evaluarPlanEstado({
                  isActive: u.isActive,
                  planStatus: u.planStatus,
                  subscriptionEndsAt: u.subscriptionEndsAt,
                  modoCobro: 'INDIVIDUAL',
                  canceladaAlFinPeriodo: cancelUser.cancelAtPeriodEnd,
                })
                const tarifaUsuario = obtenerTarifaIndividualUsuario(residency, u)
                const tieneTarifaPersonalizada = u.individualPriceUsd !== null
                const ultimoPago = ultimoPagoPorUsuario.get(u.id) ?? null

                return (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900 dark:text-white">{u.fullName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{u.email}</p>
                      {ultimoPago && (
                        <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
                          Últ. pago: ${Number(ultimoPago.amountUsd).toFixed(2)} · {fmtFecha(ultimoPago.createdAt)}
                        </p>
                      )}
                      {notaLimpia && (
                        <p className="text-[11px] text-slate-400 mt-0.5">{notaLimpia}</p>
                      )}
                    </td>

                    <td className="px-4 py-3 text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {u.role}
                      </span>
                      <span
                        className={`block mt-0.5 text-[11px] font-bold ${
                          u.isActive ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {u.isActive ? 'Cuenta activa' : 'Desactivada'}
                      </span>
                    </td>

                    <td className="px-4 py-3 text-xs">
                      <form action={actualizarPrecioUsuario} className="flex items-center gap-1.5">
                        <input type="hidden" name="residencyId" value={residency.id} />
                        <input type="hidden" name="userId" value={u.id} />
                        <div className="flex items-center border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 overflow-hidden">
                          <span className="px-1.5 text-[11px] text-slate-500 font-bold">$</span>
                          <input
                            name="individualPriceUsd"
                            type="number"
                            min={0}
                            defaultValue={tarifaUsuario}
                            className="w-14 py-1 pr-1.5 text-xs font-bold text-slate-900 dark:text-white bg-transparent outline-none tabular-nums"
                            title="Precio individual mensual en USD para este usuario (0 = exonerado)"
                          />
                        </div>
                        <button
                          type="submit"
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Fijar $
                        </button>
                      </form>
                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className={`text-[10px] font-semibold ${
                            tieneTarifaPersonalizada
                              ? 'text-blue-700 dark:text-blue-300'
                              : 'text-slate-400'
                          }`}
                        >
                          {tarifaUsuario === 0
                            ? 'Exonerado ($0)'
                            : tieneTarifaPersonalizada
                              ? `Personalizado ($${tarifaUsuario}/mes)`
                              : `Base residencia ($${residency.individualPriceUsd}/mes)`}
                        </span>
                        {tieneTarifaPersonalizada && (
                          <form action={actualizarPrecioUsuario}>
                            <input type="hidden" name="residencyId" value={residency.id} />
                            <input type="hidden" name="userId" value={u.id} />
                            <input type="hidden" name="limpiar" value="true" />
                            <button
                              type="submit"
                              className="text-[10px] text-slate-500 hover:underline cursor-pointer"
                            >
                              Usar base
                            </button>
                          </form>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3 text-xs">
                      <span
                        className={`px-2 py-0.5 rounded font-bold whitespace-nowrap ${
                          est.bloqueada
                            ? 'bg-red-100 text-red-800'
                            : est.canceladaAlFinPeriodo
                              ? 'bg-rose-100 text-rose-800'
                              : est.enGracia
                                ? 'bg-amber-100 text-amber-800'
                                : est.estadoEfectivo === 'TRIAL'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {est.bloqueada
                          ? 'Solo lectura'
                          : est.canceladaAlFinPeriodo
                            ? u.subscriptionEndsAt
                              ? `Cancelada (hasta ${fmtFecha(u.subscriptionEndsAt)})`
                              : 'Cancelada'
                            : est.enGracia
                              ? `Gracia (${est.diasGraciaRestantes}d)`
                              : est.estadoEfectivo === 'TRIAL'
                                ? est.diasRestantes !== null
                                  ? `Prueba · ${est.diasRestantes}d`
                                  : 'Prueba'
                                : 'Activa'}
                      </span>
                    </td>

                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      {u.subscriptionEndsAt ? (
                        <>
                          <p className="font-semibold">{fmtFecha(u.subscriptionEndsAt)}</p>
                          {est.diasRestantes !== null && est.diasRestantes > 0 && (
                            <p className="text-[11px] text-slate-400">
                              {est.diasRestantes} día(s) restantes
                            </p>
                          )}
                        </>
                      ) : (
                        'Sin fecha límite'
                      )}
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <form action={actualizarSuscripcionUsuario}>
                          <input type="hidden" name="residencyId" value={residency.id} />
                          <input type="hidden" name="userId" value={u.id} />
                          <input type="hidden" name="accion" value="prueba_15" />
                          <button
                            type="submit"
                            className="px-2 py-1 rounded border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-900 text-xs font-bold cursor-pointer whitespace-nowrap"
                          >
                            15d prueba
                          </button>
                        </form>

                        <form action={actualizarSuscripcionUsuario}>
                          <input type="hidden" name="residencyId" value={residency.id} />
                          <input type="hidden" name="userId" value={u.id} />
                          <input type="hidden" name="accion" value="extender_30" />
                          <button
                            type="submit"
                            className="px-2 py-1 rounded border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold cursor-pointer"
                          >
                            +30d
                          </button>
                        </form>

                        <form action={actualizarSuscripcionUsuario}>
                          <input type="hidden" name="residencyId" value={residency.id} />
                          <input type="hidden" name="userId" value={u.id} />
                          <input type="hidden" name="accion" value="extender_7" />
                          <button
                            type="submit"
                            className="px-2 py-1 rounded border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-semibold cursor-pointer"
                          >
                            +7d
                          </button>
                        </form>

                        <form action={actualizarSuscripcionUsuario}>
                          <input type="hidden" name="residencyId" value={residency.id} />
                          <input type="hidden" name="userId" value={u.id} />
                          <input type="hidden" name="accion" value="iniciar_cobro" />
                          <button
                            type="submit"
                            title="Solo para usuarios 'Sin fecha límite': inicia hoy el aviso automático de 5 días de gracia"
                            className="px-2 py-1 rounded border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold cursor-pointer"
                          >
                            Iniciar cobro (5d)
                          </button>
                        </form>

                        <form action={actualizarSuscripcionUsuario}>
                          <input type="hidden" name="residencyId" value={residency.id} />
                          <input type="hidden" name="userId" value={u.id} />
                          <input type="hidden" name="accion" value="suspender" />
                          <button
                            type="submit"
                            className="px-2 py-1 rounded border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold cursor-pointer"
                          >
                            Suspender
                          </button>
                        </form>

                        <form action={actualizarSuscripcionUsuario}>
                          <input type="hidden" name="residencyId" value={residency.id} />
                          <input type="hidden" name="userId" value={u.id} />
                          <input type="hidden" name="accion" value="sin_vencimiento" />
                          <button
                            type="submit"
                            className="px-2 py-1 rounded border border-slate-300 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs cursor-pointer"
                          >
                            Sin límite
                          </button>
                        </form>

                        {u.isActive && (
                          <form action={togglePermisoImportadorFormAction}>
                            <input type="hidden" name="residencyId" value={residency.id} />
                            <input type="hidden" name="userId" value={u.id} />
                            <input
                              type="hidden"
                              name="redirectTo"
                              value={`/dashboard/plataforma/residencia/${residency.id}`}
                            />
                            <input
                              type="hidden"
                              name="enabled"
                              value={usuarioEnListaImportador(residency.surgicalStatsExtra, u.id) ? 'false' : 'true'}
                            />
                            <button
                              type="submit"
                              className={`px-2 py-1 rounded border text-xs font-bold cursor-pointer whitespace-nowrap ${
                                usuarioEnListaImportador(residency.surgicalStatsExtra, u.id)
                                  ? 'border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700'
                                  : 'border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-800'
                              }`}
                            >
                              {usuarioEnListaImportador(residency.surgicalStatsExtra, u.id)
                                ? '✕ Quitar Importar'
                                : '📥 Permitir Importar'}
                            </button>
                          </form>
                        )}

                        {u.role !== 'SUPERADMIN' && (() => {
                          const onbU = onboardingUsuariosMap.get(u.id)
                          const activoU = Boolean(onbU?.required && !onbU?.completed)
                          return (
                            <form action={toggleOnboardingBillingUsuario}>
                              <input type="hidden" name="residencyId" value={residency.id} />
                              <input type="hidden" name="userId" value={u.id} />
                              <input
                                type="hidden"
                                name="enabled"
                                value={activoU ? 'false' : 'true'}
                              />
                              <input
                                type="hidden"
                                name="redirectTo"
                                value={`/dashboard/plataforma/residencia/${residency.id}`}
                              />
                              <button
                                type="submit"
                                title="Al iniciar sesión exige elegir plan (1/3/6/12 meses) y registrar tarjeta/PayPal ($1 USD pago por registro + 15d gratis)"
                                className={`px-2 py-1 rounded border text-xs font-bold cursor-pointer whitespace-nowrap ${
                                  activoU
                                    ? 'border-indigo-400 bg-indigo-100 hover:bg-indigo-200 text-indigo-900'
                                    : 'border-indigo-200 bg-white hover:bg-indigo-50 text-indigo-800'
                                }`}
                              >
                                {activoU ? '✕ Quitar $1+Plan' : 'Exigir $1+Plan'}
                              </button>
                            </form>
                          )
                        })()}

                        <SuperAdminUserPasswordButton
                          userId={u.id}
                          fullName={u.fullName}
                          email={u.email}
                          role={String(u.role)}
                        />
                      </div>
                    </td>
                  </tr>
                )
              })}
              {usuarios.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                    No se encontraron usuarios en esta residencia.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* HISTORIAL DE PAGOS AISLADO DE ESTA RESIDENCIA */}
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-x-auto">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Historial de Pagos de {residency.name} ({pagos.length})
            </h2>
          </div>

          <table className="w-full text-sm text-left">
            <thead className="bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs">
              <tr>
                <th className="px-4 py-3">Fecha y Hora</th>
                <th className="px-4 py-3">Alcance / Pagador</th>
                <th className="px-4 py-3">Período</th>
                <th className="px-4 py-3">Monto</th>
                <th className="px-4 py-3">Método</th>
                <th className="px-4 py-3">Referencia</th>
                <th className="px-4 py-3">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {pagos.map((p) => {
                const nombrePagadorGrupal =
                  usuarios.find((u) => u.email.toLowerCase() === p.requestedBy.toLowerCase())
                    ?.fullName ?? p.requestedBy

                return (
                  <tr key={p.id}>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      {fmtFechaHora(p.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {p.billingScope === 'INDIVIDUAL' ? (
                        <div>
                          <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-bold text-[10px]">
                            Individual
                          </span>
                          <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                            {p.user?.fullName ?? p.requestedBy}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {p.requestedBy}
                          </p>
                        </div>
                      ) : (
                        <div>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[10px]">
                            Grupal (Residencia)
                          </span>
                          <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                            {nombrePagadorGrupal}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {p.requestedBy}
                          </p>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums">{p.periodMonths} mes(es)</td>
                    <td className="px-4 py-3 text-xs font-bold tabular-nums">
                      ${p.amountUsd.toFixed(2)} USD
                    </td>
                    <td className="px-4 py-3 text-xs capitalize">{p.method}</td>
                    <td className="px-4 py-3 text-xs font-mono">{p.reference ?? '—'}</td>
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
                    </td>
                  </tr>
                )
              })}
              {pagos.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-slate-500">
                    Aún no hay pagos registrados para esta residencia.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  )
}
