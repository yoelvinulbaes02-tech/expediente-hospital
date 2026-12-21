export type UiLayoutZoneKey = 'acciones' | 'ubicacion' | 'paciente'

export type UiLayoutAlign = 'start' | 'center' | 'end'

export type UiLayoutDirection = 'row' | 'col' | 'grid'

export type UiLayoutItemId =
  | 'btn_ingreso_anterior'
  | 'btn_turno'
  | 'btn_alta'
  | 'btn_pasar_interconsulta'
  | 'btn_ingresar_sala'
  | 'chip_ubicacion'
  | 'chip_dpto_base'
  | 'chip_area_mi'

export type UiLayoutSectionId = 'sec_diagnosticos' | 'sec_alergias'

export interface UiLayoutZoneConfig {
  align: UiLayoutAlign
  direction: UiLayoutDirection
  items: UiLayoutItemId[]
}

export interface UiLayoutConfig {
  zones: Record<UiLayoutZoneKey, UiLayoutZoneConfig>
  hiddenItems: UiLayoutItemId[]
  hiddenSections: UiLayoutSectionId[]
  updatedAt?: string
  updatedBy?: string
}

export interface UiLayoutStore {
  byInterface: Partial<Record<string, UiLayoutConfig>>
  updatedAt?: string
  updatedBy?: string
}

export interface UiLayoutItemMeta {
  id: UiLayoutItemId
  label: string
  shortLabel: string
  category: 'boton' | 'ubicacion'
  description: string
  defaultZone: UiLayoutZoneKey
  onlyMedicinaInterna?: boolean
}

export interface UiLayoutSectionMeta {
  id: UiLayoutSectionId
  label: string
  description: string
}

export interface UiLayoutInterfaceMeta {
  key: string
  label: string
  shortLabel: string
}

export const UI_LAYOUT_INTERFACES: UiLayoutInterfaceMeta[] = [
  { key: 'MEDICINA_INTERNA', label: 'Medicina Interna', shortLabel: 'Med. Interna' },
  { key: 'HOSPITALIZACION', label: 'Hospitalización / Nefrología', shortLabel: 'Nefrología' },
  { key: 'CIRUGIA', label: 'Cirugía', shortLabel: 'Cirugía' },
  { key: 'ORTOPEDIA', label: 'Ortopedia y Traumatología', shortLabel: 'Ortopedia' },
  { key: 'EMERGENCIA', label: 'Emergencia', shortLabel: 'Emergencia' },
  { key: 'HEMATOLOGIA', label: 'Hematología', shortLabel: 'Hematología' },
  { key: 'HEMODIALISIS', label: 'Unidad de Hemodiálisis', shortLabel: 'Hemodiálisis' },
  { key: 'CARDIOLOGIA', label: 'Cardiología', shortLabel: 'Cardiología' },
  { key: 'HOSP_NEUROLOGIA', label: 'Neurología (Hospitalización)', shortLabel: 'Neuro. Hosp.' },
  { key: 'HOSP_COSMIATRIA', label: 'Medicina Estética (Clínica / Cabina)', shortLabel: 'Estética Hosp.' },
]

export const UI_LAYOUT_ZONES_META: Array<{
  key: UiLayoutZoneKey
  label: string
  description: string
}> = [
  {
    key: 'acciones',
    label: 'Barra superior de acciones',
    description: 'Zona derecha superior del expediente (botones principales).',
  },
  {
    key: 'ubicacion',
    label: 'Franja de ubicación y servicio',
    description: 'Banda organizada debajo del encabezado principal para cama, dpto. y área.',
  },
  {
    key: 'paciente',
    label: 'Debajo del nombre del paciente',
    description: 'Debajo de la fecha de ingreso y días de estancia.',
  },
]

