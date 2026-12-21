import { prisma } from '@/lib/prisma'
import { logAudit } from '@/lib/audit'
import { ROLES_CLINICOS, ROLES_MEDICOS } from '@/lib/permisos'
import {
  type ConsultaImagingData,
  type ConsultaLabsData,
  type ConsultaNeurologiaData,
  type ConsultaRecetaItem,
  type SeccionConsultaKey,
  normalizarImagenesConsulta,
  normalizarLabsConsulta,
  normalizarNeurologiaConsulta,
  normalizarRecetasConsulta,
  parsearLabsEImagenesConsulta,
  puedeEditarNotasConsulta,
  serializarLabsEImagenesConsulta,
  tieneImagenesConsulta,
  tieneLaboratoriosConsulta,
  tieneNeurologiaConsulta,
  tieneNotasClinicasEscritas,
  tieneRecetasConsulta,
} from '@/lib/consultas-auth'
import { obtenerContextoResidencia, verificarEscrituraResidencia } from '@/lib/tenant'
import { esResidenciaPsiquiatria } from '@/lib/psiquiatria-bootstrap'
import { resolverTipoConsultaPsiquiatria, resolverTipoConsultaSedeEspecialidad, usaSedesMultiplesEspecialidad } from '@/lib/psiquiatria-sedes'
import {
  esModoPersonalUnico,
  esPlantillaConsultaBase,
  esTipoConsultaValidoEspecialidad,
  obtenerTipoConsultaPorDefecto,
  resolverEspecialidadClinica,
} from '@/lib/especialidad-clinica'
import { revalidatePath } from 'next/cache'

export type PayloadConsultaClinica = {
  consultationId: string
  accion?: 'guardar' | 'finalizar' | 'reabrir'
  visitType?: string
  consultationType?: string
  chiefComplaint?: string
  bloodPressure?: string | null
  heartRate?: string | number | null
  temperature?: string | number | null
  oxygenSat?: string | number | null
  weight?: string | number | null
  weightUnit?: string | null
  heightCm?: string | number | null
  historyIllness?: string | null
  physicalExam?: string | null
  diagnosis?: string | null
  treatmentPlan?: string | null
  labOrders?: string | null
  labs?: Partial<ConsultaLabsData> | null
  imaging?: Partial<ConsultaImagingData> | null
  recetas?: Partial<ConsultaRecetaItem>[] | null
  historiaPsiquiatricaAnterior?: string | null
  neurologia?: Partial<ConsultaNeurologiaData> | null
  notes?: string | null
  nextAppointment?: string | null
}

const ETIQUETAS_SECCION_AUDITORIA: Record<SeccionConsultaKey, string> = {
  antropometria: 'antropometría',
  signos: 'signos vitales',
  motivo: 'motivo / tipo',
  enfermedad: 'enfermedad actual',
  historiaPsiquiatrica: 'historia psiquiátrica anterior',
  neurologia: 'ficha neurológica y antecedentes',
  examen: 'examen físico',
  diagnostico: 'diagnóstico',
  receta: 'plan terapéutico / indicaciones',
  recetas: 'recetas / prescripción',
  laboratorio: 'laboratorios',
  imagenes: 'estudios de imágenes',
  notas: 'notas internas',
}

function aTextoOpcional(v: unknown): string | null {
  if (v === null || v === undefined) return null
  const s = String(v).trim()
  return s ? s : null
}

function aEnteroOpcional(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = typeof v === 'number' ? Math.trunc(v) : parseInt(String(v).trim(), 10)
  return Number.isFinite(n) ? n : null
}

function aDecimalOpcional(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = typeof v === 'number' ? v : parseFloat(String(v).trim())
  return Number.isFinite(n) ? n : null
}

