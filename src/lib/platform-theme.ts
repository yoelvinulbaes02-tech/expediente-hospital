export const PLATFORM_INTERFACE_KEYS = [
  'PSIQUIATRIA',
  'CONSULTAS_MEDICINA_INTERNA',
  'CONSULTAS_UNICO',
  'CONSULTAS',
  'CONSULTAS_NEUROLOGIA',
  'CONSULTAS_COSMIATRIA',
  'HOSPITALIZACION',
  'HOSP_NEUROLOGIA',
  'HOSP_COSMIATRIA',
  'MEDICINA_INTERNA',
  'CIRUGIA',
  'ORTOPEDIA',
  'EMERGENCIA',
  'HEMATOLOGIA',
  'HEMODIALISIS',
  'CARDIOLOGIA',
  'PUBLIC_LANDING',
  'AUTH_LOGIN',
] as const

export type PlatformInterfaceKey = (typeof PLATFORM_INTERFACE_KEYS)[number]

export const MODELO_OVERRIDE_SLUG_RE = /^modelo-demo-[a-z0-9-]{1,80}$/

export function esSlugModeloValido(slug: string): boolean {
  return MODELO_OVERRIDE_SLUG_RE.test(slug)
}

export const PLATFORM_INTERFACE_META: Record<
  PlatformInterfaceKey,
  { label: string; shortLabel: string; description: string }
> = {
  PSIQUIATRIA: {
    label: 'Psiquiatría',
    shortLabel: 'Psiquiatría',
    description: 'Consulta psiquiátrica, 3 clínicas, seguimiento y resaltado del médico.',
  },
  CONSULTAS_MEDICINA_INTERNA: {
    label: 'Consulta de Medicina Interna',
    shortLabel: 'Consulta Med. Interna',
    description: 'Consulta externa de medicina interna con clínicas editables, seguimiento, laboratorios e imágenes.',
  },
  CONSULTAS_UNICO: {
    label: 'Consulta Único',
    shortLabel: 'Consulta Único',
    description: 'Consulta personal de usuario único con 3 sedes editables, seguimiento y edición ilimitada.',
  },
  CONSULTAS: {
    label: 'Consulta Externa (Nefrología)',
    shortLabel: 'Consulta Nefro',
    description: 'Consulta externa renal, fichas clínicas, laboratorios y estudios.',
  },
  CONSULTAS_NEUROLOGIA: {
    label: 'Consulta de Neurología',
    shortLabel: 'Consulta Neuro',
    description: 'Consulta externa neurológica, exámenes, recetas, estudios e informes.',
  },
  CONSULTAS_COSMIATRIA: {
    label: 'Consulta de Medicina Estética',
    shortLabel: 'Consulta Estética',
    description: 'Evaluación estética, fototipo, protocolos y registro fotográfico.',
  },
  HOSPITALIZACION: {
    label: 'Hospitalización (Nefrología)',
    shortLabel: 'Hospitalización',
    description: 'Sala propia, interconsultas, hemodiálisis y biopsias renales.',
  },
  HOSP_NEUROLOGIA: {
    label: 'Neurología (Hospitalización)',
    shortLabel: 'Hosp. Neuro',
    description: 'Sala de neurología, escala Glasgow, NIHSS, déficit motor y evoluciones.',
  },
  HOSP_COSMIATRIA: {
    label: 'Medicina Estética (Clínica / Cabina)',
    shortLabel: 'Med. Estética',
    description: 'Clínica estética, cabinas, protocolos faciales/corporales y registro fotográfico.',
  },
  MEDICINA_INTERNA: {
    label: 'Medicina Interna',
    shortLabel: 'Med. Interna',
    description: 'Pase de guardia, equipo médico, estados clínicos y evoluciones.',
  },
  CIRUGIA: {
    label: 'Cirugía General',
    shortLabel: 'Cirugía',
    description: 'Sala quirúrgica, drenajes, curas y estadísticas operatorias.',
  },
  ORTOPEDIA: {
    label: 'Ortopedia y Traumatología',
    shortLabel: 'Ortopedia',
    description: 'Extremidades, curas, evaluación neurovascular y plan de carga.',
  },
  EMERGENCIA: {
    label: 'Emergencia',
    shortLabel: 'Emergencia',
    description: 'Entrega de guardia, sala polivalente, triaje y trauma shock.',
  },
  HEMATOLOGIA: {
    label: 'Hematología',
    shortLabel: 'Hematología',
    description: 'Seguimiento hematológico, signos de alarma y hemocomponentes.',
  },
  HEMODIALISIS: {
    label: 'Hemodiálisis (Consulta)',
    shortLabel: 'Hemodiálisis',
    description: 'Unidad ambulatoria de hemodiálisis, accesos y serología.',
  },
  CARDIOLOGIA: {
    label: 'Cardiología',
    shortLabel: 'Cardiología',
    description: 'Pase de guardia cardiológico, UCI, planta y observación.',
  },
  PUBLIC_LANDING: {
    label: 'Landing Page (Inicio)',
    shortLabel: 'Landing',
    description: 'Página pública de presentación, planes y contacto.',
  },
  AUTH_LOGIN: {
    label: 'Inicio de Sesión (Login)',
    shortLabel: 'Login',
    description: 'Pantalla de acceso e inicio de sesión de usuarios.',
  },
}

export const INTERFACE_OVERRIDE_TOKEN_KEYS = [
  'brandPrimary',
  'brandSecondary',
  'primaryAccent',
  'secondaryAccent',
  'tertiaryAccent',
  'highlightAccent',
  'successAccent',
  'dangerAccent',
  'lightCanvas',
  'lightSurface',
  'lightSurfaceAlt',
  'lightBorder',
  'lightText',
  'lightTextMuted',
  'darkCanvas',
  'darkSurface',
  'darkSurfaceAlt',
  'darkBorder',
  'darkText',
  'darkTextMuted',
  'lightHeaderBg',
  'lightHeaderText',
  'darkHeaderBg',
  'darkHeaderText',
  'lightCardBg',
  'lightCardBorder',
  'darkCardBg',
  'darkCardBorder',
  'lightButtonPrimaryBg',
  'lightButtonPrimaryText',
  'darkButtonPrimaryBg',
  'darkButtonPrimaryText',
  'lightButtonSecondaryBg',
  'lightButtonSecondaryText',
  'darkButtonSecondaryBg',
  'darkButtonSecondaryText',
  'lightInputBg',
  'lightInputBorder',
  'darkInputBg',
  'darkInputBorder',
] as const

export type InterfaceOverrideTokenKey = (typeof INTERFACE_OVERRIDE_TOKEN_KEYS)[number]

export interface InterfaceThemeOverride {
  enabled: boolean
  tokens: Partial<Record<InterfaceOverrideTokenKey, string>>
}

export interface PsychiatristHighlightTheme {
  enabled: boolean
  lightBg: string
  lightText: string
  lightBorder: string
  darkBg: string
  darkText: string
  darkBorder: string
}

export const DEFAULT_PSYCHIATRIST_HIGHLIGHT: PsychiatristHighlightTheme = {
  enabled: false,
  lightBg: '#FEF3C7',
  lightText: '#78350F',
  lightBorder: '#FCD34D',
  darkBg: '#451A03',
  darkText: '#FDE68A',
  darkBorder: '#B45309',
}

export interface PlatformThemeConfig {
  enabled: boolean
  presetId: string
  presetName: string
  // Marca e identidad
  brandPrimary: string
  brandSecondary: string
  // Paleta de acentos y módulos clínicos
  primaryAccent: string // Botones principales, enlaces activos (escala blue)
  secondaryAccent: string // Acciones clínicas y médicas (escala teal / cyan / sky)
  tertiaryAccent: string // Interconsultas, especialidad, badges terciarios (escala purple / indigo / violet)
  highlightAccent: string // Pendientes, alertas preventivas, turnos (escala amber)
  successAccent: string // Confirmaciones, aprobado, ingresos (escala emerald / green)
  dangerAccent: string // Crítico, alergias, eliminar (escala red / rose)
  // Modo Claro
  lightCanvas: string
  lightSurface: string
  lightSurfaceAlt: string
  lightBorder: string
  lightText: string
  lightTextMuted: string
  // Modo Oscuro
  darkCanvas: string
  darkSurface: string
  darkSurfaceAlt: string
  darkBorder: string
  darkText: string
  darkTextMuted: string
  // Barra superior (Opcional)
  overrideHeaderColors: boolean
  lightHeaderBg: string
  lightHeaderText: string
  darkHeaderBg: string
  darkHeaderText: string
  // Resaltado del médico en Psiquiatría
  psychiatristHighlight?: PsychiatristHighlightTheme
  // Personalización independiente por interfaz y componente
  interfaceOverrides?: Partial<Record<PlatformInterfaceKey, InterfaceThemeOverride>>
  // Personalización independiente por cada interfaz del Modelo de Presentación (clave = residency.slug)
  modeloOverrides?: Record<string, InterfaceThemeOverride>
  updatedAt?: string
  updatedBy?: string
}

export type PlatformThemeCategory =
  | 'Clínico'
  | 'Azules'
  | 'Verdes'
  | 'Cálidos'
  | 'Vino y Violeta'
  | 'Neutros y Oscuros'

export interface PlatformThemePreset {
  id: string
  name: string
  description: string
  category: PlatformThemeCategory
  config: Omit<
    PlatformThemeConfig,
    | 'enabled'
    | 'presetId'
    | 'presetName'
    | 'psychiatristHighlight'
    | 'interfaceOverrides'
    | 'modeloOverrides'
    | 'updatedAt'
    | 'updatedBy'
  >
}

export const DEFAULT_PLATFORM_THEME: PlatformThemeConfig = {
  enabled: false,
  presetId: 'nexo-original',
  presetName: 'Original NEXO (Navy & Cyan)',
  brandPrimary: '#0D2344',
  brandSecondary: '#00A8B5',
  primaryAccent: '#2563EB',
  secondaryAccent: '#0D9488',
  tertiaryAccent: '#9333EA',
  highlightAccent: '#D97706',
  successAccent: '#059669',
  dangerAccent: '#DC2626',
  lightCanvas: '#F8FAFC',
  lightSurface: '#FFFFFF',
  lightSurfaceAlt: '#F1F5F9',
  lightBorder: '#E2E8F0',
  lightText: '#0F172A',
  lightTextMuted: '#64748B',
  darkCanvas: '#0F172A',
  darkSurface: '#1E293B',
  darkSurfaceAlt: '#334155',
  darkBorder: '#334155',
  darkText: '#F8FAFC',
  darkTextMuted: '#94A3B8',
  overrideHeaderColors: false,
  lightHeaderBg: '#FFFFFF',
  lightHeaderText: '#0F172A',
  darkHeaderBg: '#1E293B',
  darkHeaderText: '#F8FAFC',
  psychiatristHighlight: { ...DEFAULT_PSYCHIATRIST_HIGHLIGHT },
  interfaceOverrides: {},
  modeloOverrides: {},
}

interface PresetSeed {
  id: string
  name: string
  description: string
  category: PlatformThemeCategory
  brandPrimary: string
  brandSecondary: string
  primaryAccent: string
  secondaryAccent: string
  tertiaryAccent: string
  highlightAccent: string
  successAccent: string
  dangerAccent: string
  lightCanvas: string
  lightSurface: string
  lightSurfaceAlt: string
  lightBorder: string
  lightText: string
  lightTextMuted: string
  darkCanvas: string
  darkSurface: string
  darkSurfaceAlt: string
  darkBorder: string
  darkText: string
  darkTextMuted: string
  overrideHeaderColors?: boolean
  lightHeaderBg?: string
  lightHeaderText?: string
  darkHeaderBg?: string
  darkHeaderText?: string
}

function crearPreset(s: PresetSeed): PlatformThemePreset {
  return {
    id: s.id,
    name: s.name,
    description: s.description,
    category: s.category,
    config: {
      brandPrimary: s.brandPrimary,
      brandSecondary: s.brandSecondary,
      primaryAccent: s.primaryAccent,
      secondaryAccent: s.secondaryAccent,
      tertiaryAccent: s.tertiaryAccent,
      highlightAccent: s.highlightAccent,
      successAccent: s.successAccent,
      dangerAccent: s.dangerAccent,
      lightCanvas: s.lightCanvas,
      lightSurface: s.lightSurface,
      lightSurfaceAlt: s.lightSurfaceAlt,
      lightBorder: s.lightBorder,
      lightText: s.lightText,
      lightTextMuted: s.lightTextMuted,
      darkCanvas: s.darkCanvas,
      darkSurface: s.darkSurface,
      darkSurfaceAlt: s.darkSurfaceAlt,
      darkBorder: s.darkBorder,
      darkText: s.darkText,
      darkTextMuted: s.darkTextMuted,
      overrideHeaderColors: s.overrideHeaderColors ?? false,
      lightHeaderBg: s.lightHeaderBg ?? s.lightSurface,
      lightHeaderText: s.lightHeaderText ?? s.lightText,
      darkHeaderBg: s.darkHeaderBg ?? s.darkSurface,
      darkHeaderText: s.darkHeaderText ?? s.darkText,
    },
  }
}