export const UI_LAYOUT_ITEMS_META: UiLayoutItemMeta[] = [
  {
    id: 'btn_ingreso_anterior',
    label: 'Ingreso anterior',
    shortLabel: 'Ingreso anterior',
    category: 'boton',
    description: 'Acceso rápido a ingresos cerrados previos.',
    defaultZone: 'acciones',
  },
  {
    id: 'btn_turno',
    label: 'Entrega de Turno',
    shortLabel: 'Entrega de Turno',
    category: 'boton',
    description: 'Abre el reporte SBAR de entrega de turno.',
    defaultZone: 'acciones',
  },
  {
    id: 'btn_pasar_interconsulta',
    label: 'Pasar a Interconsulta',
    shortLabel: 'A Interconsulta',
    category: 'boton',
    description: 'Mueve un paciente propio a interconsulta.',
    defaultZone: 'acciones',
  },
  {
    id: 'btn_ingresar_sala',
    label: 'Ingresar a Sala (Pasar a Propio)',
    shortLabel: 'A Sala (Propio)',
    category: 'boton',
    description: 'Visible en interconsultas para pasarlas a sala.',
    defaultZone: 'acciones',
  },
  {
    id: 'btn_alta',
    label: 'Dar de Alta / Finalizar',
    shortLabel: 'Dar de Alta',
    category: 'boton',
    description: 'Egreso hospitalario o cierre de interconsulta.',
    defaultZone: 'acciones',
  },
  {
    id: 'chip_ubicacion',
    label: 'Habitación y Cama (+ Cambiar)',
    shortLabel: 'Habitación / Cama',
    category: 'ubicacion',
    description: 'Ubicación actual y botón de reubicación.',
    defaultZone: 'ubicacion',
  },
  {
    id: 'chip_dpto_base',
    label: 'Dpto. de base (+ Editar)',
    shortLabel: 'Dpto. de base',
    category: 'ubicacion',
    description: 'Departamento de base asignado al paciente.',
    defaultZone: 'ubicacion',
  },
  {
    id: 'chip_area_mi',
    label: 'Área MI (+ Cambiar área)',
    shortLabel: 'Área MI',
    category: 'ubicacion',
    description: 'Área de Medicina Interna (Planta alta, baja, etc.).',
    defaultZone: 'ubicacion',
    onlyMedicinaInterna: true,
  },
]

export const UI_LAYOUT_SECTIONS_META: UiLayoutSectionMeta[] = [
  {
    id: 'sec_diagnosticos',
    label: 'Sección Diagnósticos del Paciente',
    description: 'Tarjeta con diagnóstico principal, secundarios y motivo de ingreso.',
  },
  {
    id: 'sec_alergias',
    label: 'Banner de Alergias',
    description: 'Aviso visible de alergias registradas en el expediente.',
  },
]

const VALID_ITEM_IDS = new Set<UiLayoutItemId>(UI_LAYOUT_ITEMS_META.map((i) => i.id))
const VALID_SECTION_IDS = new Set<UiLayoutSectionId>(UI_LAYOUT_SECTIONS_META.map((s) => s.id))
const VALID_ZONES: UiLayoutZoneKey[] = ['acciones', 'ubicacion', 'paciente']
const VALID_ALIGNS = new Set<UiLayoutAlign>(['start', 'center', 'end'])
const VALID_DIRS = new Set<UiLayoutDirection>(['row', 'col', 'grid'])

export function crearDefaultUiLayout(): UiLayoutConfig {
  return {
    zones: {
      acciones: {
        align: 'end',
        direction: 'row',
        items: [
          'btn_ingreso_anterior',
          'btn_turno',
          'btn_pasar_interconsulta',
          'btn_ingresar_sala',
          'btn_alta',
        ],
      },
      ubicacion: {
        align: 'start',
        direction: 'row',
        items: ['chip_ubicacion', 'chip_dpto_base', 'chip_area_mi'],
      },
      paciente: {
        align: 'start',
        direction: 'row',
        items: [],
      },
    },
    hiddenItems: [],
    hiddenSections: [],
  }
}

