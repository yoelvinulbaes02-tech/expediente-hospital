export type EspecialidadClinica =
  | 'NEFROLOGIA'
  | 'NEUROLOGIA'
  | 'COSMIATRIA'
  | 'PSIQUIATRIA'
  | 'CONSULTA_UNICO'
  | 'CONSULTA_MEDICINA_INTERNA'

export type PlanModalidad = 'GRUPAL' | 'INDIVIDUAL' | 'UNICO'

function esPsiquiatriaPuro(
  residency?: {
    interfaceMode?: string | null
    name?: string | null
    specialty?: string | null
    slug?: string | null
  } | null
): boolean {
  if (!residency) return false
  if (residency.interfaceMode === 'PSIQUIATRIA') return true
  if (residency.interfaceMode !== 'CONSULTAS') return false
  const texto = normalizarClave(
    `${residency.name ?? ''} ${residency.specialty ?? ''} ${residency.slug ?? ''}`
  )
  return texto.includes('psiquiat') || texto.includes('psychiat')
}

export const TIPOS_CONSULTA_NEFROLOGIA = [
  'Consulta general',
  'Glomerulopatías',
  'Biopsias',
  'Pre-diálisis',
  'Hemodiálisis',
] as const

export const TIPOS_CONSULTA_NEUROLOGIA = [
  'Consulta neurológica general',
  'Cefaleas / Migraña',
  'Epilepsia / Convulsiones',
  'ACV / Neurovascular',
  'Trastornos del movimiento',
  'Neuropatías / Neuromuscular',
  'Memoria / Demencias',
] as const

export const TIPOS_CONSULTA_COSMIATRIA = [
  'Evaluación facial / Diagnóstico cutáneo',
  'Limpieza profunda / Peeling químico',
  'Rejuvenecimiento / Toxina botulínica',
  'Bioestimulación / Rellenos',
  'Tratamiento de acné / Manchas',
  'Capilar / Corporal',
  'Control post-procedimiento',
] as const

export const TIPOS_CONSULTA_UNICO = [
  'Consulta',
  'Consulta · Sede 2',
  'Consulta · Sede 3',
] as const

export const TIPOS_CONSULTA_MEDICINA_INTERNA = [
  'Consulta de Medicina Interna',
  'Medicina Interna · Sede 2',
  'Medicina Interna · Sede 3',
] as const

export function esPlantillaConsultaBase(especialidad?: string | null): boolean {
  return (
    especialidad === 'CONSULTA_UNICO' ||
    especialidad === 'CONSULTA_MEDICINA_INTERNA' ||
    especialidad === 'NEFROLOGIA'
  )
}

