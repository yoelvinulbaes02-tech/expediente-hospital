import { sanitizarFotosClinicas, type FotoClinicaItem } from '@/lib/fotos-clinicas'

export const ROLES_CLINICOS_CONSULTA: readonly string[] = [
  'SUPERADMIN',
  'ADMIN',
  'DOCTOR',
  'RESIDENT',
  'NURSE',
  'LAB',
]

export const ROLES_MEDICOS_CONSULTA: readonly string[] = ['DOCTOR', 'RESIDENT']

export const ETIQUETA_ROL_CLINICO: Record<string, string> = {
  SUPERADMIN: 'Superadmin',
  ADMIN: 'Admin / Dirección',
  DOCTOR: 'Médico',
  RESIDENT: 'Residente',
  NURSE: 'Enfermería',
  LAB: 'Laboratorio',
  READONLY: 'Solo lectura',
}

export function etiquetaRolClinico(rol?: string | null): string {
  if (!rol) return 'Personal clínico'
  return ETIQUETA_ROL_CLINICO[rol] ?? rol
}

export type SeccionConsultaKey =
  | 'antropometria'
  | 'signos'
  | 'motivo'
  | 'enfermedad'
  | 'historiaPsiquiatrica'
  | 'neurologia'
  | 'examen'
  | 'diagnostico'
  | 'receta'
  | 'recetas'
  | 'laboratorio'
  | 'imagenes'
  | 'notas'

export type SeccionAutorMeta = {
  byName: string
  byRole: string
  atIso: string
}

export type MapaMetaSecciones = Partial<Record<SeccionConsultaKey, SeccionAutorMeta>>

export type ConsultaLabReportItem = {
  id: string
  category: string
  testName: string
  sampleDate: string
  result: string
  isImportant?: boolean
}

export type ConsultaStudyReportItem = {
  id: string
  studyType: string
  title: string
  studyDate: string
  result: string
  photos?: FotoClinicaItem[]
}

export type ConsultaRecetaItem = {
  id: string
  medication: string
  dose: string
  route: string
  frequency: string
  duration: string
  quantity: string
  instructions: string
  createdAt?: string
}

export type ConsultaLabsData = {
  date: string
  hgb: string
  hct: string
  creatinine: string
  urea: string
  glucose: string
  potassium: string
  ego: string
  detail: string
  reports: ConsultaLabReportItem[]
}

export type ConsultaImagingData = {
  date: string
  sonography: string
  xray: string
  ctMri: string
  other: string
  studies: ConsultaStudyReportItem[]
}

export type ConsultaNeurologiaData = {
  numeroAutorizacion: string
  dominancia: string
  ocupacion: string
  nacionalidad: string
  antecedentesPP: string
  antecedentesMedicamentosos: string
  antecedentesFamiliares: string
  antecedentesQx: string
  alergias: string
  transfusiones: string
  antecedentesTraumaticos: string
  toxicos: string
  revisionPorSistemas: string
}

export const NEUROLOGIA_TEMPLATE_DEFAULTS: ConsultaNeurologiaData = {
  numeroAutorizacion: '',
  dominancia: 'diestra.',
  ocupacion: '',
  nacionalidad: 'dominicana.',
  antecedentesPP: 'negados.',
  antecedentesMedicamentosos: 'negados.',
  antecedentesFamiliares: 'negados.',
  antecedentesQx: 'negados.',
  alergias: 'negados.',
  transfusiones: 'negados.',
  antecedentesTraumaticos: 'negados.',
  toxicos: 'negados.',
  revisionPorSistemas: 'Negados.',
}

export function neurologiaVacia(): ConsultaNeurologiaData {
  return { ...NEUROLOGIA_TEMPLATE_DEFAULTS }
}

