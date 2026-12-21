import { prisma } from '@/lib/prisma'
import { obtenerContextoResidencia } from '@/lib/tenant'
import { ROLES_CLINICOS } from '@/lib/permisos'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { BannerAlergias } from '@/components/BannerAlergias'
import { PrintButton } from '@/components/PrintButton'
import { FormularioConsultaClinica } from '@/components/FormularioConsultaClinica'
import { AntecedentesConsultasRetraibles } from '@/components/AntecedentesConsultasRetraibles'
import { DatosPacienteConsultaCard } from '@/components/DatosPacienteConsultaCard'
import { AlergiasConsultaCard } from '@/components/AlergiasConsultaCard'
import { CalculadoraTfgCard } from '@/components/CalculadoraTfgCard'
import {
  BotonesRetraerExpandirTodo,
  ConsultaRetraibleProvider,
} from '@/components/ConsultaRetraibleContext'
import {
  type AntecedentesConsultaState,
  type HistorialVisitaResumen,
  type MapaMetaSecciones,
  type SeccionAutorMeta,
  type SeccionConsultaKey,
  etiquetaRolClinico,
  parsearAntecedentesFamiliaPsiquiatria,
  parsearLabsEImagenesConsulta,
  puedeEditarNotasConsulta,
  tieneImagenesConsulta,
  tieneLaboratoriosConsulta,
  tieneNeurologiaConsulta,
  tieneNotasClinicasEscritas,
} from '@/lib/consultas-auth'
import { esResidenciaPsiquiatria } from '@/lib/psiquiatria-bootstrap'
import {
  extraerPsiquiatriaSedes,
  formatearExpedienteClinica,
  resolverSedePsiquiatriaDeTipo,
  usaSedesMultiplesEspecialidad,
} from '@/lib/psiquiatria-sedes'
import { SelectorSedePsiquiatria } from '@/components/SelectorSedePsiquiatria'
import { evaluarOnboardingBillingPendiente } from '@/lib/onboarding-billing'
import { ExpedienteRapidoHeader } from '@/components/ExpedienteRapidoHeader'
import { ResumenVisitaAnterior } from '@/components/ResumenVisitaAnterior'
import {
  esModoPersonalUnico,
  esPlantillaConsultaBase,
  resolverClaveTemaInterfaz,
  resolverEspecialidadClinica,
} from '@/lib/especialidad-clinica'
import { tieneRecetasConsulta } from '@/lib/consultas-auth'

const fmtFecha = (d: Date) =>
  d.toLocaleString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