export function sanitizarUiLayout(raw: unknown): UiLayoutConfig {
  const def = crearDefaultUiLayout()
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return def
  const obj = raw as Record<string, unknown>
  const zonesRaw =
    obj.zones && typeof obj.zones === 'object' && !Array.isArray(obj.zones)
      ? (obj.zones as Record<string, unknown>)
      : {}

  const vistos = new Set<UiLayoutItemId>()
  const zones = {} as Record<UiLayoutZoneKey, UiLayoutZoneConfig>

  for (const zKey of VALID_ZONES) {
    const zRaw =
      zonesRaw[zKey] && typeof zonesRaw[zKey] === 'object' && !Array.isArray(zonesRaw[zKey])
        ? (zonesRaw[zKey] as Record<string, unknown>)
        : {}

    const align: UiLayoutAlign = VALID_ALIGNS.has(zRaw.align as UiLayoutAlign)
      ? (zRaw.align as UiLayoutAlign)
      : def.zones[zKey].align
    const direction: UiLayoutDirection = VALID_DIRS.has(zRaw.direction as UiLayoutDirection)
      ? (zRaw.direction as UiLayoutDirection)
      : def.zones[zKey].direction

    const itemsRaw = Array.isArray(zRaw.items) ? zRaw.items : def.zones[zKey].items
    const items: UiLayoutItemId[] = []
    for (const candidate of itemsRaw) {
      if (typeof candidate !== 'string') continue
      const id = candidate as UiLayoutItemId
      if (!VALID_ITEM_IDS.has(id) || vistos.has(id)) continue
      vistos.add(id)
      items.push(id)
    }

    zones[zKey] = { align, direction, items }
  }

  // Asegura que ningún elemento del catálogo se pierda
  for (const meta of UI_LAYOUT_ITEMS_META) {
    if (!vistos.has(meta.id)) {
      zones[meta.defaultZone].items.push(meta.id)
      vistos.add(meta.id)
    }
  }

  const hiddenItemsRaw = Array.isArray(obj.hiddenItems) ? obj.hiddenItems : []
  const hiddenItems: UiLayoutItemId[] = []
  for (const h of hiddenItemsRaw) {
    if (typeof h === 'string' && VALID_ITEM_IDS.has(h as UiLayoutItemId)) {
      const id = h as UiLayoutItemId
      if (!hiddenItems.includes(id)) hiddenItems.push(id)
    }
  }

  const hiddenSectionsRaw = Array.isArray(obj.hiddenSections) ? obj.hiddenSections : []
  const hiddenSections: UiLayoutSectionId[] = []
  for (const s of hiddenSectionsRaw) {
    if (typeof s === 'string' && VALID_SECTION_IDS.has(s as UiLayoutSectionId)) {
      const id = s as UiLayoutSectionId
      if (!hiddenSections.includes(id)) hiddenSections.push(id)
    }
  }

  return {
    zones,
    hiddenItems,
    hiddenSections,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
    updatedBy: typeof obj.updatedBy === 'string' ? obj.updatedBy : undefined,
  }
}

export function sanitizarUiLayoutStore(raw: unknown): UiLayoutStore {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { byInterface: {} }
  }
  const obj = raw as Record<string, unknown>
  const byInterfaceRaw =
    obj.byInterface && typeof obj.byInterface === 'object' && !Array.isArray(obj.byInterface)
      ? (obj.byInterface as Record<string, unknown>)
      : {}

  const byInterface: Partial<Record<string, UiLayoutConfig>> = {}
  for (const [key, val] of Object.entries(byInterfaceRaw)) {
    if (!key.trim() || !val || typeof val !== 'object') continue
    byInterface[key] = sanitizarUiLayout(val)
  }

  return {
    byInterface,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
    updatedBy: typeof obj.updatedBy === 'string' ? obj.updatedBy : undefined,
  }
}

export function extraerUiLayoutDeExtra(surgicalStatsExtra: unknown): UiLayoutConfig | null {
  if (
    !surgicalStatsExtra ||
    typeof surgicalStatsExtra !== 'object' ||
    Array.isArray(surgicalStatsExtra)
  ) {
    return null
  }
  const raw = (surgicalStatsExtra as Record<string, unknown>).uiLayoutConfig
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  return sanitizarUiLayout(raw)
}

export function resolverUiLayoutEfectivo(
  store: UiLayoutStore | null | undefined,
  interfaceKey: string,
  surgicalStatsExtra: unknown
): { config: UiLayoutConfig; origen: 'RESIDENCIA' | 'INTERFAZ' | 'DEFECTO' } {
  const overrideResidencia = extraerUiLayoutDeExtra(surgicalStatsExtra)
  if (overrideResidencia) {
    return { config: overrideResidencia, origen: 'RESIDENCIA' }
  }
  const porInterfaz = store?.byInterface?.[interfaceKey]
  if (porInterfaz) {
    return { config: sanitizarUiLayout(porInterfaz), origen: 'INTERFAZ' }
  }
  return { config: crearDefaultUiLayout(), origen: 'DEFECTO' }
}

export function clasesZonaLayout(zone: UiLayoutZoneConfig): string {
  if (zone.direction === 'grid') {
    return 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 items-stretch'
  }
  if (zone.direction === 'col') {
    const alignCls =
      zone.align === 'center'
        ? 'items-center'
        : zone.align === 'end'
          ? 'items-end'
          : 'items-start'
    return `flex flex-col gap-2 ${alignCls}`
  }
  const justifyCls =
    zone.align === 'center'
      ? 'justify-center'
      : zone.align === 'end'
        ? 'justify-end'
        : 'justify-start'
  return `flex flex-wrap items-center gap-2 ${justifyCls}`
}

export function formatearCamaEtiqueta(bed: string | null | undefined): string {
  const limpio = (bed ?? '').trim()
  if (!limpio) return 'Sin cama'
  if (/^cama\b/i.test(limpio)) return limpio
  return `Cama ${limpio}`
}
