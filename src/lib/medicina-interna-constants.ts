export const AREAS_MEDICINA_INTERNA_DEFAULT = [
  'Trauma shock',
  'Emergencia',
  'Planta baja',
  'Planta alta',
  'Planta neumología',
] as const

export const DEPARTAMENTOS_BASE_COMUNES = [
  'Medicina Interna',
  'Emergencia / Triaje',
  'Cirugía General',
  'Ortopedia y Traumatología',
  'Cardiología',
  'Neumología',
  'Nefrología',
  'Neurología',
  'Neurocirugía',
  'Gastroenterología',
  'Hematología',
  'Infectología',
  'Oncología',
  'Unidad de Cuidados Intensivos (UCI)',
  'Ginecología y Obstetricia',
  'Urología',
  'Pediatría',
] as const

export function normalizarTextoAreaMI(texto?: string | null): string {
  return (texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function extraerAreasMedicinaInterna(extra: unknown): string[] {
  const fallback = [...AREAS_MEDICINA_INTERNA_DEFAULT]
  if (!extra || typeof extra !== 'object' || Array.isArray(extra)) {
    return fallback
  }
  const obj = extra as Record<string, unknown>
  const raw = obj.medicinaInternaAreas
  if (!Array.isArray(raw)) {
    return fallback
  }

  const limpias: string[] = []
  const vistas = new Set<string>()
  for (const item of raw) {
    if (typeof item !== 'string') continue
    const limpio = item.replace(/\s+/g, ' ').trim()
    if (!limpio) continue
    const norm = normalizarTextoAreaMI(limpio)
    if (!norm || vistas.has(norm)) continue
    vistas.add(norm)
    limpias.push(limpio)
  }

  return limpias.length > 0 ? limpias : fallback
}

export function extraerMapaAreasPacientesMI(extra: unknown): Record<string, string> {
  if (!extra || typeof extra !== 'object' || Array.isArray(extra)) {
    return {}
  }
  const obj = extra as Record<string, unknown>
  const rawMap = obj.medicinaInternaPacienteArea
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) {
    return {}
  }

  const out: Record<string, string> = {}
  for (const [epId, val] of Object.entries(rawMap as Record<string, unknown>)) {
    if (typeof val !== 'string') continue
    const limpio = val.replace(/\s+/g, ' ').trim()
    if (!limpio) continue
    out[epId] = limpio
  }
  return out
}

export function resolverAreaCanonicaMI(
  areaInput: string | null | undefined,
  areasDisponibles: string[]
): string | null {
  const norm = normalizarTextoAreaMI(areaInput)
  if (!norm) return null
  const coincidencia = areasDisponibles.find((a) => normalizarTextoAreaMI(a) === norm)
  if (coincidencia) return coincidencia
  return (areaInput ?? '').replace(/\s+/g, ' ').trim() || null
}

export function resolverAreaPacienteMI(
  episodeId: string,
  mapa: Record<string, string>,
  areasDisponibles: string[]
): string | null {
  const asignada = mapa[episodeId]
  if (!asignada) return null
  return resolverAreaCanonicaMI(asignada, areasDisponibles)
}