export function normalizarNeurologiaConsulta(
  raw?: Partial<ConsultaNeurologiaData> | null
): ConsultaNeurologiaData {
  const s = (val: unknown, fallback: string, maxLen = 400) => {
    if (typeof val !== 'string') return fallback
    return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen)
  }
  return {
    numeroAutorizacion: s(raw?.numeroAutorizacion, '', 80),
    dominancia: s(raw?.dominancia, '', 60),
    ocupacion: s(raw?.ocupacion, '', 100),
    nacionalidad: s(raw?.nacionalidad, '', 80),
    antecedentesPP: s(raw?.antecedentesPP, '', 600),
    antecedentesMedicamentosos: s(raw?.antecedentesMedicamentosos, '', 600),
    antecedentesFamiliares: s(raw?.antecedentesFamiliares, '', 600),
    antecedentesQx: s(raw?.antecedentesQx, '', 600),
    alergias: s(raw?.alergias, '', 400),
    transfusiones: s(raw?.transfusiones, '', 400),
    antecedentesTraumaticos: s(raw?.antecedentesTraumaticos, '', 600),
    toxicos: s(raw?.toxicos, '', 400),
    revisionPorSistemas: s(raw?.revisionPorSistemas, '', 1200),
  }
}

export function tieneNeurologiaConsulta(data?: ConsultaNeurologiaData | null): boolean {
  if (!data) return false
  return Object.values(data).some((v) => typeof v === 'string' && v.trim().length > 0)
}

export function construirTextoPlantillaNeurologia(params: {
  nombre: string
  edad?: number | string | null
  cedula?: string | null
  fecha: string
  neurologia: ConsultaNeurologiaData
  hea?: string | null
  examenNeurologico?: string | null
  dx?: string | null
  plan?: string | null
}): string {
  const n = params.neurologia
  const val = (v: string | null | undefined, fallback = '') => (v ?? '').trim() || fallback
  const edadStr =
    params.edad !== null && params.edad !== undefined && String(params.edad).trim() !== ''
      ? `${params.edad} A.`
      : ''

  return [
    `Nombre: ${params.nombre}        Edad: ${edadStr}`,
    `Cedula: ${val(params.cedula)}`,
    `Fecha: ${params.fecha}`,
    `No. Autorización: ${val(n.numeroAutorizacion)}`,
    '',
    `Dominancia: ${val(n.dominancia, 'diestra.')}`,
    `Ocupación: ${val(n.ocupacion)}`,
    `Nacionalidad: ${val(n.nacionalidad, 'dominicana.')}`,
    '',
    `Antecedentes PP: ${val(n.antecedentesPP, 'negados.')}`,
    `Antecedentes Medicamentosos: ${val(n.antecedentesMedicamentosos, 'negados.')}`,
    `Antecedentes Familiares: ${val(n.antecedentesFamiliares, 'negados.')}`,
    `Antecedentes Qx: ${val(n.antecedentesQx, 'negados.')}`,
    `Alergias: ${val(n.alergias, 'negados.')}`,
    `Transfusiones: ${val(n.transfusiones, 'negados.')}`,
    `Antecedentes Traumaticos: ${val(n.antecedentesTraumaticos, 'negados.')}`,
    `Toxicos: ${val(n.toxicos, 'negados.')}`,
    '',
    'HEA:',
    val(params.hea),
    '',
    'Revisión por sistemas:',
    val(n.revisionPorSistemas, 'Negados.'),
    '',
    `Examen neurológico: ${val(params.examenNeurologico, 'fisiologico.')}`,
    '',
    `Dx: ${val(params.dx)}`,
    '',
    `Plan: ${val(params.plan)}`,
  ].join('\n')
}

export function labsVacios(): ConsultaLabsData {
  return {
    date: '',
    hgb: '',
    hct: '',
    creatinine: '',
    urea: '',
    glucose: '',
    potassium: '',
    ego: '',
    detail: '',
    reports: [],
  }
}

export function imagenesVacias(): ConsultaImagingData {
  return {
    date: '',
    sonography: '',
    xray: '',
    ctMri: '',
    other: '',
    studies: [],
  }
}

function limpiarTexto(v: unknown): string {
  return typeof v === 'string' ? v.trim() : ''
}

function normalizarReportesLab(raw: unknown): ConsultaLabReportItem[] {
  if (!Array.isArray(raw)) return []
  const items: ConsultaLabReportItem[] = []
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue
    const obj = r as Partial<ConsultaLabReportItem>
    const testName = limpiarTexto(obj.testName)
    const result = limpiarTexto(obj.result)
    if (!testName || !result) continue
    items.push({
      id: limpiarTexto(obj.id) || `lab-${items.length + 1}-${Date.now()}`,
      category: limpiarTexto(obj.category) || 'OTRAS ANALÍTICAS',
      testName,
      sampleDate: limpiarTexto(obj.sampleDate),
      result,
      isImportant: Boolean(obj.isImportant),
    })
  }
  return items
}

