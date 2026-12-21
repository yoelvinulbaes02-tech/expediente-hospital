export type PsiquiatriaSedeKey = 'sede1' | 'sede2' | 'sede3'

export type PsiquiatriaSedesNombres = {
  sede1: string
  sede2: string
  sede3: string
}

export const PSIQUIATRIA_SEDE_KEYS: readonly PsiquiatriaSedeKey[] = [
  'sede1',
  'sede2',
  'sede3',
] as const

export const DEFAULT_PSIQUIATRIA_SEDES: PsiquiatriaSedesNombres = {
  sede1: 'Clínica 1',
  sede2: 'Clínica 2',
  sede3: 'Clínica 3',
}

export const PSIQUIATRIA_CONSULTATION_TYPES: Record<PsiquiatriaSedeKey, string> = {
  sede1: 'Psiquiatría',
  sede2: 'Psiquiatría · Sede 2',
  sede3: 'Psiquiatría · Sede 3',
}

export const CONSULTA_UNICO_CONSULTATION_TYPES: Record<PsiquiatriaSedeKey, string> = {
  sede1: 'Consulta',
  sede2: 'Consulta · Sede 2',
  sede3: 'Consulta · Sede 3',
}

export const MEDICINA_INTERNA_SEDE_CONSULTATION_TYPES: Record<PsiquiatriaSedeKey, string> = {
  sede1: 'Consulta de Medicina Interna',
  sede2: 'Medicina Interna · Sede 2',
  sede3: 'Medicina Interna · Sede 3',
}

export const NEFROLOGIA_SEDE_CONSULTATION_TYPES: Record<PsiquiatriaSedeKey, string> = {
  sede1: 'Consulta de Nefrología',
  sede2: 'Nefrología · Sede 2',
  sede3: 'Nefrología · Sede 3',
}

export const NEUROLOGIA_SEDE_CONSULTATION_TYPES: Record<PsiquiatriaSedeKey, string> = {
  sede1: 'Consulta neurológica general',
  sede2: 'Neurología · Sede 2',
  sede3: 'Neurología · Sede 3',
}

export const COSMIATRIA_SEDE_CONSULTATION_TYPES: Record<PsiquiatriaSedeKey, string> = {
  sede1: 'Consulta de Medicina Estética',
  sede2: 'Medicina Estética · Sede 2',
  sede3: 'Medicina Estética · Sede 3',
}

export const CONSULTAS_GENERALES_SEDE_CONSULTATION_TYPES: Record<PsiquiatriaSedeKey, string> = {
  sede1: 'Consulta externa general',
  sede2: 'Consulta · Sede 2',
  sede3: 'Consulta · Sede 3',
}

export function usaSedesMultiplesEspecialidad(especialidad?: string | null): boolean {
  return (
    especialidad === 'PSIQUIATRIA' ||
    especialidad === 'CONSULTA_UNICO' ||
    especialidad === 'CONSULTA_MEDICINA_INTERNA' ||
    especialidad === 'NEUROLOGIA' ||
    especialidad === 'COSMIATRIA' ||
    especialidad === 'GENERAL' ||
    especialidad === 'NEFROLOGIA' ||
    !especialidad
  )
}

export function obtenerTiposSedePorEspecialidad(
  especialidad?: string | null
): Record<PsiquiatriaSedeKey, string> {
  if (especialidad === 'CONSULTA_MEDICINA_INTERNA') return MEDICINA_INTERNA_SEDE_CONSULTATION_TYPES
  if (especialidad === 'CONSULTA_UNICO') return CONSULTA_UNICO_CONSULTATION_TYPES
  if (especialidad === 'NEUROLOGIA') return NEUROLOGIA_SEDE_CONSULTATION_TYPES
  if (especialidad === 'COSMIATRIA') return COSMIATRIA_SEDE_CONSULTATION_TYPES
  if (especialidad === 'PSIQUIATRIA') return PSIQUIATRIA_CONSULTATION_TYPES
  if (especialidad === 'NEFROLOGIA') return NEFROLOGIA_SEDE_CONSULTATION_TYPES
  return CONSULTAS_GENERALES_SEDE_CONSULTATION_TYPES
}

export function obtenerPrefijoExpedienteSede(sede: PsiquiatriaSedeKey): string {
  if (sede === 'sede2') return 'S2-'
  if (sede === 'sede3') return 'S3-'
  return ''
}

export function construirExpedienteClinica(
  sede: PsiquiatriaSedeKey,
  numero: number | string
): string {
  const limpio = String(numero ?? '').trim()
  if (!limpio) return ''
  // Si ya trae prefijo S2-/S3- explícito, conservarlo sin duplicar
  if (/^S[23]-/i.test(limpio)) return limpio.toUpperCase()
  const prefijo = obtenerPrefijoExpedienteSede(sede)
  return prefijo ? `${prefijo}${limpio}` : limpio
}

