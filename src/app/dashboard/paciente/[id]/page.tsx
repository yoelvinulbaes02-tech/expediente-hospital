import type { ReactNode } from 'react'
import { prisma } from '@/lib/prisma'
import { obtenerContextoResidencia } from '@/lib/tenant'
import { redirect } from 'next/navigation'
import { BannerAlergias } from '@/components/BannerAlergias'
import { ChecklistTareas } from '@/components/ChecklistTareas'
import Link from 'next/link'
import { agregarAlergia, marcarSinAlergias } from './actions'
import { guardarNota, editarNota } from './actions-notas'
import { guardarSignosVitales, modificarSignosVitales } from './actions-vitales'
import {
  actualizarEquipoIngresoEmergencia,
  cambiarAreaMedicinaInternaDesdeExpediente,
  cambiarUbicacion,
  modificarDatosPaciente,
  modificarDiagnosticos,
  modificarDptoBase,
  modificarMotivoConsulta,
  transferirAPropio,
  finalizarInterconsulta,
  transferirAInterconsulta,
} from './actions-clinicas'
import {
  DEPARTAMENTOS_BASE_COMUNES,
  extraerAreasMedicinaInterna,
  extraerMapaAreasPacientesMI,
  resolverAreaPacienteMI,
} from '@/lib/medicina-interna-constants'
import { GraficasSignos, type RegistroVital } from '@/components/GraficasSignos'
import { calcularPermisos } from '@/lib/permisos'
import { describirRegistro } from '@/lib/auditoria-texto'
import { renderTextoClinico } from '@/lib/texto-clinico'

// Componentes clínicos
import { NotasImportantes } from '@/components/NotasImportantes'
import { BloqueNefrologico } from '@/components/BloqueNefrologico'
import { BloqueNeurologico } from '@/components/BloqueNeurologico'
import { BloqueCosmiatria } from '@/components/BloqueCosmiatria'
import { BloqueCardiologico } from '@/components/BloqueCardiologico'
import { BloqueMedicinaInterna } from '@/components/BloqueMedicinaInterna'
import { BloqueCirugia } from '@/components/BloqueCirugia'
import { BloqueOrtopedia } from '@/components/BloqueOrtopedia'
import { BloqueHematologia } from '@/components/BloqueHematologia'
import { BloqueEmergencia } from '@/components/BloqueEmergencia'
import {
  resolverClaveTemaInterfaz,
  resolverEspecialidadClinica,
  valorSelectorInterfaz,
} from '@/lib/especialidad-clinica'
import {
  clasesZonaLayout,
  formatearCamaEtiqueta,
  resolverUiLayoutEfectivo,
  type UiLayoutItemId,
} from '@/lib/ui-layout-config'
import { obtenerUiLayoutPlataforma } from '@/lib/ui-layout-db'
import { SeccionAntecedentes } from '@/components/SeccionAntecedentes'
import { ReportesLaboratorio } from '@/components/ReportesLaboratorio'
import { ReportesEstudios } from '@/components/ReportesEstudios'
import { FormularioNotaEvolucion } from '@/components/FormularioNotaEvolucion'
import { ListaEvoluciones } from '@/components/ListaEvoluciones'
import { BotonImprimirSignos } from '@/components/BotonImprimirSignos'
import { TratamientoActual } from '@/components/TratamientoActual'
import { PlanDepartamentoBase, type PlanBaseEntryItem } from '@/components/PlanDepartamentoBase'
import { CirugiaTratamientoPlanBloque } from '@/components/CirugiaTratamientoPlanBloque'
import { ControlDrenajes, type EpisodeDrainItem } from '@/components/ControlDrenajes'

const ETIQUETA_ROL: Record<string, string> = {
  SUPERADMIN: 'Propietario Plataforma',
  ADMIN: 'Administrador',
  DOCTOR: 'Médico',
  RESIDENT: 'Residente',
  NURSE: 'Enfermería',
  LAB: 'Laboratorio',
  READONLY: 'Solo lectura',
}

const fechaCorta = (d: Date) =>
  d.toLocaleString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

const fechaHoraNota = (d: Date) =>
  new Date(d).toLocaleString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })

const fechaHoraCompleta = (d: Date) => {
  const f = new Date(d)
  return f.toLocaleString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const fechaSoloFecha = (d: Date) =>
  new Date(d).toLocaleDateString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })

const ETIQUETA_ALTA: Record<string, string> = {
  descargo: 'Descargo',
  egreso: 'Egreso',
  alta_peticion: 'Alta a petición',
  fallecido: 'Fallecido',
}