function normalizarEstudiosImagen(raw: unknown): ConsultaStudyReportItem[] {
  if (!Array.isArray(raw)) return []
  const items: ConsultaStudyReportItem[] = []
  for (const s of raw) {
    if (!s || typeof s !== 'object') continue
    const obj = s as Partial<ConsultaStudyReportItem>
    const title = limpiarTexto(obj.title)
    const result = limpiarTexto(obj.result)
    const photos = sanitizarFotosClinicas(obj.photos)
    if (!title && !result && photos.length === 0) continue
    items.push({
      id: limpiarTexto(obj.id) || `est-${items.length + 1}-${Date.now()}`,
      studyType: limpiarTexto(obj.studyType) || 'Sonografía',
      title: title || limpiarTexto(obj.studyType) || 'Estudio',
      studyDate: limpiarTexto(obj.studyDate),
      result,
      ...(photos.length > 0 ? { photos } : {}),
    })
  }
  return items
}

export function normalizarRecetasConsulta(raw: unknown): ConsultaRecetaItem[] {
  if (!Array.isArray(raw)) return []
  const items: ConsultaRecetaItem[] = []
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue
    const obj = r as Partial<ConsultaRecetaItem>
    const medication = limpiarTexto(obj.medication)
    if (!medication) continue
    items.push({
      id: limpiarTexto(obj.id) || `rx-${items.length + 1}-${Date.now()}`,
      medication,
      dose: limpiarTexto(obj.dose),
      route: limpiarTexto(obj.route) || 'Oral',
      frequency: limpiarTexto(obj.frequency),
      duration: limpiarTexto(obj.duration),
      quantity: limpiarTexto(obj.quantity),
      instructions: limpiarTexto(obj.instructions),
      ...(limpiarTexto(obj.createdAt) ? { createdAt: limpiarTexto(obj.createdAt) } : {}),
    })
  }
  return items
}

export function tieneRecetasConsulta(recetas?: ConsultaRecetaItem[] | null): boolean {
  return Array.isArray(recetas) && recetas.length > 0
}

export function normalizarLabsConsulta(raw?: Partial<ConsultaLabsData> | null): ConsultaLabsData {
  return {
    date: limpiarTexto(raw?.date),
    hgb: limpiarTexto(raw?.hgb),
    hct: limpiarTexto(raw?.hct),
    creatinine: limpiarTexto(raw?.creatinine),
    urea: limpiarTexto(raw?.urea),
    glucose: limpiarTexto(raw?.glucose),
    potassium: limpiarTexto(raw?.potassium),
    ego: limpiarTexto(raw?.ego),
    detail: limpiarTexto(raw?.detail),
    reports: normalizarReportesLab(raw?.reports),
  }
}

export function normalizarImagenesConsulta(
  raw?: Partial<ConsultaImagingData> | null
): ConsultaImagingData {
  return {
    date: limpiarTexto(raw?.date),
    sonography: limpiarTexto(raw?.sonography),
    xray: limpiarTexto(raw?.xray),
    ctMri: limpiarTexto(raw?.ctMri),
    other: limpiarTexto(raw?.other),
    studies: normalizarEstudiosImagen(raw?.studies),
  }
}

export function tieneLaboratoriosConsulta(labs: ConsultaLabsData): boolean {
  return Boolean(
    labs.date ||
      labs.hgb ||
      labs.hct ||
      labs.creatinine ||
      labs.urea ||
      labs.glucose ||
      labs.potassium ||
      labs.ego ||
      labs.detail ||
      (labs.reports && labs.reports.length > 0)
  )
}

export function tieneImagenesConsulta(imaging: ConsultaImagingData): boolean {
  return Boolean(
    imaging.date ||
      imaging.sonography ||
      imaging.xray ||
      imaging.ctMri ||
      imaging.other ||
      (imaging.studies && imaging.studies.length > 0)
  )
}