export function formatearExpedienteClinica(expedienteNumber?: string | null): string {
  const val = (expedienteNumber ?? '').trim()
  if (!val) return ''
  return val.replace(/^S[23]-/i, '')
}

export function extraerNumeroExpedienteSede(
  expedienteNumber: string | null | undefined,
  sede: PsiquiatriaSedeKey
): number | null {
  const trimmed = (expedienteNumber ?? '').trim()
  if (!trimmed) return null
  if (sede === 'sede1') {
    if (/^\d+$/.test(trimmed)) {
      const n = parseInt(trimmed, 10)
      return Number.isFinite(n) && n > 0 ? n : null
    }
    return null
  }
  const match =
    sede === 'sede2' ? /^S2-(\d+)$/i.exec(trimmed) : /^S3-(\d+)$/i.exec(trimmed)
  if (!match) return null
  const n = parseInt(match[1], 10)
  return Number.isFinite(n) && n > 0 ? n : null
}

export function normalizarSedePsiquiatriaKey(raw?: string | null): PsiquiatriaSedeKey {
  if (raw === 'sede2') return 'sede2'
  if (raw === 'sede3') return 'sede3'
  return 'sede1'
}

export function resolverSedePsiquiatriaDeTipo(consultationType?: string | null): PsiquiatriaSedeKey {
  const val = (consultationType ?? '').trim()
  if (
    val === PSIQUIATRIA_CONSULTATION_TYPES.sede2 ||
    val === CONSULTA_UNICO_CONSULTATION_TYPES.sede2 ||
    val === MEDICINA_INTERNA_SEDE_CONSULTATION_TYPES.sede2 ||
    val === NEFROLOGIA_SEDE_CONSULTATION_TYPES.sede2 ||
    val === NEUROLOGIA_SEDE_CONSULTATION_TYPES.sede2 ||
    val === COSMIATRIA_SEDE_CONSULTATION_TYPES.sede2 ||
    val === CONSULTAS_GENERALES_SEDE_CONSULTATION_TYPES.sede2 ||
    val.endsWith('· Sede 2')
  ) {
    return 'sede2'
  }
  if (
    val === PSIQUIATRIA_CONSULTATION_TYPES.sede3 ||
    val === CONSULTA_UNICO_CONSULTATION_TYPES.sede3 ||
    val === MEDICINA_INTERNA_SEDE_CONSULTATION_TYPES.sede3 ||
    val === NEFROLOGIA_SEDE_CONSULTATION_TYPES.sede3 ||
    val === NEUROLOGIA_SEDE_CONSULTATION_TYPES.sede3 ||
    val === COSMIATRIA_SEDE_CONSULTATION_TYPES.sede3 ||
    val === CONSULTAS_GENERALES_SEDE_CONSULTATION_TYPES.sede3 ||
    val.endsWith('· Sede 3')
  ) {
    return 'sede3'
  }
  return 'sede1'
}

export function resolverTipoConsultaPsiquiatria(consultationType?: string | null): string {
  const key = resolverSedePsiquiatriaDeTipo(consultationType)
  return PSIQUIATRIA_CONSULTATION_TYPES[key]
}

export function resolverTipoConsultaSedeEspecialidad(
  consultationType: string | null | undefined,
  especialidad?: string | null
): string {
  const key = resolverSedePsiquiatriaDeTipo(consultationType)
  const mapa = obtenerTiposSedePorEspecialidad(especialidad)
  return mapa[key]
}

export function extraerPsiquiatriaSedes(extra: unknown): PsiquiatriaSedesNombres {
  if (!extra || typeof extra !== 'object' || Array.isArray(extra)) {
    return { ...DEFAULT_PSIQUIATRIA_SEDES }
  }
  const root = extra as Record<string, unknown>
  const rawSedes = root.consultaSedes ?? root.psiquiatriaSedes
  if (!rawSedes || typeof rawSedes !== 'object' || Array.isArray(rawSedes)) {
    return { ...DEFAULT_PSIQUIATRIA_SEDES }
  }
  const obj = rawSedes as Record<string, unknown>
  const limpiar = (val: unknown, fallback: string) =>
    typeof val === 'string' && val.trim().length > 0 ? val.trim().slice(0, 60) : fallback

  return {
    sede1: limpiar(obj.sede1, DEFAULT_PSIQUIATRIA_SEDES.sede1),
    sede2: limpiar(obj.sede2, DEFAULT_PSIQUIATRIA_SEDES.sede2),
    sede3: limpiar(obj.sede3, DEFAULT_PSIQUIATRIA_SEDES.sede3),
  }
}