function fmtFechaLocalInput(d: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santo_Domingo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00'
  const hour = get('hour') === '24' ? '00' : get('hour')
  return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`
}

function parseAuditJson(raw: unknown): Record<string, unknown> | null {
  if (!raw) return null
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>
  }
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null
    } catch {
      return null
    }
  }
  return null
}

const ETIQUETA_ESTADO_CONSULTA: Record<string, string> = {
  PROGRAMADA: 'Programada',
  EN_SALA: 'En sala de espera',
  EN_CONSULTA: 'En consulta',
  COMPLETADA: 'Firmada y cerrada',
  CANCELADA: 'Cancelada',
}

const fmtSoloFecha = (d: Date) =>
  d.toLocaleDateString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })

export default async function ConsultaDetallePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ desde?: string }>
}) {
  const ctx = await obtenerContextoResidencia()
  if (!ctx?.user) redirect('/login')
  if (ctx.user.mustChangePassword) redirect('/dashboard/perfil?force=true')
  const evalOnboarding = await evaluarOnboardingBillingPendiente({
    residency: ctx.residency,
    user: ctx.user,
    esSuperAdmin: ctx.esSuperAdmin,
    esModeloDemo: ctx.esModeloDemo,
  })
  if (evalOnboarding.pendiente) redirect('/dashboard/perfil?force=true')

  const { id } = await params
  const { desde } = await searchParams

  const consulta = await prisma.consultation.findUnique({
    where: { id },
    include: {
      residency: true,
      doctor: {
        select: { id: true, fullName: true, role: true },
      },
      patient: {
        include: {
          medicalHistory: true,
          allergies: { orderBy: { createdAt: 'desc' } },
          consultations: {
            include: {
              doctor: { select: { id: true, fullName: true, role: true } },
            },
            orderBy: { consultationDate: 'asc' },
          },
        },
      },
    },
  })

  if (!consulta) {
    return <div className="p-8 text-center text-slate-800">Consulta no encontrada.</div>
  }

  if (!ctx.esSuperAdmin) {
    if (!ctx.residency || consulta.residencyId !== ctx.residency.id) {
      redirect('/dashboard')
    }
  }

  const esPsiquiatria = esResidenciaPsiquiatria(consulta.residency)
  const especialidad = resolverEspecialidadClinica(consulta.residency)
  const esPersonalUnico = esModoPersonalUnico(consulta.residency)
  const esConsultaUnico = esPlantillaConsultaBase(especialidad)
  const esEstiloUnico = esPsiquiatria || esConsultaUnico
  const usaSedes = esPsiquiatria || usaSedesMultiplesEspecialidad(especialidad)
  const puedeEditarArchivado = esPersonalUnico || esEstiloUnico
  const ocultarAutoria = esPersonalUnico || esEstiloUnico
  const ocultarMedico = ocultarAutoria || especialidad === 'NEUROLOGIA' || especialidad === 'COSMIATRIA'

  const [logsConsulta, logUltimoAntecedente] = await Promise.all([
    prisma.auditLog.findMany({
      where: {
        entity: 'consultation',
        entityId: consulta.id,
      },
      orderBy: { serverTs: 'asc' },
      take: 250,
      select: {
        actorRole: true,
        newValue: true,
        serverTs: true,
        actor: {
          select: { fullName: true, email: true, role: true },
        },
      },
    }),
    prisma.auditLog.findFirst({
      where: {
        patientId: consulta.patientId,
        entity: 'medical_history',
      },
      orderBy: { serverTs: 'desc' },
      select: {
        actorRole: true,
        newValue: true,
        serverTs: true,
        actor: {
          select: { fullName: true, email: true, role: true },
        },
      },
    }),
  ])

  const parsedLabsImagenes = parsearLabsEImagenesConsulta(consulta.labOrders)

  // Construir el último modificador por cada acápite (nombre, rol, fecha/hora)
  const metaSecciones: MapaMetaSecciones = {}
  const seccionesValidas: SeccionConsultaKey[] = [
    'antropometria',
    'signos',
    'motivo',
    'enfermedad',
    'neurologia',
    'examen',
    'diagnostico',
    'receta',
    'recetas',
    'laboratorio',
    'imagenes',
    'notas',
  ]

  for (const log of logsConsulta) {
    const data = parseAuditJson(log.newValue)
    if (!data) continue
    const byName =
      (typeof data.authorName === 'string' && data.authorName) ||
      log.actor?.fullName ||
      log.actor?.email ||
      'Personal clínico'
    const byRole =
      (typeof data.authorRole === 'string' && data.authorRole) ||
      log.actorRole ||
      String(log.actor?.role ?? '')
    const atIso = log.serverTs.toISOString()

    const changed = Array.isArray(data.changedSections)
      ? data.changedSections.filter((s): s is SeccionConsultaKey =>
          typeof s === 'string' && seccionesValidas.includes(s as SeccionConsultaKey)
        )
      : []

    if (changed.length > 0) {
      for (const sec of changed) {
        metaSecciones[sec] = { byName, byRole, atIso }
      }
    } else {
      // Compatibilidad con registros anteriores que no guardaban changedSections
      if (data.weight !== undefined || data.heightCm !== undefined) {
        metaSecciones.antropometria = { byName, byRole, atIso }
      }
      if (
        data.bloodPressure !== undefined ||
        data.heartRate !== undefined ||
        data.temperature !== undefined ||
        data.oxygenSat !== undefined
      ) {
        metaSecciones.signos = { byName, byRole, atIso }
      }
      if (
        data.chiefComplaint !== undefined ||
        data.visitType !== undefined ||
        data.consultationType !== undefined
      ) {
        metaSecciones.motivo = { byName, byRole, atIso }
      }
      if (data.diagnosis !== undefined) {
        metaSecciones.diagnostico = { byName, byRole, atIso }
      }
      if (data.treatmentPlan !== undefined) {
        metaSecciones.receta = { byName, byRole, atIso }
      }
      if (data.labs !== undefined) {
        metaSecciones.laboratorio = { byName, byRole, atIso }
      }
      if (data.imaging !== undefined) {
        metaSecciones.imagenes = { byName, byRole, atIso }
      }
    }
  }

  // Fallback para secciones con datos que provienen de registros previos sin log detallado
  const fallbackMeta: SeccionAutorMeta | null =
    consulta.doctorName || consulta.updatedBy || consulta.createdBy
      ? {
          byName: consulta.doctorName || consulta.updatedBy || consulta.createdBy,
          byRole: consulta.doctor?.role ? String(consulta.doctor.role) : '',
          atIso: (consulta.updatedAt || consulta.createdAt).toISOString(),
        }
      : null

  if (fallbackMeta) {
    if (
      !metaSecciones.antropometria &&
      (consulta.weight !== null || consulta.heightCm !== null)
    ) {
      metaSecciones.antropometria = fallbackMeta
    }
    if (
      !metaSecciones.signos &&
      (consulta.bloodPressure ||
        consulta.heartRate !== null ||
        consulta.temperature !== null ||
        consulta.oxygenSat !== null)
    ) {
      metaSecciones.signos = fallbackMeta
    }
    if (!metaSecciones.motivo && consulta.chiefComplaint) metaSecciones.motivo = fallbackMeta
    if (!metaSecciones.enfermedad && consulta.historyIllness) metaSecciones.enfermedad = fallbackMeta
    if (!metaSecciones.neurologia && tieneNeurologiaConsulta(parsedLabsImagenes.neurologia)) {
      metaSecciones.neurologia = fallbackMeta
    }
    if (!metaSecciones.examen && consulta.physicalExam) metaSecciones.examen = fallbackMeta
    if (!metaSecciones.diagnostico && consulta.diagnosis) metaSecciones.diagnostico = fallbackMeta
    if (!metaSecciones.receta && consulta.treatmentPlan) metaSecciones.receta = fallbackMeta
    if (!metaSecciones.recetas && tieneRecetasConsulta(parsedLabsImagenes.recetas)) {
      metaSecciones.recetas = fallbackMeta
    }
    if (!metaSecciones.laboratorio && tieneLaboratoriosConsulta(parsedLabsImagenes.labs)) {
      metaSecciones.laboratorio = fallbackMeta
    }
    if (!metaSecciones.imagenes && tieneImagenesConsulta(parsedLabsImagenes.imaging)) {
      metaSecciones.imagenes = fallbackMeta
    }
    if (!metaSecciones.notas && consulta.notes) metaSecciones.notas = fallbackMeta
  }

  const mh = consulta.patient.medicalHistory
  const mhLogData = parseAuditJson(logUltimoAntecedente?.newValue)
  const familyParsed = parsearAntecedentesFamiliaPsiquiatria(mh?.family)
  const antecedentesInicial: AntecedentesConsultaState = {
    pathological: mh?.pathological ?? '',
    surgical: mh?.surgical ?? '',
    medications: mh?.medications ?? '',
    family: familyParsed.family,
    psychiatricPast: familyParsed.psychiatricPast,
    psychiatricFamily: familyParsed.psychiatricFamily,
    transfusions: familyParsed.transfusions,
    traumatic: familyParsed.traumatic,
    others: familyParsed.others,
    habits: mh?.habits ?? '',
    authorName:
      (typeof mhLogData?.authorName === 'string' && mhLogData.authorName) ||
      logUltimoAntecedente?.actor?.fullName ||
      mh?.updatedBy ||
      null,
    authorRole:
      (typeof mhLogData?.authorRole === 'string' && mhLogData.authorRole) ||
      logUltimoAntecedente?.actorRole ||
      null,
    updatedAtIso:
      logUltimoAntecedente?.serverTs.toISOString() ??
      (mh ? mh.updatedAt.toISOString() : null),
  }

  const historialVisitas: HistorialVisitaResumen[] = consulta.patient.consultations
    .filter((v) => v.residencyId === consulta.residencyId)
    .map((v) => ({
      id: v.id,
      consultationDate: v.consultationDate.toISOString(),
      status: v.status,
      consultationType: v.consultationType ?? 'Consulta general',
      visitType: v.visitType,
      doctorId: v.doctorId,
      doctorName: v.doctorName,
      doctorRole: v.doctor?.role ? String(v.doctor.role) : null,
      chiefComplaint: v.chiefComplaint,
      bloodPressure: v.bloodPressure,
      heartRate: v.heartRate,
      temperature: v.temperature,
      oxygenSat: v.oxygenSat,
      weight: v.weight,
      weightUnit: v.weightUnit,
      heightCm: v.heightCm,
      historyIllness: v.historyIllness,
      physicalExam: v.physicalExam,
      diagnosis: v.diagnosis,
      treatmentPlan: v.treatmentPlan,
      labOrders: v.labOrders,
      notes: v.notes,
    }))

  const consultasDelPaciente = historialVisitas
    .filter((v) => v.id !== consulta.id)
    .sort((a, b) => new Date(b.consultationDate).getTime() - new Date(a.consultationDate).getTime())

  const consultaDesde =
    desde && desde !== consulta.id
      ? consultasDelPaciente.find((v) => v.id === desde) ?? null
      : null
  const consultaActivaReciente =
    !consultaDesde &&
    !puedeEditarArchivado &&
    (consulta.status === 'COMPLETADA' || consulta.status === 'CANCELADA')
      ? consultasDelPaciente.find(
          (v) => v.status === 'PROGRAMADA' || v.status === 'EN_SALA' || v.status === 'EN_CONSULTA'
        ) ?? null
      : null

  const retornoActualId = consultaDesde?.id ?? consultaActivaReciente?.id ?? null
  const retornoActualHref = retornoActualId ? `/dashboard/consultas/${retornoActualId}` : null
  const actualParaRetorno = retornoActualId ?? consulta.id
  const viendoIngresoAnterior = Boolean(consultaDesde)
  const esExpedienteAnterior =
    puedeEditarArchivado &&
    (viendoIngresoAnterior ||
      consulta.status === 'COMPLETADA' ||
      consulta.status === 'CANCELADA')

  const adminSoloGestion = Boolean(ctx.adminSoloGestion)
  const suscripcionBloqueada = !ctx.esSuperAdmin && (ctx.suscripcion?.bloqueada ?? false)
  const puedeEditar =
    ROLES_CLINICOS.includes(ctx.user.role) &&
    !suscripcionBloqueada &&
    !viendoIngresoAnterior &&
    !adminSoloGestion
  const tieneNotas = tieneNotasClinicasEscritas(consulta)
  const autorDeEstaConsulta = puedeEditarNotasConsulta(
    consulta,
    ctx.user,
    puedeEditarArchivado,
    adminSoloGestion
  )
  const esCerradaBloqueante =
    consulta.status === 'CANCELADA' ||
    (consulta.status === 'COMPLETADA' && !puedeEditarArchivado)
  const puedeEditarNotas = puedeEditar && autorDeEstaConsulta && !esCerradaBloqueante
  const bloqueadoPorAutoria =
    !puedeEditarArchivado &&
    !viendoIngresoAnterior &&
    puedeEditar &&
    !autorDeEstaConsulta &&
    (Boolean(consulta.doctorId) || tieneNotas)
  const autorNotas = consulta.doctorName || consulta.updatedBy || consulta.createdBy || null

  const sedePsiquiatria = usaSedes
    ? resolverSedePsiquiatriaDeTipo(consulta.consultationType)
    : 'sede1'
  const volverDashboardHref =
    usaSedes && sedePsiquiatria !== 'sede1'
      ? `/dashboard?sede=${encodeURIComponent(sedePsiquiatria)}`
      : '/dashboard'

  return (
    <div
      data-nexo-interface={
        esPsiquiatria ? 'PSIQUIATRIA' : resolverClaveTemaInterfaz(consulta.residency ?? ctx.residency)
      }
      data-nexo-modelo={ctx.esModeloDemo && ctx.residency?.slug ? ctx.residency.slug : undefined}
      className="min-h-screen bg-slate-50 dark:bg-slate-900"
    >
      {/* BARRA SUPERIOR FIJA CON NOMBRE DEL PACIENTE */}
      <div className="sticky top-0 z-40 bg-white/95 dark:bg-slate-800/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-700 print:hidden">
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {retornoActualHref ? (
              <Link
                href={retornoActualHref}
                className="text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded-lg transition-colors shrink-0 whitespace-nowrap shadow-xs"
              >
                ← Volver al expediente actual
              </Link>
            ) : (
              <Link
                href={volverDashboardHref}
                className={`text-xs font-bold px-2.5 py-1.5 rounded-lg transition-colors shrink-0 whitespace-nowrap border ${
                  especialidad === 'NEUROLOGIA'
                    ? 'text-indigo-700 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 border-indigo-200'
                    : especialidad === 'COSMIATRIA'
                      ? 'text-rose-700 hover:text-rose-900 bg-rose-50 hover:bg-rose-100 border-rose-200'
                      : 'text-teal-700 hover:text-teal-900 bg-teal-50 hover:bg-teal-100 border-teal-200'
                }`}
              >
                ← Pacientes
              </Link>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm md:text-base font-extrabold text-slate-900 dark:text-white truncate">
                  {consulta.patient.firstName} {consulta.patient.lastName}
                </p>
                {viendoIngresoAnterior && (
                  <span className="hidden sm:inline-block bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0">
                    Solo lectura
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                {especialidad === 'COSMIATRIA' ? (
                  <ExpedienteRapidoHeader
                    consultationId={consulta.id}
                    expedienteInicial={formatearExpedienteClinica(consulta.patient.expedienteNumber)}
                    puedeEditar={puedeEditar}
                  />
                ) : (
                  <>
                    Exp: <strong>{formatearExpedienteClinica(consulta.patient.expedienteNumber)}</strong>
                  </>
                )}
                {consulta.patient.age !== null ? ` · ${consulta.patient.age} años` : ''}
                {` · ${consulta.patient.sex}`}
                {consulta.patient.phone ? ` · Tel: ${consulta.patient.phone}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {consultasDelPaciente.length === 1 && (
              <Link
                href={`/dashboard/consultas/${consultasDelPaciente[0].id}?desde=${encodeURIComponent(actualParaRetorno)}`}
                className="bg-slate-800 hover:bg-slate-900 text-white px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap"
              >
                📂 Ingreso anterior ({fmtSoloFecha(new Date(consultasDelPaciente[0].consultationDate))})
              </Link>
            )}
            {consultasDelPaciente.length > 1 && (
              <details className="relative">
                <summary className="list-none cursor-pointer bg-slate-800 hover:bg-slate-900 text-white px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap">
                  📂 Ingreso anterior ({consultasDelPaciente.length}) ▾
                </summary>
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xl z-30 text-left space-y-2 max-h-96 overflow-y-auto">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 border-b border-slate-200 dark:border-slate-700 pb-1.5">
                    Ingresos / Consultas anteriores (Solo lectura)
                  </p>
                  <div className="space-y-1.5">
                    {consultasDelPaciente.map((v, idx) => (
                      <Link
                        key={v.id}
                        href={`/dashboard/consultas/${v.id}?desde=${encodeURIComponent(actualParaRetorno)}`}
                        className="block p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-400 hover:bg-blue-50/50 dark:hover:bg-slate-700/40 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                            {idx === 0 ? 'Más reciente · ' : ''}
                            {fmtFecha(new Date(v.consultationDate))}
                          </span>
                          <span className="text-[10px] font-bold text-blue-700 dark:text-blue-400 shrink-0">
                            Solo lectura →
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                          {v.diagnosis ||
                            v.chiefComplaint ||
                            (esPsiquiatria ? 'Evaluación psiquiátrica' : v.consultationType)}
                        </p>
                      </Link>
                    ))}
                  </div>
                </div>
              </details>
            )}
            {usaSedes && puedeEditar && !viendoIngresoAnterior && consulta.status !== 'CANCELADA' && (
              <SelectorSedePsiquiatria
                consultationId={consulta.id}
                sedeActual={sedePsiquiatria}
                sedesNombres={extraerPsiquiatriaSedes(consulta.residency.surgicalStatsExtra)}
                cantidadExpedientesPaciente={consulta.patient.consultations.length}
              />
            )}
            <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
              {puedeEditarArchivado && consulta.status === 'COMPLETADA'
                ? 'Archivado (editable)'
                : ETIQUETA_ESTADO_CONSULTA[consulta.status] ?? consulta.status}
            </span>
            <PrintButton bloqueado={suscripcionBloqueada} />
          </div>
        </div>
      </div>

      {/* CABECERA SOLO PARA IMPRESIÓN DE RESUMEN E INDICACIONES */}
      {suscripcionBloqueada ? (
        <div className="hidden print:block max-w-4xl mx-auto p-8 m-8 border-2 border-red-400 rounded-xl text-center">
          <h1 className="text-lg font-bold text-red-900">Impresión de consulta bloqueada</h1>
          <p className="text-sm text-red-800 mt-2">
            La suscripción está vencida o suspendida. Renueva el plan en Mi Suscripción para habilitar la impresión de resúmenes e indicaciones.
          </p>
        </div>
      ) : (
        <div className="hidden print:block max-w-4xl mx-auto p-6 border-b-2 border-slate-900 mb-4">
          <div className="flex justify-between items-start">
            <div>
              {esPsiquiatria ? (
                <>
                  <h1 className="text-xl font-black text-slate-900">
                    {consulta.doctorName || ctx.user.fullName}
                  </h1>
                  <p className="text-xs font-semibold text-slate-600">Psiquiatra</p>
                </>
              ) : esConsultaUnico ? (
                <>
                  <h1 className="text-xl font-black text-slate-900">{consulta.residency.name}</h1>
                  <p className="text-xs font-semibold text-slate-600">
                    {consulta.residency.specialty}
                  </p>
                </>
              ) : (
                <>
                  <h1 className="text-xl font-black text-slate-900">{consulta.residency.name}</h1>
                  <p className="text-xs text-slate-600">
                    {especialidad === 'NEUROLOGIA'
                      ? 'Neurología'
                      : especialidad === 'COSMIATRIA'
                        ? 'Medicina Estética'
                        : consulta.residency.specialty}
                  </p>
                </>
              )}
            </div>
            <div className="text-right text-xs text-slate-600 tabular-nums">
              <p>Fecha: {fmtFecha(consulta.consultationDate)}</p>
              <p>Exp: {formatearExpedienteClinica(consulta.patient.expedienteNumber)}</p>
            </div>
          </div>
          <p className="mt-3 text-sm font-bold text-slate-900">
            Paciente: {consulta.patient.firstName} {consulta.patient.lastName} ({consulta.patient.age ?? '—'} años · {consulta.patient.sex})
          </p>
          {!ocultarMedico && consulta.doctorName && (
            <p className="text-xs text-slate-700">
              Médico tratante: {consulta.doctorName}
              {consulta.doctor?.role ? ` (${etiquetaRolClinico(String(consulta.doctor.role))})` : ''}
            </p>
          )}
        </div>
      )}

      <div className={`max-w-6xl mx-auto p-4 md:p-8 space-y-6 ${suscripcionBloqueada ? 'print:hidden' : ''}`}>
        {adminSoloGestion && !suscripcionBloqueada && (
          <div className="bg-indigo-50 border border-indigo-200 text-indigo-950 px-4 py-3 rounded-xl flex flex-wrap items-center justify-between gap-2 print:hidden">
            <div className="text-xs sm:text-sm">
              <strong>Solo lectura · Cuenta de Administración:</strong>{' '}
              <span>
                En residencias con más de 2 usuarios, las cuentas Admin gestionan usuarios, auditorías y pagos grupales y no pueden modificar pacientes ni expedientes.
              </span>
            </div>
            <Link
              href="/dashboard/usuarios"
              className="shrink-0 bg-indigo-700 hover:bg-indigo-800 text-white px-3 py-1.5 rounded-lg text-xs font-bold"
            >
              Ir a Gestión →
            </Link>
          </div>
        )}
        {(viendoIngresoAnterior || (esCerradaBloqueante && retornoActualHref)) && (
          <div className="bg-amber-100 border border-amber-300 text-amber-900 px-4 py-3 rounded-xl flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="flex items-center gap-2 text-xs sm:text-sm">
              <span className="text-lg">🔒</span>
              <div>
                <strong>Ingreso anterior · Modo solo lectura:</strong>{' '}
                <span>
                  Consulta del {fmtFecha(consulta.consultationDate)}
                  {!esPsiquiatria && consulta.consultationType ? ` (${consulta.consultationType})` : ''}. No se permiten modificaciones en este registro.
                </span>
              </div>
            </div>
            {retornoActualHref && (
              <Link
                href={retornoActualHref}
                className="shrink-0 bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-lg text-xs font-bold shadow-sm transition-colors"
              >
                ← Volver al expediente actual
              </Link>
            )}
          </div>
        )}

        {suscripcionBloqueada && (
          <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-900 dark:text-red-200 px-4 py-3 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs print:hidden">
            <p>
              <strong>Suscripción suspendida:</strong> Puedes consultar este expediente en pantalla por continuidad clínica, pero la edición y la impresión están bloqueadas hasta regularizar el pago.
            </p>
            <Link
              href="/dashboard/suscripcion"
              className="shrink-0 bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg font-bold"
            >
              Renovar suscripción →
            </Link>
          </div>
        )}

        <div className="print:hidden">
          <BannerAlergias alergias={consulta.patient.allergies} />
        </div>

        <ConsultaRetraibleProvider>
          {esEstiloUnico && (
            <BotonesRetraerExpandirTodo esExpedienteAnterior={false} />
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* COLUMNA IZQUIERDA: DATOS, ALERGIAS Y ANTECEDENTES */}
            <div className="lg:col-span-1 space-y-5 print:hidden">
              <DatosPacienteConsultaCard
                consultationId={consulta.id}
                puedeEditar={puedeEditar}
                puedeEditarFechaRegistro={puedeEditarNotas}
                ocultarAutoria={ocultarAutoria}
                retraible={esEstiloUnico}
                abiertoPorDefecto={true}
                esNeurologia={especialidad === 'NEUROLOGIA'}
                esCosmiatria={especialidad === 'COSMIATRIA'}
                esConsultaUnico={esConsultaUnico}
                neurologiaMeta={
                  especialidad === 'NEUROLOGIA'
                    ? {
                        numeroAutorizacion: parsedLabsImagenes.neurologia.numeroAutorizacion,
                        dominancia: parsedLabsImagenes.neurologia.dominancia,
                        ocupacion: parsedLabsImagenes.neurologia.ocupacion,
                        nacionalidad: parsedLabsImagenes.neurologia.nacionalidad,
                      }
                    : undefined
                }
                paciente={{
                  firstName: consulta.patient.firstName,
                  lastName: consulta.patient.lastName,
                  expedienteNumber: consulta.patient.expedienteNumber,
                  age: consulta.patient.age,
                  sex: consulta.patient.sex,
                  phone: consulta.patient.phone,
                  cedula: consulta.patient.cedula,
                  bloodType: consulta.patient.bloodType,
                }}
                registro={{
                  consultationDateLabel: fmtFecha(consulta.consultationDate),
                  consultationDateLocal: fmtFechaLocalInput(consulta.consultationDate),
                  doctorName: consulta.doctorName,
                  doctorRole: consulta.doctor?.role ? String(consulta.doctor.role) : null,
                  estadoLabel:
                    puedeEditarArchivado && consulta.status === 'COMPLETADA'
                      ? 'Archivado (editable)'
                      : ETIQUETA_ESTADO_CONSULTA[consulta.status] ?? consulta.status,
                }}
              />

              {puedeEditar && (
                <AlergiasConsultaCard
                  consultationId={consulta.id}
                  retraible={esEstiloUnico}
                  abiertoPorDefecto={true}
                />
              )}

              {especialidad === 'NEFROLOGIA' && (
                <CalculadoraTfgCard
                  labsInicial={parsedLabsImagenes.labs}
                  edadInicial={consulta.patient.age}
                  sexoInicial={consulta.patient.sex}
                  retraible={esEstiloUnico}
                  abiertoPorDefecto={true}
                />
              )}

              <AntecedentesConsultasRetraibles
                consultationId={consulta.id}
                inicial={antecedentesInicial}
                puedeEditar={puedeEditar}
                ocultarAutoria={ocultarAutoria}
                abiertoPorDefecto={esExpedienteAnterior || viendoIngresoAnterior}
                esPsiquiatria={esPsiquiatria}
                esConsultaUnico={esConsultaUnico}
                esNeurologia={especialidad === 'NEUROLOGIA'}
              />
            </div>

            {/* COLUMNA DERECHA: FORMULARIO CLÍNICO PRINCIPAL */}
            <div className="lg:col-span-2 space-y-5">
              {!viendoIngresoAnterior && consultasDelPaciente.length > 0 && (
                <ResumenVisitaAnterior
                  visitasAnteriores={consultasDelPaciente}
                  actualParaRetorno={actualParaRetorno}
                  especialidad={especialidad}
                  ocultarAutoria={ocultarMedico}
                />
              )}

              <FormularioConsultaClinica
                puedeEditar={puedeEditarNotas}
                puedeCambiarTipo={
                  !esEstiloUnico && puedeEditar && consulta.status !== 'CANCELADA' && !viendoIngresoAnterior
                }
                puedeCrearNuevaAtencion={puedeEditar && !viendoIngresoAnterior}
                autorNotas={autorNotas}
                bloqueadoPorAutoria={bloqueadoPorAutoria}
                historialVisitas={historialVisitas}
                actualParaRetorno={actualParaRetorno}
                metaSeccionesInicial={ocultarAutoria ? {} : metaSecciones}
                usuarioActual={{
                  fullName: ctx.user.fullName,
                  role: String(ctx.user.role),
                }}
                esPsiquiatria={esPsiquiatria}
                esPersonalUnico={esPersonalUnico}
                especialidad={especialidad}
                retraerTodoPorDefecto={false}
                paciente={{
                  age: consulta.patient.age,
                  sex: consulta.patient.sex,
                  fullName: `${consulta.patient.firstName} ${consulta.patient.lastName}`.trim(),
                  cedula: consulta.patient.cedula,
                  fechaLabel: fmtSoloFecha(consulta.consultationDate),
                }}
                cabeceraReceta={{
                  institucion: consulta.residency.name,
                  especialidad:
                    especialidad === 'NEUROLOGIA'
                      ? 'Neurología'
                      : especialidad === 'COSMIATRIA'
                        ? 'Medicina Estética'
                        : consulta.residency.specialty,
                  medico: consulta.doctorName || ctx.user.fullName,
                  paciente: `${consulta.patient.firstName} ${consulta.patient.lastName}`,
                  expediente: formatearExpedienteClinica(consulta.patient.expedienteNumber),
                  fecha: fmtFecha(consulta.consultationDate),
                }}
                consulta={{
                id: consulta.id,
                status: consulta.status,
                consultationType: consulta.consultationType ?? 'Consulta general',
                visitType: consulta.visitType,
                chiefComplaint: consulta.chiefComplaint,
                bloodPressure: consulta.bloodPressure,
                heartRate: consulta.heartRate,
                temperature: consulta.temperature,
                oxygenSat: consulta.oxygenSat,
                weight: consulta.weight,
                weightUnit: consulta.weightUnit,
                heightCm: consulta.heightCm,
                historyIllness: consulta.historyIllness,
                physicalExam: consulta.physicalExam,
                diagnosis: consulta.diagnosis,
                treatmentPlan: consulta.treatmentPlan,
                labs: parsedLabsImagenes.labs,
                imaging: parsedLabsImagenes.imaging,
                recetas: parsedLabsImagenes.recetas,
                neurologia: parsedLabsImagenes.neurologia,
                historiaPsiquiatricaAnterior: parsedLabsImagenes.historiaPsiquiatricaAnterior,
                nextAppointment: consulta.nextAppointment
                  ? esEstiloUnico ||
                    especialidad === 'NEUROLOGIA' ||
                    especialidad === 'COSMIATRIA'
                    ? fmtFechaLocalInput(consulta.nextAppointment)
                    : fmtFechaLocalInput(consulta.nextAppointment).slice(0, 10)
                  : null,
                notes: consulta.notes,
              }}
            />
          </div>
          </div>
        </ConsultaRetraibleProvider>
      </div>
    </div>
  )
}