export const PLATFORM_THEME_PRESETS: PlatformThemePreset[] = [
  // 1-9: CLÍNICO
  crearPreset({
    id: 'nexo-original',
    name: 'Original NEXO',
    description: 'Azul marino clásico, cian clínico y grises pizarra neutros.',
    category: 'Clínico',
    brandPrimary: '#0D2344',
    brandSecondary: '#00A8B5',
    primaryAccent: '#2563EB',
    secondaryAccent: '#0D9488',
    tertiaryAccent: '#9333EA',
    highlightAccent: '#D97706',
    successAccent: '#059669',
    dangerAccent: '#DC2626',
    lightCanvas: '#F8FAFC',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#F1F5F9',
    lightBorder: '#E2E8F0',
    lightText: '#0F172A',
    lightTextMuted: '#64748B',
    darkCanvas: '#0F172A',
    darkSurface: '#1E293B',
    darkSurfaceAlt: '#334155',
    darkBorder: '#334155',
    darkText: '#F8FAFC',
    darkTextMuted: '#94A3B8',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'clinico-esmeralda',
    name: 'Clínico Esmeralda',
    description: 'Verde bosque hospitalario, menta fresca y fondos marfil suaves.',
    category: 'Clínico',
    brandPrimary: '#064E3B',
    brandSecondary: '#059669',
    primaryAccent: '#047857',
    secondaryAccent: '#0D9488',
    tertiaryAccent: '#0284C7',
    highlightAccent: '#D97706',
    successAccent: '#16A34A',
    dangerAccent: '#DC2626',
    lightCanvas: '#F3FAF7',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E6F4EE',
    lightBorder: '#CBE5D9',
    lightText: '#0B2920',
    lightTextMuted: '#4A6B60',
    darkCanvas: '#071713',
    darkSurface: '#0E241E',
    darkSurfaceAlt: '#17362D',
    darkBorder: '#214A3E',
    darkText: '#ECFDF5',
    darkTextMuted: '#8FB5A7',
    overrideHeaderColors: true,
    lightHeaderBg: '#064E3B',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#052019',
    darkHeaderText: '#ECFDF5',
  }),
  crearPreset({
    id: 'nefrologia-renal',
    name: 'Nefrología Renal',
    description: 'Azul petróleo nefrótico con acento turquesa y superficie glaciar.',
    category: 'Clínico',
    brandPrimary: '#0F3D4C',
    brandSecondary: '#0891B2',
    primaryAccent: '#0E7490',
    secondaryAccent: '#0F766E',
    tertiaryAccent: '#2563EB',
    highlightAccent: '#D97706',
    successAccent: '#059669',
    dangerAccent: '#DC2626',
    lightCanvas: '#F2F9FB',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E4F1F5',
    lightBorder: '#C7E0E8',
    lightText: '#0B2933',
    lightTextMuted: '#4E6B75',
    darkCanvas: '#08171D',
    darkSurface: '#0F252E',
    darkSurfaceAlt: '#173642',
    darkBorder: '#224A59',
    darkText: '#ECFEFF',
    darkTextMuted: '#8FB5C2',
    overrideHeaderColors: true,
    lightHeaderBg: '#FFFFFF',
    lightHeaderText: '#0F3D4C',
    darkHeaderBg: '#0C1E26',
    darkHeaderText: '#ECFEFF',
  }),
  crearPreset({
    id: 'hemodialisis-pulso',
    name: 'Hemodiálisis Pulso',
    description: 'Cian médico de alta precisión con azul real y rojo vascular.',
    category: 'Clínico',
    brandPrimary: '#164E63',
    brandSecondary: '#06B6D4',
    primaryAccent: '#0284C7',
    secondaryAccent: '#0D9488',
    tertiaryAccent: '#4F46E5',
    highlightAccent: '#EA580C',
    successAccent: '#10B981',
    dangerAccent: '#E11D48',
    lightCanvas: '#F4FAFC',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E6F4F8',
    lightBorder: '#CBE4EC',
    lightText: '#0E2D38',
    lightTextMuted: '#53737F',
    darkCanvas: '#09181F',
    darkSurface: '#102630',
    darkSurfaceAlt: '#193745',
    darkBorder: '#244A5C',
    darkText: '#F0FDFA',
    darkTextMuted: '#92B7C4',
    overrideHeaderColors: true,
    lightHeaderBg: '#164E63',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#0D2029',
    darkHeaderText: '#F0FDFA',
  }),
  crearPreset({
    id: 'uci-critica',
    name: 'UCI Cuidados Críticos',
    description: 'Gris pizarra oscuro, cian monitor vital y contrastes inmediatos.',
    category: 'Clínico',
    brandPrimary: '#1E293B',
    brandSecondary: '#00B4D8',
    primaryAccent: '#0284C7',
    secondaryAccent: '#0F766E',
    tertiaryAccent: '#7C3AED',
    highlightAccent: '#F59E0B',
    successAccent: '#10B981',
    dangerAccent: '#EF4444',
    lightCanvas: '#F6F8FA',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#EAEFF5',
    lightBorder: '#D4DCE6',
    lightText: '#0F172A',
    lightTextMuted: '#526277',
    darkCanvas: '#090D16',
    darkSurface: '#121927',
    darkSurfaceAlt: '#1D273B',
    darkBorder: '#2A3752',
    darkText: '#F8FAFC',
    darkTextMuted: '#94A3B8',
    overrideHeaderColors: true,
    lightHeaderBg: '#1E293B',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#0F1522',
    darkHeaderText: '#F8FAFC',
  }),
  crearPreset({
    id: 'pediatria-brisa',
    name: 'Pediatría Brisa',
    description: 'Azul cielo amigable con menta cálida y crema luminosa.',
    category: 'Clínico',
    brandPrimary: '#0369A1',
    brandSecondary: '#14B8A6',
    primaryAccent: '#0EA5E9',
    secondaryAccent: '#10B981',
    tertiaryAccent: '#8B5CF6',
    highlightAccent: '#F59E0B',
    successAccent: '#16A34A',
    dangerAccent: '#F43F5E',
    lightCanvas: '#F5FBFF',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E8F4FC',
    lightBorder: '#CDE4F4',
    lightText: '#0C2D48',
    lightTextMuted: '#56748C',
    darkCanvas: '#091826',
    darkSurface: '#11263B',
    darkSurfaceAlt: '#1B3652',
    darkBorder: '#27496B',
    darkText: '#F0F9FF',
    darkTextMuted: '#94B4CF',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'cardiologia-latido',
    name: 'Cardiología Latido',
    description: 'Carmesí cardíaco combinado con marino profundo y azul clínico.',
    category: 'Clínico',
    brandPrimary: '#881337',
    brandSecondary: '#0284C7',
    primaryAccent: '#BE123C',
    secondaryAccent: '#0369A1',
    tertiaryAccent: '#6D28D9',
    highlightAccent: '#D97706',
    successAccent: '#059669',
    dangerAccent: '#DC2626',
    lightCanvas: '#FDF6F8',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#F9E8ED',
    lightBorder: '#EED0D9',
    lightText: '#2D0D17',
    lightTextMuted: '#78505C',
    darkCanvas: '#170B10',
    darkSurface: '#241219',
    darkSurfaceAlt: '#341B25',
    darkBorder: '#4A2735',
    darkText: '#FFF1F2',
    darkTextMuted: '#C79AA7',
    overrideHeaderColors: true,
    lightHeaderBg: '#FFFFFF',
    lightHeaderText: '#881337',
    darkHeaderBg: '#200F16',
    darkHeaderText: '#FFF1F2',
  }),
  crearPreset({
    id: 'quirofano-esteril',
    name: 'Quirófano Estéril',
    description: 'Verde quirúrgico clásico con acero limpio y blanco neutro.',
    category: 'Clínico',
    brandPrimary: '#115E59',
    brandSecondary: '#2DD4BF',
    primaryAccent: '#0F766E',
    secondaryAccent: '#0284C7',
    tertiaryAccent: '#475569',
    highlightAccent: '#D97706',
    successAccent: '#15803D',
    dangerAccent: '#DC2626',
    lightCanvas: '#F4F9F8',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E6F1EF',
    lightBorder: '#CCE0DC',
    lightText: '#0F2A28',
    lightTextMuted: '#53706D',
    darkCanvas: '#091716',
    darkSurface: '#102422',
    darkSurfaceAlt: '#193532',
    darkBorder: '#244A46',
    darkText: '#F0FDFA',
    darkTextMuted: '#92B8B4',
    overrideHeaderColors: true,
    lightHeaderBg: '#115E59',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#0D1E1D',
    darkHeaderText: '#F0FDFA',
  }),
  crearPreset({
    id: 'laboratorio-cristal',
    name: 'Laboratorio Cristal',
    description: 'Blanco clínico luminoso, azul zafiro y turquesa de análisis.',
    category: 'Clínico',
    brandPrimary: '#1E3A8A',
    brandSecondary: '#06B6D4',
    primaryAccent: '#2563EB',
    secondaryAccent: '#0891B2',
    tertiaryAccent: '#7C3AED',
    highlightAccent: '#D97706',
    successAccent: '#059669',
    dangerAccent: '#E11D48',
    lightCanvas: '#F7FAFF',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#ECF3FE',
    lightBorder: '#D5E3FA',
    lightText: '#111E42',
    lightTextMuted: '#55678F',
    darkCanvas: '#0B1224',
    darkSurface: '#131D38',
    darkSurfaceAlt: '#1C2A4F',
    darkBorder: '#283B6B',
    darkText: '#EFF6FF',
    darkTextMuted: '#94A9D6',
    overrideHeaderColors: false,
  }),

  // 10-18: AZULES
  crearPreset({
    id: 'indigo-quirurgico',
    name: 'Índigo Quirúrgico',
    description: 'Azul profundo de quirófano, cian eléctrico y contraste nítido.',
    category: 'Azules',
    brandPrimary: '#1E1B4B',
    brandSecondary: '#06B6D4',
    primaryAccent: '#4338CA',
    secondaryAccent: '#0891B2',
    tertiaryAccent: '#7C3AED',
    highlightAccent: '#EA580C',
    successAccent: '#10B981',
    dangerAccent: '#E11D48',
    lightCanvas: '#F5F6FC',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#EBEEFA',
    lightBorder: '#D4DAF0',
    lightText: '#141338',
    lightTextMuted: '#5A5E82',
    darkCanvas: '#0B0C1E',
    darkSurface: '#141733',
    darkSurfaceAlt: '#1E234A',
    darkBorder: '#2A305E',
    darkText: '#EEF2FF',
    darkTextMuted: '#9AA3CC',
    overrideHeaderColors: true,
    lightHeaderBg: '#FFFFFF',
    lightHeaderText: '#1E1B4B',
    darkHeaderBg: '#101229',
    darkHeaderText: '#EEF2FF',
  }),
  crearPreset({
    id: 'cobalto-hospitalario',
    name: 'Cobalto Hospitalario',
    description: 'Azul médico real limpio con acentos turquesa y neutros fríos.',
    category: 'Azules',
    brandPrimary: '#1D4ED8',
    brandSecondary: '#14B8A6',
    primaryAccent: '#1D4ED8',
    secondaryAccent: '#0D9488',
    tertiaryAccent: '#6366F1',
    highlightAccent: '#F59E0B',
    successAccent: '#059669',
    dangerAccent: '#DC2626',
    lightCanvas: '#F4F7FB',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E9EFF8',
    lightBorder: '#D2DEEE',
    lightText: '#0F172A',
    lightTextMuted: '#52637A',
    darkCanvas: '#0A1120',
    darkSurface: '#131E36',
    darkSurfaceAlt: '#1D2C4D',
    darkBorder: '#283B63',
    darkText: '#F1F5F9',
    darkTextMuted: '#94A8C7',
    overrideHeaderColors: true,
    lightHeaderBg: '#1E3A8A',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#0E172E',
    darkHeaderText: '#F1F5F9',
  }),
  crearPreset({
    id: 'zafiro-real',
    name: 'Zafiro Real',
    description: 'Azul zafiro elegante con dorado tenue y superficie nieve.',
    category: 'Azules',
    brandPrimary: '#172554',
    brandSecondary: '#38BDF8',
    primaryAccent: '#1D4ED8',
    secondaryAccent: '#0284C7',
    tertiaryAccent: '#4F46E5',
    highlightAccent: '#D97706',
    successAccent: '#16A34A',
    dangerAccent: '#DC2626',
    lightCanvas: '#F6F8FC',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#EAEFF9',
    lightBorder: '#D2DCF0',
    lightText: '#0F1A38',
    lightTextMuted: '#546485',
    darkCanvas: '#080E1E',
    darkSurface: '#101A33',
    darkSurfaceAlt: '#19274A',
    darkBorder: '#253763',
    darkText: '#EFF6FF',
    darkTextMuted: '#93A6CC',
    overrideHeaderColors: true,
    lightHeaderBg: '#172554',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#0C1429',
    darkHeaderText: '#EFF6FF',
  }),
  crearPreset({
    id: 'oceano-atlantico',
    name: 'Océano Atlántico',
    description: 'Azul atlántico profundo con espuma aguamarina y arena clara.',
    category: 'Azules',
    brandPrimary: '#0C4A6E',
    brandSecondary: '#00A8B5',
    primaryAccent: '#0369A1',
    secondaryAccent: '#0D9488',
    tertiaryAccent: '#6366F1',
    highlightAccent: '#F59E0B',
    successAccent: '#059669',
    dangerAccent: '#E11D48',
    lightCanvas: '#F3F9FC',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E5F1F7',
    lightBorder: '#C9DFEC',
    lightText: '#092B40',
    lightTextMuted: '#4C6D82',
    darkCanvas: '#071622',
    darkSurface: '#0E2436',
    darkSurfaceAlt: '#16344D',
    darkBorder: '#204869',
    darkText: '#F0F9FF',
    darkTextMuted: '#8DB1C9',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'ceruleo-fresco',
    name: 'Cerúleo Fresco',
    description: 'Azul cerúleo brillante con celeste suave y contraste limpio.',
    category: 'Azules',
    brandPrimary: '#0284C7',
    brandSecondary: '#22D3EE',
    primaryAccent: '#0284C7',
    secondaryAccent: '#06B6D4',
    tertiaryAccent: '#3B82F6',
    highlightAccent: '#F59E0B',
    successAccent: '#10B981',
    dangerAccent: '#EF4444',
    lightCanvas: '#F5FAFF',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E9F4FE',
    lightBorder: '#CEE5FA',
    lightText: '#0B2B44',
    lightTextMuted: '#53728A',
    darkCanvas: '#081521',
    darkSurface: '#102334',
    darkSurfaceAlt: '#18334B',
    darkBorder: '#224563',
    darkText: '#F0F9FF',
    darkTextMuted: '#90B2CE',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'marino-ejecutivo',
    name: 'Marino Ejecutivo',
    description: 'Azul marino corporativo sobrio con acentos acero y esmeralda.',
    category: 'Azules',
    brandPrimary: '#0F172A',
    brandSecondary: '#3B82F6',
    primaryAccent: '#1E40AF',
    secondaryAccent: '#0F766E',
    tertiaryAccent: '#4338CA',
    highlightAccent: '#CA8A04',
    successAccent: '#15803D',
    dangerAccent: '#B91C1C',
    lightCanvas: '#F6F7F9',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#ECEFF4',
    lightBorder: '#D8DEE8',
    lightText: '#0F172A',
    lightTextMuted: '#576375',
    darkCanvas: '#090D16',
    darkSurface: '#111827',
    darkSurfaceAlt: '#1F2937',
    darkBorder: '#2E3A4D',
    darkText: '#F9FAFB',
    darkTextMuted: '#9CA3AF',
    overrideHeaderColors: true,
    lightHeaderBg: '#0F172A',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#0B101B',
    darkHeaderText: '#F9FAFB',
  }),
  crearPreset({
    id: 'nordico-artico',
    name: 'Nórdico Ártico',
    description: 'Azules glaciares escandinavos con gris frío de alta lectura.',
    category: 'Azules',
    brandPrimary: '#2E3440',
    brandSecondary: '#5E81AC',
    primaryAccent: '#4C6E91',
    secondaryAccent: '#5B9AA0',
    tertiaryAccent: '#7C6899',
    highlightAccent: '#D08770',
    successAccent: '#679C6E',
    dangerAccent: '#BF616A',
    lightCanvas: '#F6F8FA',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#ECEFF4',
    lightBorder: '#D8DEE9',
    lightText: '#2E3440',
    lightTextMuted: '#5C6678',
    darkCanvas: '#181C24',
    darkSurface: '#222733',
    darkSurfaceAlt: '#2E3440',
    darkBorder: '#3B4252',
    darkText: '#ECEFF4',
    darkTextMuted: '#A5B1C2',
    overrideHeaderColors: true,
    lightHeaderBg: '#FFFFFF',
    lightHeaderText: '#2E3440',
    darkHeaderBg: '#1D222C',
    darkHeaderText: '#ECEFF4',
  }),
  crearPreset({
    id: 'acero-tecnologico',
    name: 'Acero Tecnológico',
    description: 'Azul acero industrial combinado con cian eléctrico vibrante.',
    category: 'Azules',
    brandPrimary: '#1E293B',
    brandSecondary: '#0EA5E9',
    primaryAccent: '#0284C7',
    secondaryAccent: '#0D9488',
    tertiaryAccent: '#6366F1',
    highlightAccent: '#F59E0B',
    successAccent: '#10B981',
    dangerAccent: '#EF4444',
    lightCanvas: '#F5F7FA',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#EAEEF3',
    lightBorder: '#D3DBE4',
    lightText: '#1E293B',
    lightTextMuted: '#5D6B7D',
    darkCanvas: '#0D131D',
    darkSurface: '#161F2E',
    darkSurfaceAlt: '#212E42',
    darkBorder: '#2E3E57',
    darkText: '#F1F5F9',
    darkTextMuted: '#93A3B8',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'pacifico-suave',
    name: 'Pacífico Suave',
    description: 'Azul Pacífico relajante con aguamarina suave para jornadas largas.',
    category: 'Azules',
    brandPrimary: '#155E75',
    brandSecondary: '#2DD4BF',
    primaryAccent: '#0891B2',
    secondaryAccent: '#14B8A6',
    tertiaryAccent: '#3B82F6',
    highlightAccent: '#EAB308',
    successAccent: '#10B981',
    dangerAccent: '#F43F5E',
    lightCanvas: '#F4FAFB',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E6F4F6',
    lightBorder: '#CCE5E9',
    lightText: '#123640',
    lightTextMuted: '#567982',
    darkCanvas: '#09181D',
    darkSurface: '#11262D',
    darkSurfaceAlt: '#1A363F',
    darkBorder: '#244954',
    darkText: '#ECFEFF',
    darkTextMuted: '#92B8C2',
    overrideHeaderColors: true,
    lightHeaderBg: '#155E75',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#0E2026',
    darkHeaderText: '#ECFEFF',
  }),

  // 19-27: VERDES
  crearPreset({
    id: 'salvia-botanica',
    name: 'Salvia Botánica',
    description: 'Verde salvia calmado con piedra clara y oliva clínica.',
    category: 'Verdes',
    brandPrimary: '#2F5241',
    brandSecondary: '#528268',
    primaryAccent: '#3E6B53',
    secondaryAccent: '#2C7A7B',
    tertiaryAccent: '#6B705C',
    highlightAccent: '#C58B3B',
    successAccent: '#2F855A',
    dangerAccent: '#C53030',
    lightCanvas: '#F6F9F7',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#EAF1EC',
    lightBorder: '#D4E2D8',
    lightText: '#1C2E24',
    lightTextMuted: '#5A6E62',
    darkCanvas: '#101813',
    darkSurface: '#18241D',
    darkSurfaceAlt: '#223329',
    darkBorder: '#2F4538',
    darkText: '#F0F7F2',
    darkTextMuted: '#9BB0A3',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'menta-hospital',
    name: 'Menta Hospitalaria',
    description: 'Menta brillante con verde jade y fondos ultra limpios.',
    category: 'Verdes',
    brandPrimary: '#0F766E',
    brandSecondary: '#10B981',
    primaryAccent: '#0D9488',
    secondaryAccent: '#059669',
    tertiaryAccent: '#0284C7',
    highlightAccent: '#F59E0B',
    successAccent: '#16A34A',
    dangerAccent: '#DC2626',
    lightCanvas: '#F2FBF8',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E2F6EF',
    lightBorder: '#C5EAE0',
    lightText: '#0D332B',
    lightTextMuted: '#4C736A',
    darkCanvas: '#071714',
    darkSurface: '#0F2621',
    darkSurfaceAlt: '#173831',
    darkBorder: '#214D44',
    darkText: '#ECFDF5',
    darkTextMuted: '#8DB8AD',
    overrideHeaderColors: true,
    lightHeaderBg: '#0F766E',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#0B1F1B',
    darkHeaderText: '#ECFDF5',
  }),
  crearPreset({
    id: 'bosque-profundo',
    name: 'Bosque Profundo',
    description: 'Verde pino oscuro con destellos turquesa y dorado suave.',
    category: 'Verdes',
    brandPrimary: '#14532D',
    brandSecondary: '#22C55E',
    primaryAccent: '#15803D',
    secondaryAccent: '#0D9488',
    tertiaryAccent: '#0369A1',
    highlightAccent: '#CA8A04',
    successAccent: '#16A34A',
    dangerAccent: '#DC2626',
    lightCanvas: '#F4FAF5',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E6F4E9',
    lightBorder: '#CBE3D0',
    lightText: '#11291A',
    lightTextMuted: '#4D6B57',
    darkCanvas: '#08140C',
    darkSurface: '#102116',
    darkSurfaceAlt: '#183020',
    darkBorder: '#23452E',
    darkText: '#F0FDF4',
    darkTextMuted: '#8EB59A',
    overrideHeaderColors: true,
    lightHeaderBg: '#14532D',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#0C1A11',
    darkHeaderText: '#F0FDF4',
  }),
  crearPreset({
    id: 'eucalipto-suave',
    name: 'Eucalipto Suave',
    description: 'Verde eucalipto orgánico con tonos arena y turquesa sereno.',
    category: 'Verdes',
    brandPrimary: '#1F4E4A',
    brandSecondary: '#38A39D',
    primaryAccent: '#287D76',
    secondaryAccent: '#2B6CB0',
    tertiaryAccent: '#7C588C',
    highlightAccent: '#D9822B',
    successAccent: '#2E8B57',
    dangerAccent: '#D14343',
    lightCanvas: '#F5F9F8',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E8F0EE',
    lightBorder: '#D0DFDC',
    lightText: '#182E2C',
    lightTextMuted: '#58706D',
    darkCanvas: '#0D1716',
    darkSurface: '#152422',
    darkSurfaceAlt: '#1F3431',
    darkBorder: '#2B4743',
    darkText: '#F2F9F8',
    darkTextMuted: '#98B2AF',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'jade-oriental',
    name: 'Jade Oriental',
    description: 'Jade intenso con azul tinta y acentos ámbar cálidos.',
    category: 'Verdes',
    brandPrimary: '#065F46',
    brandSecondary: '#14B8A6',
    primaryAccent: '#059669',
    secondaryAccent: '#0E7490',
    tertiaryAccent: '#4338CA',
    highlightAccent: '#D97706',
    successAccent: '#10B981',
    dangerAccent: '#E11D48',
    lightCanvas: '#F3FAF7',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E4F3EC',
    lightBorder: '#C8E4D7',
    lightText: '#0A291F',
    lightTextMuted: '#4A6E61',
    darkCanvas: '#071711',
    darkSurface: '#0E241C',
    darkSurfaceAlt: '#17362B',
    darkBorder: '#214A3B',
    darkText: '#ECFDF5',
    darkTextMuted: '#8EB8A8',
    overrideHeaderColors: true,
    lightHeaderBg: '#FFFFFF',
    lightHeaderText: '#065F46',
    darkHeaderBg: '#0B1E17',
    darkHeaderText: '#ECFDF5',
  }),
  crearPreset({
    id: 'oliva-mediterraneo',
    name: 'Oliva Mediterráneo',
    description: 'Verde oliva cálido combinado con terracota suave y crema.',
    category: 'Verdes',
    brandPrimary: '#3F4F2E',
    brandSecondary: '#6A834E',
    primaryAccent: '#4D6B37',
    secondaryAccent: '#2F7D6D',
    tertiaryAccent: '#8C5E3C',
    highlightAccent: '#C98A2C',
    successAccent: '#3A7D44',
    dangerAccent: '#C43E3E',
    lightCanvas: '#F8F9F4',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#EEF0E6',
    lightBorder: '#D9DEC9',
    lightText: '#232B1A',
    lightTextMuted: '#636B58',
    darkCanvas: '#13160F',
    darkSurface: '#1D2217',
    darkSurfaceAlt: '#293021',
    darkBorder: '#38422E',
    darkText: '#F6F8F2',
    darkTextMuted: '#A5AE99',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'turquesa-caribe',
    name: 'Turquesa Caribe',
    description: 'Turquesa tropical luminoso con azul profundo y coral vivo.',
    category: 'Verdes',
    brandPrimary: '#0E7490',
    brandSecondary: '#00C4D6',
    primaryAccent: '#0D9488',
    secondaryAccent: '#0284C7',
    tertiaryAccent: '#7C3AED',
    highlightAccent: '#F59E0B',
    successAccent: '#10B981',
    dangerAccent: '#F43F5E',
    lightCanvas: '#F1FCFC',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E2F7F7',
    lightBorder: '#C4EBEB',
    lightText: '#093038',
    lightTextMuted: '#4A737A',
    darkCanvas: '#07181B',
    darkSurface: '#0F282C',
    darkSurfaceAlt: '#173A40',
    darkBorder: '#215058',
    darkText: '#ECFEFF',
    darkTextMuted: '#8DBAC2',
    overrideHeaderColors: true,
    lightHeaderBg: '#0E7490',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#0B2024',
    darkHeaderText: '#ECFEFF',
  }),
  crearPreset({
    id: 'musgo-mineral',
    name: 'Musgo Mineral',
    description: 'Verde musgo contemporáneo con pizarra neutra y cian opaco.',
    category: 'Verdes',
    brandPrimary: '#1E3F35',
    brandSecondary: '#3E8E7E',
    primaryAccent: '#2B6E5C',
    secondaryAccent: '#31708E',
    tertiaryAccent: '#6B5B95',
    highlightAccent: '#D49A3A',
    successAccent: '#2E8555',
    dangerAccent: '#C94A4A',
    lightCanvas: '#F5F8F6',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E9EFEA',
    lightBorder: '#D2DDD5',
    lightText: '#192924',
    lightTextMuted: '#586A64',
    darkCanvas: '#0E1513',
    darkSurface: '#17221F',
    darkSurfaceAlt: '#21302C',
    darkBorder: '#2E423D',
    darkText: '#EFF5F3',
    darkTextMuted: '#96ABA4',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'lima-moderna',
    name: 'Esmeralda & Lima',
    description: 'Verde esmeralda energético con toques lima y carbón limpio.',
    category: 'Verdes',
    brandPrimary: '#1A4D2E',
    brandSecondary: '#65A30D',
    primaryAccent: '#15803D',
    secondaryAccent: '#0D9488',
    tertiaryAccent: '#0284C7',
    highlightAccent: '#D97706',
    successAccent: '#16A34A',
    dangerAccent: '#DC2626',
    lightCanvas: '#F6FAF3',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#EBF4E4',
    lightBorder: '#D3E5C5',
    lightText: '#162919',
    lightTextMuted: '#576B53',
    darkCanvas: '#0B140C',
    darkSurface: '#142216',
    darkSurfaceAlt: '#1E3221',
    darkBorder: '#2B472F',
    darkText: '#F4FCEF',
    darkTextMuted: '#99B596',
    overrideHeaderColors: false,
  }),

  // 28-36: CÁLIDOS
  crearPreset({
    id: 'terracota-serena',
    name: 'Terracota Serena',
    description: 'Tonos cálidos de clínica boutique en terracota, salvia y crema.',
    category: 'Cálidos',
    brandPrimary: '#7C2D12',
    brandSecondary: '#0F766E',
    primaryAccent: '#B45309',
    secondaryAccent: '#0F766E',
    tertiaryAccent: '#9A3412',
    highlightAccent: '#CA8A04',
    successAccent: '#15803D',
    dangerAccent: '#DC2626',
    lightCanvas: '#FCF8F4',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#F5EDE4',
    lightBorder: '#E7D8C9',
    lightText: '#291810',
    lightTextMuted: '#786152',
    darkCanvas: '#191310',
    darkSurface: '#241B17',
    darkSurfaceAlt: '#332620',
    darkBorder: '#46352D',
    darkText: '#FAF5F0',
    darkTextMuted: '#BCA79A',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'grafito-ambar',
    name: 'Grafito & Ámbar',
    description: 'Estética minimalista carbón con toques dorados y azul acero.',
    category: 'Cálidos',
    brandPrimary: '#18181B',
    brandSecondary: '#D97706',
    primaryAccent: '#3F3F46',
    secondaryAccent: '#0F766E',
    tertiaryAccent: '#71717A',
    highlightAccent: '#D97706',
    successAccent: '#15803D',
    dangerAccent: '#B91C1C',
    lightCanvas: '#F8F8F7',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#EFEFEA',
    lightBorder: '#E1E1DC',
    lightText: '#18181B',
    lightTextMuted: '#65656C',
    darkCanvas: '#111113',
    darkSurface: '#1B1B1F',
    darkSurfaceAlt: '#27272D',
    darkBorder: '#35353D',
    darkText: '#FAFAFA',
    darkTextMuted: '#A1A1AA',
    overrideHeaderColors: true,
    lightHeaderBg: '#18181B',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#16161A',
    darkHeaderText: '#FAFAFA',
  }),
  crearPreset({
    id: 'arena-clinica',
    name: 'Arena Clínica',
    description: 'Beige cálido de consultorio privado con marrón café y teal.',
    category: 'Cálidos',
    brandPrimary: '#5C4033',
    brandSecondary: '#2A7B7B',
    primaryAccent: '#8B5E3C',
    secondaryAccent: '#2A7B7B',
    tertiaryAccent: '#6D4C41',
    highlightAccent: '#C98A2C',
    successAccent: '#2E7D32',
    dangerAccent: '#C62828',
    lightCanvas: '#FAF7F2',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#F2ECE2',
    lightBorder: '#E3D9CA',
    lightText: '#2E211B',
    lightTextMuted: '#75645A',
    darkCanvas: '#181310',
    darkSurface: '#241C18',
    darkSurfaceAlt: '#332822',
    darkBorder: '#473830',
    darkText: '#FAF6F0',
    darkTextMuted: '#B8A69B',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'coral-vital',
    name: 'Coral Vital',
    description: 'Coral cálido y amigable equilibrado con verde petróleo.',
    category: 'Cálidos',
    brandPrimary: '#9A3412',
    brandSecondary: '#0D9488',
    primaryAccent: '#EA580C',
    secondaryAccent: '#0D9488',
    tertiaryAccent: '#BE123C',
    highlightAccent: '#D97706',
    successAccent: '#059669',
    dangerAccent: '#DC2626',
    lightCanvas: '#FFF8F5',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#FCEEE8',
    lightBorder: '#F3D6CA',
    lightText: '#331810',
    lightTextMuted: '#7D5B4E',
    darkCanvas: '#1A110E',
    darkSurface: '#261915',
    darkSurfaceAlt: '#36231D',
    darkBorder: '#4A3129',
    darkText: '#FFF5F0',
    darkTextMuted: '#C4A296',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'oro-imperial',
    name: 'Oro & Azul Noche',
    description: 'Azul noche distinguido con dorado cálido para clínicas VIP.',
    category: 'Cálidos',
    brandPrimary: '#13203B',
    brandSecondary: '#C59B27',
    primaryAccent: '#1E3A8A',
    secondaryAccent: '#0F766E',
    tertiaryAccent: '#6D28D9',
    highlightAccent: '#C59B27',
    successAccent: '#15803D',
    dangerAccent: '#DC2626',
    lightCanvas: '#FAF9F5',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#F2EFE6',
    lightBorder: '#E3DEC9',
    lightText: '#161D2E',
    lightTextMuted: '#636978',
    darkCanvas: '#0D121F',
    darkSurface: '#151D30',
    darkSurfaceAlt: '#1F2A44',
    darkBorder: '#2D3C5E',
    darkText: '#FBF9F2',
    darkTextMuted: '#A8B0C2',
    overrideHeaderColors: true,
    lightHeaderBg: '#13203B',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#0E1526',
    darkHeaderText: '#FBF9F2',
  }),
  crearPreset({
    id: 'cobre-artesanal',
    name: 'Cobre & Pizarra',
    description: 'Cobre oxidado elegante combinado con gris pizarra profundo.',
    category: 'Cálidos',
    brandPrimary: '#7C3A21',
    brandSecondary: '#2C7A7B',
    primaryAccent: '#9C4A2B',
    secondaryAccent: '#2C7A7B',
    tertiaryAccent: '#5B6270',
    highlightAccent: '#D97706',
    successAccent: '#16A34A',
    dangerAccent: '#DC2626',
    lightCanvas: '#FAF7F5',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#F2EBE6',
    lightBorder: '#E3D5CC',
    lightText: '#2B1B15',
    lightTextMuted: '#735E54',
    darkCanvas: '#171210',
    darkSurface: '#221B18',
    darkSurfaceAlt: '#302622',
    darkBorder: '#42342F',
    darkText: '#FAF5F2',
    darkTextMuted: '#B8A49B',
    overrideHeaderColors: true,
    lightHeaderBg: '#FFFFFF',
    lightHeaderText: '#7C3A21',
    darkHeaderBg: '#1D1714',
    darkHeaderText: '#FAF5F2',
  }),
  crearPreset({
    id: 'mandarina-suave',
    name: 'Mandarina & Teal',
    description: 'Naranja quemado vibrante equilibrado con turquesa hospitalario.',
    category: 'Cálidos',
    brandPrimary: '#9A3412',
    brandSecondary: '#0891B2',
    primaryAccent: '#C2410C',
    secondaryAccent: '#0D9488',
    tertiaryAccent: '#4338CA',
    highlightAccent: '#EAB308',
    successAccent: '#16A34A',
    dangerAccent: '#DC2626',
    lightCanvas: '#FCF8F4',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#F7EDE3',
    lightBorder: '#EAD7C5',
    lightText: '#2E1A10',
    lightTextMuted: '#785E50',
    darkCanvas: '#18120E',
    darkSurface: '#241B15',
    darkSurfaceAlt: '#33261D',
    darkBorder: '#473529',
    darkText: '#FFF7F0',
    darkTextMuted: '#BFAA9B',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'espresso-crema',
    name: 'Espresso & Crema',
    description: 'Café espresso cálido con crema marfil y verde salvia.',
    category: 'Cálidos',
    brandPrimary: '#3E2723',
    brandSecondary: '#4E8C7F',
    primaryAccent: '#5D4037',
    secondaryAccent: '#2E7D6B',
    tertiaryAccent: '#8D6E63',
    highlightAccent: '#D49A2A',
    successAccent: '#2E7D32',
    dangerAccent: '#C62828',
    lightCanvas: '#FAF6F2',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#F0E9E1',
    lightBorder: '#DFD4C7',
    lightText: '#261916',
    lightTextMuted: '#6E5D57',
    darkCanvas: '#14100E',
    darkSurface: '#1F1815',
    darkSurfaceAlt: '#2C221E',
    darkBorder: '#3D302B',
    darkText: '#F8F4F0',
    darkTextMuted: '#B0A099',
    overrideHeaderColors: true,
    lightHeaderBg: '#3E2723',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#1A1412',
    darkHeaderText: '#F8F4F0',
  }),
  crearPreset({
    id: 'sienna-marfil',
    name: 'Sienna & Marfil',
    description: 'Tierra sienna tostada sobre fondos marfil con azul pizarra.',
    category: 'Cálidos',
    brandPrimary: '#8C3B2B',
    brandSecondary: '#2F6F7E',
    primaryAccent: '#A04634',
    secondaryAccent: '#2F6F7E',
    tertiaryAccent: '#6E5A7B',
    highlightAccent: '#CA8A04',
    successAccent: '#2F855A',
    dangerAccent: '#C53030',
    lightCanvas: '#FBF8F5',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#F3EBE5',
    lightBorder: '#E5D6CB',
    lightText: '#2B1815',
    lightTextMuted: '#755B56',
    darkCanvas: '#181110',
    darkSurface: '#241A18',
    darkSurfaceAlt: '#332522',
    darkBorder: '#47342F',
    darkText: '#FAF4F2',
    darkTextMuted: '#BA9F9A',
    overrideHeaderColors: false,
  }),

  // 37-45: VINO Y VIOLETA
  crearPreset({
    id: 'vino-editorial',
    name: 'Vino & Teal',
    description: 'Burdeos elegante combinado con verde petróleo clínico y arena cálida.',
    category: 'Vino y Violeta',
    brandPrimary: '#592534',
    brandSecondary: '#287D7D',
    primaryAccent: '#592534',
    secondaryAccent: '#287D7D',
    tertiaryAccent: '#824656',
    highlightAccent: '#C08A54',
    successAccent: '#227C69',
    dangerAccent: '#C83E4D',
    lightCanvas: '#F7F5F6',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#EFE9EC',
    lightBorder: '#E0D6DA',
    lightText: '#2A161D',
    lightTextMuted: '#6D545D',
    darkCanvas: '#171115',
    darkSurface: '#231A20',
    darkSurfaceAlt: '#31242C',
    darkBorder: '#43323C',
    darkText: '#F8F2F4',
    darkTextMuted: '#B89EA8',
    overrideHeaderColors: true,
    lightHeaderBg: '#592534',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#2A151D',
    darkHeaderText: '#F8F2F4',
  }),
  crearPreset({
    id: 'violeta-neuro',
    name: 'Violeta Neuro',
    description: 'Morado clínico contemporáneo combinado con turquesa brillante.',
    category: 'Vino y Violeta',
    brandPrimary: '#4C1D95',
    brandSecondary: '#0D9488',
    primaryAccent: '#6D28D9',
    secondaryAccent: '#0D9488',
    tertiaryAccent: '#A21CAF',
    highlightAccent: '#D97706',
    successAccent: '#059669',
    dangerAccent: '#E11D48',
    lightCanvas: '#FAF8FE',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#F2ECFC',
    lightBorder: '#E3D7F7',
    lightText: '#1F1135',
    lightTextMuted: '#6A5885',
    darkCanvas: '#120C1F',
    darkSurface: '#1D1430',
    darkSurfaceAlt: '#2A1E45',
    darkBorder: '#3C2C61',
    darkText: '#F5F3FF',
    darkTextMuted: '#B3A2D4',
    overrideHeaderColors: true,
    lightHeaderBg: '#FFFFFF',
    lightHeaderText: '#4C1D95',
    darkHeaderBg: '#19112B',
    darkHeaderText: '#F5F3FF',
  }),
  crearPreset({
    id: 'ciruela-real',
    name: 'Ciruela Real',
    description: 'Ciruela profunda con oro rosado y verde salvia.',
    category: 'Vino y Violeta',
    brandPrimary: '#581C4F',
    brandSecondary: '#2F8F83',
    primaryAccent: '#7E226E',
    secondaryAccent: '#0F766E',
    tertiaryAccent: '#9D174D',
    highlightAccent: '#D97706',
    successAccent: '#059669',
    dangerAccent: '#DC2626',
    lightCanvas: '#FCF7FA',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#F5EAF1',
    lightBorder: '#E6D2DF',
    lightText: '#291224',
    lightTextMuted: '#73536C',
    darkCanvas: '#160C14',
    darkSurface: '#221320',
    darkSurfaceAlt: '#301C2D',
    darkBorder: '#452840',
    darkText: '#FDF2FA',
    darkTextMuted: '#BA9BB5',
    overrideHeaderColors: true,
    lightHeaderBg: '#581C4F',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#1E101C',
    darkHeaderText: '#FDF2FA',
  }),
  crearPreset({
    id: 'lavanda-serena',
    name: 'Lavanda Serena',
    description: 'Lavanda suave para psiquiatría y salud mental con azul calmo.',
    category: 'Vino y Violeta',
    brandPrimary: '#4338CA',
    brandSecondary: '#6366F1',
    primaryAccent: '#5B21B6',
    secondaryAccent: '#0D9488',
    tertiaryAccent: '#7C3AED',
    highlightAccent: '#D97706',
    successAccent: '#10B981',
    dangerAccent: '#E11D48',
    lightCanvas: '#F8F7FC',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#EFEDF9',
    lightBorder: '#DDD9F2',
    lightText: '#1E1B3A',
    lightTextMuted: '#625E82',
    darkCanvas: '#11101F',
    darkSurface: '#1A1930',
    darkSurfaceAlt: '#262445',
    darkBorder: '#353261',
    darkText: '#F5F3FF',
    darkTextMuted: '#A8A4CC',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'burdeos-oro',
    name: 'Burdeos & Oro',
    description: 'Vino tinto intenso con dorado suave y fondos crema.',
    category: 'Vino y Violeta',
    brandPrimary: '#6B1D2F',
    brandSecondary: '#B8860B',
    primaryAccent: '#7F1D3A',
    secondaryAccent: '#0F766E',
    tertiaryAccent: '#9333EA',
    highlightAccent: '#CA8A04',
    successAccent: '#15803D',
    dangerAccent: '#DC2626',
    lightCanvas: '#FBF7F8',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#F4EAEB',
    lightBorder: '#E5D3D6',
    lightText: '#2D1117',
    lightTextMuted: '#75535B',
    darkCanvas: '#180C0F',
    darkSurface: '#241217',
    darkSurfaceAlt: '#331A21',
    darkBorder: '#47252E',
    darkText: '#FDF2F4',
    darkTextMuted: '#BF9BA3',
    overrideHeaderColors: true,
    lightHeaderBg: '#6B1D2F',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#200F14',
    darkHeaderText: '#FDF2F4',
  }),
  crearPreset({
    id: 'amatista-cobalto',
    name: 'Amatista & Cobalto',
    description: 'Púrpura amatista equilibrado con azul cobalto y cian.',
    category: 'Vino y Violeta',
    brandPrimary: '#5B21B6',
    brandSecondary: '#0284C7',
    primaryAccent: '#6D28D9',
    secondaryAccent: '#0284C7',
    tertiaryAccent: '#4338CA',
    highlightAccent: '#F59E0B',
    successAccent: '#059669',
    dangerAccent: '#E11D48',
    lightCanvas: '#F8F6FE',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#EFEAFC',
    lightBorder: '#DDD3F7',
    lightText: '#1E1438',
    lightTextMuted: '#655A85',
    darkCanvas: '#110C1F',
    darkSurface: '#1B1330',
    darkSurfaceAlt: '#281C45',
    darkBorder: '#392861',
    darkText: '#F5F3FF',
    darkTextMuted: '#AE9FD1',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'rosa-clinico',
    name: 'Ginecología & Rosa',
    description: 'Rosa frambuesa distinguido con verde menta para obstetricia.',
    category: 'Vino y Violeta',
    brandPrimary: '#9D174D',
    brandSecondary: '#0D9488',
    primaryAccent: '#BE185D',
    secondaryAccent: '#0D9488',
    tertiaryAccent: '#7C3AED',
    highlightAccent: '#D97706',
    successAccent: '#059669',
    dangerAccent: '#DC2626',
    lightCanvas: '#FDF6F9',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#F9EAF1',
    lightBorder: '#EED2E0',
    lightText: '#30101F',
    lightTextMuted: '#785063',
    darkCanvas: '#190B12',
    darkSurface: '#26121C',
    darkSurfaceAlt: '#361A28',
    darkBorder: '#4A2538',
    darkText: '#FDF2F8',
    darkTextMuted: '#C49BB0',
    overrideHeaderColors: true,
    lightHeaderBg: '#FFFFFF',
    lightHeaderText: '#9D174D',
    darkHeaderBg: '#200E17',
    darkHeaderText: '#FDF2F8',
  }),
  crearPreset({
    id: 'magenta-electrico',
    name: 'Orquídea Moderna',
    description: 'Orquídea profunda con turquesa eléctrico y gris carbón.',
    category: 'Vino y Violeta',
    brandPrimary: '#701A75',
    brandSecondary: '#06B6D4',
    primaryAccent: '#86198F',
    secondaryAccent: '#0891B2',
    tertiaryAccent: '#6D28D9',
    highlightAccent: '#F59E0B',
    successAccent: '#10B981',
    dangerAccent: '#EF4444',
    lightCanvas: '#FCF6FD',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#F6E8F8',
    lightBorder: '#E9CEF0',
    lightText: '#2A0E2E',
    lightTextMuted: '#724E78',
    darkCanvas: '#170A1A',
    darkSurface: '#231126',
    darkSurfaceAlt: '#321936',
    darkBorder: '#45244B',
    darkText: '#FDF4FF',
    darkTextMuted: '#BF9BC4',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'malva-suave',
    name: 'Malva & Marfil',
    description: 'Malva empolvado elegante con petróleo suave y gris cálido.',
    category: 'Vino y Violeta',
    brandPrimary: '#6D435A',
    brandSecondary: '#2F7D7D',
    primaryAccent: '#7E4E68',
    secondaryAccent: '#2F7D7D',
    tertiaryAccent: '#5C5470',
    highlightAccent: '#C68B45',
    successAccent: '#2E7D67',
    dangerAccent: '#C9424F',
    lightCanvas: '#FAF7F8',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#F2EBEF',
    lightBorder: '#E3D7DD',
    lightText: '#2B1B24',
    lightTextMuted: '#735E6A',
    darkCanvas: '#161014',
    darkSurface: '#21181E',
    darkSurfaceAlt: '#2E222A',
    darkBorder: '#40303B',
    darkText: '#F8F2F5',
    darkTextMuted: '#B59EAB',
    overrideHeaderColors: false,
  }),

  // 46-54: NEUTROS Y OSCUROS
  crearPreset({
    id: 'monocromo-suizo',
    name: 'Monocromo Suizo',
    description: 'Diseño tipográfico blanco y negro puro con rojo médico suizo.',
    category: 'Neutros y Oscuros',
    brandPrimary: '#111827',
    brandSecondary: '#DC2626',
    primaryAccent: '#1F2937',
    secondaryAccent: '#374151',
    tertiaryAccent: '#4B5563',
    highlightAccent: '#D97706',
    successAccent: '#15803D',
    dangerAccent: '#DC2626',
    lightCanvas: '#FAFAFA',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#F2F2F2',
    lightBorder: '#E0E0E0',
    lightText: '#111111',
    lightTextMuted: '#666666',
    darkCanvas: '#0A0A0A',
    darkSurface: '#141414',
    darkSurfaceAlt: '#1F1F1F',
    darkBorder: '#2E2E2E',
    darkText: '#FAFAFA',
    darkTextMuted: '#A3A3A3',
    overrideHeaderColors: true,
    lightHeaderBg: '#FFFFFF',
    lightHeaderText: '#111111',
    darkHeaderBg: '#121212',
    darkHeaderText: '#FAFAFA',
  }),
  crearPreset({
    id: 'titanio-pro',
    name: 'Titanio Pro',
    description: 'Gris titanio neutro con azul eléctrico sutil y alta legibilidad.',
    category: 'Neutros y Oscuros',
    brandPrimary: '#27272A',
    brandSecondary: '#0EA5E9',
    primaryAccent: '#2563EB',
    secondaryAccent: '#0D9488',
    tertiaryAccent: '#6366F1',
    highlightAccent: '#F59E0B',
    successAccent: '#10B981',
    dangerAccent: '#EF4444',
    lightCanvas: '#F4F4F5',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E4E4E7',
    lightBorder: '#D4D4D8',
    lightText: '#18181B',
    lightTextMuted: '#52525B',
    darkCanvas: '#09090B',
    darkSurface: '#18181B',
    darkSurfaceAlt: '#27272A',
    darkBorder: '#3F3F46',
    darkText: '#FAFAFA',
    darkTextMuted: '#A1A1AA',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'obsidiana-cian',
    name: 'Obsidiana & Cian',
    description: 'Gris carbón muy oscuro con acentos neón cian y esmeralda.',
    category: 'Neutros y Oscuros',
    brandPrimary: '#0F172A',
    brandSecondary: '#06B6D4',
    primaryAccent: '#0891B2',
    secondaryAccent: '#0D9488',
    tertiaryAccent: '#6366F1',
    highlightAccent: '#F59E0B',
    successAccent: '#10B981',
    dangerAccent: '#F43F5E',
    lightCanvas: '#F3F6F9',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E6ECF2',
    lightBorder: '#CFD8E3',
    lightText: '#0F172A',
    lightTextMuted: '#526173',
    darkCanvas: '#05080F',
    darkSurface: '#0D131F',
    darkSurfaceAlt: '#161F30',
    darkBorder: '#243147',
    darkText: '#F8FAFC',
    darkTextMuted: '#94A3B8',
    overrideHeaderColors: true,
    lightHeaderBg: '#0F172A',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#090D16',
    darkHeaderText: '#F8FAFC',
  }),
  crearPreset({
    id: 'piedra-caliza',
    name: 'Piedra Caliza',
    description: 'Grises cálidos arquitectónicos con azul petróleo y salvia.',
    category: 'Neutros y Oscuros',
    brandPrimary: '#44403C',
    brandSecondary: '#0F766E',
    primaryAccent: '#57534E',
    secondaryAccent: '#0F766E',
    tertiaryAccent: '#6D28D9',
    highlightAccent: '#D97706',
    successAccent: '#15803D',
    dangerAccent: '#DC2626',
    lightCanvas: '#F5F5F4',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E7E5E4',
    lightBorder: '#D6D3D1',
    lightText: '#1C1917',
    lightTextMuted: '#57534E',
    darkCanvas: '#121110',
    darkSurface: '#1C1917',
    darkSurfaceAlt: '#292524',
    darkBorder: '#3E3835',
    darkText: '#FAFAF9',
    darkTextMuted: '#A8A29E',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'pizarra-minimal',
    name: 'Pizarra Minimalista',
    description: 'Contraste limpio en pizarra media con detalles azul cobalto.',
    category: 'Neutros y Oscuros',
    brandPrimary: '#334155',
    brandSecondary: '#38BDF8',
    primaryAccent: '#2563EB',
    secondaryAccent: '#0D9488',
    tertiaryAccent: '#7C3AED',
    highlightAccent: '#F59E0B',
    successAccent: '#059669',
    dangerAccent: '#E11D48',
    lightCanvas: '#F8FAFC',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#EEF2F6',
    lightBorder: '#DCE3EC',
    lightText: '#1E293B',
    lightTextMuted: '#64748B',
    darkCanvas: '#0F141D',
    darkSurface: '#18202C',
    darkSurfaceAlt: '#242F40',
    darkBorder: '#334155',
    darkText: '#F1F5F9',
    darkTextMuted: '#94A3B8',
    overrideHeaderColors: true,
    lightHeaderBg: '#334155',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#141B26',
    darkHeaderText: '#F1F5F9',
  }),
  crearPreset({
    id: 'humo-y-plata',
    name: 'Humo & Plata',
    description: 'Gris humo suave con azul acero y baja fatiga visual nocturna.',
    category: 'Neutros y Oscuros',
    brandPrimary: '#374151',
    brandSecondary: '#0891B2',
    primaryAccent: '#4B5563',
    secondaryAccent: '#0D9488',
    tertiaryAccent: '#6366F1',
    highlightAccent: '#D97706',
    successAccent: '#10B981',
    dangerAccent: '#EF4444',
    lightCanvas: '#F3F4F6',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E5E7EB',
    lightBorder: '#D1D5DB',
    lightText: '#111827',
    lightTextMuted: '#4B5563',
    darkCanvas: '#111827',
    darkSurface: '#1F2937',
    darkSurfaceAlt: '#374151',
    darkBorder: '#4B5563',
    darkText: '#F9FAFB',
    darkTextMuted: '#9CA3AF',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'medianoche-turquesa',
    name: 'Medianoche & Turquesa',
    description: 'Negro azulado profundo con turquesa luminoso y azul hielo.',
    category: 'Neutros y Oscuros',
    brandPrimary: '#0B132B',
    brandSecondary: '#1C7293',
    primaryAccent: '#1D4ED8',
    secondaryAccent: '#0891B2',
    tertiaryAccent: '#4F46E5',
    highlightAccent: '#F59E0B',
    successAccent: '#10B981',
    dangerAccent: '#E11D48',
    lightCanvas: '#F4F7FA',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E8EEF5',
    lightBorder: '#D1DCE8',
    lightText: '#0B132B',
    lightTextMuted: '#53627A',
    darkCanvas: '#060A17',
    darkSurface: '#0E162B',
    darkSurfaceAlt: '#172342',
    darkBorder: '#24355E',
    darkText: '#F1F5F9',
    darkTextMuted: '#91A3C2',
    overrideHeaderColors: true,
    lightHeaderBg: '#0B132B',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#0A1021',
    darkHeaderText: '#F1F5F9',
  }),
  crearPreset({
    id: 'onix-esmeralda',
    name: 'Ónix & Esmeralda',
    description: 'Ónix elegante con verde esmeralda brillante para turnos nocturnos.',
    category: 'Neutros y Oscuros',
    brandPrimary: '#141817',
    brandSecondary: '#10B981',
    primaryAccent: '#059669',
    secondaryAccent: '#0D9488',
    tertiaryAccent: '#0284C7',
    highlightAccent: '#F59E0B',
    successAccent: '#16A34A',
    dangerAccent: '#EF4444',
    lightCanvas: '#F5F7F6',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#E8ECEA',
    lightBorder: '#D3DBD7',
    lightText: '#141817',
    lightTextMuted: '#54615C',
    darkCanvas: '#090C0B',
    darkSurface: '#121816',
    darkSurfaceAlt: '#1C2623',
    darkBorder: '#293833',
    darkText: '#F0F5F3',
    darkTextMuted: '#92A8A0',
    overrideHeaderColors: true,
    lightHeaderBg: '#141817',
    lightHeaderText: '#FFFFFF',
    darkHeaderBg: '#0E1311',
    darkHeaderText: '#F0F5F3',
  }),
  crearPreset({
    id: 'perla-editorial',
    name: 'Perla Editorial',
    description: 'Gris perla ultra suave con azul tinta y detalles burdeos.',
    category: 'Neutros y Oscuros',
    brandPrimary: '#1F2937',
    brandSecondary: '#9F1239',
    primaryAccent: '#334155',
    secondaryAccent: '#0F766E',
    tertiaryAccent: '#9F1239',
    highlightAccent: '#D97706',
    successAccent: '#059669',
    dangerAccent: '#DC2626',
    lightCanvas: '#F8F8FA',
    lightSurface: '#FFFFFF',
    lightSurfaceAlt: '#EFEFF3',
    lightBorder: '#DFDFE6',
    lightText: '#1A1C23',
    lightTextMuted: '#5E6270',
    darkCanvas: '#101116',
    darkSurface: '#191B22',
    darkSurfaceAlt: '#252833',
    darkBorder: '#353947',
    darkText: '#F5F5F7',
    darkTextMuted: '#A0A4B3',
    overrideHeaderColors: false,
  }),
  crearPreset({
    id: 'medicina-estetica-rosa-marino',
    name: 'Medicina Estética (Rosa & Marino)',
    description: 'Fondo rubor suave (#FFE9F5), marino profundo (#001044), tarjetas blancas (#FBFBFB) y rosa vibrante (#FF8DC1).',
    category: 'Cálidos',
    brandPrimary: '#001044',
    brandSecondary: '#FF8DC1',
    primaryAccent: '#001044',
    secondaryAccent: '#FF8DC1',
    tertiaryAccent: '#D95B96',
    highlightAccent: '#E06CA2',
    successAccent: '#059669',
    dangerAccent: '#DC2626',
    lightCanvas: '#FFE9F5',
    lightSurface: '#FBFBFB',
    lightSurfaceAlt: '#FFF3FA',
    lightBorder: '#F5C4DC',
    lightText: '#001044',
    lightTextMuted: '#4A5478',
    darkCanvas: '#001044',
    darkSurface: '#091B55',
    darkSurfaceAlt: '#122768',
    darkBorder: '#243C84',
    darkText: '#FBFBFB',
    darkTextMuted: '#F5C4DC',
    overrideHeaderColors: true,
    lightHeaderBg: '#FBFBFB',
    lightHeaderText: '#001044',
    darkHeaderBg: '#001044',
    darkHeaderText: '#FFE9F5',
  }),
]