export default async function ExpedientePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string; vista?: string; desde?: string }>
}) {
  const ctx = await obtenerContextoResidencia()
  if (!ctx?.user) redirect('/login')
  if (ctx.user.mustChangePassword) redirect('/dashboard/perfil?force=true')

  const { id } = await params
  const { error, vista, desde } = await searchParams
  const userId = ctx.user.id
  const role = String(ctx.user.role)

  const episode = await prisma.episode.findUnique({
    where: { id },
    select: {
      id: true,
      patientId: true,
      residencyId: true,
      serviceType: true,
      consultingDepartment: true,
      consultingResident: true,
      hospitalAdmissionDate: true,
      status: true,
      updatedAt: true,
      responsibleId: true,
      admissionDate: true,
      admissionType: true,
      attendingDoctor: true,
      admittingDoctor: true,
      primaryDiagnosis: true,
      secondaryDiagnoses: true,
      chiefComplaint: true,
      initialWeight: true,
      initialWeightUnit: true,
      currentTreatment: true,
      treatmentUpdatedBy: true,
      treatmentUpdatedAt: true,
      dischargeType: true,
      baseDepartmentPlan: true,
      anthropometryWeight: true,
      anthropometryWeightUnit: true,
      anthropometryHeightCm: true,
      anthropometryUpdatedBy: true,
      anthropometryUpdatedAt: true,
      room: true,
      bed: true,
      patient: {
        include: {
          medicalHistory: true,
        },
      },
      allergies: true,
      responsible: { select: { fullName: true } },
      notes: { orderBy: { createdAt: 'desc' } },
      vitals: { orderBy: { createdAt: 'desc' }, take: 30 },
      tasks: { orderBy: { createdAt: 'desc' } },
      handoffs: { where: { status: 'PENDIENTE' }, take: 1 },
      importantAlerts: { orderBy: { createdAt: 'asc' } },
      gfrRecords: { orderBy: { createdAt: 'desc' } },
      labReports: {
        where: { isDeleted: false },
        orderBy: [{ sampleDate: 'desc' }, { createdAt: 'desc' }],
      },
      studyReports: {
        orderBy: [{ studyDate: 'desc' }, { createdAt: 'desc' }],
      },
      viralSerologies: { orderBy: { updatedAt: 'desc' }, take: 1 },
      vascularAccesses: { where: { isActive: true }, take: 1 },
      residency: {
        select: {
          name: true,
          specialty: true,
          slug: true,
          interfaceMode: true,
          surgicalStatsExtra: true,
        },
      },
    },
  })

  if (!episode) return <div className="p-8 text-center text-slate-800">Expediente no encontrado.</div>

  if (!ctx.esSuperAdmin) {
    if (!ctx.residency || !episode.residencyId || episode.residencyId !== ctx.residency.id) {
      redirect('/dashboard')
    }
  }

  const adminSoloGestion = Boolean(ctx.adminSoloGestion)
  const suscripcionBloqueada = !ctx.esSuperAdmin && (ctx.suscripcion?.bloqueada ?? false)
  const permisosBase = calcularPermisos(role, userId, episode, adminSoloGestion)
  const permisos = suscripcionBloqueada
    ? {
        ...permisosBase,
        puedeRegistrar: false,
        puedeEditar: false,
        puedeMarcarTareas: false,
        puedeDarAlta: false,
        puedeTomar: false,
        puedeReasignar: false,
        puedeEntregar: false,
      }
    : permisosBase
  const esSoloLectura = !permisos.activo || suscripcionBloqueada || adminSoloGestion
  const entregaPendiente = episode.handoffs[0]
  const esInterconsulta = episode.serviceType === 'interconsulta'
  const esModoMedicinaInterna = ctx.interfaceMode === 'MEDICINA_INTERNA'
  const esModoCirugia = ctx.interfaceMode === 'CIRUGIA'
  const esModoOrtopedia = ctx.interfaceMode === 'ORTOPEDIA'
  const esModoEmergencia = ctx.interfaceMode === 'EMERGENCIA'
  const esModoHematologia = ctx.interfaceMode === 'HEMATOLOGIA'
  const esModoCardiologia = ctx.interfaceMode === 'CARDIOLOGIA'
  const esModoQuirurgicoBase = esModoCirugia || esModoOrtopedia
  const ocultarPesoSignos =
    esModoMedicinaInterna ||
    esModoQuirurgicoBase ||
    esModoHematologia ||
    esModoEmergencia

  const [
    internalMedicineProfile,
    surgicalProfile,
    hematologyProfile,
    emergencyProfile,
    antibiotics,
    surgicalDevices,
    basePlanEntriesDb,
    episodeDrainsDb,
    ingresosAnteriores,
    episodioRetorno,
  ] = await Promise.all([
    esModoMedicinaInterna
      ? prisma.internalMedicineProfile
          .findUnique({ where: { episodeId: episode.id } })
          .catch(() => null)
      : Promise.resolve(null),
    esModoQuirurgicoBase
      ? prisma.surgicalProfile
          .findUnique({ where: { episodeId: episode.id } })
          .catch(() => null)
      : Promise.resolve(null),
    esModoHematologia
      ? prisma.hematologyProfile
          .findUnique({ where: { episodeId: episode.id } })
          .catch(() => null)
      : Promise.resolve(null),
    esModoEmergencia
      ? prisma.emergencyProfile
          .findUnique({ where: { episodeId: episode.id } })
          .catch(() => null)
      : Promise.resolve(null),
    esModoQuirurgicoBase
      ? prisma.episodeAntibiotic
          .findMany({
            where: { episodeId: episode.id },
            orderBy: [{ isActive: 'desc' }, { startedAt: 'desc' }],
          })
          .catch(() => [])
      : Promise.resolve([]),
    esModoQuirurgicoBase
      ? prisma.surgicalDevice
          .findMany({
            where: { episodeId: episode.id, isActive: true },
            orderBy: { createdAt: 'desc' },
          })
          .catch(() => [])
      : Promise.resolve([]),
    esInterconsulta || esModoQuirurgicoBase
      ? prisma.baseDepartmentPlanEntry
          .findMany({
            where: { episodeId: episode.id },
            orderBy: { createdAt: 'asc' },
          })
          .catch(() => [])
      : Promise.resolve([]),
    esModoCirugia
      ? prisma.episodeDrain
          .findMany({
            where: { episodeId: episode.id },
            include: { entries: { orderBy: { recordedAt: 'desc' } } },
            orderBy: [{ isActive: 'desc' }, { createdAt: 'asc' }],
          })
          .catch(() => [])
      : Promise.resolve([]),
    prisma.episode
      .findMany({
        where: {
          patientId: episode.patientId,
          ...(episode.residencyId ? { residencyId: episode.residencyId } : {}),
          id: { not: episode.id },
          status: 'closed',
        },
        orderBy: [{ admissionDate: 'desc' }, { updatedAt: 'desc' }],
        select: {
          id: true,
          admissionDate: true,
          updatedAt: true,
          serviceType: true,
          primaryDiagnosis: true,
          chiefComplaint: true,
          dischargeType: true,
          room: true,
          bed: true,
        },
        take: 30,
      })
      .catch(() => []),
    desde && desde !== episode.id
      ? prisma.episode
          .findFirst({
            where: {
              id: desde,
              patientId: episode.patientId,
              ...(episode.residencyId ? { residencyId: episode.residencyId } : {}),
            },
            select: {
              id: true,
              status: true,
              serviceType: true,
              admissionDate: true,
            },
          })
          .catch(() => null)
      : episode.status !== 'active'
        ? prisma.episode
            .findFirst({
              where: {
                patientId: episode.patientId,
                ...(episode.residencyId ? { residencyId: episode.residencyId } : {}),
                status: 'active',
              },
              orderBy: { admissionDate: 'desc' },
              select: {
                id: true,
                status: true,
                serviceType: true,
                admissionDate: true,
              },
            })
            .catch(() => null)
        : Promise.resolve(null),
  ])

  const retornoActualId =
    episode.status !== 'active' ? (episodioRetorno?.id ?? null) : null
  const buildEpisodeHref = (targetId: string, desdeId?: string | null) => {
    const qs = new URLSearchParams()
    if (vista) qs.set('vista', vista)
    if (desdeId) qs.set('desde', desdeId)
    const str = qs.toString()
    return str ? `/dashboard/paciente/${targetId}?${str}` : `/dashboard/paciente/${targetId}`
  }
  const retornoActualHref = retornoActualId ? buildEpisodeHref(retornoActualId) : null
  const actualParaRetorno = retornoActualId ?? (episode.status === 'active' ? episode.id : null)
  const hrefIngresoAnterior = (prevId: string) =>
    buildEpisodeHref(prevId, actualParaRetorno)

  let basePlanEntries: PlanBaseEntryItem[] = basePlanEntriesDb.map((e) => ({
    id: e.id,
    content: e.content,
    isActive: e.isActive,
    createdBy: e.createdBy,
    createdAt: e.createdAt,
    updatedBy: e.updatedBy,
    updatedAt: e.updatedAt,
  }))

  if (
    (esInterconsulta || esModoQuirurgicoBase) &&
    basePlanEntries.length === 0 &&
    episode.baseDepartmentPlan?.trim()
  ) {
    const legadoAudit = await prisma.auditLog
      .findFirst({
        where: {
          episodeId: episode.id,
          reason: { contains: 'plan del departamento base', mode: 'insensitive' },
        },
        orderBy: { serverTs: 'desc' },
        include: { actor: { select: { email: true } } },
      })
      .catch(() => null)

    basePlanEntries = [
      {
        id: 'legacy',
        content: episode.baseDepartmentPlan.trim(),
        isActive: true,
        createdBy: legadoAudit?.actor?.email ?? '',
        createdAt: legadoAudit?.serverTs ?? episode.admissionDate,
        esLegado: true,
      },
    ]
  }

  const extraResidenciaMI =
    esModoMedicinaInterna && episode.residencyId
      ? ctx.residency?.id === episode.residencyId
        ? ctx.residency.surgicalStatsExtra
        : (
            await prisma.residency
              .findUnique({
                where: { id: episode.residencyId },
                select: { surgicalStatsExtra: true },
              })
              .catch(() => null)
          )?.surgicalStatsExtra ?? null
      : null

  const areasMedicinaInterna = esModoMedicinaInterna
    ? extraerAreasMedicinaInterna(extraResidenciaMI)
    : []
  const areaActualMI =
    esModoMedicinaInterna && !esInterconsulta
      ? resolverAreaPacienteMI(
          episode.id,
          extraerMapaAreasPacientesMI(extraResidenciaMI),
          areasMedicinaInterna
        )
      : null

  const uiLayoutStore = await obtenerUiLayoutPlataforma()
  const { config: uiLayout } = resolverUiLayoutEfectivo(
    uiLayoutStore,
    valorSelectorInterfaz(episode.residency),
    episode.residency?.surgicalStatsExtra
  )
  const uiHiddenItems = new Set(uiLayout.hiddenItems)
  const uiHiddenSections = new Set(uiLayout.hiddenSections)
  const camaTexto = formatearCamaEtiqueta(episode.bed)

  const soloDiuresisInterconsulta =
    esInterconsulta &&
    !esModoMedicinaInterna &&
    !esModoQuirurgicoBase &&
    !esModoHematologia &&
    !esModoEmergencia &&
    !esModoCardiologia
  const volverHref =
    esModoEmergencia || vista === 'interconsulta' || (!vista && esInterconsulta)
      ? '/dashboard?vista=interconsulta#lista-pacientes'
      : esModoMedicinaInterna && areaActualMI
        ? `/dashboard?area=${encodeURIComponent(areaActualMI)}#lista-pacientes`
        : '/dashboard#lista-pacientes'

  // Cálculo de estancia
  const diffTiempo = new Date().getTime() - new Date(episode.admissionDate).getTime()
  const diasEstancia = Math.max(1, Math.floor(diffTiempo / (1000 * 60 * 60 * 24)) + 1)

  let diasHospital: number | null = null
  if (episode.hospitalAdmissionDate) {
    const diffHosp = new Date().getTime() - new Date(episode.hospitalAdmissionDate).getTime()
    diasHospital = Math.max(1, Math.floor(diffHosp / (1000 * 60 * 60 * 24)) + 1)
  }

  // Recolectar emails de firmas
  const emails = new Set<string>()
  episode.notes.forEach((n) => {
    emails.add(n.createdBy)
    if (n.updatedBy) emails.add(n.updatedBy)
  })
  episode.vitals.forEach((v) => {
    emails.add(v.recordedBy)
    if (v.updatedBy) emails.add(v.updatedBy)
  })
  episode.importantAlerts.forEach((a) => {
    emails.add(a.createdBy)
    if (a.resolvedBy) emails.add(a.resolvedBy)
  })
  episode.labReports.forEach((l) => {
    emails.add(l.createdBy)
    if (l.updatedBy) emails.add(l.updatedBy)
  })
  episode.studyReports.forEach((s) => emails.add(s.createdBy))
  episode.tasks.forEach((t) => {
    emails.add(t.createdBy)
    if (t.doneBy) emails.add(t.doneBy)
  })
  if (episode.patient.medicalHistory?.updatedBy) {
    emails.add(episode.patient.medicalHistory.updatedBy)
  }
  if (episode.patient.bloodTypeRecordedBy) {
    emails.add(episode.patient.bloodTypeRecordedBy)
  }
  if (episode.treatmentUpdatedBy) {
    emails.add(episode.treatmentUpdatedBy)
  }
  episode.vascularAccesses.forEach((va) => emails.add(va.createdBy))
  episode.viralSerologies.forEach((vs) => emails.add(vs.recordedBy))
  episode.gfrRecords.forEach((gfr) => emails.add(gfr.recordedBy))
  if (internalMedicineProfile?.updatedBy) {
    emails.add(internalMedicineProfile.updatedBy)
  }
  if (hematologyProfile?.updatedBy) {
    emails.add(hematologyProfile.updatedBy)
  }
  if (emergencyProfile?.updatedBy) {
    emails.add(emergencyProfile.updatedBy)
  }
  if (episode.anthropometryUpdatedBy) {
    emails.add(episode.anthropometryUpdatedBy)
  }
  if (surgicalProfile?.updatedBy) {
    emails.add(surgicalProfile.updatedBy)
  }
  if (surgicalProfile?.neurovascularUpdatedBy) {
    emails.add(surgicalProfile.neurovascularUpdatedBy)
  }
  antibiotics.forEach((a) => {
    emails.add(a.createdBy)
    if (a.stoppedBy) emails.add(a.stoppedBy)
  })
  surgicalDevices.forEach((d) => emails.add(d.createdBy))
  basePlanEntries.forEach((p) => {
    if (p.createdBy) emails.add(p.createdBy)
    if (p.updatedBy) emails.add(p.updatedBy)
  })
  episodeDrainsDb.forEach((dr) => {
    emails.add(dr.createdBy)
    if (dr.removedBy) emails.add(dr.removedBy)
    dr.entries.forEach((ent) => {
      emails.add(ent.recordedBy)
      if (ent.updatedBy) emails.add(ent.updatedBy)
    })
  })
  episode.allergies.forEach((al) => {
    if (al.createdBy) emails.add(al.createdBy)
  })

  const drenajesSerializados: EpisodeDrainItem[] = episodeDrainsDb.map((dr) => ({
    id: dr.id,
    name: dr.name,
    location: dr.location,
    isActive: dr.isActive,
    createdBy: dr.createdBy,
    createdAt: dr.createdAt.toISOString(),
    removedBy: dr.removedBy,
    removedAt: dr.removedAt ? dr.removedAt.toISOString() : null,
    entries: dr.entries.map((ent) => ({
      id: ent.id,
      volumeMl: ent.volumeMl,
      characteristic: ent.characteristic,
      recordedBy: ent.recordedBy,
      recordedAt: ent.recordedAt.toISOString(),
      updatedBy: ent.updatedBy,
      updatedAt: ent.updatedAt ? ent.updatedAt.toISOString() : null,
    })),
  }))
  const ahoraIso = new Date().toISOString()

  if (entregaPendiente) {
    emails.add(entregaPendiente.entregadoPor)
    emails.add(entregaPendiente.recibidoPor)
  }

  const auditLogsEspecialidad =
    esModoHematologia || esModoEmergencia || esModoCardiologia
      ? await prisma.auditLog
          .findMany({
            where: {
              episodeId: episode.id,
              entity: {
                in: esModoCardiologia
                  ? [
                      'gfr_record',
                      'cardiologia_pase',
                      'viral_serology',
                      'patient',
                      'episode',
                      'vital_sign',
                      'lab_report',
                      'study_report',
                      'note',
                      'medical_history',
                    ]
                  : [
                      'hematology_profile',
                      'emergency_profile',
                      'viral_serology',
                      'patient',
                      'episode',
                    ],
              },
            },
            orderBy: { serverTs: 'asc' },
            take: 150,
            include: {
              actor: { select: { fullName: true, email: true, role: true } },
            },
          })
          .catch(() => [])
      : []

  const usuarios = await prisma.user
    .findMany({
      where: {
        email: { in: Array.from(emails) },
        ...(episode.residencyId ? { residencyId: episode.residencyId } : {}),
      },
      select: { email: true, fullName: true, role: true },
    })
    .catch(() => [])
  const nombres: Record<string, string> = Object.fromEntries(usuarios.map((u) => [u.email, u.fullName]))
  const roles: Record<string, string> = Object.fromEntries(usuarios.map((u) => [u.email, u.role]))

  const CAMPOS_TRACK_AUDIT = [
    'vitalSignsFrequency',
    'bleedingWatch',
    'painWatch',
    'temperatureWatch',
    'hemodynamicWatch',
    'isolationType',
    'oxygenSupport',
    'pendingBloodProducts',
    'pendingStudies',
    'amc',
    'specialty',
    'triageLevel',
    'clinicalStatus',
    'relevantLabsStudies',
    'interestsPending',
    'dispositionPlan',
  ] as const

  const auditSecciones: Record<string, { byName: string; byRole: string; atIso: string }> = {}
  for (const log of auditLogsEspecialidad) {
    if (log.actor?.email) {
      if (!nombres[log.actor.email]) nombres[log.actor.email] = log.actor.fullName
      if (!roles[log.actor.email]) roles[log.actor.email] = String(log.actor.role)
    }
    if (
      (log.entity === 'hematology_profile' || log.entity === 'emergency_profile') &&
      log.newValue &&
      typeof log.newValue === 'object' &&
      !Array.isArray(log.newValue)
    ) {
      const nv = log.newValue as Record<string, unknown>
      const meta = {
        byName: log.actor.fullName || log.actor.email,
        byRole: String(log.actorRole || log.actor.role),
        atIso: log.serverTs.toISOString(),
      }
      for (const campo of CAMPOS_TRACK_AUDIT) {
        if (campo in nv) {
          auditSecciones[campo] = meta
        }
      }
    }
  }

  const historialCambios = [...auditLogsEspecialidad].reverse().map((log) => {
    const desc = describirRegistro(log)
    return {
      id: String(log.id),
      actorName: log.actor.fullName || log.actor.email,
      actorRole: String(log.actorRole || log.actor.role),
      atIso: log.serverTs.toISOString(),
      que: desc.que,
      detalle: desc.detalle,
    }
  })

  const esAnormal = (tipo: string, valor: number | null) => {
    if (!valor) return false
    if (tipo === 'temp') return valor < 36.0 || valor > 37.5
    if (tipo === 'fc') return valor < 60 || valor > 100
    if (tipo === 'sys') return valor < 90 || valor > 140
    if (tipo === 'dia') return valor < 60 || valor > 90
    if (tipo === 'spo2') return valor < 95
    return false
  }

  const num = (x: unknown): number | null => (x === null || x === undefined ? null : Number(x))
  const registrosGrafica: RegistroVital[] = episode.vitals.map((v) => ({
    fecha: v.createdAt.toISOString(),
    systolic: num(v.systolic),
    diastolic: num(v.diastolic),
    heartRate: num(v.heartRate),
    respiratoryRate: num(v.respiratoryRate),
    temperature: num(v.temperature),
    oxygenSat: num(v.oxygenSat),
    glucose: num(v.glucose),
    weight: num(v.weight),
    diuresis: num(v.diuresis),
    drainage: num(v.drainage),
  }))

  const entradaVital =
    'w-full px-2 py-2 md:py-1 border rounded text-base md:text-sm text-slate-900'

  const especialidadEpisodio = resolverEspecialidadClinica(episode.residency ?? ctx.residency)
  const esModoMedicinaEstetica = especialidadEpisodio === 'COSMIATRIA'
  const themeInterfaceKey = resolverClaveTemaInterfaz(episode.residency ?? ctx.residency)
  const themeModeloSlug =
    ctx.esModeloDemo && (episode.residency?.slug ?? ctx.residency?.slug)
      ? (episode.residency?.slug ?? ctx.residency?.slug)
      : undefined

  return (
    <div
      data-nexo-interface={themeInterfaceKey}
      data-nexo-modelo={themeModeloSlug}
      className="min-h-screen bg-slate-50"
    >
      {suscripcionBloqueada && (
        <div className="hidden print:block p-8 m-8 border-2 border-red-400 rounded-xl text-center">
          <h1 className="text-lg font-bold text-red-900">Impresión bloqueada por suscripción vencida</h1>
          <p className="text-sm text-red-800 mt-2">
            La consulta clínica en pantalla permanece habilitada para continuidad de urgencia, pero la impresión y exportación operativa requieren renovar el plan en Mi Suscripción.
          </p>
        </div>
      )}

      <div className={suscripcionBloqueada ? 'print:hidden' : undefined}>
      {/* BARRA FIJA SUPERIOR CON EL NOMBRE DEL PACIENTE AL HACER SCROLL */}
      <div className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs print:hidden">
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {retornoActualHref ? (
              <Link
                href={retornoActualHref}
                className="text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded-lg transition-colors shrink-0 shadow-xs"
              >
                ← Volver al expediente actual
              </Link>
            ) : (
              <Link
                href={volverHref}
                className="text-xs font-bold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1.5 rounded-lg transition-colors shrink-0"
              >
                ← {esModoEmergencia ? 'Volver' : esInterconsulta || vista === 'interconsulta' ? 'Interconsultas' : 'Volver'}
              </Link>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm md:text-base font-extrabold text-slate-900 truncate">
                  {episode.patient.firstName} {episode.patient.lastName}
                </p>
                {!permisos.activo && (
                  <span className="hidden sm:inline-block bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0">
                    Solo lectura
                  </span>
                )}
                {esInterconsulta && (
                  <span className="hidden sm:inline-block bg-purple-100 text-purple-900 border border-purple-200 text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0">
                    Interconsulta
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                Exp: <strong>{episode.patient.expedienteNumber}</strong> • {episode.patient.age} años • {episode.patient.sex}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {episode.status === 'active' && ingresosAnteriores.length > 0 && (
              <Link
                href={hrefIngresoAnterior(ingresosAnteriores[0].id)}
                className="hidden md:inline-flex items-center gap-1 bg-slate-800 hover:bg-slate-900 text-white px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors"
                title="Abrir ingreso anterior en solo lectura"
              >
                📂 Ingreso anterior{ingresosAnteriores.length > 1 ? ` (${ingresosAnteriores.length})` : ''}
              </Link>
            )}
            <span className="bg-blue-50 text-blue-900 border border-blue-200 px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums">
              {esInterconsulta
                ? `${episode.room} · Cama ${episode.bed}`
                : esModoEmergencia
                  ? `Área ${episode.room} · Cama ${episode.bed}`
                  : `Hab. ${episode.room} · Cama ${episode.bed}`}
            </span>
            <span className="hidden sm:inline-block bg-slate-100 text-slate-700 border border-slate-200 px-2 py-1 rounded-lg text-[11px] font-bold">
              Día {diasEstancia}
            </span>
          </div>
        </div>
      </div>

      <div className="p-4 md:p-8">
        <div className="max-w-6xl mx-auto">
        {error && (
          <div className="bg-red-100 border border-red-300 text-red-800 px-4 py-3 rounded-lg mb-4 print:hidden">
            ⚠️ {error}
          </div>
        )}

        {suscripcionBloqueada && (
          <div className="bg-red-50 border border-red-300 text-red-900 px-4 py-3 rounded-lg mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
            <div className="text-xs sm:text-sm">
              <strong>Suscripción suspendida · Solo lectura clínica de urgencia:</strong>{' '}
              <span>
                El expediente sigue visible para continuidad asistencial, pero la edición e impresión de reportes están bloqueadas hasta regularizar el pago.
              </span>
            </div>
            <Link
              href="/dashboard/suscripcion"
              className="shrink-0 bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold"
            >
              Renovar suscripción →
            </Link>
          </div>
        )}

        {adminSoloGestion && !suscripcionBloqueada && (
          <div className="bg-indigo-50 border border-indigo-200 text-indigo-950 px-4 py-3 rounded-lg mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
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

        {!permisos.activo && (
          <div className="bg-amber-100 border border-amber-300 text-amber-900 px-4 py-3 rounded-xl mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
              <span className="text-xl">🔒</span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <strong>
                    {retornoActualHref
                      ? 'Ingreso anterior · Modo solo lectura:'
                      : 'Expediente Cerrado (Solo lectura):'}
                  </strong>{' '}
                  <span>
                    {esInterconsulta
                      ? 'Esta interconsulta fue finalizada y cerrada.'
                      : 'Este ingreso fue dado de alta y no permite modificaciones.'}
                  </span>
                  {episode.dischargeType && (
                    <span className="bg-amber-200 text-amber-950 px-2 py-0.5 rounded text-xs font-bold uppercase">
                      {ETIQUETA_ALTA[episode.dischargeType] ?? episode.dischargeType}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-amber-800 mt-0.5 tabular-nums">
                  Ingreso: {fechaSoloFecha(episode.admissionDate)} · Egreso / cierre: {fechaSoloFecha(episode.updatedAt)}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {retornoActualHref && (
                <Link
                  href={retornoActualHref}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-lg text-xs font-bold shadow-sm transition-colors"
                >
                  ← Volver al expediente actual
                </Link>
              )}
              <Link href="/dashboard/archivo" className="text-xs sm:text-sm font-bold underline hover:text-amber-950 px-2 py-1">
                Ir al Archivo
              </Link>
            </div>
          </div>
        )}

        {/* CABECERA PRINCIPAL */}
        {(() => {
          const headerItemsMap: Record<UiLayoutItemId, ReactNode> = {
            btn_ingreso_anterior:
              ingresosAnteriores.length === 1 ? (
                <Link
                  key="btn_ingreso_anterior"
                  href={hrefIngresoAnterior(ingresosAnteriores[0].id)}
                  className="bg-slate-800 hover:bg-slate-900 text-white px-3.5 py-2 rounded-lg text-xs font-bold transition-colors shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  📂 Ingreso anterior ({fechaSoloFecha(ingresosAnteriores[0].admissionDate)})
                </Link>
              ) : ingresosAnteriores.length > 1 ? (
                <details key="btn_ingreso_anterior" className="relative">
                  <summary className="list-none cursor-pointer bg-slate-800 hover:bg-slate-900 text-white px-3.5 py-2 rounded-lg text-xs font-bold transition-colors shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap">
                    📂 Ingreso anterior ({ingresosAnteriores.length}) ▾
                  </summary>
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white p-3 rounded-xl border border-slate-200 shadow-2xl z-30 text-left space-y-2 max-h-96 overflow-y-auto">
                    <p className="text-xs font-bold text-slate-800 border-b border-slate-200 pb-1.5">
                      Ingresos anteriores (Solo lectura)
                    </p>
                    <div className="space-y-1.5">
                      {ingresosAnteriores.map((prev, idx) => (
                        <Link
                          key={prev.id}
                          href={hrefIngresoAnterior(prev.id)}
                          className="block p-2.5 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/60 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900 tabular-nums">
                              {idx === 0 ? 'Último ingreso anterior · ' : ''}
                              {fechaSoloFecha(prev.admissionDate)} → {fechaSoloFecha(prev.updatedAt)}
                            </span>
                            <span className="text-[10px] font-bold text-blue-700 shrink-0">
                              Solo lectura →
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-700 font-medium truncate mt-0.5">
                            {prev.primaryDiagnosis || prev.chiefComplaint || 'Sin diagnóstico registrado'}
                          </p>
                          <p className="text-[10px] text-slate-500 mt-0.5">
                            {prev.serviceType === 'interconsulta' ? 'Interconsulta' : 'Paciente Propio'}
                            {prev.room ? ` · Hab. ${prev.room}${prev.bed ? ` · ${formatearCamaEtiqueta(prev.bed)}` : ''}` : ''}
                            {prev.dischargeType ? ` · ${ETIQUETA_ALTA[prev.dischargeType] ?? prev.dischargeType}` : ''}
                          </p>
                        </Link>
                      ))}
                    </div>
                  </div>
                </details>
              ) : null,

            btn_turno:
              !esSoloLectura && !esModoEmergencia ? (
                <Link
                  key="btn_turno"
                  href={`/dashboard/paciente/${episode.id}/turno`}
                  className="bg-indigo-600 text-white px-3.5 py-2 rounded-lg text-xs font-bold hover:bg-indigo-700 transition-colors shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  📋 Entrega de Turno
                </Link>
              ) : null,

            btn_alta: !esSoloLectura
              ? esInterconsulta
                ? permisos.puedeDarAlta ? (
                    <details key="btn_alta" className="relative">
                      <summary className="list-none cursor-pointer bg-red-600 text-white px-3.5 py-2 rounded-lg text-xs font-bold hover:bg-red-700 transition-colors shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap">
                        🚪 Finalizar Interconsulta (Dar de Alta)
                      </summary>
                      <div className="absolute right-0 mt-2 w-80 bg-white p-4 rounded-xl border border-red-200 shadow-xl z-30 text-left">
                        <p className="text-xs font-bold text-red-900 mb-1">Cierre de Interconsulta:</p>
                        <p className="text-[11px] text-slate-500 mb-2">
                          Escriba la conclusión médica y recomendaciones finales para cerrar la interconsulta:
                        </p>
                        <form action={finalizarInterconsulta} className="space-y-2">
                          <input type="hidden" name="episodeId" value={episode.id} />
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                              Tipo de Cierre / Egreso *
                            </label>
                            <select
                              name="dischargeType"
                              required
                              defaultValue="descargo"
                              className="w-full px-2.5 py-1.5 border rounded-lg text-xs bg-white text-slate-900"
                            >
                              <option value="descargo">Descargo (Cierre de interconsulta)</option>
                              <option value="egreso">Egreso hospitalario</option>
                              <option value="alta_peticion">Alta a petición</option>
                              <option value="fallecido">Fallecido</option>
                            </select>
                          </div>
                          <textarea
                            name="conclusion"
                            required
                            rows={3}
                            placeholder="Ej. Paciente compensado. Se suspende seguimiento por el servicio..."
                            className="w-full px-2.5 py-1.5 border rounded-lg text-xs text-slate-900"
                          />
                          <button type="submit" className="w-full bg-red-600 text-white text-xs py-1.5 rounded font-bold hover:bg-red-700 cursor-pointer">
                            Confirmar y Finalizar Interconsulta
                          </button>
                        </form>
                      </div>
                    </details>
                  ) : null
                : permisos.puedeDarAlta ? (
                    <Link
                      key="btn_alta"
                      href={`/dashboard/paciente/${episode.id}/alta`}
                      className="bg-red-600 text-white px-3.5 py-2 rounded-lg text-xs font-bold hover:bg-red-700 transition-colors shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      🚪 Dar de Alta
                    </Link>
                  ) : null
              : null,

            btn_ingresar_sala:
              !esSoloLectura && esInterconsulta ? (
                <details key="btn_ingresar_sala" className="relative">
                  <summary className="list-none cursor-pointer bg-emerald-600 text-white px-3.5 py-2 rounded-lg text-xs font-bold hover:bg-emerald-700 transition-colors shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap">
                    🔄 Ingresar a Sala (Pasar a Propio)
                  </summary>
                  <div className="absolute right-0 mt-2 w-80 bg-white p-4 rounded-xl border border-emerald-300 shadow-xl z-30 text-left">
                    <p className="text-xs font-bold text-emerald-900 mb-1">Traslado a Paciente Propio:</p>
                    <p className="text-[11px] text-slate-500 mb-2">
                      Asigne la habitación de sala para transferir este paciente a su servicio directo:
                    </p>
                    <form action={transferirAPropio} className="space-y-2">
                      <input type="hidden" name="episodeId" value={episode.id} />
                      {esModoMedicinaInterna && areasMedicinaInterna.length > 0 && (
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600">
                            Área en Medicina Interna *
                          </label>
                          <select
                            name="inpatientArea"
                            required
                            defaultValue={areasMedicinaInterna[0]}
                            className="w-full px-2 py-1 border rounded text-xs bg-white text-slate-900"
                          >
                            {areasMedicinaInterna.map((area) => (
                              <option key={area} value={area}>
                                {area}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600">Habitación de Sala *</label>
                        <input name="room" required placeholder="Ej. 104" className="w-full px-2 py-1 border rounded text-xs text-slate-900" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600">Cama de Sala *</label>
                        <input name="bed" required placeholder="Ej. A" className="w-full px-2 py-1 border rounded text-xs text-slate-900" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600">Médico Tratante / Residente:</label>
                        <input name="attendingDoctor" placeholder="Ej. Dra. Gómez (R3)" className="w-full px-2 py-1 border rounded text-xs text-slate-900" />
                      </div>
                      <button type="submit" className="w-full bg-emerald-700 text-white text-xs py-1.5 rounded font-bold hover:bg-emerald-800 mt-1 cursor-pointer">
                        Confirmar Ingreso a Sala
                      </button>
                    </form>
                  </div>
                </details>
              ) : null,

            btn_pasar_interconsulta:
              !esSoloLectura && !esInterconsulta && permisos.puedeRegistrar ? (
                <details key="btn_pasar_interconsulta" className="relative">
                  <summary className="list-none cursor-pointer bg-purple-600 text-white px-3.5 py-2 rounded-lg text-xs font-bold hover:bg-purple-700 transition-colors shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap">
                    🔄 Pasar a Interconsulta
                  </summary>
                  <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-800 p-4 rounded-xl border border-purple-300 dark:border-purple-700 shadow-2xl z-30 text-left">
                    <p className="text-xs font-bold text-purple-900 dark:text-purple-300 mb-1">
                      Traslado a Interconsulta:
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
                      Indique los datos del servicio receptor para mover este paciente a Interconsultas:
                    </p>
                    <form action={transferirAInterconsulta} className="space-y-2">
                      <input type="hidden" name="episodeId" value={episode.id} />
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          Servicio / Especialidad Receptora *
                        </label>
                        <input
                          name="consultingDepartment"
                          required
                          placeholder="Ej. UCI, Neurología, Cirugía, Medicina Interna..."
                          className="w-full px-2.5 py-1.5 border rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-purple-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          Residente o Médico Receptor:
                        </label>
                        <input
                          name="consultingResident"
                          placeholder="Ej. Dr. Martínez (R2)"
                          className="w-full px-2.5 py-1.5 border rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-purple-500"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            Ubicación / Sala *
                          </label>
                          <input
                            name="room"
                            required
                            defaultValue={episode.room ?? ''}
                            placeholder="Ej. UCI, 302"
                            className="w-full px-2 py-1 border rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            Cama *
                          </label>
                          <input
                            name="bed"
                            required
                            defaultValue={episode.bed ?? ''}
                            placeholder="Ej. 1 o A"
                            className="w-full px-2 py-1 border rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          Motivo de Interconsulta / Traslado *
                        </label>
                        <textarea
                          name="chiefComplaint"
                          required
                          rows={2}
                          placeholder="Ej. Evaluación por falla renal aguda / requerimiento de diálisis..."
                          className="w-full px-2.5 py-1.5 border rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-purple-500"
                        />
                      </div>
                      <button
                        type="submit"
                        className="w-full bg-purple-700 text-white text-xs py-2 rounded-lg font-bold hover:bg-purple-800 transition-colors shadow-sm mt-1 cursor-pointer"
                      >
                        Confirmar Pase a Interconsulta
                      </button>
                    </form>
                  </div>
                </details>
              ) : null,

            chip_ubicacion: (
              <div
                key="chip_ubicacion"
                className="bg-blue-50 text-blue-900 px-3 py-1.5 rounded-lg font-bold border border-blue-200 text-xs sm:text-sm inline-flex items-center justify-between gap-2 tabular-nums"
              >
                <span>
                  {esInterconsulta
                    ? `${episode.room} · ${camaTexto}`
                    : esModoEmergencia
                      ? `Área ${episode.room} · ${camaTexto}`
                      : `Hab. ${episode.room} · ${camaTexto}`}
                </span>
                {permisos.puedeRegistrar && (
                  <details className="inline-block relative">
                    <summary className="list-none cursor-pointer text-[11px] bg-white text-blue-700 px-2 py-0.5 rounded border border-blue-300 hover:bg-blue-100 font-semibold whitespace-nowrap">
                      ✏️ Cambiar
                    </summary>
                    <div className="absolute right-0 mt-2 w-64 bg-white p-3 rounded-xl border border-slate-300 shadow-xl z-30 text-left">
                      <p className="text-xs font-bold text-slate-700 mb-2">Reubicar cama / servicio:</p>
                      <form action={cambiarUbicacion} className="space-y-2">
                        <input type="hidden" name="episodeId" value={episode.id} />
                        <div>
                          <label className="block text-[11px] text-slate-500">Habitación / Sala:</label>
                          <input name="room" defaultValue={episode.room ?? ''} required className="w-full px-2 py-1 border rounded text-xs text-slate-900" />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500">Cama:</label>
                          <input name="bed" defaultValue={episode.bed ?? ''} required className="w-full px-2 py-1 border rounded text-xs text-slate-900" />
                        </div>
                        <button type="submit" className="w-full bg-blue-600 text-white text-xs py-1.5 rounded font-bold hover:bg-blue-700 cursor-pointer">
                          Guardar Reubicación
                        </button>
                      </form>
                    </div>
                  </details>
                )}
              </div>
            ),

            chip_dpto_base: (
              <div
                key="chip_dpto_base"
                className="bg-slate-100 text-slate-800 px-3 py-1.5 rounded-lg border border-slate-200 text-xs inline-flex items-center justify-between gap-2"
              >
                <span>
                  <strong className="text-slate-600">Dpto. de base:</strong>{' '}
                  <span className={episode.consultingDepartment ? 'font-bold text-slate-900' : 'text-slate-500 italic'}>
                    {episode.consultingDepartment || 'Sin asignar'}
                  </span>
                </span>
                {permisos.puedeRegistrar && (
                  <details className="inline-block relative">
                    <summary className="list-none cursor-pointer text-[11px] bg-white text-blue-700 px-2 py-0.5 rounded border border-slate-300 hover:bg-blue-50 font-semibold whitespace-nowrap">
                      ✏️ Editar
                    </summary>
                    <div className="absolute right-0 mt-2 w-72 bg-white p-3 rounded-xl border border-slate-300 shadow-xl z-30 text-left">
                      <p className="text-xs font-bold text-slate-800 mb-1.5">Dpto de base del paciente:</p>
                      <form action={modificarDptoBase} className="space-y-2">
                        <input type="hidden" name="episodeId" value={episode.id} />
                        <div>
                          <input
                            name="consultingDepartment"
                            list="dptos-base-expediente-list"
                            defaultValue={episode.consultingDepartment ?? ''}
                            placeholder="Seleccionar o escribir departamento..."
                            className="w-full px-2.5 py-1.5 border rounded-lg text-xs text-slate-900"
                          />
                          <datalist id="dptos-base-expediente-list">
                            {DEPARTAMENTOS_BASE_COMUNES.map((dpto) => (
                              <option key={dpto} value={dpto} />
                            ))}
                          </datalist>
                          <p className="text-[10px] text-slate-400 mt-1">
                            Deja vacío y guarda para quitar el departamento.
                          </p>
                        </div>
                        <button type="submit" className="w-full bg-blue-600 text-white text-xs py-1.5 rounded-lg font-bold hover:bg-blue-700 cursor-pointer">
                          Guardar Dpto de base
                        </button>
                      </form>
                    </div>
                  </details>
                )}
              </div>
            ),

            chip_area_mi:
              esModoMedicinaInterna && !esInterconsulta ? (
                <div
                  key="chip_area_mi"
                  className="bg-indigo-50 text-indigo-900 px-3 py-1.5 rounded-lg border border-indigo-200 text-xs inline-flex items-center justify-between gap-2"
                >
                  <span>
                    <strong className="text-indigo-700">Área MI:</strong>{' '}
                    <span className="font-bold">{areaActualMI ?? 'Sin área asignada'}</span>
                  </span>
                  {permisos.puedeRegistrar && areasMedicinaInterna.length > 0 && (
                    <details className="inline-block relative">
                      <summary className="list-none cursor-pointer text-[11px] bg-white text-indigo-700 px-2 py-0.5 rounded border border-indigo-300 hover:bg-indigo-100 font-semibold whitespace-nowrap">
                        ⇄ Cambiar área
                      </summary>
                      <div className="absolute right-0 mt-2 w-64 bg-white p-3 rounded-xl border border-indigo-300 shadow-xl z-30 text-left">
                        <p className="text-xs font-bold text-indigo-900 mb-2">Mover paciente de área:</p>
                        <form action={cambiarAreaMedicinaInternaDesdeExpediente} className="space-y-2">
                          <input type="hidden" name="episodeId" value={episode.id} />
                          <select
                            name="nuevaArea"
                            required
                            defaultValue={areaActualMI ?? areasMedicinaInterna[0]}
                            className="w-full px-2 py-1.5 border rounded-lg text-xs bg-white text-slate-900"
                          >
                            {areasMedicinaInterna.map((area) => (
                              <option key={area} value={area}>
                                {area}
                              </option>
                            ))}
                          </select>
                          <button type="submit" className="w-full bg-indigo-600 text-white text-xs py-1.5 rounded-lg font-bold hover:bg-indigo-700 cursor-pointer">
                            Confirmar Cambio de Área
                          </button>
                        </form>
                      </div>
                    </details>
                  )}
                </div>
              ) : null,
          }

          const renderZoneNodes = (zoneKey: 'acciones' | 'ubicacion' | 'paciente') =>
            uiLayout.zones[zoneKey].items
              .filter((id) => !uiHiddenItems.has(id))
              .map((id) => headerItemsMap[id])
              .filter(Boolean)

          const accionesNodes = renderZoneNodes('acciones')
          const ubicacionNodes = renderZoneNodes('ubicacion')
          const pacienteNodes = renderZoneNodes('paciente')

          return (
            <div className="mb-5 space-y-3">
              <div className="flex flex-col lg:flex-row justify-between items-start gap-4">
                <div className="min-w-0 flex-1">
                  <Link href={volverHref} className="text-sm text-blue-600 hover:underline mb-2 inline-block font-medium print:hidden">
              ← {esModoEmergencia ? 'Volver a NEXO' : esInterconsulta || vista === 'interconsulta' ? 'Volver a Interconsultas' : 'Volver a NEXO'}
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl md:text-3xl font-bold text-slate-800">
                {episode.patient.firstName} {episode.patient.lastName}
              </h1>

              {/* MODIFICAR DATOS DEL PACIENTE */}
              {permisos.puedeRegistrar && (
                <details className="relative inline-block print:hidden">
                  <summary className="list-none cursor-pointer text-xs bg-white text-slate-600 px-2.5 py-1 rounded-lg border border-slate-300 hover:bg-slate-50 font-medium">
                    ✏️ Modificar datos
                  </summary>
                  <div className="absolute left-0 mt-2 w-72 bg-white p-4 rounded-xl border border-slate-300 shadow-xl z-30 text-left">
                    <p className="text-xs font-bold text-slate-800 mb-2 border-b pb-1">
                      Modificar Nombre y Datos:
                    </p>
                    <form action={modificarDatosPaciente} className="space-y-2">
                      <input type="hidden" name="episodeId" value={episode.id} />
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500">Nombres:</label>
                        <input name="firstName" defaultValue={episode.patient.firstName} required className="w-full px-2 py-1 border rounded text-xs text-slate-900" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500">Apellidos:</label>
                        <input name="lastName" defaultValue={episode.patient.lastName} required className="w-full px-2 py-1 border rounded text-xs text-slate-900" />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] text-slate-500">Edad:</label>
                          <input name="age" type="number" defaultValue={episode.patient.age ?? ''} className="w-full px-2 py-1 border rounded text-xs text-slate-900" />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500">Sexo:</label>
                          <select name="sex" defaultValue={episode.patient.sex} className="w-full px-2 py-1 border rounded text-xs bg-white text-slate-900">
                            <option value="Masculino">Masculino</option>
                            <option value="Femenino">Femenino</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500">Cédula / ID (Opcional):</label>
                        <input
                          name="cedula"
                          defaultValue={episode.patient.cedula ?? ''}
                          placeholder="Ej. 001-1234567-8"
                          className="w-full px-2 py-1 border rounded text-xs text-slate-900"
                        />
                      </div>
                      <button type="submit" className="w-full bg-slate-800 text-white text-xs py-1.5 rounded-lg font-bold hover:bg-slate-900 mt-1 cursor-pointer">
                        Guardar Corrección
                      </button>
                    </form>
                  </div>
                </details>
              )}

              {esInterconsulta && (
                <span className="bg-purple-100 text-purple-900 border border-purple-300 text-xs font-bold px-2.5 py-1 rounded-lg">
                  📋 {esModoEmergencia ? 'Sala de Emergencia Polivalente' : `Interconsulta (${episode.consultingDepartment})`}
                </span>
              )}
            </div>

            <p className="text-slate-500 text-sm mt-0.5">
              Exp: <strong>{episode.patient.expedienteNumber}</strong>
              {episode.patient.cedula && (
                <> • Cédula: <strong>{episode.patient.cedula}</strong></>
              )}{' '}
              • {episode.patient.age} años • {episode.patient.sex}
            </p>

            <div className="mt-2 inline-flex flex-wrap items-center gap-2 bg-slate-200/70 border border-slate-300 px-3 py-1 rounded-lg text-xs text-slate-800 tabular-nums">
              <span>
                <strong>
                  {esInterconsulta
                    ? esModoEmergencia
                      ? 'Sala Polivalente:'
                      : 'Interconsulta:'
                    : esModoEmergencia
                      ? 'Ingreso a Emergencia:'
                      : 'Ingreso a Sala:'}
                </strong>{' '}
                {fechaHoraCompleta(episode.admissionDate)}
              </span>
              <span className="font-bold text-blue-700 bg-white px-2 py-0.5 rounded shadow-2xs">
                Día {diasEstancia}{' '}
                {esInterconsulta
                  ? esModoEmergencia
                    ? 'en Sala Polivalente'
                    : 'de interconsulta'
                  : esModoEmergencia
                    ? 'en Emergencia'
                    : 'de internamiento'}
              </span>
            </div>
            {pacienteNodes.length > 0 && (
              <div className={`mt-2.5 print:hidden ${clasesZonaLayout(uiLayout.zones.paciente)}`}>
                {pacienteNodes}
              </div>
            )}
          </div>

          {/* ACCIONES SUPERIORES */}
          {(retornoActualHref || accionesNodes.length > 0) && (
            <div className={`w-full lg:w-auto lg:max-w-[58%] print:hidden ${clasesZonaLayout(uiLayout.zones.acciones)}`}>
              {retornoActualHref && (
                <Link
                  href={retornoActualHref}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-lg text-xs font-bold transition-colors shadow-sm whitespace-nowrap"
                >
                  ← Volver al expediente actual
                </Link>
              )}
              {accionesNodes}
            </div>
          )}
        </div>

        {/* FRANJA DE UBICACIÓN Y SERVICIO */}
        {ubicacionNodes.length > 0 && (
          <div className={`print:hidden bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 shadow-2xs ${clasesZonaLayout(uiLayout.zones.ubicacion)}`}>
            {ubicacionNodes}
          </div>
        )}
      </div>
          )
        })()}

        {/* DIAGNÓSTICOS CON BOTÓN MODIFICAR */}
        {!uiHiddenSections.has('sec_diagnosticos') && (
        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 mb-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {esInterconsulta ? 'Motivo y Diagnóstico de Interconsulta' : 'Diagnósticos del Paciente'}
              </span>
              {permisos.puedeRegistrar && (
                <details className="inline-block relative print:hidden">
                  <summary className="list-none cursor-pointer text-[11px] text-blue-600 hover:text-blue-800 font-semibold underline">
                    ✏️ Modificar diagnósticos
                  </summary>
                  <div className="absolute left-0 mt-2 w-80 bg-white p-4 rounded-xl border border-slate-300 shadow-xl z-30 text-left">
                    <p className="text-xs font-bold text-slate-800 mb-2">Actualizar diagnósticos:</p>
                    <form action={modificarDiagnosticos} className="space-y-2">
                      <input type="hidden" name="episodeId" value={episode.id} />
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600">Diagnóstico Principal *</label>
                        {esModoEmergencia ? (
                          <textarea
                            name="primaryDiagnosis"
                            rows={2}
                            defaultValue={episode.primaryDiagnosis ?? ''}
                            required
                            className="w-full px-2.5 py-1.5 border rounded-lg text-xs text-[#1D4ED8] font-bold"
                          />
                        ) : (
                          <input
                            name="primaryDiagnosis"
                            defaultValue={episode.primaryDiagnosis ?? ''}
                            required
                            className="w-full px-2.5 py-1.5 border rounded-lg text-xs text-slate-900"
                          />
                        )}
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600">Diagnósticos Secundarios:</label>
                        <textarea
                          name="secondaryDiagnoses"
                          rows={2}
                          defaultValue={episode.secondaryDiagnoses ?? ''}
                          className="w-full px-2.5 py-1.5 border rounded-lg text-xs text-slate-900"
                        />
                      </div>
                      <button type="submit" className="w-full bg-blue-600 text-white text-xs py-1.5 rounded-lg font-bold hover:bg-blue-700 cursor-pointer">
                        Guardar Diagnósticos
                      </button>
                    </form>
                  </div>
                </details>
              )}
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              {esModoEmergencia ? (
                <>
                  {(episode.attendingDoctor || episode.consultingResident) && (
                    <span className="text-blue-800 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-100">
                      <strong>Residente:</strong> {episode.attendingDoctor || episode.consultingResident}
                    </span>
                  )}
                  {episode.admittingDoctor && (
                    <span className="text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md">
                      <strong>MA que recibió:</strong> {episode.admittingDoctor}
                    </span>
                  )}
                </>
              ) : esInterconsulta ? (
                <>
                  <span className="bg-purple-100 text-purple-900 px-2.5 py-1 rounded-md font-bold">
                    Depto: {episode.consultingDepartment}
                  </span>
                  <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md font-medium">
                    Residente a cargo: {episode.consultingResident}
                  </span>
                </>
              ) : (
                <>
                  {episode.admittingDoctor && (
                    <span className="text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md">
                      <strong>MA que ingresó:</strong> {episode.admittingDoctor}
                    </span>
                  )}
                  {episode.attendingDoctor && (
                    <span className="text-blue-800 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-100">
                      <strong>Médico tratante:</strong> {episode.attendingDoctor}
                    </span>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`${
                  esModoEmergencia ? 'bg-[#1D4ED8]' : 'bg-blue-600'
                } text-white text-xs uppercase px-2 py-0.5 rounded font-bold`}
              >
                Principal
              </span>
              <p
                className={`text-base font-bold ${
                  esModoEmergencia ? 'text-[#1D4ED8] whitespace-pre-wrap' : 'text-slate-800'
                }`}
              >
                {esModoEmergencia
                  ? renderTextoClinico(episode.primaryDiagnosis || episode.chiefComplaint || 'Sin diagnóstico registrado')
                  : episode.primaryDiagnosis || episode.chiefComplaint || 'Sin diagnóstico registrado'}
              </p>
            </div>
            {episode.secondaryDiagnoses && (
              <p className="text-sm text-slate-600 pl-1">
                <strong>Secundarios:</strong> {episode.secondaryDiagnoses}
              </p>
            )}
            <div className="pt-2 mt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 text-sm text-slate-700 pl-1">
              <span>
                <strong>Motivo de consulta / ingreso:</strong>{' '}
                {episode.chiefComplaint || 'Sin motivo registrado'}
              </span>
              {permisos.puedeRegistrar && (
                <details className="inline-block relative print:hidden">
                  <summary className="list-none cursor-pointer text-[11px] text-blue-600 hover:text-blue-800 font-semibold underline">
                    ✏️ Modificar motivo
                  </summary>
                  <div className="absolute left-0 mt-2 w-80 bg-white p-4 rounded-xl border border-slate-300 shadow-xl z-30 text-left">
                    <p className="text-xs font-bold text-slate-800 mb-2">Modificar motivo de consulta / ingreso:</p>
                    <form action={modificarMotivoConsulta} className="space-y-2">
                      <input type="hidden" name="episodeId" value={episode.id} />
                      <textarea
                        name="chiefComplaint"
                        rows={3}
                        required
                        defaultValue={episode.chiefComplaint ?? ''}
                        placeholder="Escriba el motivo de consulta o ingreso..."
                        className="w-full px-2.5 py-1.5 border rounded-lg text-xs text-slate-900"
                      />
                      <button type="submit" className="w-full bg-blue-600 text-white text-xs py-1.5 rounded-lg font-bold hover:bg-blue-700 cursor-pointer">
                        Guardar Motivo
                      </button>
                    </form>
                  </div>
                </details>
              )}
            </div>
          </div>
        </div>
        )}

        {/* TRATAMIENTO MÉDICO ACTUAL, ANTIBIÓTICOS Y PLAN DEL DEPARTAMENTO BASE */}
        {esModoQuirurgicoBase ? (
          <CirugiaTratamientoPlanBloque
            episodeId={episode.id}
            tratamiento={episode.currentTreatment}
            actualizadoPor={episode.treatmentUpdatedBy}
            actualizadoAt={episode.treatmentUpdatedAt}
            antibioticos={antibiotics}
            departamentoLabel={
              esInterconsulta
                ? episode.consultingDepartment || 'Servicio tratante'
                : esModoOrtopedia
                  ? surgicalProfile?.surgicalSpecialty || 'Ortopedia y Traumatología'
                  : surgicalProfile?.surgicalSpecialty || 'Cirugía'
            }
            entradasPlan={basePlanEntries}
            nombres={nombres}
            roles={roles}
            puedeRegistrar={permisos.puedeRegistrar}
            modoOrtopedia={esModoOrtopedia}
            ahoraIso={new Date().toISOString()}
          />
        ) : (
          <>
            <TratamientoActual
              episodeId={episode.id}
              tratamiento={episode.currentTreatment}
              actualizadoPor={episode.treatmentUpdatedBy}
              actualizadoAt={episode.treatmentUpdatedAt}
              nombres={nombres}
              roles={roles}
              puedeRegistrar={permisos.puedeRegistrar}
              esCirugia={false}
              antibioticos={[]}
            />

            {esInterconsulta && (
              <PlanDepartamentoBase
                episodeId={episode.id}
                departamentoLabel={episode.consultingDepartment || 'Servicio tratante'}
                entradas={basePlanEntries}
                nombres={nombres}
                roles={roles}
                puedeRegistrar={permisos.puedeRegistrar}
              />
            )}
          </>
        )}

        {/* 1. NOTAS IMPORTANTES */}
        {!esModoEmergencia && (
          <div className="print:hidden">
            <NotasImportantes
              episodeId={episode.id}
              alertas={episode.importantAlerts}
              nombres={nombres}
              roles={roles}
              puedeRegistrar={permisos.puedeRegistrar}
            />
          </div>
        )}

        {/* 2. BLOQUE CLÍNICO DE ESPECIALIDAD (MEDICINA INTERNA, CIRUGÍA O NEFROLOGÍA) */}
        <div className="print:hidden">
          {esModoMedicinaInterna ? (
            <BloqueMedicinaInterna
              episodeId={episode.id}
              perfil={internalMedicineProfile}
              virales={episode.viralSerologies[0] ?? null}
              tipificacion={{
                bloodType: episode.patient.bloodType,
                recordedBy: episode.patient.bloodTypeRecordedBy,
                updatedAt: episode.patient.bloodTypeUpdatedAt,
              }}
              tfgActual={episode.gfrRecords[0] ?? null}
              historialTfg={episode.gfrRecords}
              antropometria={{
                weight: episode.anthropometryWeight,
                weightUnit: episode.anthropometryWeightUnit,
                heightCm: episode.anthropometryHeightCm,
                updatedBy: episode.anthropometryUpdatedBy,
                updatedAt: episode.anthropometryUpdatedAt,
              }}
              nombres={nombres}
              roles={roles}
              puedeRegistrar={permisos.puedeRegistrar}
            />
          ) : esModoOrtopedia ? (
            <BloqueOrtopedia
              episodeId={episode.id}
              perfilOrtopedico={surgicalProfile}
              dispositivos={surgicalDevices}
              tipificacion={{
                bloodType: episode.patient.bloodType,
                recordedBy: episode.patient.bloodTypeRecordedBy,
                updatedAt: episode.patient.bloodTypeUpdatedAt,
              }}
              alergias={episode.allergies}
              antropometria={{
                weight: episode.anthropometryWeight,
                weightUnit: episode.anthropometryWeightUnit,
                heightCm: episode.anthropometryHeightCm,
                updatedBy: episode.anthropometryUpdatedBy,
                updatedAt: episode.anthropometryUpdatedAt,
              }}
              nombres={nombres}
              roles={roles}
              puedeRegistrar={permisos.puedeRegistrar}
            />
          ) : esModoCirugia ? (
            <BloqueCirugia
              episodeId={episode.id}
              perfilQuirurgico={surgicalProfile}
              dispositivos={surgicalDevices}
              tipificacion={{
                bloodType: episode.patient.bloodType,
                recordedBy: episode.patient.bloodTypeRecordedBy,
                updatedAt: episode.patient.bloodTypeUpdatedAt,
              }}
              alergias={episode.allergies}
              antropometria={{
                weight: episode.anthropometryWeight,
                weightUnit: episode.anthropometryWeightUnit,
                heightCm: episode.anthropometryHeightCm,
                updatedBy: episode.anthropometryUpdatedBy,
                updatedAt: episode.anthropometryUpdatedAt,
              }}
              nombres={nombres}
              roles={roles}
              puedeRegistrar={permisos.puedeRegistrar}
            />
          ) : esModoHematologia ? (
            <BloqueHematologia
              episodeId={episode.id}
              perfil={hematologyProfile}
              virales={episode.viralSerologies[0] ?? null}
              tipificacion={{
                bloodType: episode.patient.bloodType,
                recordedBy: episode.patient.bloodTypeRecordedBy,
                updatedAt: episode.patient.bloodTypeUpdatedAt,
              }}
              antropometria={{
                weight: episode.anthropometryWeight,
                weightUnit: episode.anthropometryWeightUnit,
                heightCm: episode.anthropometryHeightCm,
                updatedBy: episode.anthropometryUpdatedBy,
                updatedAt: episode.anthropometryUpdatedAt,
              }}
              nombres={nombres}
              roles={roles}
              auditSecciones={auditSecciones}
              historialCambios={historialCambios}
              puedeRegistrar={permisos.puedeRegistrar}
            />
          ) : esModoEmergencia ? (
            <BloqueEmergencia
              episodeId={episode.id}
              perfil={emergencyProfile}
              virales={episode.viralSerologies[0] ?? null}
              tipificacion={{
                bloodType: episode.patient.bloodType,
                recordedBy: episode.patient.bloodTypeRecordedBy,
                updatedAt: episode.patient.bloodTypeUpdatedAt,
              }}
              antropometria={{
                weight: episode.anthropometryWeight,
                weightUnit: episode.anthropometryWeightUnit,
                heightCm: episode.anthropometryHeightCm,
                updatedBy: episode.anthropometryUpdatedBy,
                updatedAt: episode.anthropometryUpdatedAt,
              }}
              nombres={nombres}
              roles={roles}
              auditSecciones={auditSecciones}
              historialCambios={historialCambios}
              puedeRegistrar={permisos.puedeRegistrar}
            />
          ) : esModoCardiologia ? (
            <BloqueCardiologico
              episodeId={episode.id}
              virales={episode.viralSerologies[0] ?? null}
              feviActual={episode.gfrRecords[0] ?? null}
              historialFevi={episode.gfrRecords}
              tipificacion={{
                bloodType: episode.patient.bloodType,
                recordedBy: episode.patient.bloodTypeRecordedBy,
                updatedAt: episode.patient.bloodTypeUpdatedAt,
              }}
              nombres={nombres}
              roles={roles}
              historialCambios={historialCambios}
              puedeRegistrar={permisos.puedeRegistrar}
            />
          ) : resolverEspecialidadClinica(episode.residency ?? ctx.residency) === 'NEUROLOGIA' ? (
            <BloqueNeurologico
              episodeId={episode.id}
              estudios={episode.studyReports}
              tipificacion={{
                bloodType: episode.patient.bloodType,
                recordedBy: episode.patient.bloodTypeRecordedBy,
                updatedAt: episode.patient.bloodTypeUpdatedAt,
              }}
              nombres={nombres}
              roles={roles}
              puedeRegistrar={permisos.puedeRegistrar}
              pacienteResumen={{
                nombre: `${episode.patient.firstName} ${episode.patient.lastName}`.trim(),
                edad: episode.patient.age,
                cedula: episode.patient.cedula,
                fecha: fechaSoloFecha(episode.admissionDate),
              }}
            />
          ) : resolverEspecialidadClinica(episode.residency ?? ctx.residency) === 'COSMIATRIA' ? (
            <BloqueCosmiatria
              episodeId={episode.id}
              estudios={episode.studyReports}
              nombres={nombres}
              puedeRegistrar={permisos.puedeRegistrar}
            />
          ) : (
            <BloqueNefrologico
              episodeId={episode.id}
              acceso={episode.vascularAccesses[0] ?? null}
              virales={episode.viralSerologies[0] ?? null}
              tfgActual={episode.gfrRecords[0] ?? null}
              historialTfg={episode.gfrRecords}
              tipificacion={{
                bloodType: episode.patient.bloodType,
                recordedBy: episode.patient.bloodTypeRecordedBy,
                updatedAt: episode.patient.bloodTypeUpdatedAt,
              }}
              nombres={nombres}
              roles={roles}
              puedeRegistrar={permisos.puedeRegistrar}
            />
          )}
        </div>

        {!esModoQuirurgicoBase && !uiHiddenSections.has('sec_alergias') && (
          <div className="print:hidden">
            <BannerAlergias alergias={episode.allergies} />
          </div>
        )}

        {/* CONTROL INDEPENDIENTE DE DRENAJES (SOLO CIRUGÍA) — PRIMERO QUE SIGNOS VITALES */}
        {esModoCirugia && (
          <div className="mt-6">
            <ControlDrenajes
              episodeId={episode.id}
              drenajes={drenajesSerializados}
              nombres={nombres}
              roles={roles}
              puedeRegistrar={permisos.puedeRegistrar}
              ahoraIso={ahoraIso}
            />
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
          {/* Columna Izquierda */}
          <div className="lg:col-span-1 space-y-6 print:hidden">
            <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
              <div className="flex items-center justify-between gap-2 border-b pb-2 mb-4">
                <h2 className="text-lg font-bold text-slate-800">
                  {esModoEmergencia
                    ? esInterconsulta
                      ? 'Datos de Sala de Emergencia Polivalente'
                      : 'Datos de Ingreso a Emergencia'
                    : esInterconsulta
                      ? 'Datos de la Interconsulta'
                      : 'Datos del Ingreso a Sala'}
                </h2>
                {esModoEmergencia && permisos.puedeRegistrar && (
                  <details className="relative print:hidden">
                    <summary className="list-none cursor-pointer text-[11px] text-blue-600 hover:underline font-semibold">
                      ✏️ Editar
                    </summary>
                    <div className="absolute right-0 mt-2 w-64 bg-white p-3 rounded-xl border border-slate-300 shadow-xl z-30 text-left">
                      <p className="text-xs font-bold text-slate-800 mb-2">Equipo que recibió:</p>
                      <form action={actualizarEquipoIngresoEmergencia} className="space-y-2">
                        <input type="hidden" name="episodeId" value={episode.id} />
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600">Residente</label>
                          <input
                            name="attendingDoctor"
                            defaultValue={episode.attendingDoctor ?? episode.consultingResident ?? ''}
                            placeholder="Ej. Dra. Gómez (R2)"
                            className="w-full px-2 py-1 border rounded text-xs text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600">MA que recibió</label>
                          <input
                            name="admittingDoctor"
                            defaultValue={episode.admittingDoctor ?? ''}
                            placeholder="Ej. Dr. Ramírez (MA)"
                            className="w-full px-2 py-1 border rounded text-xs text-slate-900"
                          />
                        </div>
                        <button
                          type="submit"
                          className="w-full bg-rose-600 text-white text-xs py-1.5 rounded font-bold hover:bg-rose-700 cursor-pointer"
                        >
                          Guardar
                        </button>
                      </form>
                    </div>
                  </details>
                )}
              </div>
              
              <div className="space-y-2 text-sm text-slate-700">
                <p>
                  <strong>{esInterconsulta && !esModoEmergencia ? 'Fecha de Solicitud:' : 'Fecha y Hora de Ingreso:'}</strong>
                  <span className="block text-xs font-semibold text-blue-800 mt-0.5 tabular-nums">
                    {fechaHoraCompleta(episode.admissionDate)}
                  </span>
                </p>
                <p>
                  <strong>Tiempo de Estancia:</strong>{' '}
                  <span className="font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded tabular-nums">
                    Día {diasEstancia}{' '}
                    {esInterconsulta
                      ? esModoEmergencia
                        ? 'en Sala Polivalente'
                        : 'de interconsulta'
                      : esModoEmergencia
                        ? 'en Emergencia'
                        : 'de internamiento'}
                  </span>
                </p>

                {episode.initialWeight && (
                  <p>
                    <strong>Peso inicial al ingreso:</strong>{' '}
                    <span className="font-bold text-emerald-800">
                      {episode.initialWeight} {episode.initialWeightUnit ?? 'kg'}
                    </span>
                  </p>
                )}

                {esModoEmergencia ? (
                  <>
                    <p><strong>Forma de ingreso:</strong> {episode.admissionType}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <span><strong>Motivo:</strong> {episode.chiefComplaint || 'Sin especificar'}</span>
                      {permisos.puedeRegistrar && (
                        <details className="inline-block relative">
                          <summary className="list-none cursor-pointer text-[11px] text-blue-600 hover:underline font-semibold">
                            ✏️ Modificar
                          </summary>
                          <div className="absolute left-0 mt-2 w-72 bg-white p-3 rounded-xl border border-slate-300 shadow-xl z-30 text-left">
                            <p className="text-xs font-bold text-slate-800 mb-1.5">Modificar motivo de consulta:</p>
                            <form action={modificarMotivoConsulta} className="space-y-2">
                              <input type="hidden" name="episodeId" value={episode.id} />
                              <textarea
                                name="chiefComplaint"
                                rows={3}
                                required
                                defaultValue={episode.chiefComplaint ?? ''}
                                className="w-full px-2.5 py-1.5 border rounded-lg text-xs text-slate-900"
                              />
                              <button type="submit" className="w-full bg-blue-600 text-white text-xs py-1.5 rounded-lg font-bold hover:bg-blue-700 cursor-pointer">
                                Guardar Motivo
                              </button>
                            </form>
                          </div>
                        </details>
                      )}
                    </div>
                    <p>
                      <strong>Residente:</strong>{' '}
                      {episode.attendingDoctor || episode.consultingResident || 'No especificado'}
                    </p>
                    <p>
                      <strong>MA que recibió:</strong>{' '}
                      {episode.admittingDoctor ?? 'No especificado'}
                    </p>
                    <p><strong>A cargo ahora:</strong> {episode.responsible?.fullName ?? 'Sin asignar'}</p>
                  </>
                ) : esInterconsulta ? (
                  <>
                    {episode.hospitalAdmissionDate && (
                      <p>
                        <strong>Ingreso general al Hospital:</strong> {fechaCorta(episode.hospitalAdmissionDate)} (Día {diasHospital})
                      </p>
                    )}
                    <p><strong>Servicio solicitante:</strong> {episode.consultingDepartment}</p>
                    <p><strong>Residente interconsultado:</strong> {episode.consultingResident}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <span><strong>Motivo:</strong> {episode.chiefComplaint || 'Sin especificar'}</span>
                      {permisos.puedeRegistrar && (
                        <details className="inline-block relative">
                          <summary className="list-none cursor-pointer text-[11px] text-blue-600 hover:underline font-semibold">
                            ✏️ Modificar
                          </summary>
                          <div className="absolute left-0 mt-2 w-72 bg-white p-3 rounded-xl border border-slate-300 shadow-xl z-30 text-left">
                            <p className="text-xs font-bold text-slate-800 mb-1.5">Modificar motivo de interconsulta:</p>
                            <form action={modificarMotivoConsulta} className="space-y-2">
                              <input type="hidden" name="episodeId" value={episode.id} />
                              <textarea
                                name="chiefComplaint"
                                rows={3}
                                required
                                defaultValue={episode.chiefComplaint ?? ''}
                                className="w-full px-2.5 py-1.5 border rounded-lg text-xs text-slate-900"
                              />
                              <button type="submit" className="w-full bg-blue-600 text-white text-xs py-1.5 rounded-lg font-bold hover:bg-blue-700 cursor-pointer">
                                Guardar Motivo
                              </button>
                            </form>
                          </div>
                        </details>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <p><strong>Forma de ingreso:</strong> {episode.admissionType}</p>
                    {esModoMedicinaInterna && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span>
                          <strong>Área de ingreso:</strong>{' '}
                          <span className="font-semibold text-indigo-800">
                            {areaActualMI ?? 'Sin área asignada'}
                          </span>
                        </span>
                        {permisos.puedeRegistrar && areasMedicinaInterna.length > 0 && (
                          <details className="inline-block relative">
                            <summary className="list-none cursor-pointer text-[11px] text-indigo-600 hover:underline font-semibold">
                              ⇄ Cambiar área
                            </summary>
                            <div className="absolute left-0 mt-2 w-64 bg-white p-3 rounded-xl border border-indigo-300 shadow-xl z-30 text-left">
                              <p className="text-xs font-bold text-indigo-900 mb-1.5">Mover paciente de área:</p>
                              <form action={cambiarAreaMedicinaInternaDesdeExpediente} className="space-y-2">
                                <input type="hidden" name="episodeId" value={episode.id} />
                                <select
                                  name="nuevaArea"
                                  required
                                  defaultValue={areaActualMI ?? areasMedicinaInterna[0]}
                                  className="w-full px-2 py-1.5 border rounded-lg text-xs bg-white text-slate-900"
                                >
                                  {areasMedicinaInterna.map((area) => (
                                    <option key={area} value={area}>
                                      {area}
                                    </option>
                                  ))}
                                </select>
                                <button type="submit" className="w-full bg-indigo-600 text-white text-xs py-1.5 rounded-lg font-bold hover:bg-indigo-700 cursor-pointer">
                                  Guardar Área
                                </button>
                              </form>
                            </div>
                          </details>
                        )}
                      </div>
                    )}
                    <p><strong>Dpto de base:</strong> {episode.consultingDepartment || 'Sin asignar'}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <span><strong>Motivo:</strong> {episode.chiefComplaint || 'Sin especificar'}</span>
                      {permisos.puedeRegistrar && (
                        <details className="inline-block relative">
                          <summary className="list-none cursor-pointer text-[11px] text-blue-600 hover:underline font-semibold">
                            ✏️ Modificar
                          </summary>
                          <div className="absolute left-0 mt-2 w-72 bg-white p-3 rounded-xl border border-slate-300 shadow-xl z-30 text-left">
                            <p className="text-xs font-bold text-slate-800 mb-1.5">Modificar motivo de consulta / ingreso:</p>
                            <form action={modificarMotivoConsulta} className="space-y-2">
                              <input type="hidden" name="episodeId" value={episode.id} />
                              <textarea
                                name="chiefComplaint"
                                rows={3}
                                required
                                defaultValue={episode.chiefComplaint ?? ''}
                                className="w-full px-2.5 py-1.5 border rounded-lg text-xs text-slate-900"
                              />
                              <button type="submit" className="w-full bg-blue-600 text-white text-xs py-1.5 rounded-lg font-bold hover:bg-blue-700 cursor-pointer">
                                Guardar Motivo
                              </button>
                            </form>
                          </div>
                        </details>
                      )}
                    </div>
                    <p><strong>MA que ingresó:</strong> {episode.admittingDoctor ?? 'No especificado'}</p>
                    <p><strong>Médico tratante:</strong> {episode.attendingDoctor}</p>
                    <p><strong>A cargo ahora:</strong> {episode.responsible?.fullName ?? 'Sin asignar'}</p>
                  </>
                )}
              </div>
            </div>

            {/* 3. ANTECEDENTES */}
            <SeccionAntecedentes
              episodeId={episode.id}
              antecedentes={episode.patient.medicalHistory}
              nombres={nombres}
              roles={roles}
              puedeRegistrar={permisos.puedeRegistrar}
              modoMedicinaInterna={esModoMedicinaInterna}
            />

            {/* FORMULARIO DE SIGNOS VITALES (NO APLICA EN MEDICINA ESTÉTICA) */}
            {!esModoMedicinaEstetica && permisos.puedeRegistrar && (
              soloDiuresisInterconsulta ? (
                <div className="bg-white p-5 rounded-xl shadow-sm border border-purple-200">
                  <div className="flex items-center gap-2 border-b pb-2 mb-4">
                    <span className="text-lg">💧</span>
                    <h2 className="text-base font-bold text-purple-900">Reporte de Diuresis</h2>
                  </div>
                  <form action={guardarSignosVitales} className="space-y-3">
                    <input type="hidden" name="episodeId" value={episode.id} />
                    <div>
                      <label className="block text-xs font-bold text-sky-800 mb-1">
                        Diuresis (mL) *
                      </label>
                      <input
                        name="diuresis"
                        type="number"
                        inputMode="numeric"
                        required
                        placeholder="Ej. 650"
                        className="w-full px-3 py-2 border rounded-lg text-sm text-slate-900 font-bold focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Peso actual:
                      </label>
                      <div className="flex gap-2">
                        <input
                          name="weight"
                          type="number"
                          step="0.1"
                          placeholder="Ej. 70 o 154"
                          className="flex-1 px-3 py-1.5 border rounded-lg text-xs text-slate-900"
                        />
                        <select name="weightUnit" className="w-16 px-1.5 py-1.5 border rounded-lg text-xs bg-slate-100 font-bold">
                          <option value="kg">kg</option>
                          <option value="lb">lb</option>
                        </select>
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full bg-purple-700 text-white py-2.5 rounded-lg text-xs font-bold hover:bg-purple-800 transition-colors shadow-sm cursor-pointer"
                    >
                      Guardar Reporte de Diuresis
                    </button>
                  </form>
                </div>
              ) : (
                <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                  <h2 className="text-lg font-bold text-slate-800 border-b pb-2 mb-4">Registrar Signos Vitales</h2>
                  <form action={guardarSignosVitales} className="space-y-3">
                    <input type="hidden" name="episodeId" value={episode.id} />
                    <div className="grid grid-cols-2 gap-3 md:gap-2">
                      <div className="col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">Presión (Sist/Diast)</label>
                        <div className="flex gap-2 md:gap-1">
                          <input name="systolic" type="number" inputMode="numeric" placeholder="120" className={entradaVital} />
                          <input name="diastolic" type="number" inputMode="numeric" placeholder="80" className={entradaVital} />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">F. Cardíaca</label>
                        <input name="heartRate" type="number" inputMode="numeric" placeholder="75" className={entradaVital} />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">F. Resp.</label>
                        <input name="respiratoryRate" type="number" inputMode="numeric" placeholder="16" className={entradaVital} />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Temp (°C)</label>
                        <input name="temperature" type="number" inputMode="decimal" step="0.1" placeholder="36.5" className={entradaVital} />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">SpO2 (%)</label>
                        <input name="oxygenSat" type="number" inputMode="numeric" placeholder="98" className={entradaVital} />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Glucosa (mg/dL)</label>
                        <input name="glucose" type="number" inputMode="numeric" placeholder="100" className={entradaVital} />
                      </div>

                      {/* PESO CON SELECTOR KG / LB */}
                      {!ocultarPesoSignos && (
                        <div>
                          <label className="block text-xs font-bold text-emerald-800 mb-1">Peso</label>
                          <div className="flex gap-1">
                            <input name="weight" type="number" inputMode="decimal" step="0.1" placeholder="70.5" className="flex-1 px-2 py-1 border rounded text-xs text-slate-900" />
                            <select name="weightUnit" className="px-1.5 py-1 border rounded text-xs bg-slate-100 font-bold">
                              <option value="kg">kg</option>
                              <option value="lb">lb</option>
                            </select>
                          </div>
                        </div>
                      )}

                      <div className={ocultarPesoSignos ? 'col-span-2' : ''}>
                        <label className="block text-xs font-bold text-sky-800 mb-1">Diuresis (mL)</label>
                        <input name="diuresis" type="number" inputMode="numeric" placeholder="Ej. 600" className={entradaVital} />
                      </div>
                    </div>
                    <button type="submit" className="w-full bg-emerald-600 text-white px-4 py-3 md:py-2 rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors mt-2 cursor-pointer">
                      Guardar Signos
                    </button>
                  </form>
                </div>
              )
            )}

            {/* Alergias (en Cirugía y Ortopedia ya está integrada en los 4 cuadritos lineales superiores) */}
            {permisos.puedeRegistrar && !esModoQuirurgicoBase && (
              <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 space-y-4">
                <h2 className="text-lg font-bold text-slate-800 border-b pb-2">Gestión de Alergias</h2>
                
                <form action={marcarSinAlergias}>
                  <input type="hidden" name="episodeId" value={episode.id} />
                  <button type="submit" className="w-full bg-emerald-50 text-emerald-800 border border-emerald-300 px-3 py-2 rounded-lg text-xs font-bold hover:bg-emerald-100 transition-colors cursor-pointer">
                    ✅ Marcar: Paciente Niega Alergias
                  </button>
                </form>

                <form action={agregarAlergia} className="space-y-3 pt-2 border-t">
                  <p className="text-xs font-bold text-slate-700">O registrar alergia conocida:</p>
                  <input type="hidden" name="episodeId" value={episode.id} />
                  <input name="allergen" required className="w-full px-3 py-2 border rounded-lg text-base md:text-sm text-slate-900" placeholder="Alérgeno (Ej. Penicilina, AINEs...)" />
                  <input name="reaction" className="w-full px-3 py-2 border rounded-lg text-base md:text-sm text-slate-900" placeholder="Reacción (opcional, ej. Edema, rash)" />
                  <button type="submit" className="w-full bg-red-600 text-white px-4 py-3 md:py-2 rounded-lg text-sm font-medium hover:bg-red-700 cursor-pointer">
                    Guardar Alergia
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Columna Derecha */}
          <div className="lg:col-span-2 space-y-6">
            <div className="print:hidden">
              <ChecklistTareas
                episodeId={episode.id}
                tareas={episode.tasks}
                nombres={nombres}
                roles={roles}
                puedeMarcar={permisos.puedeMarcarTareas}
                puedeEditar={permisos.puedeEditar}
                puedeAgregar={permisos.puedeRegistrar}
              />
            </div>

            {/* 4. REPORTES DE LABORATORIO */}
            {!esModoEmergencia && (
              <div className="print:hidden">
                <ReportesLaboratorio
                  episodeId={episode.id}
                  reportes={episode.labReports}
                  nombres={nombres}
                  roles={roles}
                  puedeRegistrar={permisos.puedeRegistrar}
                />
              </div>
            )}

            {/* 5. REPORTES DE ESTUDIOS */}
            {!esModoEmergencia && (
              <div className="print:hidden">
                <ReportesEstudios
                  episodeId={episode.id}
                  estudios={episode.studyReports}
                  nombres={nombres}
                  puedeRegistrar={permisos.puedeRegistrar}
                />
              </div>
            )}

            {/* Tendencia */}
            {!esModoMedicinaEstetica && (
            <div className="print:hidden">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                <h2 className="text-lg font-bold text-slate-800 border-b pb-2 mb-4">
                  {soloDiuresisInterconsulta
                    ? 'Control y Tendencia de Diuresis'
                    : ocultarPesoSignos
                      ? 'Tendencia de Signos Vitales y Diuresis'
                      : 'Tendencia de Signos Vitales, Peso y Diuresis'}
                </h2>
                <GraficasSignos
                  registros={registrosGrafica}
                  hideWeight={ocultarPesoSignos}
                  showDrainage={false}
                />
              </div>
            </div>
            )}

            {/* TABLA DE SIGNOS VITALES */}
            {!esModoMedicinaEstetica && (
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 overflow-x-auto print:border-none print:shadow-none print:p-0">
                <div className="flex justify-between items-center border-b pb-2 mb-4">
                  <h2 className="text-lg font-bold text-slate-800">
                    {soloDiuresisInterconsulta ? 'Historial de Diuresis' : 'Últimos Signos Vitales'}
                  </h2>
                  <BotonImprimirSignos bloqueado={suscripcionBloqueada} />
                </div>

                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 whitespace-nowrap">Fecha / Hora</th>
                      {!soloDiuresisInterconsulta && <th className="px-3 py-2">TA</th>}
                      {!soloDiuresisInterconsulta && <th className="px-3 py-2">FC</th>}
                      {!soloDiuresisInterconsulta && esModoCardiologia && <th className="px-3 py-2">FR</th>}
                      {!soloDiuresisInterconsulta && <th className="px-3 py-2">Temp</th>}
                      {!soloDiuresisInterconsulta && <th className="px-3 py-2">SpO2</th>}
                      {!soloDiuresisInterconsulta && <th className="px-3 py-2">Glucosa</th>}
                      {!ocultarPesoSignos && <th className="px-3 py-2">Peso</th>}
                      <th className="px-3 py-2 font-bold text-sky-800">Diuresis</th>
                      <th className="px-3 py-2">Registró</th>
                      {permisos.puedeRegistrar && <th className="px-3 py-2 text-right print:hidden">Editar</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {episode.vitals.map((v) => {
                      return (
                      <tr key={v.id} className="border-b hover:bg-slate-50">
                        <td className="px-3 py-2 text-slate-500 whitespace-nowrap">{fechaCorta(v.createdAt)}</td>
                        {!soloDiuresisInterconsulta && (
                          <td className={`px-3 py-2 font-medium ${esAnormal('sys', v.systolic) ? 'text-red-600 bg-red-50' : 'text-slate-800'}`}>
                            {v.systolic ? `${v.systolic}/${v.diastolic}` : '—'}
                          </td>
                        )}
                        {!soloDiuresisInterconsulta && <td className="px-3 py-2 text-slate-800">{v.heartRate ?? '—'}</td>}
                        {!soloDiuresisInterconsulta && esModoCardiologia && (
                          <td className="px-3 py-2 text-slate-800 tabular-nums">{v.respiratoryRate ?? '—'}</td>
                        )}
                        {!soloDiuresisInterconsulta && <td className="px-3 py-2 text-slate-800">{v.temperature ?? '—'}</td>}
                        {!soloDiuresisInterconsulta && <td className="px-3 py-2 text-slate-800">{v.oxygenSat ?? '—'}</td>}
                        {!soloDiuresisInterconsulta && (
                          <td
                            className={`px-3 py-2 font-medium tabular-nums ${
                              v.glucose !== null && v.glucose !== undefined && (v.glucose > 140 || v.glucose < 70)
                                ? 'text-amber-800 bg-amber-50 font-bold'
                                : 'text-slate-800'
                            }`}
                          >
                            {v.glucose !== null && v.glucose !== undefined ? `${v.glucose}` : '—'}
                          </td>
                        )}
                        {!ocultarPesoSignos && (
                          <td className="px-3 py-2 font-bold text-emerald-700">
                            {v.weight ? `${v.weight} ${v.weightUnit ?? 'kg'}` : '—'}
                          </td>
                        )}
                        <td className="px-3 py-2 font-bold text-sky-800">
                          {v.diuresis !== null && v.diuresis !== undefined ? `${v.diuresis} mL` : '—'}
                        </td>
                        <td className="px-3 py-2 text-slate-500 whitespace-nowrap">
                          <span>{nombres[v.recordedBy] ?? v.recordedBy}</span>
                          {v.updatedBy && (
                            <span className="block text-[10px] text-amber-700 font-medium">
                              Editado por {nombres[v.updatedBy] ?? v.updatedBy}
                            </span>
                          )}
                        </td>

                        {/* BOTÓN ✏️ PARA EDITAR TOMA */}
                        {permisos.puedeRegistrar && (
                          <td className="px-3 py-2 text-right print:hidden">
                            <details className="relative inline-block text-left">
                              <summary className="list-none cursor-pointer text-blue-600 hover:text-blue-800 font-semibold">
                                ✏️
                              </summary>
                              <div className="absolute right-0 mt-1 w-64 bg-white p-3 rounded-xl border border-slate-300 shadow-xl z-30">
                                <p className="text-xs font-bold text-slate-800 mb-2 border-b pb-1">
                                  Corregir toma de signos:
                                </p>
                                <form action={modificarSignosVitales} className="space-y-2">
                                  <input type="hidden" name="episodeId" value={episode.id} />
                                  <input type="hidden" name="vitalId" value={v.id} />
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <div>
                                      <label className="block text-[10px] text-slate-500">Sistólica:</label>
                                      <input name="systolic" defaultValue={v.systolic ?? ''} type="number" className="w-full px-1.5 py-1 border rounded text-xs" />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] text-slate-500">Diastólica:</label>
                                      <input name="diastolic" defaultValue={v.diastolic ?? ''} type="number" className="w-full px-1.5 py-1 border rounded text-xs" />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] text-slate-500">FC:</label>
                                      <input name="heartRate" defaultValue={v.heartRate ?? ''} type="number" className="w-full px-1.5 py-1 border rounded text-xs" />
                                    </div>
                                    {esModoCardiologia && (
                                      <div>
                                        <label className="block text-[10px] text-slate-500">FR:</label>
                                        <input name="respiratoryRate" defaultValue={v.respiratoryRate ?? ''} type="number" className="w-full px-1.5 py-1 border rounded text-xs" />
                                      </div>
                                    )}
                                    <div>
                                      <label className="block text-[10px] text-slate-500">Temp:</label>
                                      <input name="temperature" defaultValue={v.temperature ?? ''} type="number" step="0.1" className="w-full px-1.5 py-1 border rounded text-xs" />
                                    </div>
                                    {esModoCardiologia && (
                                      <div>
                                        <label className="block text-[10px] text-slate-500">SAT (%):</label>
                                        <input name="oxygenSat" defaultValue={v.oxygenSat ?? ''} type="number" className="w-full px-1.5 py-1 border rounded text-xs" />
                                      </div>
                                    )}
                                    {!soloDiuresisInterconsulta && (
                                      <div>
                                        <label className="block text-[10px] text-slate-500">Glucosa:</label>
                                        <input name="glucose" defaultValue={v.glucose ?? ''} type="number" className="w-full px-1.5 py-1 border rounded text-xs" />
                                      </div>
                                    )}
                                    {!ocultarPesoSignos && (
                                      <>
                                        <div>
                                          <label className="block text-[10px] text-slate-500">Peso:</label>
                                          <input name="weight" defaultValue={v.weight ?? ''} type="number" step="0.1" className="w-full px-1.5 py-1 border rounded text-xs" />
                                        </div>
                                        <div>
                                          <label className="block text-[10px] text-slate-500">Unidad:</label>
                                          <select name="weightUnit" defaultValue={v.weightUnit ?? 'kg'} className="w-full px-1 py-1 border rounded text-xs bg-white">
                                            <option value="kg">kg</option>
                                            <option value="lb">lb</option>
                                          </select>
                                        </div>
                                      </>
                                    )}
                                    <div className={ocultarPesoSignos ? 'col-span-2' : ''}>
                                      <label className="block text-[10px] text-slate-500">Diuresis (mL):</label>
                                      <input name="diuresis" defaultValue={v.diuresis ?? ''} type="number" className="w-full px-1.5 py-1 border rounded text-xs" />
                                    </div>
                                  </div>
                                  <button type="submit" className="w-full bg-slate-800 text-white text-xs py-1 rounded font-bold hover:bg-slate-900 mt-1 cursor-pointer">
                                    Guardar Corrección
                                  </button>
                                </form>
                              </div>
                            </details>
                          </td>
                        )}
                      </tr>
                      )
                    })}
                    {episode.vitals.length === 0 && (
                      <tr>
                        <td
                          colSpan={
                            soloDiuresisInterconsulta
                              ? 5
                              : (esModoCardiologia ? 11 : 10) - (ocultarPesoSignos ? 1 : 0)
                          }
                          className="text-center py-4 text-slate-400"
                        >
                          No hay registros aún.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* 6. EVOLUCIÓN */}
            {permisos.puedeRegistrar && (
              <div className="print:hidden">
                <FormularioNotaEvolucion episodeId={episode.id} action={guardarNota} />
              </div>
            )}

            {/* Historial de Notas */}
            <ListaEvoluciones
              episodeId={episode.id}
              notas={episode.notes.map((nota) => ({
                id: nota.id,
                content: nota.content,
                subjective: nota.subjective,
                objective: nota.objective,
                assessment: nota.assessment,
                plan: nota.plan,
                createdBy: nota.createdBy,
                createdAtFormatted: fechaHoraNota(nota.createdAt),
                updatedBy: nota.updatedBy ?? null,
                updatedAtFormatted: nota.updatedAt ? fechaHoraNota(nota.updatedAt) : null,
                puedeEditar:
                  permisos.puedeRegistrar &&
                  nota.createdBy.trim().toLowerCase() === ctx.user.email.trim().toLowerCase(),
              }))}
              nombres={nombres}
              roles={roles}
              etiquetasRol={ETIQUETA_ROL}
              action={editarNota}
            />
          </div>
        </div>
        </div>
      </div>
      </div>
    </div>
  )
}