function normalizarClave(texto?: string | null): string {
  return (texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export type ResidencyLike = {
  interfaceMode?: string | null
  billingMode?: string | null
  name?: string | null
  specialty?: string | null
  slug?: string | null
  surgicalStatsExtra?: unknown
}

export function extraerEspecialidadExplicita(
  surgicalStatsExtra: unknown
): EspecialidadClinica | null {
  if (!surgicalStatsExtra || typeof surgicalStatsExtra !== 'object' || Array.isArray(surgicalStatsExtra)) {
    return null
  }
  const raw = (surgicalStatsExtra as Record<string, unknown>).especialidadClinica
  if (
    raw === 'NEUROLOGIA' ||
    raw === 'COSMIATRIA' ||
    raw === 'NEFROLOGIA' ||
    raw === 'PSIQUIATRIA' ||
    raw === 'CONSULTA_UNICO' ||
    raw === 'CONSULTA_MEDICINA_INTERNA'
  ) {
    return raw
  }
  return null
}

export function extraerPlanModalidadExplicito(
  surgicalStatsExtra: unknown
): PlanModalidad | null {
  if (!surgicalStatsExtra || typeof surgicalStatsExtra !== 'object' || Array.isArray(surgicalStatsExtra)) {
    return null
  }
  const raw = (surgicalStatsExtra as Record<string, unknown>).planModalidad
  if (raw === 'GRUPAL' || raw === 'INDIVIDUAL' || raw === 'UNICO') {
    return raw
  }
  return null
}

export function extraerPlanModalidad(residency?: ResidencyLike | null): PlanModalidad {
  if (!residency) return 'GRUPAL'
  const explicito = extraerPlanModalidadExplicito(residency.surgicalStatsExtra)
  if (explicito) return explicito
  const esp = resolverEspecialidadClinica(residency)
  if (esp === 'PSIQUIATRIA' || esp === 'CONSULTA_UNICO') return 'UNICO'
  if (residency.billingMode === 'INDIVIDUAL') return 'INDIVIDUAL'
  return 'GRUPAL'
}

export function esModoPersonalUnico(residency?: ResidencyLike | null): boolean {
  if (!residency) return false
  return extraerPlanModalidad(residency) === 'UNICO'
}

export function etiquetaPlanModalidad(mode: PlanModalidad): string {
  if (mode === 'UNICO') return 'Único (1 usuario)'
  if (mode === 'INDIVIDUAL') return 'Individual'
  return 'Grupal'
}

export const TARIFA_PLAN_UNICO_DEFAULT_USD = 15

export function obtenerTarifaPlanUnico(residency?: {
  monthlyPriceUsd?: number | null
  individualPriceUsd?: number | null
} | null): number {
  const mensual = Number(residency?.monthlyPriceUsd ?? 0)
  if (Number.isFinite(mensual) && mensual > 0) return mensual
  const individual = Number(residency?.individualPriceUsd ?? 0)
  if (Number.isFinite(individual) && individual > 0) return individual
  return TARIFA_PLAN_UNICO_DEFAULT_USD
}

export function extraerAutoBillAfterTrial(surgicalStatsExtra: unknown): boolean {
  if (!surgicalStatsExtra || typeof surgicalStatsExtra !== 'object' || Array.isArray(surgicalStatsExtra)) {
    return false
  }
  return Boolean((surgicalStatsExtra as Record<string, unknown>).autoBillAfterTrial)
}

export function billingModeBaseDesdePlanModalidad(
  mode: PlanModalidad
): 'RESIDENCY' | 'INDIVIDUAL' {
  return mode === 'INDIVIDUAL' ? 'INDIVIDUAL' : 'RESIDENCY'
}

export function resolverEspecialidadClinica(residency?: ResidencyLike | null): EspecialidadClinica {
  if (!residency) return 'NEFROLOGIA'
  if (esPsiquiatriaPuro(residency)) return 'PSIQUIATRIA'

  const explicita = extraerEspecialidadExplicita(residency.surgicalStatsExtra)
  if (explicita) return explicita

  const texto = normalizarClave(
    `${residency.name ?? ''} ${residency.specialty ?? ''} ${residency.slug ?? ''}`
  )

  if (texto.includes('neurolog')) {
    return 'NEUROLOGIA'
  }

  if (
    texto.includes('cosmiatr') ||
    texto.includes('costometr') ||
    texto.includes('dermocosm') ||
    texto.includes('estetica facial') ||
    texto.includes('medicina estetica') ||
    texto.includes('estetica clinica')
  ) {
    return 'COSMIATRIA'
  }

  return 'NEFROLOGIA'
}

export type InterfaceModeBase =
  | 'CONSULTAS'
  | 'PSIQUIATRIA'
  | 'HOSPITALIZACION'
  | 'MEDICINA_INTERNA'
  | 'CIRUGIA'
  | 'ORTOPEDIA'
  | 'EMERGENCIA'
  | 'HEMATOLOGIA'
  | 'HEMODIALISIS'
  | 'CARDIOLOGIA'

export function parsearSelectorInterfaz(raw: string): {
  interfaceMode: InterfaceModeBase
  especialidadClinica: EspecialidadClinica | null
} {
  if (raw === 'CONSULTAS_MEDICINA_INTERNA') {
    return { interfaceMode: 'CONSULTAS', especialidadClinica: 'CONSULTA_MEDICINA_INTERNA' }
  }
  if (raw === 'CONSULTAS_UNICO') {
    return { interfaceMode: 'CONSULTAS', especialidadClinica: 'CONSULTA_UNICO' }
  }
  if (raw === 'CONSULTAS_NEUROLOGIA') {
    return { interfaceMode: 'CONSULTAS', especialidadClinica: 'NEUROLOGIA' }
  }
  if (raw === 'CONSULTAS_COSMIATRIA') {
    return { interfaceMode: 'CONSULTAS', especialidadClinica: 'COSMIATRIA' }
  }
  if (raw === 'HOSP_NEUROLOGIA') {
    return { interfaceMode: 'HOSPITALIZACION', especialidadClinica: 'NEUROLOGIA' }
  }
  if (raw === 'HOSP_COSMIATRIA') {
    return { interfaceMode: 'HOSPITALIZACION', especialidadClinica: 'COSMIATRIA' }
  }
  if (raw === 'HOSPITALIZACION') {
    return { interfaceMode: 'HOSPITALIZACION', especialidadClinica: 'NEFROLOGIA' }
  }
  if (raw === 'CONSULTAS') {
    return { interfaceMode: 'CONSULTAS', especialidadClinica: 'NEFROLOGIA' }
  }
  if (raw === 'MEDICINA_INTERNA') return { interfaceMode: 'MEDICINA_INTERNA', especialidadClinica: null }
  if (raw === 'CIRUGIA') return { interfaceMode: 'CIRUGIA', especialidadClinica: null }
  if (raw === 'ORTOPEDIA') return { interfaceMode: 'ORTOPEDIA', especialidadClinica: null }
  if (raw === 'EMERGENCIA') return { interfaceMode: 'EMERGENCIA', especialidadClinica: null }
  if (raw === 'HEMATOLOGIA') return { interfaceMode: 'HEMATOLOGIA', especialidadClinica: null }
  if (raw === 'HEMODIALISIS') return { interfaceMode: 'HEMODIALISIS', especialidadClinica: null }
  if (raw === 'CARDIOLOGIA') return { interfaceMode: 'CARDIOLOGIA', especialidadClinica: null }
  if (raw === 'PSIQUIATRIA') return { interfaceMode: 'PSIQUIATRIA', especialidadClinica: 'PSIQUIATRIA' }
  return { interfaceMode: 'CONSULTAS', especialidadClinica: 'NEFROLOGIA' }
}

export function valorSelectorInterfaz(residency?: ResidencyLike | null): string {
  if (!residency) return 'CONSULTAS'
  const mode = String(residency.interfaceMode ?? 'CONSULTAS')
  if (mode === 'CONSULTAS') {
    const esp = resolverEspecialidadClinica(residency)
    if (esp === 'CONSULTA_MEDICINA_INTERNA') return 'CONSULTAS_MEDICINA_INTERNA'
    if (esp === 'CONSULTA_UNICO') return 'CONSULTAS_UNICO'
    if (esp === 'NEUROLOGIA') return 'CONSULTAS_NEUROLOGIA'
    if (esp === 'COSMIATRIA') return 'CONSULTAS_COSMIATRIA'
    return 'CONSULTAS'
  }
  if (mode === 'HOSPITALIZACION') {
    const esp = resolverEspecialidadClinica(residency)
    if (esp === 'NEUROLOGIA') return 'HOSP_NEUROLOGIA'
    if (esp === 'COSMIATRIA') return 'HOSP_COSMIATRIA'
    return 'HOSPITALIZACION'
  }
  return mode
}

export function etiquetaInterfazResidencia(residency?: ResidencyLike | null): string {
  const val = valorSelectorInterfaz(residency)
  switch (val) {
    case 'CONSULTAS_MEDICINA_INTERNA':
      return 'Consulta de Medicina Interna'
    case 'CONSULTAS_UNICO':
      return 'Consulta Único'
    case 'CONSULTAS_NEUROLOGIA':
      return 'Consulta de Neurología'
    case 'CONSULTAS_COSMIATRIA':
      return 'Consulta de Medicina Estética'
    case 'HOSP_NEUROLOGIA':
      return 'Neurología (Hospitalización)'
    case 'HOSP_COSMIATRIA':
      return 'Medicina Estética (Clínica / Cabina)'
    case 'CONSULTAS':
      return 'Consulta de Nefrología'
    case 'HOSPITALIZACION':
      return 'Hospitalización / Nefrología'
    case 'PSIQUIATRIA':
      return 'Psiquiatría'
    case 'MEDICINA_INTERNA':
      return 'Medicina Interna'
    case 'CIRUGIA':
      return 'Cirugía'
    case 'ORTOPEDIA':
      return 'Ortopedia y Traumatología'
    case 'EMERGENCIA':
      return 'Emergencia'
    case 'HEMATOLOGIA':
      return 'Hematología'
    case 'HEMODIALISIS':
      return 'Hemodiálisis (Ambulatoria)'
    case 'CARDIOLOGIA':
      return 'Cardiología'
    default:
      return String(residency?.interfaceMode ?? 'Consulta')
  }
}

export function obtenerTiposConsultaPorEspecialidad(
  especialidad: EspecialidadClinica
): readonly string[] {
  if (especialidad === 'CONSULTA_MEDICINA_INTERNA') return TIPOS_CONSULTA_MEDICINA_INTERNA
  if (especialidad === 'CONSULTA_UNICO') return TIPOS_CONSULTA_UNICO
  if (especialidad === 'NEUROLOGIA') return TIPOS_CONSULTA_NEUROLOGIA
  if (especialidad === 'COSMIATRIA') return TIPOS_CONSULTA_COSMIATRIA
  return TIPOS_CONSULTA_NEFROLOGIA
}

export function obtenerTipoConsultaPorDefecto(especialidad: EspecialidadClinica): string {
  if (especialidad === 'CONSULTA_MEDICINA_INTERNA') return TIPOS_CONSULTA_MEDICINA_INTERNA[0]
  if (especialidad === 'CONSULTA_UNICO') return TIPOS_CONSULTA_UNICO[0]
  if (especialidad === 'NEUROLOGIA') return TIPOS_CONSULTA_NEUROLOGIA[0]
  if (especialidad === 'COSMIATRIA') return TIPOS_CONSULTA_COSMIATRIA[0]
  if (especialidad === 'PSIQUIATRIA') return 'Psiquiatría'
  return TIPOS_CONSULTA_NEFROLOGIA[0]
}

export function validarTipoConsultaEspecialidad(
  tipoRaw: string | null | undefined,
  especialidad: EspecialidadClinica
): string {
  const limpio = String(tipoRaw ?? '').trim()
  const lista = obtenerTiposConsultaPorEspecialidad(especialidad)
  if (lista.includes(limpio)) return limpio
  return obtenerTipoConsultaPorDefecto(especialidad)
}

export function esTipoConsultaValidoEspecialidad(
  tipo: string,
  especialidad: EspecialidadClinica
): boolean {
  const lista = obtenerTiposConsultaPorEspecialidad(especialidad)
  return lista.includes(tipo)
}

export function obtenerEtiquetaConsultaEspecialidad(
  especialidad: EspecialidadClinica
): string {
  if (especialidad === 'CONSULTA_MEDICINA_INTERNA') return 'Consulta de Medicina Interna'
  if (especialidad === 'CONSULTA_UNICO') return 'Consulta Único'
  if (especialidad === 'NEUROLOGIA') return 'Consulta de Neurología'
  if (especialidad === 'COSMIATRIA') return 'Consulta de Medicina Estética'
  if (especialidad === 'PSIQUIATRIA') return 'Psiquiatría'
  return 'Consulta de Nefrología'
}

export function obtenerEtiquetaHospitalizacionEspecialidad(
  especialidad: EspecialidadClinica
): string {
  if (especialidad === 'CONSULTA_MEDICINA_INTERNA') return 'Medicina Interna'
  if (especialidad === 'CONSULTA_UNICO') return 'Consulta Único'
  if (especialidad === 'NEUROLOGIA') return 'Hospitalización / Neurología'
  if (especialidad === 'COSMIATRIA') return 'Clínica / Medicina Estética'
  if (especialidad === 'PSIQUIATRIA') return 'Psiquiatría'
  return 'Hospitalización / Nefrología'
}

export function resolverClaveTemaInterfaz(residency?: ResidencyLike | null): string {
  return valorSelectorInterfaz(residency)
}

export const SUGERENCIAS_MEDICAMENTOS_NEUROLOGIA = [
  'Levetiracetam 500 mg',
  'Levetiracetam 1000 mg',
  'Ácido Valproico 500 mg',
  'Carbamazepina 200 mg',
  'Oxcarbazepina 300 mg',
  'Lamotrigina 25 mg',
  'Lamotrigina 100 mg',
  'Topiramato 25 mg',
  'Topiramato 50 mg',
  'Fenitoína 100 mg',
  'Pregabalina 75 mg',
  'Pregabalina 150 mg',
  'Gabapentina 300 mg',
  'Sumatriptán 50 mg',
  'Sumatriptán 100 mg',
  'Zolmitriptán 2.5 mg',
  'Propranolol 40 mg',
  'Amitriptilina 10 mg',
  'Amitriptilina 25 mg',
  'Flunarizina 5 mg',
  'Betahistina 16 mg',
  'Betahistina 24 mg',
  'Levodopa / Carbidopa 250/25 mg',
  'Pramipexol 0.25 mg',
  'Donepezilo 5 mg',
  'Donepezilo 10 mg',
  'Memantina 10 mg',
  'Clonazepam 0.5 mg',
  'Clonazepam 2 mg',
  'Ácido Acetilsalicílico (Aspirina) 81 mg',
  'Ácido Acetilsalicílico (Aspirina) 100 mg',
  'Clopidogrel 75 mg',
  'Atorvastatina 40 mg',
  'Atorvastatina 80 mg',
  'Citicolina 500 mg',
  'Complejo B / Tiamina / Cianocobalamina',
  'Baclofeno 10 mg',
  'Naproxeno 500 mg',
] as const

export const VIAS_ADMINISTRACION_RECETA = [
  'Oral',
  'Sublingual',
  'Intravenosa (IV)',
  'Intramuscular (IM)',
  'Subcutánea (SC)',
  'Nasal',
  'Tópica',
  'Parche transdérmico',
  'Otra',
] as const