export function parsearLabsEImagenesConsulta(raw?: string | null): {
  labs: ConsultaLabsData
  imaging: ConsultaImagingData
  recetas: ConsultaRecetaItem[]
  historiaPsiquiatricaAnterior: string
  neurologia: ConsultaNeurologiaData
  legacyOrders?: string
} {
  const texto = (raw ?? '').trim()
  if (!texto) {
    return {
      labs: labsVacios(),
      imaging: imagenesVacias(),
      recetas: [],
      historiaPsiquiatricaAnterior: '',
      neurologia: neurologiaVacia(),
    }
  }

  if (texto.startsWith('{')) {
    try {
      const parsed = JSON.parse(texto) as {
        __v?: number
        labs?: Partial<ConsultaLabsData>
        imaging?: Partial<ConsultaImagingData>
        recetas?: Partial<ConsultaRecetaItem>[]
        historiaPsiquiatricaAnterior?: string
        neurologia?: Partial<ConsultaNeurologiaData>
        legacyOrders?: string
      }
      if (parsed && typeof parsed === 'object' && parsed.__v === 2) {
        return {
          labs: normalizarLabsConsulta(parsed.labs),
          imaging: normalizarImagenesConsulta(parsed.imaging),
          recetas: normalizarRecetasConsulta(parsed.recetas),
          historiaPsiquiatricaAnterior: limpiarTexto(parsed.historiaPsiquiatricaAnterior),
          neurologia: parsed.neurologia
            ? normalizarNeurologiaConsulta(parsed.neurologia)
            : neurologiaVacia(),
          legacyOrders: limpiarTexto(parsed.legacyOrders) || undefined,
        }
      }
    } catch {
      // Continuar como texto heredado si no es JSON válido
    }
  }

  return {
    labs: labsVacios(),
    imaging: imagenesVacias(),
    recetas: [],
    historiaPsiquiatricaAnterior: '',
    neurologia: neurologiaVacia(),
    legacyOrders: texto,
  }
}

export function serializarLabsEImagenesConsulta(
  labsInput?: Partial<ConsultaLabsData> | null,
  imagingInput?: Partial<ConsultaImagingData> | null,
  legacyOrders?: string | null,
  historiaPsiquiatricaInput?: string | null,
  recetasInput?: Partial<ConsultaRecetaItem>[] | null,
  neurologiaInput?: Partial<ConsultaNeurologiaData> | null
): string | null {
  const labs = normalizarLabsConsulta(labsInput)
  const imaging = normalizarImagenesConsulta(imagingInput)
  const recetas = normalizarRecetasConsulta(recetasInput)
  const legacy = limpiarTexto(legacyOrders)
  const historiaPsiquiatrica = limpiarTexto(historiaPsiquiatricaInput)
  const neurologia = neurologiaInput ? normalizarNeurologiaConsulta(neurologiaInput) : null
  const guardarNeuro = Boolean(neurologia && tieneNeurologiaConsulta(neurologia))

  if (
    !tieneLaboratoriosConsulta(labs) &&
    !tieneImagenesConsulta(imaging) &&
    !tieneRecetasConsulta(recetas) &&
    !historiaPsiquiatrica &&
    !guardarNeuro &&
    !legacy
  ) {
    return null
  }

  return JSON.stringify({
    __v: 2,
    labs,
    imaging,
    ...(recetas.length > 0 ? { recetas } : {}),
    ...(historiaPsiquiatrica ? { historiaPsiquiatricaAnterior: historiaPsiquiatrica } : {}),
    ...(guardarNeuro && neurologia ? { neurologia } : {}),
    ...(legacy ? { legacyOrders: legacy } : {}),
  })
}

export type AntecedentesConsultaState = {
  pathological: string
  surgical: string
  medications: string
  family: string
  habits: string
  psychiatricPast?: string
  psychiatricFamily?: string
  transfusions?: string
  traumatic?: string
  others?: string
  authorName: string | null
  authorRole: string | null
  updatedAtIso: string | null
}