export async function persistirConsultaClinica(payload: PayloadConsultaClinica): Promise<{
  ok: boolean
  error?: string
  statusCode?: number
  finalizada?: boolean
  reabierta?: boolean
  savedAtIso?: string
  changedSections?: SeccionConsultaKey[]
  authorName?: string
  authorRole?: string
  doctorId?: string | null
}> {
  const ctx = await obtenerContextoResidencia()
  if (!ctx?.user) {
    return { ok: false, statusCode: 401, error: 'Sesión expirada. Inicia sesión nuevamente.' }
  }
  if (ctx.user.mustChangePassword) {
    return {
      ok: false,
      statusCode: 403,
      error: 'Debes cambiar tu contraseña temporal antes de continuar.',
    }
  }
  if (ctx.adminSoloGestion) {
    return {
      ok: false,
      statusCode: 403,
      error:
        'Tu cuenta de Administrador en residencias con más de 2 usuarios es solo para gestión (usuarios, auditoría y pagos grupales). No puedes modificar pacientes ni expedientes.',
    }
  }
  if (!ROLES_CLINICOS.includes(ctx.user.role)) {
    return {
      ok: false,
      statusCode: 403,
      error: 'No tienes permisos clínicos para modificar consultas.',
    }
  }

  const consultationId = String(payload.consultationId ?? '').trim()
  if (!consultationId) {
    return { ok: false, statusCode: 400, error: 'Falta el identificador de la consulta.' }
  }

  const consulta = await prisma.consultation.findUnique({
    where: { id: consultationId },
    select: {
      id: true,
      residencyId: true,
      residency: {
        select: {
          interfaceMode: true,
          billingMode: true,
          name: true,
          specialty: true,
          slug: true,
          surgicalStatsExtra: true,
        },
      },
      patientId: true,
      status: true,
      visitType: true,
      consultationType: true,
      chiefComplaint: true,
      bloodPressure: true,
      heartRate: true,
      temperature: true,
      oxygenSat: true,
      weight: true,
      weightUnit: true,
      heightCm: true,
      historyIllness: true,
      physicalExam: true,
      diagnosis: true,
      treatmentPlan: true,
      labOrders: true,
      nextAppointment: true,
      notes: true,
      doctorId: true,
      doctorName: true,
      createdBy: true,
      updatedBy: true,
    },
  })

  if (!consulta) {
    return { ok: false, statusCode: 404, error: 'Consulta no encontrada.' }
  }

  if (!ctx.esSuperAdmin && (!ctx.residency || consulta.residencyId !== ctx.residency.id)) {
    return { ok: false, statusCode: 403, error: 'No tienes acceso a esta residencia.' }
  }

  const check = await verificarEscrituraResidencia(consulta.residencyId)
  if (!check.ok) {
    return { ok: false, statusCode: 403, error: check.error }
  }

  const accion = payload.accion ?? 'guardar'

  const esPsiquiatria = esResidenciaPsiquiatria(consulta.residency)
  const especialidad = resolverEspecialidadClinica(consulta.residency)
  const esConsultaUnico = esPlantillaConsultaBase(especialidad)
  const esPersonalUnico = esModoPersonalUnico(consulta.residency)
  const puedeEditarArchivado = esPersonalUnico || esPsiquiatria || esConsultaUnico

  if (!puedeEditarNotasConsulta(consulta, ctx.user, puedeEditarArchivado)) {
    const autor = consulta.doctorName || consulta.updatedBy || 'el médico autor'
    return {
      ok: false,
      statusCode: 403,
      error: `Esta consulta pertenece a ${autor}. No puedes modificar lo que otro médico registró en consulta.`,
    }
  }

  const bloqueoPorCierre =
    consulta.status === 'CANCELADA' || (consulta.status === 'COMPLETADA' && !puedeEditarArchivado)

  if (bloqueoPorCierre && accion !== 'reabrir') {
    return {
      ok: false,
      error: 'Esta consulta ya está cerrada y no admite modificaciones directas. Crea una nueva visita si el paciente regresó.',
    }
  }

  const chiefComplaint =
    payload.chiefComplaint !== undefined
      ? String(payload.chiefComplaint).trim()
      : consulta.chiefComplaint

  if (chiefComplaint.length < 2) {
    return { ok: false, error: 'El motivo de consulta es obligatorio.' }
  }

  const visitType =
    payload.visitType !== undefined
      ? String(payload.visitType).trim() || 'Primera vez'
      : consulta.visitType

  const tipoDefaultEsp = obtenerTipoConsultaPorDefecto(especialidad)
  const consultationTypeRaw =
    payload.consultationType !== undefined
      ? String(payload.consultationType).trim()
      : consulta.consultationType || tipoDefaultEsp
  const esSedeMarker =
    usaSedesMultiplesEspecialidad(especialidad) &&
    (consultationTypeRaw.endsWith('· Sede 2') || consultationTypeRaw.endsWith('· Sede 3'))
  const consultationType = esPsiquiatria
    ? resolverTipoConsultaPsiquiatria(consultationTypeRaw)
    : esConsultaUnico || esSedeMarker
      ? resolverTipoConsultaSedeEspecialidad(consultationTypeRaw, especialidad)
      : esTipoConsultaValidoEspecialidad(consultationTypeRaw, especialidad)
        ? consultationTypeRaw
        : consulta.consultationType || tipoDefaultEsp

  const bloodPressureRaw =
    payload.bloodPressure !== undefined ? aTextoOpcional(payload.bloodPressure) : consulta.bloodPressure
  if (bloodPressureRaw && bloodPressureRaw.length > 24) {
    return { ok: false, statusCode: 400, error: 'La presión arterial excede la longitud permitida.' }
  }
  const bloodPressure = bloodPressureRaw

  const heartRate =
    payload.heartRate !== undefined ? aEnteroOpcional(payload.heartRate) : consulta.heartRate
  if (heartRate !== null && (heartRate < 20 || heartRate > 300)) {
    return { ok: false, statusCode: 400, error: 'Frecuencia cardíaca fuera de rango clínico (20–300 lpm).' }
  }

  const temperature =
    payload.temperature !== undefined ? aDecimalOpcional(payload.temperature) : consulta.temperature
  if (temperature !== null && (temperature < 30 || temperature > 45)) {
    return { ok: false, statusCode: 400, error: 'Temperatura fuera de rango clínico (30–45 °C).' }
  }

  const oxygenSat =
    payload.oxygenSat !== undefined ? aEnteroOpcional(payload.oxygenSat) : consulta.oxygenSat
  if (oxygenSat !== null && (oxygenSat < 30 || oxygenSat > 100)) {
    return { ok: false, statusCode: 400, error: 'Saturación de oxígeno fuera de rango clínico (30–100%).' }
  }

  const weight =
    payload.weight !== undefined ? aDecimalOpcional(payload.weight) : consulta.weight
  if (weight !== null && (weight <= 0 || weight > 500)) {
    return { ok: false, statusCode: 400, error: 'El peso debe estar entre 0.1 y 500.' }
  }

  const weightUnit =
    payload.weightUnit !== undefined
      ? String(payload.weightUnit ?? 'kg').trim() === 'lb'
        ? 'lb'
        : 'kg'
      : consulta.weightUnit ?? 'kg'

  const heightCm =
    payload.heightCm !== undefined ? aDecimalOpcional(payload.heightCm) : consulta.heightCm
  if (heightCm !== null && (heightCm < 20 || heightCm > 260)) {
    return { ok: false, statusCode: 400, error: 'La talla debe estar entre 20 y 260 cm.' }
  }

  const historyIllness =
    payload.historyIllness !== undefined
      ? aTextoOpcional(payload.historyIllness)
      : consulta.historyIllness
  const physicalExam =
    payload.physicalExam !== undefined ? aTextoOpcional(payload.physicalExam) : consulta.physicalExam
  const diagnosis =
    payload.diagnosis !== undefined ? aTextoOpcional(payload.diagnosis) : consulta.diagnosis
  const treatmentPlan =
    payload.treatmentPlan !== undefined
      ? aTextoOpcional(payload.treatmentPlan)
      : consulta.treatmentPlan

  const parsedAnterior = parsearLabsEImagenesConsulta(consulta.labOrders)
  const usaLabsEImagenes =
    payload.labs !== undefined ||
    payload.imaging !== undefined ||
    payload.recetas !== undefined ||
    payload.historiaPsiquiatricaAnterior !== undefined ||
    payload.neurologia !== undefined
  const labsNuevos =
    payload.labs !== undefined ? normalizarLabsConsulta(payload.labs) : parsedAnterior.labs
  const imagingNuevos =
    payload.imaging !== undefined ? normalizarImagenesConsulta(payload.imaging) : parsedAnterior.imaging
  const recetasNuevas =
    payload.recetas !== undefined ? normalizarRecetasConsulta(payload.recetas) : parsedAnterior.recetas
  const historiaPsiquiatricaNueva =
    payload.historiaPsiquiatricaAnterior !== undefined
      ? aTextoOpcional(payload.historiaPsiquiatricaAnterior) ?? ''
      : parsedAnterior.historiaPsiquiatricaAnterior
  const neurologiaNueva =
    payload.neurologia !== undefined
      ? normalizarNeurologiaConsulta(payload.neurologia)
      : parsedAnterior.neurologia

  const labOrders = usaLabsEImagenes
    ? serializarLabsEImagenesConsulta(
        labsNuevos,
        imagingNuevos,
        parsedAnterior.legacyOrders,
        historiaPsiquiatricaNueva,
        recetasNuevas,
        neurologiaNueva
      )
    : payload.labOrders !== undefined
      ? aTextoOpcional(payload.labOrders)
      : consulta.labOrders

  const notes = payload.notes !== undefined ? aTextoOpcional(payload.notes) : consulta.notes

  let nextAppointment = consulta.nextAppointment
  if (payload.nextAppointment !== undefined) {
    const nextStr = String(payload.nextAppointment ?? '').trim()
    if (!nextStr) {
      nextAppointment = null
    } else {
      let parsed: Date
      if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(nextStr)) {
        parsed = new Date(`${nextStr}:00-04:00`)
      } else if (/^\d{4}-\d{2}-\d{2}$/.test(nextStr)) {
        parsed = new Date(`${nextStr}T09:00:00-04:00`)
      } else {
        parsed = new Date(nextStr)
      }
      if (Number.isNaN(parsed.getTime())) {
        return { ok: false, error: 'La fecha de próxima cita no es válida.' }
      }
      nextAppointment = parsed
    }
  }

  // Detectar exactamente qué acápites cambiaron para registrar su autoría y trazabilidad
  const changedSections: SeccionConsultaKey[] = []
  const oldDiff: Record<string, unknown> = {}
  const newDiff: Record<string, unknown> = {}

  const track = (sec: SeccionConsultaKey, field: string, oldVal: unknown, newVal: unknown) => {
    const o = oldVal instanceof Date ? oldVal.toISOString() : (oldVal ?? null)
    const n = newVal instanceof Date ? newVal.toISOString() : (newVal ?? null)
    if (o !== n) {
      oldDiff[field] = o
      newDiff[field] = n
      if (!changedSections.includes(sec)) {
        changedSections.push(sec)
      }
    }
  }

  track('signos', 'bloodPressure', consulta.bloodPressure, bloodPressure)
  track('signos', 'heartRate', consulta.heartRate, heartRate)
  track('signos', 'temperature', consulta.temperature, temperature)
  track('signos', 'oxygenSat', consulta.oxygenSat, oxygenSat)

  track('antropometria', 'weight', consulta.weight, weight)
  track('antropometria', 'weightUnit', consulta.weightUnit ?? 'kg', weightUnit)
  track('antropometria', 'heightCm', consulta.heightCm, heightCm)

  track('motivo', 'visitType', consulta.visitType, visitType)
  track('motivo', 'consultationType', consulta.consultationType || 'Consulta general', consultationType)
  track('motivo', 'chiefComplaint', consulta.chiefComplaint, chiefComplaint)
  track('motivo', 'nextAppointment', consulta.nextAppointment, nextAppointment)

  track('enfermedad', 'historyIllness', consulta.historyIllness, historyIllness)
  track('examen', 'physicalExam', consulta.physicalExam, physicalExam)
  track('diagnostico', 'diagnosis', consulta.diagnosis, diagnosis)
  track('receta', 'treatmentPlan', consulta.treatmentPlan, treatmentPlan)

  if (usaLabsEImagenes) {
    const labsOldChanged: Record<string, unknown> = {}
    const labsNewChanged: Record<string, unknown> = {}
    for (const k of Object.keys(labsNuevos) as (keyof ConsultaLabsData)[]) {
      const prevVal = parsedAnterior.labs[k]
      const nextVal = labsNuevos[k]
      const diff = Array.isArray(prevVal) || Array.isArray(nextVal)
        ? JSON.stringify(prevVal) !== JSON.stringify(nextVal)
        : prevVal !== nextVal
      if (diff) {
        labsOldChanged[k] = prevVal
        labsNewChanged[k] = nextVal
      }
    }
    if (Object.keys(labsNewChanged).length > 0) {
      oldDiff.labs = labsOldChanged
      newDiff.labs = labsNewChanged
      changedSections.push('laboratorio')
    }

    const imgOldChanged: Record<string, unknown> = {}
    const imgNewChanged: Record<string, unknown> = {}
    for (const k of Object.keys(imagingNuevos) as (keyof ConsultaImagingData)[]) {
      const prevVal = parsedAnterior.imaging[k]
      const nextVal = imagingNuevos[k]
      const diff = Array.isArray(prevVal) || Array.isArray(nextVal)
        ? JSON.stringify(prevVal) !== JSON.stringify(nextVal)
        : prevVal !== nextVal
      if (diff) {
        imgOldChanged[k] = prevVal
        imgNewChanged[k] = nextVal
      }
    }
    if (Object.keys(imgNewChanged).length > 0) {
      oldDiff.imaging = imgOldChanged
      newDiff.imaging = imgNewChanged
      changedSections.push('imagenes')
    }

    if (JSON.stringify(parsedAnterior.recetas) !== JSON.stringify(recetasNuevas)) {
      oldDiff.recetas = parsedAnterior.recetas
      newDiff.recetas = recetasNuevas
      changedSections.push('recetas')
    }

    if (JSON.stringify(parsedAnterior.neurologia) !== JSON.stringify(neurologiaNueva)) {
      oldDiff.neurologia = parsedAnterior.neurologia
      newDiff.neurologia = neurologiaNueva
      changedSections.push('neurologia')
    }

    track(
      'historiaPsiquiatrica',
      'historiaPsiquiatricaAnterior',
      parsedAnterior.historiaPsiquiatricaAnterior || null,
      historiaPsiquiatricaNueva || null
    )
  } else {
    track('laboratorio', 'labOrders', consulta.labOrders, labOrders)
  }

  track('notas', 'notes', consulta.notes, notes)

  const nuevoEstado =
    accion === 'finalizar'
      ? 'COMPLETADA'
      : accion === 'reabrir'
        ? 'EN_CONSULTA'
        : consulta.status === 'PROGRAMADA' || consulta.status === 'EN_SALA'
          ? 'EN_CONSULTA'
          : consulta.status

  const statusCambio = nuevoEstado !== consulta.status
  if (statusCambio) {
    oldDiff.status = consulta.status
    newDiff.status = nuevoEstado
  }

  if (changedSections.length === 0 && !statusCambio && accion === 'guardar') {
    return {
      ok: true,
      savedAtIso: new Date().toISOString(),
      changedSections: [],
      authorName: ctx.user.fullName,
      authorRole: String(ctx.user.role),
      doctorId: consulta.doctorId,
    }
  }

  const yaTieneNotas = tieneNotasClinicasEscritas(consulta)
  const escribeNotasClinicas = Boolean(
    historyIllness ||
      historiaPsiquiatricaNueva ||
      physicalExam ||
      diagnosis ||
      treatmentPlan ||
      tieneRecetasConsulta(recetasNuevas) ||
      tieneNeurologiaConsulta(neurologiaNueva) ||
      tieneLaboratoriosConsulta(labsNuevos) ||
      tieneImagenesConsulta(imagingNuevos) ||
      notes ||
      accion === 'finalizar'
  )

  const esMedicoOAdmin = ROLES_MEDICOS.includes(ctx.user.role) || ctx.user.role === 'ADMIN'
  const asignarAutor =
    !consulta.doctorId &&
    esMedicoOAdmin &&
    (escribeNotasClinicas ||
      changedSections.some((s) => s !== 'signos' && s !== 'antropometria') ||
      !yaTieneNotas)

  const updated = await prisma.consultation.update({
    where: { id: consultationId },
    data: {
      visitType,
      consultationType,
      chiefComplaint,
      bloodPressure,
      heartRate,
      temperature,
      oxygenSat,
      weight,
      weightUnit,
      heightCm,
      historyIllness,
      physicalExam,
      diagnosis,
      treatmentPlan,
      labOrders,
      nextAppointment,
      notes,
      status: nuevoEstado,
      updatedBy: ctx.user.email,
      ...(asignarAutor ? { doctorId: ctx.user.id, doctorName: ctx.user.fullName } : {}),
    },
    select: {
      updatedAt: true,
      doctorId: true,
    },
  })

  const seccionesEtiquetadas = changedSections.map(
    (s) => ETIQUETAS_SECCION_AUDITORIA[s] ?? s
  )

  await logAudit({
    actorId: ctx.user.id,
    actorRole: String(ctx.user.role),
    action: 'update',
    entity: 'consultation',
    entityId: consultationId,
    patientId: consulta.patientId,
    oldValue: Object.keys(oldDiff).length > 0 ? oldDiff : null,
    newValue: {
      ...newDiff,
      changedSections,
      authorName: ctx.user.fullName,
      authorRole: String(ctx.user.role),
    },
    reason:
      accion === 'finalizar'
        ? 'Consulta médica finalizada y firmada'
        : accion === 'reabrir'
          ? 'Consulta reabierta por su médico autor'
          : `Actualización automática de consulta (${seccionesEtiquetadas.join(', ') || 'estado'})`,
  })

  revalidatePath('/dashboard')
  revalidatePath(`/dashboard/consultas/${consultationId}`)

  return {
    ok: true,
    finalizada: accion === 'finalizar',
    reabierta: accion === 'reabrir',
    savedAtIso: updated.updatedAt.toISOString(),
    changedSections,
    authorName: ctx.user.fullName,
    authorRole: String(ctx.user.role),
    doctorId: updated.doctorId,
  }
}