export const MEDICINA_ESTETICA_DEFAULT_OVERRIDE: InterfaceThemeOverride = {
  enabled: true,
  tokens: {
    brandPrimary: '#001044',
    brandSecondary: '#FF8DC1',
    primaryAccent: '#001044',
    secondaryAccent: '#FF8DC1',
    tertiaryAccent: '#D95B96',
    highlightAccent: '#E06CA2',
    lightCanvas: '#FFE9F5',
    lightSurface: '#FBFBFB',
    lightSurfaceAlt: '#FFF3FA',
    lightBorder: '#F5C4DC',
    lightText: '#001044',
    lightTextMuted: '#4A5478',
    darkCanvas: '#001044',
    darkSurface: '#091B55',
    darkSurfaceAlt: '#122768',
    darkBorder: '#243C84',
    darkText: '#FBFBFB',
    darkTextMuted: '#F5C4DC',
    lightHeaderBg: '#FBFBFB',
    lightHeaderText: '#001044',
    darkHeaderBg: '#001044',
    darkHeaderText: '#FFE9F5',
    lightCardBg: '#FBFBFB',
    lightCardBorder: '#F5C4DC',
    darkCardBg: '#091B55',
    darkCardBorder: '#243C84',
    lightButtonPrimaryBg: '#001044',
    lightButtonPrimaryText: '#FBFBFB',
    darkButtonPrimaryBg: '#FF8DC1',
    darkButtonPrimaryText: '#001044',
    lightButtonSecondaryBg: '#FF8DC1',
    lightButtonSecondaryText: '#001044',
    darkButtonSecondaryBg: '#1D3376',
    darkButtonSecondaryText: '#FFE9F5',
    lightInputBg: '#FBFBFB',
    lightInputBorder: '#F0B6D3',
    darkInputBg: '#06154A',
    darkInputBorder: '#2B4594',
  },
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/

export function sanitizarHexColor(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback
  const trimmed = val.trim()
  if (HEX_COLOR_RE.test(trimmed)) {
    return trimmed.toUpperCase()
  }
  return fallback
}

export function sanitizarTextoCorto(val: unknown, fallback: string, maxLen = 64): string {
  if (typeof val !== 'string') return fallback
  const clean = val.replace(/[<>`"'\\]/g, '').trim()
  if (!clean) return fallback
  return clean.slice(0, maxLen)
}

export function sanitizarPsychiatristHighlight(input: unknown): PsychiatristHighlightTheme {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const def = DEFAULT_PSYCHIATRIST_HIGHLIGHT
  return {
    enabled: Boolean(raw.enabled),
    lightBg: sanitizarHexColor(raw.lightBg, def.lightBg),
    lightText: sanitizarHexColor(raw.lightText, def.lightText),
    lightBorder: sanitizarHexColor(raw.lightBorder, def.lightBorder),
    darkBg: sanitizarHexColor(raw.darkBg, def.darkBg),
    darkText: sanitizarHexColor(raw.darkText, def.darkText),
    darkBorder: sanitizarHexColor(raw.darkBorder, def.darkBorder),
  }
}

export function sanitizarInterfaceOverrides(
  input: unknown
): Partial<Record<PlatformInterfaceKey, InterfaceThemeOverride>> {
  const raw = (input && typeof input === 'object' && !Array.isArray(input)
    ? input
    : {}) as Record<string, unknown>
  const out: Partial<Record<PlatformInterfaceKey, InterfaceThemeOverride>> = {}

  for (const ifaceKey of PLATFORM_INTERFACE_KEYS) {
    const entryRaw = raw[ifaceKey]
    if (!entryRaw || typeof entryRaw !== 'object' || Array.isArray(entryRaw)) continue
    const entryObj = entryRaw as Record<string, unknown>
    const tokensRaw =
      entryObj.tokens && typeof entryObj.tokens === 'object' && !Array.isArray(entryObj.tokens)
        ? (entryObj.tokens as Record<string, unknown>)
        : {}

    const cleanTokens: Partial<Record<InterfaceOverrideTokenKey, string>> = {}
    for (const tokenKey of INTERFACE_OVERRIDE_TOKEN_KEYS) {
      const val = tokensRaw[tokenKey]
      if (typeof val === 'string' && HEX_COLOR_RE.test(val.trim())) {
        cleanTokens[tokenKey] = val.trim().toUpperCase()
      }
    }

    const enabled = Boolean(entryObj.enabled)
    if (enabled || Object.keys(cleanTokens).length > 0) {
      out[ifaceKey] = {
        enabled,
        tokens: cleanTokens,
      }
    }
  }

  return out
}

export function sanitizarModeloOverrides(
  input: unknown
): Record<string, InterfaceThemeOverride> {
  const raw = (input && typeof input === 'object' && !Array.isArray(input)
    ? input
    : {}) as Record<string, unknown>
  const out: Record<string, InterfaceThemeOverride> = {}

  for (const slug of Object.keys(raw)) {
    if (!esSlugModeloValido(slug)) continue
    const entryRaw = raw[slug]
    if (!entryRaw || typeof entryRaw !== 'object' || Array.isArray(entryRaw)) continue
    const entryObj = entryRaw as Record<string, unknown>
    const tokensRaw =
      entryObj.tokens && typeof entryObj.tokens === 'object' && !Array.isArray(entryObj.tokens)
        ? (entryObj.tokens as Record<string, unknown>)
        : {}

    const cleanTokens: Partial<Record<InterfaceOverrideTokenKey, string>> = {}
    for (const tokenKey of INTERFACE_OVERRIDE_TOKEN_KEYS) {
      const val = tokensRaw[tokenKey]
      if (typeof val === 'string' && HEX_COLOR_RE.test(val.trim())) {
        cleanTokens[tokenKey] = val.trim().toUpperCase()
      }
    }

    const enabled = Boolean(entryObj.enabled)
    if (enabled || Object.keys(cleanTokens).length > 0) {
      out[slug] = {
        enabled,
        tokens: cleanTokens,
      }
    }
  }

  return out
}

export function sanitizarTemaPlataforma(input: unknown): PlatformThemeConfig {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const def = DEFAULT_PLATFORM_THEME

  return {
    enabled: Boolean(raw.enabled),
    presetId: sanitizarTextoCorto(raw.presetId, def.presetId, 48),
    presetName: sanitizarTextoCorto(raw.presetName, def.presetName, 64),
    brandPrimary: sanitizarHexColor(raw.brandPrimary, def.brandPrimary),
    brandSecondary: sanitizarHexColor(raw.brandSecondary, def.brandSecondary),
    primaryAccent: sanitizarHexColor(raw.primaryAccent, def.primaryAccent),
    secondaryAccent: sanitizarHexColor(raw.secondaryAccent, def.secondaryAccent),
    tertiaryAccent: sanitizarHexColor(raw.tertiaryAccent, def.tertiaryAccent),
    highlightAccent: sanitizarHexColor(raw.highlightAccent, def.highlightAccent),
    successAccent: sanitizarHexColor(raw.successAccent, def.successAccent),
    dangerAccent: sanitizarHexColor(raw.dangerAccent, def.dangerAccent),
    lightCanvas: sanitizarHexColor(raw.lightCanvas, def.lightCanvas),
    lightSurface: sanitizarHexColor(raw.lightSurface, def.lightSurface),
    lightSurfaceAlt: sanitizarHexColor(raw.lightSurfaceAlt, def.lightSurfaceAlt),
    lightBorder: sanitizarHexColor(raw.lightBorder, def.lightBorder),
    lightText: sanitizarHexColor(raw.lightText, def.lightText),
    lightTextMuted: sanitizarHexColor(raw.lightTextMuted, def.lightTextMuted),
    darkCanvas: sanitizarHexColor(raw.darkCanvas, def.darkCanvas),
    darkSurface: sanitizarHexColor(raw.darkSurface, def.darkSurface),
    darkSurfaceAlt: sanitizarHexColor(raw.darkSurfaceAlt, def.darkSurfaceAlt),
    darkBorder: sanitizarHexColor(raw.darkBorder, def.darkBorder),
    darkText: sanitizarHexColor(raw.darkText, def.darkText),
    darkTextMuted: sanitizarHexColor(raw.darkTextMuted, def.darkTextMuted),
    overrideHeaderColors: Boolean(raw.overrideHeaderColors),
    lightHeaderBg: sanitizarHexColor(raw.lightHeaderBg, def.lightHeaderBg),
    lightHeaderText: sanitizarHexColor(raw.lightHeaderText, def.lightHeaderText),
    darkHeaderBg: sanitizarHexColor(raw.darkHeaderBg, def.darkHeaderBg),
    darkHeaderText: sanitizarHexColor(raw.darkHeaderText, def.darkHeaderText),
    psychiatristHighlight: sanitizarPsychiatristHighlight(raw.psychiatristHighlight),
    interfaceOverrides: sanitizarInterfaceOverrides(raw.interfaceOverrides),
    modeloOverrides: sanitizarModeloOverrides(raw.modeloOverrides),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt.slice(0, 48) : undefined,
    updatedBy: typeof raw.updatedBy === 'string' ? sanitizarTextoCorto(raw.updatedBy, '', 80) : undefined,
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ]
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  )
}

export function mixHex(hexA: string, hexB: string, weightB: number): string {
  const [r1, g1, b1] = hexToRgb(hexA)
  const [r2, g2, b2] = hexToRgb(hexB)
  const w = Math.max(0, Math.min(1, weightB))
  return rgbToHex(r1 * (1 - w) + r2 * w, g1 * (1 - w) + g2 * w, b1 * (1 - w) + b2 * w)
}

export function isHexLight(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.62
}

export interface HexShadeScale {
  50: string
  100: string
  200: string
  300: string
  400: string
  500: string
  600: string
  700: string
  800: string
  900: string
  950: string
}

export function generarEscalaHex(baseHex: string): HexShadeScale {
  const safe = sanitizarHexColor(baseHex, '#2563EB')
  return {
    50: mixHex(safe, '#FFFFFF', 0.92),
    100: mixHex(safe, '#FFFFFF', 0.84),
    200: mixHex(safe, '#FFFFFF', 0.68),
    300: mixHex(safe, '#FFFFFF', 0.48),
    400: mixHex(safe, '#FFFFFF', 0.24),
    500: mixHex(safe, '#FFFFFF', 0.08),
    600: safe,
    700: mixHex(safe, '#090D16', 0.18),
    800: mixHex(safe, '#090D16', 0.34),
    900: mixHex(safe, '#090D16', 0.52),
    950: mixHex(safe, '#090D16', 0.68),
  }
}

const SHADE_KEYS: ReadonlyArray<keyof HexShadeScale> = [
  50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950,
]

function emitirVariablesEscala(prefijo: string, scale: HexShadeScale): string {
  return SHADE_KEYS.map((k) => `--color-${prefijo}-${k}: ${scale[k]};`).join('\n  ')
}

function generarCssScopeIndependiente(
  scope: string,
  override: InterfaceThemeOverride
): string {
  if (!override.enabled) return ''
  const tk = override.tokens
  const keys = Object.keys(tk) as InterfaceOverrideTokenKey[]
  if (keys.length === 0) return ''
  const varsRoot: string[] = []
  const varsLight: string[] = []
  const varsDark: string[] = []
  const extraRules: string[] = []

  if (tk.brandPrimary) {
    varsRoot.push(`--nexo-brand-primary: ${tk.brandPrimary};`)
    extraRules.push(
      `${scope} [class*="bg-[#0D2344]"]:not([data-theme-preview] *):not(.nexo-brand-locked):not(.nexo-brand-locked *) { background-color: ${tk.brandPrimary}; }`,
      `${scope} [class*="border-[#0D2344]"]:not([data-theme-preview] *):not(.nexo-brand-locked):not(.nexo-brand-locked *) { border-color: ${tk.brandPrimary}; }`,
      `html:not(.dark) ${scope} [class*="text-[#0D2344]"]:not([data-theme-preview] *):not(.nexo-brand-locked):not(.nexo-brand-locked *) { color: ${tk.brandPrimary}; }`
    )
  }

  if (tk.brandSecondary) {
    const bright = mixHex(tk.brandSecondary, '#FFFFFF', 0.18)
    varsRoot.push(`--nexo-brand-secondary: ${tk.brandSecondary};`, `--nexo-brand-accent: ${bright};`)
    extraRules.push(
      `${scope} [class*="bg-[#00A8B5]"]:not([data-theme-preview] *):not(.nexo-brand-locked):not(.nexo-brand-locked *) { background-color: ${tk.brandSecondary}; }`,
      `${scope} [class*="text-[#00A8B5]"]:not([data-theme-preview] *):not(.nexo-brand-locked):not(.nexo-brand-locked *) { color: ${tk.brandSecondary}; }`,
      `${scope} [class*="text-[#00C4D6]"]:not([data-theme-preview] *):not(.nexo-brand-locked):not(.nexo-brand-locked *) { color: ${bright}; }`,
      `${scope} [class*="border-[#00A8B5]"]:not([data-theme-preview] *):not(.nexo-brand-locked):not(.nexo-brand-locked *) { border-color: ${tk.brandSecondary}; }`
    )
  }

  if (tk.primaryAccent) {
    varsRoot.push(emitirVariablesEscala('blue', generarEscalaHex(tk.primaryAccent)))
  }
  if (tk.secondaryAccent) {
    const sc = generarEscalaHex(tk.secondaryAccent)
    varsRoot.push(
      emitirVariablesEscala('teal', sc),
      emitirVariablesEscala('cyan', sc),
      emitirVariablesEscala('sky', sc)
    )
  }
  if (tk.tertiaryAccent) {
    const tc = generarEscalaHex(tk.tertiaryAccent)
    varsRoot.push(
      emitirVariablesEscala('purple', tc),
      emitirVariablesEscala('violet', tc),
      emitirVariablesEscala('indigo', tc)
    )
  }
  if (tk.highlightAccent) {
    varsRoot.push(emitirVariablesEscala('amber', generarEscalaHex(tk.highlightAccent)))
  }
  if (tk.successAccent) {
    const suc = generarEscalaHex(tk.successAccent)
    varsRoot.push(emitirVariablesEscala('emerald', suc), emitirVariablesEscala('green', suc))
  }
  if (tk.dangerAccent) {
    const dan = generarEscalaHex(tk.dangerAccent)
    varsRoot.push(emitirVariablesEscala('red', dan), emitirVariablesEscala('rose', dan))
  }

  // Modo Claro de la interfaz
  if (tk.lightCanvas) {
    varsLight.push(`--color-slate-50: ${tk.lightCanvas};`)
    extraRules.push(
      `html:not(.dark) ${scope}.bg-slate-50, html:not(.dark) ${scope} .bg-slate-50:not([data-theme-preview] *) { background-color: ${tk.lightCanvas}; }`
    )
  }
  if (tk.lightSurface) {
    extraRules.push(
      `html:not(.dark) ${scope} .bg-white:not([data-theme-preview] *):not([data-theme-preview]) { background-color: ${tk.lightSurface}; }`,
      `html:not(.dark) ${scope} [class*="bg-white/"]:not([data-theme-preview] *):not([data-theme-preview]) { background-color: color-mix(in srgb, ${tk.lightSurface} 92%, transparent); }`
    )
  }
  if (tk.lightSurfaceAlt) {
    varsLight.push(`--color-slate-100: ${tk.lightSurfaceAlt};`)
    extraRules.push(
      `html:not(.dark) ${scope} .bg-slate-100:not([data-theme-preview] *) { background-color: ${tk.lightSurfaceAlt}; }`
    )
  }
  if (tk.lightBorder) {
    const strong = mixHex(tk.lightBorder, tk.lightTextMuted ?? '#64748B', 0.28)
    varsLight.push(`--color-slate-200: ${tk.lightBorder};`, `--color-slate-300: ${strong};`)
    extraRules.push(
      `html:not(.dark) ${scope} .border-slate-200:not([data-theme-preview] *) { border-color: ${tk.lightBorder}; }`,
      `html:not(.dark) ${scope} .border-slate-300:not([data-theme-preview] *) { border-color: ${strong}; }`
    )
  }
  if (tk.lightText) {
    const soft = mixHex(tk.lightText, tk.lightSurface ?? '#FFFFFF', 0.16)
    varsLight.push(
      `--color-slate-700: ${soft};`,
      `--color-slate-800: ${tk.lightText};`,
      `--color-slate-900: ${tk.lightText};`,
      `--color-slate-950: ${tk.lightText};`
    )
    extraRules.push(`html:not(.dark) ${scope} { color: ${tk.lightText}; }`)
  }
  if (tk.lightTextMuted) {
    const dim = mixHex(tk.lightTextMuted, tk.lightSurface ?? '#FFFFFF', 0.35)
    varsLight.push(
      `--color-slate-400: ${dim};`,
      `--color-slate-500: ${tk.lightTextMuted};`,
      `--color-slate-600: ${tk.lightTextMuted};`
    )
  }

  // Modo Oscuro de la interfaz
  if (tk.darkCanvas) {
    varsDark.push(
      `--color-slate-900: ${tk.darkCanvas};`,
      `--color-slate-950: ${mixHex(tk.darkCanvas, '#000000', 0.25)};`
    )
    extraRules.push(
      `html.dark ${scope}.dark\\:bg-slate-900, html.dark ${scope} .dark\\:bg-slate-900:not([data-theme-preview] *) { background-color: ${tk.darkCanvas}; }`
    )
  }
  if (tk.darkSurface) {
    varsDark.push(`--color-slate-800: ${tk.darkSurface};`)
    extraRules.push(
      `html.dark ${scope} .dark\\:bg-slate-800:not([data-theme-preview] *) { background-color: ${tk.darkSurface}; }`
    )
  }
  if (tk.darkSurfaceAlt) {
    varsDark.push(`--color-slate-700: ${tk.darkSurfaceAlt};`)
    extraRules.push(
      `html.dark ${scope} .dark\\:bg-slate-700:not([data-theme-preview] *) { background-color: ${tk.darkSurfaceAlt}; }`
    )
  }
  if (tk.darkBorder) {
    const strong = mixHex(tk.darkBorder, tk.darkTextMuted ?? '#94A3B8', 0.24)
    varsDark.push(`--color-slate-600: ${strong};`, `--color-slate-700: ${tk.darkBorder};`)
    extraRules.push(
      `html.dark ${scope} .dark\\:border-slate-700:not([data-theme-preview] *), html.dark ${scope} .dark\\:border-slate-600:not([data-theme-preview] *) { border-color: ${tk.darkBorder}; }`
    )
  }
  if (tk.darkText) {
    const soft = mixHex(tk.darkText, tk.darkSurface ?? '#1E293B', 0.14)
    varsDark.push(
      `--color-slate-50: ${tk.darkText};`,
      `--color-slate-100: ${tk.darkText};`,
      `--color-slate-200: ${soft};`
    )
    extraRules.push(`html.dark ${scope} { color: ${tk.darkText}; }`)
  }
  if (tk.darkTextMuted) {
    varsDark.push(
      `--color-slate-300: ${tk.darkTextMuted};`,
      `--color-slate-400: ${tk.darkTextMuted};`,
      `--color-slate-500: ${tk.darkTextMuted};`
    )
  }

  // Barra superior (Header) de la interfaz
  if (tk.lightHeaderBg) {
    extraRules.push(
      `html:not(.dark) ${scope} header:not([data-theme-preview] header):not([data-theme-preview]) { background-color: ${tk.lightHeaderBg}; border-color: ${mixHex(tk.lightHeaderBg, tk.lightHeaderText ?? '#0F172A', 0.16)}; }`
    )
  }
  if (tk.lightHeaderText) {
    const bgRef = tk.lightHeaderBg ?? '#FFFFFF'
    extraRules.push(
      `html:not(.dark) ${scope} header:not([data-theme-preview] header):not([data-theme-preview]) { color: ${tk.lightHeaderText}; }`,
      `html:not(.dark) ${scope} header:not([data-theme-preview] header) h1:not(.nexo-brand-locked):not(.nexo-brand-locked *), html:not(.dark) ${scope} header:not([data-theme-preview] header) h2:not(.nexo-brand-locked):not(.nexo-brand-locked *), html:not(.dark) ${scope} header:not([data-theme-preview] header) .text-slate-900:not(.nexo-brand-locked):not(.nexo-brand-locked *), html:not(.dark) ${scope} header:not([data-theme-preview] header) .text-slate-800:not(.nexo-brand-locked):not(.nexo-brand-locked *), html:not(.dark) ${scope} header:not([data-theme-preview] header) .text-slate-700:not(.nexo-brand-locked):not(.nexo-brand-locked *) { color: ${tk.lightHeaderText}; }`,
      `html:not(.dark) ${scope} header:not([data-theme-preview] header) .text-slate-500:not(.nexo-brand-locked):not(.nexo-brand-locked *), html:not(.dark) ${scope} header:not([data-theme-preview] header) .text-slate-600:not(.nexo-brand-locked):not(.nexo-brand-locked *) { color: ${mixHex(tk.lightHeaderText, bgRef, 0.25)}; }`
    )
  }
  if (tk.darkHeaderBg) {
    extraRules.push(
      `html.dark ${scope} header:not([data-theme-preview] header):not([data-theme-preview]) { background-color: ${tk.darkHeaderBg}; border-color: ${mixHex(tk.darkHeaderBg, tk.darkHeaderText ?? '#F8FAFC', 0.18)}; }`
    )
  }
  if (tk.darkHeaderText) {
    extraRules.push(
      `html.dark ${scope} header:not([data-theme-preview] header):not([data-theme-preview]) { color: ${tk.darkHeaderText}; }`,
      `html.dark ${scope} header:not([data-theme-preview] header) h1:not(.nexo-brand-locked):not(.nexo-brand-locked *), html.dark ${scope} header:not([data-theme-preview] header) h2:not(.nexo-brand-locked):not(.nexo-brand-locked *), html.dark ${scope} header:not([data-theme-preview] header) .dark\\:text-white:not(.nexo-brand-locked):not(.nexo-brand-locked *), html.dark ${scope} header:not([data-theme-preview] header) .dark\\:text-slate-100:not(.nexo-brand-locked):not(.nexo-brand-locked *), html.dark ${scope} header:not([data-theme-preview] header) .dark\\:text-slate-200:not(.nexo-brand-locked):not(.nexo-brand-locked *) { color: ${tk.darkHeaderText}; }`
    )
  }

  // Componentes específicos: Tarjetas y Contenedores
  if (tk.lightCardBg) {
    extraRules.push(
      `html:not(.dark) ${scope} .bg-white:not(header):not(header *):not(input):not(select):not(textarea):not([data-theme-preview] *) { background-color: ${tk.lightCardBg}; }`
    )
  }
  if (tk.lightCardBorder) {
    extraRules.push(
      `html:not(.dark) ${scope} .border-slate-200:not(header):not(header *):not(input):not(select):not(textarea):not([data-theme-preview] *) { border-color: ${tk.lightCardBorder}; }`
    )
  }
  if (tk.darkCardBg) {
    extraRules.push(
      `html.dark ${scope} .dark\\:bg-slate-800:not(header):not(header *):not(input):not(select):not(textarea):not([data-theme-preview] *) { background-color: ${tk.darkCardBg}; }`
    )
  }
  if (tk.darkCardBorder) {
    extraRules.push(
      `html.dark ${scope} .dark\\:border-slate-700:not(header):not(header *):not(input):not(select):not(textarea):not([data-theme-preview] *) { border-color: ${tk.darkCardBorder}; }`
    )
  }

  // Componentes específicos: Inputs y Selectores
  if (tk.lightInputBg || tk.lightInputBorder) {
    const props: string[] = []
    if (tk.lightInputBg) props.push(`background-color: ${tk.lightInputBg};`)
    if (tk.lightInputBorder) props.push(`border-color: ${tk.lightInputBorder};`)
    extraRules.push(
      `html:not(.dark) ${scope} input:not([type="checkbox"]):not([type="radio"]):not([type="color"]):not([data-theme-preview] *), html:not(.dark) ${scope} select:not([data-theme-preview] *), html:not(.dark) ${scope} textarea:not([data-theme-preview] *) { ${props.join(' ')} }`
    )
  }
  if (tk.darkInputBg || tk.darkInputBorder) {
    const props: string[] = []
    if (tk.darkInputBg) props.push(`background-color: ${tk.darkInputBg};`)
    if (tk.darkInputBorder) props.push(`border-color: ${tk.darkInputBorder};`)
    extraRules.push(
      `html.dark ${scope} input:not([type="checkbox"]):not([type="radio"]):not([type="color"]):not([data-theme-preview] *), html.dark ${scope} select:not([data-theme-preview] *), html.dark ${scope} textarea:not([data-theme-preview] *) { ${props.join(' ')} }`
    )
  }

  // Componentes específicos: Botones Principales y Clínicos
  if (tk.lightButtonPrimaryBg || tk.lightButtonPrimaryText) {
    const props: string[] = []
    if (tk.lightButtonPrimaryBg) props.push(`background-color: ${tk.lightButtonPrimaryBg};`)
    if (tk.lightButtonPrimaryText) props.push(`color: ${tk.lightButtonPrimaryText};`)
    extraRules.push(
      `html:not(.dark) ${scope} button.bg-blue-600:not([data-theme-preview] *), html:not(.dark) ${scope} a.bg-blue-600:not([data-theme-preview] *), html:not(.dark) ${scope} button.bg-indigo-600:not([data-theme-preview] *), html:not(.dark) ${scope} a.bg-indigo-600:not([data-theme-preview] *) { ${props.join(' ')} }`
    )
  }
  if (tk.darkButtonPrimaryBg || tk.darkButtonPrimaryText) {
    const props: string[] = []
    if (tk.darkButtonPrimaryBg) props.push(`background-color: ${tk.darkButtonPrimaryBg};`)
    if (tk.darkButtonPrimaryText) props.push(`color: ${tk.darkButtonPrimaryText};`)
    extraRules.push(
      `html.dark ${scope} button.bg-blue-600:not([data-theme-preview] *), html.dark ${scope} a.bg-blue-600:not([data-theme-preview] *), html.dark ${scope} button.bg-indigo-600:not([data-theme-preview] *), html.dark ${scope} a.bg-indigo-600:not([data-theme-preview] *) { ${props.join(' ')} }`
    )
  }
  if (tk.lightButtonSecondaryBg || tk.lightButtonSecondaryText) {
    const props: string[] = []
    if (tk.lightButtonSecondaryBg) props.push(`background-color: ${tk.lightButtonSecondaryBg};`)
    if (tk.lightButtonSecondaryText) props.push(`color: ${tk.lightButtonSecondaryText};`)
    extraRules.push(
      `html:not(.dark) ${scope} button.bg-teal-600:not([data-theme-preview] *), html:not(.dark) ${scope} a.bg-teal-600:not([data-theme-preview] *), html:not(.dark) ${scope} button.bg-cyan-600:not([data-theme-preview] *), html:not(.dark) ${scope} a.bg-cyan-600:not([data-theme-preview] *), html:not(.dark) ${scope} button.bg-rose-600:not([data-theme-preview] *), html:not(.dark) ${scope} a.bg-rose-600:not([data-theme-preview] *) { ${props.join(' ')} }`
    )
  }
  if (tk.darkButtonSecondaryBg || tk.darkButtonSecondaryText) {
    const props: string[] = []
    if (tk.darkButtonSecondaryBg) props.push(`background-color: ${tk.darkButtonSecondaryBg};`)
    if (tk.darkButtonSecondaryText) props.push(`color: ${tk.darkButtonSecondaryText};`)
    extraRules.push(
      `html.dark ${scope} button.bg-teal-600:not([data-theme-preview] *), html.dark ${scope} a.bg-teal-600:not([data-theme-preview] *), html.dark ${scope} button.bg-cyan-600:not([data-theme-preview] *), html.dark ${scope} a.bg-cyan-600:not([data-theme-preview] *), html.dark ${scope} button.bg-rose-600:not([data-theme-preview] *), html.dark ${scope} a.bg-rose-600:not([data-theme-preview] *) { ${props.join(' ')} }`
    )
  }

  const blocks: string[] = []
  if (varsRoot.length > 0) {
    blocks.push(`${scope} {\n  ${varsRoot.join('\n  ')}\n}`)
  }
  if (varsLight.length > 0) {
    blocks.push(`html:not(.dark) ${scope} {\n  ${varsLight.join('\n  ')}\n}`)
  }
  if (varsDark.length > 0) {
    blocks.push(`html.dark ${scope} {\n  ${varsDark.join('\n  ')}\n}`)
  }
  if (extraRules.length > 0) {
    blocks.push(extraRules.join('\n'))
  }

  return blocks.join('\n')
}

export function resolverTemaEfectivoInterfaz(
  theme: PlatformThemeConfig,
  scopeKey: PlatformInterfaceKey | 'GLOBAL' | `MODELO:${string}`
): PlatformThemeConfig {
  const base = theme.enabled ? theme : DEFAULT_PLATFORM_THEME
  if (scopeKey === 'GLOBAL') return theme
  const rawOv = scopeKey.startsWith('MODELO:')
    ? theme.modeloOverrides?.[scopeKey.slice('MODELO:'.length)]
    : theme.interfaceOverrides?.[scopeKey as PlatformInterfaceKey]
  const ov =
    rawOv !== undefined
      ? rawOv
      : scopeKey === 'CONSULTAS_COSMIATRIA' || scopeKey === 'HOSP_COSMIATRIA'
        ? MEDICINA_ESTETICA_DEFAULT_OVERRIDE
        : undefined
  if (!ov || !ov.enabled) return base
  const tk = ov.tokens
  return {
    ...base,
    enabled: true,
    brandPrimary: tk.brandPrimary ?? base.brandPrimary,
    brandSecondary: tk.brandSecondary ?? base.brandSecondary,
    primaryAccent: tk.primaryAccent ?? base.primaryAccent,
    secondaryAccent: tk.secondaryAccent ?? base.secondaryAccent,
    tertiaryAccent: tk.tertiaryAccent ?? base.tertiaryAccent,
    highlightAccent: tk.highlightAccent ?? base.highlightAccent,
    successAccent: tk.successAccent ?? base.successAccent,
    dangerAccent: tk.dangerAccent ?? base.dangerAccent,
    lightCanvas: tk.lightCanvas ?? base.lightCanvas,
    lightSurface: tk.lightCardBg ?? tk.lightSurface ?? base.lightSurface,
    lightSurfaceAlt: tk.lightSurfaceAlt ?? base.lightSurfaceAlt,
    lightBorder: tk.lightCardBorder ?? tk.lightBorder ?? base.lightBorder,
    lightText: tk.lightText ?? base.lightText,
    lightTextMuted: tk.lightTextMuted ?? base.lightTextMuted,
    darkCanvas: tk.darkCanvas ?? base.darkCanvas,
    darkSurface: tk.darkCardBg ?? tk.darkSurface ?? base.darkSurface,
    darkSurfaceAlt: tk.darkSurfaceAlt ?? base.darkSurfaceAlt,
    darkBorder: tk.darkCardBorder ?? tk.darkBorder ?? base.darkBorder,
    darkText: tk.darkText ?? base.darkText,
    darkTextMuted: tk.darkTextMuted ?? base.darkTextMuted,
    overrideHeaderColors: Boolean(
      base.overrideHeaderColors ||
        tk.lightHeaderBg ||
        tk.lightHeaderText ||
        tk.darkHeaderBg ||
        tk.darkHeaderText
    ),
    lightHeaderBg: tk.lightHeaderBg ?? base.lightHeaderBg,
    lightHeaderText: tk.lightHeaderText ?? base.lightHeaderText,
    darkHeaderBg: tk.darkHeaderBg ?? base.darkHeaderBg,
    darkHeaderText: tk.darkHeaderText ?? base.darkHeaderText,
    psychiatristHighlight: theme.psychiatristHighlight,
    interfaceOverrides: theme.interfaceOverrides,
    modeloOverrides: theme.modeloOverrides,
  }
}

export function generarCssTemaPlataforma(configInput: PlatformThemeConfig): string {
  const t = sanitizarTemaPlataforma(configInput)
  const effectiveInterfaceOverrides: Partial<Record<PlatformInterfaceKey, InterfaceThemeOverride>> = {
    ...(t.interfaceOverrides ?? {}),
  }
  if (effectiveInterfaceOverrides.CONSULTAS_COSMIATRIA === undefined) {
    effectiveInterfaceOverrides.CONSULTAS_COSMIATRIA = MEDICINA_ESTETICA_DEFAULT_OVERRIDE
  }
  if (effectiveInterfaceOverrides.HOSP_COSMIATRIA === undefined) {
    effectiveInterfaceOverrides.HOSP_COSMIATRIA = MEDICINA_ESTETICA_DEFAULT_OVERRIDE
  }
  const overridesList = PLATFORM_INTERFACE_KEYS.map((k) => ({
    key: k,
    ov: effectiveInterfaceOverrides[k],
  })).filter((item): item is { key: PlatformInterfaceKey; ov: InterfaceThemeOverride } =>
    Boolean(item.ov && item.ov.enabled && Object.keys(item.ov.tokens).length > 0)
  )
  const modeloOverridesList = Object.entries(t.modeloOverrides ?? {})
    .filter(([slug, ov]) =>
      Boolean(esSlugModeloValido(slug) && ov && ov.enabled && Object.keys(ov.tokens).length > 0)
    )
    .map(([slug, ov]) => ({ slug, ov }))
  const ph = t.psychiatristHighlight ?? DEFAULT_PSYCHIATRIST_HIGHLIGHT

  if (!t.enabled && overridesList.length === 0 && modeloOverridesList.length === 0 && !ph.enabled) {
    return ''
  }

  let globalCss = ''
  if (t.enabled) {
    const primaryScale = generarEscalaHex(t.primaryAccent)
    const secondaryScale = generarEscalaHex(t.secondaryAccent)
    const tertiaryScale = generarEscalaHex(t.tertiaryAccent)
    const highlightScale = generarEscalaHex(t.highlightAccent)
    const successScale = generarEscalaHex(t.successAccent)
    const dangerScale = generarEscalaHex(t.dangerAccent)

    const brandSecondaryBright = mixHex(t.brandSecondary, '#FFFFFF', 0.18)
    const brandPrimaryHover = mixHex(t.brandPrimary, '#000000', 0.16)
    const lightBorderStrong = mixHex(t.lightBorder, t.lightTextMuted, 0.28)
    const lightTextSoft = mixHex(t.lightText, t.lightSurface, 0.16)
    const lightTextDim = mixHex(t.lightTextMuted, t.lightSurface, 0.35)
    const darkBorderStrong = mixHex(t.darkBorder, t.darkTextMuted, 0.24)
    const darkTextSoft = mixHex(t.darkText, t.darkSurface, 0.14)

    const darkBtnSolidBg = isHexLight(t.primaryAccent) ? t.darkSurfaceAlt : t.primaryAccent
    const darkBtnSolidHover = mixHex(darkBtnSolidBg, '#FFFFFF', 0.12)

    const headerLightCss = t.overrideHeaderColors
      ? `
html:not(.dark) header:not([data-theme-preview] header):not([data-theme-preview]) {
  background-color: ${t.lightHeaderBg};
  color: ${t.lightHeaderText};
  border-color: ${mixHex(t.lightHeaderBg, t.lightHeaderText, 0.16)};
}
html:not(.dark) header:not([data-theme-preview] header) h1:not(.nexo-brand-locked):not(.nexo-brand-locked *),
html:not(.dark) header:not([data-theme-preview] header) h2:not(.nexo-brand-locked):not(.nexo-brand-locked *),
html:not(.dark) header:not([data-theme-preview] header) [class*="text-[#0D2344]"]:not(.nexo-brand-locked):not(.nexo-brand-locked *),
html:not(.dark) header:not([data-theme-preview] header) .text-slate-900:not(.nexo-brand-locked):not(.nexo-brand-locked *),
html:not(.dark) header:not([data-theme-preview] header) .text-slate-800:not(.nexo-brand-locked):not(.nexo-brand-locked *),
html:not(.dark) header:not([data-theme-preview] header) .text-slate-700:not(.nexo-brand-locked):not(.nexo-brand-locked *) {
  color: ${t.lightHeaderText};
}
html:not(.dark) header:not([data-theme-preview] header) .text-slate-500:not(.nexo-brand-locked):not(.nexo-brand-locked *),
html:not(.dark) header:not([data-theme-preview] header) .text-slate-600:not(.nexo-brand-locked):not(.nexo-brand-locked *) {
  color: ${mixHex(t.lightHeaderText, t.lightHeaderBg, 0.28)};
}`
      : ''

    const headerDarkCss = t.overrideHeaderColors
      ? `
html.dark header:not([data-theme-preview] header):not([data-theme-preview]) {
  background-color: ${t.darkHeaderBg};
  color: ${t.darkHeaderText};
  border-color: ${mixHex(t.darkHeaderBg, t.darkHeaderText, 0.18)};
}
html.dark header:not([data-theme-preview] header) h1:not(.nexo-brand-locked):not(.nexo-brand-locked *),
html.dark header:not([data-theme-preview] header) h2:not(.nexo-brand-locked):not(.nexo-brand-locked *),
html.dark header:not([data-theme-preview] header) .dark\\:text-white:not(.nexo-brand-locked):not(.nexo-brand-locked *),
html.dark header:not([data-theme-preview] header) .dark\\:text-slate-100:not(.nexo-brand-locked):not(.nexo-brand-locked *),
html.dark header:not([data-theme-preview] header) .dark\\:text-slate-200:not(.nexo-brand-locked):not(.nexo-brand-locked *) {
  color: ${t.darkHeaderText};
}`
      : ''

    globalCss = `
:root {
  --nexo-brand-primary: ${t.brandPrimary};
  --nexo-brand-secondary: ${t.brandSecondary};
  --nexo-brand-accent: ${brandSecondaryBright};
  ${emitirVariablesEscala('blue', primaryScale)}
  ${emitirVariablesEscala('teal', secondaryScale)}
  ${emitirVariablesEscala('cyan', secondaryScale)}
  ${emitirVariablesEscala('sky', secondaryScale)}
  ${emitirVariablesEscala('purple', tertiaryScale)}
  ${emitirVariablesEscala('violet', tertiaryScale)}
  ${emitirVariablesEscala('indigo', tertiaryScale)}
  ${emitirVariablesEscala('amber', highlightScale)}
  ${emitirVariablesEscala('emerald', successScale)}
  ${emitirVariablesEscala('green', successScale)}
  ${emitirVariablesEscala('red', dangerScale)}
  ${emitirVariablesEscala('rose', dangerScale)}
}

/* Identidad y marca global en elementos de interfaz (sin alterar el logo ni el nombre NEXO) */
[class*="bg-[#0D2344]"]:not([data-theme-preview] *):not(.nexo-brand-locked):not(.nexo-brand-locked *) {
  background-color: ${t.brandPrimary};
}
[class*="hover:bg-[#0D2344]"]:not([data-theme-preview] *):hover,
[class*="hover:bg-[#163461]"]:not([data-theme-preview] *):hover,
[class*="hover:bg-[#163463]"]:not([data-theme-preview] *):hover {
  background-color: ${brandPrimaryHover};
}
[class*="border-[#0D2344]"]:not([data-theme-preview] *):not(.nexo-brand-locked):not(.nexo-brand-locked *) {
  border-color: ${t.brandPrimary};
}
html:not(.dark) [class*="text-[#0D2344]"]:not([data-theme-preview] *):not(.nexo-brand-locked):not(.nexo-brand-locked *) {
  color: ${t.brandPrimary};
}
[class*="bg-[#00A8B5]"]:not([data-theme-preview] *):not(.nexo-brand-locked):not(.nexo-brand-locked *) {
  background-color: ${t.brandSecondary};
}
[class*="text-[#00A8B5]"]:not([data-theme-preview] *):not(.nexo-brand-locked):not(.nexo-brand-locked *) {
  color: ${t.brandSecondary};
}
[class*="text-[#00C4D6]"]:not([data-theme-preview] *):not(.nexo-brand-locked):not(.nexo-brand-locked *) {
  color: ${brandSecondaryBright};
}
[class*="border-[#00A8B5]"]:not([data-theme-preview] *):not(.nexo-brand-locked):not(.nexo-brand-locked *) {
  border-color: ${t.brandSecondary};
}

/* MODO CLARO */
html:not(.dark) {
  --color-slate-50: ${t.lightCanvas};
  --color-slate-100: ${t.lightSurfaceAlt};
  --color-slate-200: ${t.lightBorder};
  --color-slate-300: ${lightBorderStrong};
  --color-slate-400: ${lightTextDim};
  --color-slate-500: ${t.lightTextMuted};
  --color-slate-600: ${t.lightTextMuted};
  --color-slate-700: ${lightTextSoft};
  --color-slate-800: ${t.lightText};
  --color-slate-900: ${t.lightText};
  --color-slate-950: ${t.lightText};
}

html:not(.dark) body {
  background-color: ${t.lightCanvas};
  color: ${t.lightText};
}

html:not(.dark) .bg-white:not([data-theme-preview] *):not([data-theme-preview]) {
  background-color: ${t.lightSurface};
}
html:not(.dark) [class*="bg-white/"]:not([data-theme-preview] *):not([data-theme-preview]) {
  background-color: color-mix(in srgb, ${t.lightSurface} 92%, transparent);
}
html:not(.dark) .bg-slate-50:not([data-theme-preview] *) {
  background-color: ${t.lightCanvas};
}
html:not(.dark) .bg-slate-100:not([data-theme-preview] *) {
  background-color: ${t.lightSurfaceAlt};
}
html:not(.dark) .border-slate-200:not([data-theme-preview] *) {
  border-color: ${t.lightBorder};
}
html:not(.dark) .border-slate-300:not([data-theme-preview] *) {
  border-color: ${lightBorderStrong};
}
${headerLightCss}

/* MODO OSCURO */
html.dark {
  --color-slate-50: ${t.darkText};
  --color-slate-100: ${t.darkText};
  --color-slate-200: ${darkTextSoft};
  --color-slate-300: ${t.darkTextMuted};
  --color-slate-400: ${t.darkTextMuted};
  --color-slate-500: ${t.darkTextMuted};
  --color-slate-600: ${darkBorderStrong};
  --color-slate-700: ${t.darkBorder};
  --color-slate-800: ${t.darkSurface};
  --color-slate-900: ${t.darkCanvas};
  --color-slate-950: ${mixHex(t.darkCanvas, '#000000', 0.25)};
}

html.dark body {
  background-color: ${t.darkCanvas};
  color: ${t.darkText};
}

html.dark .dark\\:bg-slate-900:not([data-theme-preview] *) {
  background-color: ${t.darkCanvas};
}
html.dark .dark\\:bg-slate-800:not([data-theme-preview] *) {
  background-color: ${t.darkSurface};
}
html.dark .dark\\:bg-slate-700:not([data-theme-preview] *) {
  background-color: ${t.darkSurfaceAlt};
}
html.dark .dark\\:border-slate-700:not([data-theme-preview] *),
html.dark .dark\\:border-slate-600:not([data-theme-preview] *) {
  border-color: ${t.darkBorder};
}
html.dark button.bg-slate-800:not([class*="dark:bg-"]):not([data-theme-preview] *),
html.dark button.bg-slate-900:not([class*="dark:bg-"]):not([data-theme-preview] *),
html.dark a.bg-slate-800:not([class*="dark:bg-"]):not([data-theme-preview] *) {
  background-color: ${darkBtnSolidBg};
  color: #FFFFFF;
}
html.dark button.bg-slate-800:not([class*="dark:bg-"]):not([data-theme-preview] *):hover,
html.dark button.bg-slate-900:not([class*="dark:bg-"]):not([data-theme-preview] *):hover {
  background-color: ${darkBtnSolidHover};
}
${headerDarkCss}
`
  }

  const highlightCss = ph.enabled
    ? `
html:not(.dark) .nexo-psiquiatria-highlight:not([data-theme-preview] *) {
  background-color: ${ph.lightBg};
  color: ${ph.lightText};
  border-color: ${ph.lightBorder};
}
html.dark .nexo-psiquiatria-highlight:not([data-theme-preview] *) {
  background-color: ${ph.darkBg};
  color: ${ph.darkText};
  border-color: ${ph.darkBorder};
}
`
    : ''

  const interfacesCss = overridesList
    .map(({ key, ov }) => generarCssScopeIndependiente(`[data-nexo-interface="${key}"]`, ov))
    .filter(Boolean)
    .join('\n')

  const modelosCss = modeloOverridesList
    .map(({ slug, ov }) =>
      generarCssScopeIndependiente(`[data-nexo-interface][data-nexo-modelo="${slug}"]`, ov)
    )
    .filter(Boolean)
    .join('\n')

  return [globalCss, highlightCss, interfacesCss, modelosCss].filter(Boolean).join('\n').trim()
}