export function parsearAntecedentesFamiliaPsiquiatria(raw?: string | null): {
  family: string
  psychiatricPast: string
  psychiatricFamily: string
  transfusions: string
  traumatic: string
  others: string
} {
  const texto = (raw ?? '').trim()
  if (!texto) {
    return {
      family: '',
      psychiatricPast: '',
      psychiatricFamily: '',
      transfusions: '',
      traumatic: '',
      others: '',
    }
  }
  if (texto.startsWith('{')) {
    try {
      const parsed = JSON.parse(texto) as {
        __v?: number
        family?: string
        psychiatricPast?: string
        psychiatricFamily?: string
        transfusions?: string
        traumatic?: string
        others?: string
      }
      if (parsed && typeof parsed === 'object' && parsed.__v === 2) {
        return {
          family: limpiarTexto(parsed.family),
          psychiatricPast: limpiarTexto(parsed.psychiatricPast),
          psychiatricFamily: limpiarTexto(parsed.psychiatricFamily),
          transfusions: limpiarTexto(parsed.transfusions),
          traumatic: limpiarTexto(parsed.traumatic),
          others: limpiarTexto(parsed.others),
        }
      }
    } catch {
      // Texto plano heredado
    }
  }
  return {
    family: texto,
    psychiatricPast: '',
    psychiatricFamily: '',
    transfusions: '',
    traumatic: '',
    others: '',
  }
}

export function serializarAntecedentesFamiliaPsiquiatria(
  familyInput?: string | null,
  psychiatricPastInput?: string | null,
  psychiatricFamilyInput?: string | null,
  transfusionsInput?: string | null,
  traumaticInput?: string | null,
  othersInput?: string | null
): string | null {
  const family = limpiarTexto(familyInput)
  const psychiatricPast = limpiarTexto(psychiatricPastInput)
  const psychiatricFamily = limpiarTexto(psychiatricFamilyInput)
  const transfusions = limpiarTexto(transfusionsInput)
  const traumatic = limpiarTexto(traumaticInput)
  const others = limpiarTexto(othersInput)

  if (!psychiatricPast && !psychiatricFamily && !transfusions && !traumatic && !others) {
    return family || null
  }

  return JSON.stringify({
    __v: 2,
    family,
    psychiatricPast,
    psychiatricFamily,
    ...(transfusions ? { transfusions } : {}),
    ...(traumatic ? { traumatic } : {}),
    ...(others ? { others } : {}),
  })
}

export const TIPOS_CONSULTA_EXTERNA = [
  'Consulta general',
  'Glomerulopatías',
  'Biopsias',
  'Pre-diálisis',
  'Hemodiálisis',
] as const

export type TipoConsultaExterna = (typeof TIPOS_CONSULTA_EXTERNA)[number]

export function toDateInputValue(raw?: string | null): string {
  const v = (raw ?? '').trim()
  if (!v || v.toLowerCase() === 'pendiente') return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v
  const m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/)
  if (m) {
    const day = m[1].padStart(2, '0')
    const month = m[2].padStart(2, '0')
    const year = m[3].length === 2 ? `20${m[3]}` : m[3]
    return `${year}-${month}-${day}`
  }
  return ''
}

export function formatFechaIsoDisplay(raw?: string | null, fallback = '—'): string {
  const v = (raw ?? '').trim()
  if (!v) return fallback
  if (v.toLowerCase() === 'pendiente') return 'Pendiente'
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [y, m, d] = v.split('-')
    return `${d}/${m}/${y}`
  }
  return v
}

export const ANALITICAS_BIOPSIA = ['Completo', 'Pendiente'] as const

export const AGUJA_BIOPSIA = [
  'Utilizar la del centro',
  'Disponible en el centro',
  'Externa',
  'Pendiente',
] as const

export const KIT_BIOPSIA = ['Pendiente', 'Listo'] as const

export const ARS_BIOPSIA = [
  'Pendiente',
  'En proceso',
  'Autorizada',
  'Privado',
] as const

export type BiopsyRecordItem = {
  id: string
  patientId: string | null
  status: 'agendada' | 'realizada'
  patientName: string
  phone: string | null
  labsStatus: string | null
  needleStatus: string | null
  kitStatus: string | null
  scheduledDate: string | null
  senasaAuth: string | null
  note: string | null
  performedDate: string | null
  complications: string | null
  report: string | null
  highlightTag: 'normal' | 'programada' | 'alerta' | 'completada'
  createdByName: string
  createdByRole: string
  createdAt: string
  updatedByName: string | null
  updatedByRole: string | null
  updatedAt: string | null
  performedByName: string | null
  performedByRole: string | null
  performedAt: string | null
}

