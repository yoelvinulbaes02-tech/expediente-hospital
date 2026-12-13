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
  updatedAt?: string
  updatedBy?: string
}

export interface PlatformThemePreset {
  id: string
  name: string
  description: string
  config: Omit<PlatformThemeConfig, 'enabled' | 'presetId' | 'presetName' | 'updatedAt' | 'updatedBy'>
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
}

export const PLATFORM_THEME_PRESETS: PlatformThemePreset[] = [
  {
    id: 'nexo-original',
    name: 'Original NEXO',
    description: 'Azul marino clásico, cian clínico y grises pizarra neutros.',
    config: {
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
    },
  },
  {
    id: 'clinico-esmeralda',
    name: 'Clínico Esmeralda',
    description: 'Verde bosque hospitalario, menta fresca y fondos marfil suaves.',
    config: {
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
    },
  },
  {
    id: 'indigo-quirurgico',
    name: 'Índigo Quirúrgico',
    description: 'Azul profundo de quirófano, cian eléctrico y contraste nítido.',
    config: {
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
    },
  },
  {
    id: 'vino-editorial',
    name: 'Vino & Teal',
    description: 'Burdeos elegante combinado con verde petróleo clínico y arena cálida.',
    config: {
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
    },
  },
  {
    id: 'cobalto-hospitalario',
    name: 'Cobalto Hospitalario',
    description: 'Azul médico real limpio con acentos turquesa y neutros fríos.',
    config: {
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
    },
  },
  {
    id: 'grafito-ambar',
    name: 'Grafito & Ámbar',
    description: 'Estética minimalista carbón con toques dorados y azul acero.',
    config: {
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
    },
  },
  {
    id: 'terracota-serena',
    name: 'Terracota Serena',
    description: 'Tonos cálidos de clínica boutique en terracota, salvia y crema.',
    config: {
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
      lightHeaderBg: '#FFFFFF',
      lightHeaderText: '#291810',
      darkHeaderBg: '#241B17',
      darkHeaderText: '#FAF5F0',
    },
  },
  {
    id: 'violeta-neuro',
    name: 'Violeta Neuro',
    description: 'Morado clínico contemporáneo combinado con turquesa brillante.',
    config: {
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
    },
  },
]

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

export function generarCssTemaPlataforma(configInput: PlatformThemeConfig): string {
  const t = sanitizarTemaPlataforma(configInput)
  if (!t.enabled) {
    return ''
  }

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
html:not(.dark) header:not([data-theme-preview] header) h1,
html:not(.dark) header:not([data-theme-preview] header) h2,
html:not(.dark) header:not([data-theme-preview] header) [class*="text-[#0D2344]"],
html:not(.dark) header:not([data-theme-preview] header) .text-slate-900,
html:not(.dark) header:not([data-theme-preview] header) .text-slate-800,
html:not(.dark) header:not([data-theme-preview] header) .text-slate-700 {
  color: ${t.lightHeaderText};
}
html:not(.dark) header:not([data-theme-preview] header) .text-slate-500,
html:not(.dark) header:not([data-theme-preview] header) .text-slate-600 {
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
html.dark header:not([data-theme-preview] header) h1,
html.dark header:not([data-theme-preview] header) h2,
html.dark header:not([data-theme-preview] header) .dark\\:text-white,
html.dark header:not([data-theme-preview] header) .dark\\:text-slate-100,
html.dark header:not([data-theme-preview] header) .dark\\:text-slate-200 {
  color: ${t.darkHeaderText};
}`
    : ''

  return `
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

/* Identidad y marca global (botones, íconos y acentos #0D2344 / #00A8B5) */
[class*="bg-[#0D2344]"]:not([data-theme-preview] *) {
  background-color: ${t.brandPrimary};
}
[class*="hover:bg-[#0D2344]"]:not([data-theme-preview] *):hover,
[class*="hover:bg-[#163461]"]:not([data-theme-preview] *):hover {
  background-color: ${brandPrimaryHover};
}
[class*="border-[#0D2344]"]:not([data-theme-preview] *) {
  border-color: ${t.brandPrimary};
}
html:not(.dark) [class*="text-[#0D2344]"]:not([data-theme-preview] *) {
  color: ${t.brandPrimary};
}
[class*="bg-[#00A8B5]"]:not([data-theme-preview] *) {
  background-color: ${t.brandSecondary};
}
[class*="text-[#00A8B5]"]:not([data-theme-preview] *) {
  color: ${t.brandSecondary};
}
[class*="text-[#00C4D6]"]:not([data-theme-preview] *) {
  color: ${brandSecondaryBright};
}
[class*="border-[#00A8B5]"]:not([data-theme-preview] *) {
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
`.trim()
}
