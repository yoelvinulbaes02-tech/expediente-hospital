export const AREAS_CARDIOLOGIA = ['UCI', 'Planta', 'Observación'] as const
export type AreaCardiologia = (typeof AREAS_CARDIOLOGIA)[number]

export type CardiologiaGuardiaMode = 'auto' | 'manual'

export type CardiologiaGuardiaAutoStats = {
  vistos: number
  ingreso: number
  ekg: number
  interconsulta: number
  ambulatorio: number
  glucotest: number
  traslado: number
  nota: number
  egresos: number
  prequirurgica: number
  altaPeticion: number
  defuncion: number
  descargo: number
}

export type CardiologiaGuardiaData = CardiologiaGuardiaAutoStats & {
  mode: CardiologiaGuardiaMode
  fecha: string
  updatedBy: string | null
  updatedByRole: string | null
  updatedAt: string | null
}

export const DEFAULT_CARDIOLOGIA_GUARDIA: CardiologiaGuardiaData = {
  mode: 'auto',
  fecha: '',
  vistos: 0,
  ingreso: 0,
  ekg: 0,
  interconsulta: 0,
  ambulatorio: 0,
  glucotest: 0,
  traslado: 0,
  nota: 0,
  egresos: 0,
  prequirurgica: 0,
  altaPeticion: 0,
  defuncion: 0,
  descargo: 0,
  updatedBy: null,
  updatedByRole: null,
  updatedAt: null,
}

export type CardiologiaPaseMeta = {
  areaGrupo: AreaCardiologia
  consentimiento: string
  indicacionesVigilancia: string
  pendientesDestacados: string
  updatedBy: string | null
  updatedByName: string | null
  updatedByRole: string | null
  updatedAt: string | null
}

export function inferirAreaCardiologia(room?: string | null): AreaCardiologia {
  const r = (room ?? '').trim().toUpperCase()
  if (r.includes('UCI') || r.includes('CORONAR')) return 'UCI'
  if (
    r.includes('EMG') ||
    r.includes('EMERG') ||
    r.includes('OBS') ||
    r.includes('TRIAJE') ||
    r.includes('QX') ||
    /\bIT\s*(EMG|EMERG|H\d|QX)/i.test(r)
  ) {
    return 'Observación'
  }
  return 'Planta'
}

function asStr(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback
}

function asInt(v: unknown, fallback = 0): number {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.max(0, Math.round(v))
  if (typeof v === 'string' && v.trim() !== '') {
    const n = parseInt(v.trim(), 10)
    if (Number.isFinite(n)) return Math.max(0, n)
  }
  return fallback
}

export function extraerCardiologiaGuardia(extra: unknown): CardiologiaGuardiaData {
  if (!extra || typeof extra !== 'object' || Array.isArray(extra)) {
    return { ...DEFAULT_CARDIOLOGIA_GUARDIA }
  }
  const obj = extra as Record<string, unknown>
  const g = obj.cardiologiaGuardia
  if (!g || typeof g !== 'object' || Array.isArray(g)) {
    return { ...DEFAULT_CARDIOLOGIA_GUARDIA }
  }
  const raw = g as Record<string, unknown>
  return {
    mode: raw.mode === 'manual' ? 'manual' : 'auto',
    fecha: asStr(raw.fecha),
    vistos: asInt(raw.vistos),
    ingreso: asInt(raw.ingreso),
    ekg: asInt(raw.ekg),
    interconsulta: asInt(raw.interconsulta),
    ambulatorio: asInt(raw.ambulatorio),
    glucotest: asInt(raw.glucotest),
    traslado: asInt(raw.traslado),
    nota: asInt(raw.nota),
    egresos: asInt(raw.egresos),
    prequirurgica: asInt(raw.prequirurgica),
    altaPeticion: asInt(raw.altaPeticion),
    defuncion: asInt(raw.defuncion),
    descargo: asInt(raw.descargo),
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : null,
    updatedByRole: typeof raw.updatedByRole === 'string' ? raw.updatedByRole : null,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
  }
}

export function extraerCardiologiaPaseMap(extra: unknown): Record<string, CardiologiaPaseMeta> {
  if (!extra || typeof extra !== 'object' || Array.isArray(extra)) {
    return {}
  }
  const obj = extra as Record<string, unknown>
  const rawMap = obj.cardiologiaPase
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) {
    return {}
  }

  const out: Record<string, CardiologiaPaseMeta> = {}
  for (const [epId, val] of Object.entries(rawMap as Record<string, unknown>)) {
    if (!val || typeof val !== 'object' || Array.isArray(val)) continue
    const r = val as Record<string, unknown>
    const areaRaw = asStr(r.areaGrupo, 'Planta')
    const areaGrupo: AreaCardiologia = AREAS_CARDIOLOGIA.includes(areaRaw as AreaCardiologia)
      ? (areaRaw as AreaCardiologia)
      : 'Planta'
    out[epId] = {
      areaGrupo,
      consentimiento: asStr(r.consentimiento),
      indicacionesVigilancia: asStr(r.indicacionesVigilancia),
      pendientesDestacados: asStr(r.pendientesDestacados),
      updatedBy: typeof r.updatedBy === 'string' ? r.updatedBy : null,
      updatedByName: typeof r.updatedByName === 'string' ? r.updatedByName : null,
      updatedByRole: typeof r.updatedByRole === 'string' ? r.updatedByRole : null,
      updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : null,
    }
  }
  return out
}