export type OutpatientHemodialysisItem = {
  id: string
  patientId: string | null
  firstName: string
  lastName: string
  expedienteNumber: string | null
  age: number | null
  sex: string | null
  phone: string | null
  cedula: string | null
  bloodType: string | null
  diagnosisAndTime: string | null
  medications: string | null
  allergies: string | null
  allergyReaction: string | null
  transfusions: string | null
  referredFromCenter: string | null
  firstTimeInCenter: string | null
  otherDialysisModality: string | null
  pathologicalHistory: string | null
  surgicalHistory: string | null
  familyHistory: string | null
  habitCoffee: string | null
  habitTobacco: string | null
  habitAlcohol: string | null
  habitDrugs: string | null
  habitOther: string | null
  viralHiv: string | null
  viralHbsag: string | null
  viralHvc: string | null
  labHgb: string | null
  labHct: string | null
  labUrea: string | null
  labCr: string | null
  labK: string | null
  labBloodType: string | null
  labOther: string | null
  imagingSonography: string | null
  imagingCt: string | null
  imagingOther: string | null
  accessAvFistula: string | null
  accessGraft: string | null
  accessTunneledCatheter: string | null
  accessFavi: string | null
  clinicalNotes: string | null
  isActive: boolean
  createdByName: string
  createdByRole: string
  createdAt: string
  updatedByName: string | null
  updatedByRole: string | null
  updatedAt: string | null
}

export type HistorialVisitaResumen = {
  id: string
  consultationDate: string
  status: string
  visitType: string
  consultationType?: string | null
  doctorId: string | null
  doctorName: string | null
  doctorRole: string | null
  chiefComplaint: string
  bloodPressure: string | null
  heartRate: number | null
  temperature: number | null
  oxygenSat: number | null
  weight: number | null
  weightUnit: string | null
  heightCm: number | null
  historyIllness: string | null
  physicalExam: string | null
  diagnosis: string | null
  treatmentPlan: string | null
  labOrders: string | null
  notes: string | null
}

export function normalizarTextoClinico(texto?: string | null): string {
  return (texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function normalizarNombreCompleto(
  firstName?: string | null,
  lastName?: string | null
): string {
  return normalizarTextoClinico(`${firstName ?? ''} ${lastName ?? ''}`)
}

export function tieneNotasClinicasEscritas(c: {
  status?: string | null
  historyIllness?: string | null
  physicalExam?: string | null
  diagnosis?: string | null
  treatmentPlan?: string | null
  labOrders?: string | null
  notes?: string | null
}): boolean {
  return Boolean(
    c.status === 'COMPLETADA' ||
      c.historyIllness?.trim() ||
      c.physicalExam?.trim() ||
      c.diagnosis?.trim() ||
      c.treatmentPlan?.trim() ||
      c.labOrders?.trim() ||
      c.notes?.trim()
  )
}

export function puedeEditarNotasConsulta(
  consulta: {
    doctorId?: string | null
    updatedBy?: string | null
    createdBy?: string | null
    status?: string | null
    historyIllness?: string | null
    physicalExam?: string | null
    diagnosis?: string | null
    treatmentPlan?: string | null
    labOrders?: string | null
    notes?: string | null
  },
  user: {
    id: string
    email: string
    role: string
  },
  esPsiquiatria = false,
  adminSoloGestion = false
): boolean {
  if (adminSoloGestion) return false
  if (!ROLES_CLINICOS_CONSULTA.includes(user.role)) return false
  if (esPsiquiatria) return true

  // Si la consulta ya tiene un médico autor asignado, nadie más puede modificarla
  if (consulta.doctorId) {
    return consulta.doctorId === user.id
  }

  // Si aún no tiene doctorId pero ya tiene notas clínicas escritas, solo quien las escribió puede editarlas
  if (tieneNotasClinicasEscritas(consulta)) {
    const autorEmail = (consulta.updatedBy || consulta.createdBy || '').trim().toLowerCase()
    if (autorEmail) {
      return autorEmail === user.email.trim().toLowerCase()
    }
    return false
  }

  return true
}
