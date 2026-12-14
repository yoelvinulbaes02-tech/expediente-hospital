'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  Activity,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  Globe,
  Home,
  LayoutGrid,
  Lock,
  LogIn,
  Moon,
  Palette,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Stethoscope,
  Sun,
  Undo2,
  X,
} from 'lucide-react'
import {
  DEFAULT_PLATFORM_THEME,
  PLATFORM_THEME_PRESETS,
  generarCssTemaPlataforma,
  isHexLight,
  mixHex,
  sanitizarTemaPlataforma,
  type PlatformThemeCategory,
  type PlatformThemeConfig,
} from '@/lib/platform-theme'
import {
  guardarTemaPlataformaAction,
  restaurarTemaOriginalAction,
} from '@/app/dashboard/plataforma/actions'

type StudioTab = 'marca' | 'claro' | 'oscuro'
type PreviewScreen = 'nefrologia' | 'landing' | 'login' | 'todas'
type CategoryFilter = 'Todas' | PlatformThemeCategory

interface ColorFieldDescriptor {
  key: keyof PlatformThemeConfig
  label: string
  hint: string
}

const CATEGORIAS_FILTRO: CategoryFilter[] = [
  'Todas',
  'Clínico',
  'Azules',
  'Verdes',
  'Cálidos',
  'Vino y Violeta',
  'Neutros y Oscuros',
]

const CAMPOS_MARCA_Y_BOTONES: ColorFieldDescriptor[] = [
  {
    key: 'brandPrimary',
    label: 'Color Marca Principal (UI)',
    hint: 'Botones corporativos, titulares del sitio y barras hero (el logo y el nombre NEXO conservan sus colores fijos).',
  },
  {
    key: 'brandSecondary',
    label: 'Color Marca Secundario (UI)',
    hint: 'Resaltado de textos clínicos e íconos de interfaz (el logo y el nombre NEXO conservan sus colores fijos).',
  },
  {
    key: 'primaryAccent',
    label: 'Primario (Botones y Enlaces)',
    hint: 'Botones principales de guardado, enlaces activos y selectores azules.',
  },
  {
    key: 'secondaryAccent',
    label: 'Secundario (Módulos Clínicos)',
    hint: 'Tabs de consulta, acciones clínicas y controles en tonos teal / cian.',
  },
  {
    key: 'tertiaryAccent',
    label: 'Terciario (Interconsultas / Especialidad)',
    hint: 'Badges de especialidad, interconsultas y etiquetas de sección.',
  },
  {
    key: 'highlightAccent',
    label: 'Destacado (Pendientes y Turnos)',
    hint: 'Indicadores de guardia, alertas preventivas y pacientes en espera.',
  },
  {
    key: 'successAccent',
    label: 'Éxito (Aprobado / Confirmado)',
    hint: 'Estados activos, confirmaciones de pago, altas y checks completados.',
  },
  {
    key: 'dangerAccent',
    label: 'Alerta Crítica (Alergias / Eliminar)',
    hint: 'Banners de alergias, alertas críticas y acciones destructivas.',
  },
]

const CAMPOS_MODO_CLARO: ColorFieldDescriptor[] = [
  {
    key: 'lightCanvas',
    label: 'Fondo Principal Claro',
    hint: 'Lienzo general de todas las páginas en modo claro.',
  },
  {
    key: 'lightSurface',
    label: 'Tarjetas y Modales Claros',
    hint: 'Fondo de tarjetas de pacientes, formularios y cuadros de diálogo.',
  },
  {
    key: 'lightSurfaceAlt',
    label: 'Superficie Secundaria Clara',
    hint: 'Fondos de pestañas inactivas, inputs suaves y cabeceras de tabla.',
  },
  {
    key: 'lightBorder',
    label: 'Bordes Claros',
    hint: 'Líneas divisorias entre tarjetas, tablas y campos de texto.',
  },
  {
    key: 'lightText',
    label: 'Texto Principal Claro',
    hint: 'Títulos, nombres de pacientes y contenido principal legible.',
  },
  {
    key: 'lightTextMuted',
    label: 'Texto Secundario Claro',
    hint: 'Subtítulos, fechas, metadatos y descripciones de apoyo.',
  },
]

const CAMPOS_MODO_OSCURO: ColorFieldDescriptor[] = [
  {
    key: 'darkCanvas',
    label: 'Fondo Principal Oscuro',
    hint: 'Lienzo nocturno para turnos de guardia en toda la plataforma.',
  },
  {
    key: 'darkSurface',
    label: 'Tarjetas y Modales Oscuros',
    hint: 'Superficie de tarjetas, formularios y paneles en modo oscuro.',
  },
  {
    key: 'darkSurfaceAlt',
    label: 'Superficie Secundaria Oscura',
    hint: 'Controles internos, filas alternas y estados hover oscuros.',
  },
  {
    key: 'darkBorder',
    label: 'Bordes Oscuros',
    hint: 'Contornos suaves de tarjetas, menús y divisores en modo oscuro.',
  },
  {
    key: 'darkText',
    label: 'Texto Principal Oscuro',
    hint: 'Títulos y datos clínicos de alto contraste sobre fondo oscuro.',
  },
  {
    key: 'darkTextMuted',
    label: 'Texto Secundario Oscuro',
    hint: 'Etiquetas de tiempo, roles y notas auxiliares en modo oscuro.',
  },
]

const HEX_PARCIAL_RE = /^#[0-9a-fA-F]{0,6}$/
const HEX_COMPLETO_RE = /^#[0-9a-fA-F]{6}$/

function ColorTokenInput({
  label,
  hint,
  value,
  defaultValue,
  onChange,
}: {
  label: string
  hint: string
  value: string
  defaultValue: string
  onChange: (nextHex: string) => void
}) {
  const [editingText, setEditingText] = useState<string | null>(null)
  const displayedText = editingText ?? value

  const esDistinto = value.toUpperCase() !== defaultValue.toUpperCase()

  return (
    <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight">{label}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
            {hint}
          </p>
        </div>
        {esDistinto && (
          <button
            type="button"
            onClick={() => {
              setEditingText(null)
              onChange(defaultValue)
            }}
            title={`Restaurar a ${defaultValue}`}
            className="shrink-0 p-1 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 mt-auto pt-1">
        <label className="relative flex items-center cursor-pointer">
          <input
            type="color"
            value={HEX_COMPLETO_RE.test(value) ? value : defaultValue}
            onChange={(e) => {
              const next = e.target.value.toUpperCase()
              setEditingText(null)
              onChange(next)
            }}
            className="w-9 h-8 rounded-lg border border-slate-300 dark:border-slate-600 cursor-pointer bg-transparent p-0.5"
            aria-label={`Selector visual para ${label}`}
          />
        </label>
        <input
          type="text"
          value={displayedText}
          maxLength={7}
          spellCheck={false}
          onChange={(e) => {
            let v = e.target.value.toUpperCase()
            if (v && !v.startsWith('#')) v = `#${v}`
            if (HEX_PARCIAL_RE.test(v)) {
              if (HEX_COMPLETO_RE.test(v)) {
                setEditingText(null)
                onChange(v)
              } else {
                setEditingText(v)
              }
            }
          }}
          onBlur={() => {
            setEditingText(null)
          }}
          className="w-24 px-2 py-1.5 text-xs font-mono uppercase rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
          aria-label={`Código hexadecimal para ${label}`}
        />
        <span
          className="text-[10px] font-mono text-slate-400 dark:text-slate-500 ml-auto"
          title="Color original NEXO"
        >
          Orig: {defaultValue}
        </span>
      </div>
    </div>
  )
}

function getPreviewColors(mode: 'light' | 'dark', theme: PlatformThemeConfig) {
  const isDark = mode === 'dark'
  const canvas = isDark ? theme.darkCanvas : theme.lightCanvas
  const surface = isDark ? theme.darkSurface : theme.lightSurface
  const surfaceAlt = isDark ? theme.darkSurfaceAlt : theme.lightSurfaceAlt
  const border = isDark ? theme.darkBorder : theme.lightBorder
  const text = isDark ? theme.darkText : theme.lightText
  const textMuted = isDark ? theme.darkTextMuted : theme.lightTextMuted
  const headerBg = theme.overrideHeaderColors
    ? isDark
      ? theme.darkHeaderBg
      : theme.lightHeaderBg
    : surface
  const headerText = theme.overrideHeaderColors
    ? isDark
      ? theme.darkHeaderText
      : theme.lightHeaderText
    : text

  const primaryTextColor = isHexLight(theme.primaryAccent) ? '#0F172A' : '#FFFFFF'
  const secondaryTextColor = isHexLight(theme.secondaryAccent) ? '#0F172A' : '#FFFFFF'
  const brandPrimaryTextColor = isHexLight(theme.brandPrimary) ? '#0F172A' : '#FFFFFF'
  const brandTitleColor = isDark ? theme.darkText : theme.brandPrimary

  return {
    isDark,
    canvas,
    surface,
    surfaceAlt,
    border,
    text,
    textMuted,
    headerBg,
    headerText,
    primaryTextColor,
    secondaryTextColor,
    brandPrimaryTextColor,
    brandTitleColor,
  }
}

function PreviewNefrologiaCard({
  mode,
  theme,
}: {
  mode: 'light' | 'dark'
  theme: PlatformThemeConfig
}) {
  const c = getPreviewColors(mode, theme)
  return (
    <div
      data-theme-preview="true"
      style={{ backgroundColor: c.canvas, borderColor: c.border, color: c.text }}
      className="rounded-xl border overflow-hidden shadow-sm"
    >
      {/* Header Nefrología */}
      <div
        style={{
          backgroundColor: c.headerBg,
          color: c.headerText,
          borderBottom: `1px solid ${c.border}`,
        }}
        className="px-3 py-2 flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2 min-w-0">
          <img src="/Logo.png" alt="NEXO" className="w-7 h-7 object-contain shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] font-black leading-none tracking-tight">
              <span style={{ color: c.isDark ? '#F0EAF3' : '#41274A' }}>NE</span>
              <span style={{ color: c.isDark ? '#2D8682' : '#1C6462' }}>X</span>
              <span style={{ color: c.isDark ? '#F0EAF3' : '#41274A' }}>O</span>
            </p>
            <p
              className="text-[7px] font-extrabold tracking-wider uppercase mt-0.5"
              style={{ color: c.isDark ? '#EAE0EF' : '#41274A' }}
            >
              MEDICAL TEAM WORKFLOW
            </p>
            <svg className="w-24 h-1.5 my-0.5" viewBox="0 0 220 12" fill="none">
              <line x1="0" y1="6" x2="88" y2="6" stroke={c.isDark ? '#2D8682' : '#1C6462'} strokeWidth="2" />
              <polyline
                points="88,6 94,6 97,2 101,10 105,1 109,11 113,6 119,6"
                stroke={c.isDark ? '#2D8682' : '#1C6462'}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <line x1="119" y1="6" x2="220" y2="6" stroke={c.isDark ? '#2D8682' : '#1C6462'} strokeWidth="2" />
            </svg>
            <p
              className="text-[9px] truncate"
              style={{
                color: theme.overrideHeaderColors
                  ? mixHex(c.headerText, c.headerBg, 0.28)
                  : c.textMuted,
              }}
            >
              Consulta de Nefrología · Dra. Pérez
            </p>
          </div>
        </div>
        <span
          className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-md shrink-0"
          style={{
            backgroundColor: c.isDark ? c.surfaceAlt : mixHex(theme.brandPrimary, '#FFFFFF', 0.9),
            color: c.isDark ? c.text : theme.brandPrimary,
          }}
        >
          {c.isDark ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3" />}
          {c.isDark ? 'Oscuro' : 'Claro'}
        </span>
      </div>

      {/* Contenido Nefrología */}
      <div className="p-3 space-y-2.5">
        {/* Tabs clínicas */}
        <div className="flex flex-wrap items-center gap-1">
          <span
            style={{ backgroundColor: theme.secondaryAccent, color: c.secondaryTextColor }}
            className="text-[10px] font-bold px-2 py-0.5 rounded-md"
          >
            Consulta general
          </span>
          <span
            style={{
              backgroundColor: c.surfaceAlt,
              color: c.textMuted,
              border: `1px solid ${c.border}`,
            }}
            className="text-[10px] font-semibold px-2 py-0.5 rounded-md"
          >
            Glomerulopatías
          </span>
          <span
            style={{
              backgroundColor: c.surfaceAlt,
              color: c.textMuted,
              border: `1px solid ${c.border}`,
            }}
            className="text-[10px] font-semibold px-2 py-0.5 rounded-md"
          >
            Biopsias
          </span>
          <span
            style={{
              backgroundColor: c.isDark
                ? mixHex(theme.highlightAccent, c.surface, 0.72)
                : mixHex(theme.highlightAccent, '#FFFFFF', 0.85),
              color: c.isDark
                ? mixHex(theme.highlightAccent, '#FFFFFF', 0.42)
                : mixHex(theme.highlightAccent, '#000000', 0.25),
            }}
            className="text-[9px] font-bold px-2 py-0.5 rounded-md ml-auto"
          >
            2 en espera
          </span>
        </div>

        {/* Tarjeta paciente renal */}
        <div
          style={{ backgroundColor: c.surface, border: `1px solid ${c.border}` }}
          className="rounded-lg p-2.5 space-y-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold" style={{ color: c.text }}>
                María Rodríguez · Exp. 4021
              </p>
              <p className="text-[10px]" style={{ color: c.textMuted }}>
                ERC Estadio 4 · Creatinina 2.4 mg/dL · Hematocrito 33%
              </p>
            </div>
            <span
              style={{
                backgroundColor: c.isDark
                  ? mixHex(theme.tertiaryAccent, c.surface, 0.72)
                  : mixHex(theme.tertiaryAccent, '#FFFFFF', 0.86),
                color: c.isDark
                  ? mixHex(theme.tertiaryAccent, '#FFFFFF', 0.45)
                  : theme.tertiaryAccent,
              }}
              className="text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0"
            >
              Seguimiento
            </span>
          </div>

          <div
            style={{
              backgroundColor: c.isDark
                ? mixHex(theme.dangerAccent, c.surface, 0.78)
                : mixHex(theme.dangerAccent, '#FFFFFF', 0.9),
              border: `1px solid ${mixHex(theme.dangerAccent, c.border, 0.55)}`,
              color: c.isDark
                ? mixHex(theme.dangerAccent, '#FFFFFF', 0.42)
                : mixHex(theme.dangerAccent, '#000000', 0.2),
            }}
            className="px-2 py-1 rounded text-[9px] font-semibold"
          >
            Alergias: Contrastes yodados · AINEs
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              style={{ backgroundColor: theme.primaryAccent, color: c.primaryTextColor }}
              className="text-[10px] font-bold px-2 py-1 rounded-md"
            >
              Guardar evolución
            </span>
            <span
              style={{
                backgroundColor: c.isDark
                  ? mixHex(theme.successAccent, c.surface, 0.72)
                  : mixHex(theme.successAccent, '#FFFFFF', 0.86),
                color: c.isDark
                  ? mixHex(theme.successAccent, '#FFFFFF', 0.45)
                  : mixHex(theme.successAccent, '#000000', 0.25),
              }}
              className="text-[10px] font-bold px-2 py-1 rounded-md"
            >
              Estudios al día
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

function PreviewLandingCard({
  mode,
  theme,
}: {
  mode: 'light' | 'dark'
  theme: PlatformThemeConfig
}) {
  const c = getPreviewColors(mode, theme)
  return (
    <div
      data-theme-preview="true"
      style={{ backgroundColor: c.canvas, borderColor: c.border, color: c.text }}
      className="rounded-xl border overflow-hidden shadow-sm"
    >
      {/* Navbar Landing */}
      <div
        style={{
          backgroundColor: c.headerBg,
          color: c.headerText,
          borderBottom: `1px solid ${c.border}`,
        }}
        className="px-3 py-2 flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-1.5">
          <img src="/Logo.png" alt="NEXO" className="w-6 h-6 object-contain" />
          <div>
            <p className="text-[11px] font-black leading-none">
              <span style={{ color: c.isDark ? '#F0EAF3' : '#41274A' }}>NE</span>
              <span style={{ color: c.isDark ? '#2D8682' : '#1C6462' }}>X</span>
              <span style={{ color: c.isDark ? '#F0EAF3' : '#41274A' }}>O</span>
            </p>
            <p
              className="text-[7px] font-bold tracking-wider uppercase mt-0.5"
              style={{
                color: c.isDark ? '#EAE0EF' : '#41274A',
              }}
            >
              MEDICAL TEAM WORKFLOW
            </p>
            <svg className="w-full h-1.5 mt-0.5" viewBox="0 0 220 12" fill="none">
              <line x1="0" y1="6" x2="88" y2="6" stroke={c.isDark ? '#2D8682' : '#1C6462'} strokeWidth="2" />
              <polyline
                points="88,6 94,6 97,2 101,10 105,1 109,11 113,6 119,6"
                stroke={c.isDark ? '#2D8682' : '#1C6462'}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <line x1="119" y1="6" x2="220" y2="6" stroke={c.isDark ? '#2D8682' : '#1C6462'} strokeWidth="2" />
            </svg>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className="hidden sm:inline text-[9px] font-semibold"
            style={{
              color: theme.overrideHeaderColors
                ? mixHex(c.headerText, c.headerBg, 0.2)
                : c.textMuted,
            }}
          >
            Planes
          </span>
          <span
            style={{ backgroundColor: theme.brandPrimary, color: c.brandPrimaryTextColor }}
            className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-1 rounded-md"
          >
            Iniciar Sesión
            <ArrowRight className="w-2.5 h-2.5" />
          </span>
        </div>
      </div>

      {/* Hero Landing */}
      <div
        style={{ backgroundColor: c.surface }}
        className="p-3.5 text-center space-y-2.5"
      >
        <span
          style={{
            backgroundColor: c.isDark
              ? mixHex(theme.secondaryAccent, c.surface, 0.78)
              : mixHex(theme.secondaryAccent, '#FFFFFF', 0.88),
            border: `1px solid ${mixHex(theme.secondaryAccent, c.border, 0.5)}`,
            color: c.isDark
              ? mixHex(theme.secondaryAccent, '#FFFFFF', 0.45)
              : mixHex(theme.secondaryAccent, '#000000', 0.2),
          }}
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-bold"
        >
          <Activity className="w-2.5 h-2.5" />
          15 días de prueba gratis · Desde $4.99/mes
        </span>

        <h4 className="text-sm font-black leading-tight" style={{ color: c.brandTitleColor }}>
          Orden clínico real para tu{' '}
          <span style={{ color: theme.brandSecondary }}>guardia</span> y{' '}
          <span style={{ color: theme.primaryAccent }}>consulta médica</span>
        </h4>

        {/* Línea ECG fija con colores del logo NEXO */}
        <svg className="w-28 h-2 mx-auto" viewBox="0 0 220 12" fill="none">
          <line x1="0" y1="6" x2="88" y2="6" stroke="#1C6462" strokeWidth="2" />
          <polyline
            points="88,6 94,6 97,2 101,10 105,1 109,11 113,6 119,6"
            stroke="#1C6462"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line x1="119" y1="6" x2="220" y2="6" stroke="#1C6462" strokeWidth="2" />
        </svg>

        <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
          <span
            style={{ backgroundColor: theme.primaryAccent, color: c.primaryTextColor }}
            className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-lg"
          >
            Probar 15 días gratis
            <ArrowRight className="w-2.5 h-2.5" />
          </span>
          <span
            style={{
              backgroundColor: c.surfaceAlt,
              color: c.text,
              border: `1px solid ${c.border}`,
            }}
            className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-lg"
          >
            <Lock className="w-2.5 h-2.5" style={{ color: c.textMuted }} />
            Acceso personal
          </span>
        </div>

        <div className="flex items-center justify-center gap-3 text-[9px] pt-0.5" style={{ color: c.textMuted }}>
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" style={{ color: theme.successAccent }} />
            Auditoría activa
          </span>
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" style={{ color: theme.successAccent }} />
            Multi-especialidad
          </span>
        </div>
      </div>
    </div>
  )
}

function PreviewLoginCard({
  mode,
  theme,
}: {
  mode: 'light' | 'dark'
  theme: PlatformThemeConfig
}) {
  const c = getPreviewColors(mode, theme)
  return (
    <div
      data-theme-preview="true"
      style={{ backgroundColor: c.canvas, borderColor: c.border, color: c.text }}
      className="rounded-xl border overflow-hidden shadow-sm p-3 space-y-2.5"
    >
      {/* Topbar Login */}
      <div className="flex items-center justify-between">
        <span
          style={{
            backgroundColor: c.surface,
            border: `1px solid ${c.border}`,
            color: c.brandTitleColor,
          }}
          className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-md"
        >
          <Home className="w-2.5 h-2.5" style={{ color: theme.brandSecondary }} />
          Inicio
        </span>
        <span
          className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-md"
          style={{ backgroundColor: c.surfaceAlt, color: c.textMuted }}
        >
          {c.isDark ? <Moon className="w-2.5 h-2.5" /> : <Sun className="w-2.5 h-2.5" />}
          {c.isDark ? 'Oscuro' : 'Claro'}
        </span>
      </div>

      {/* Tarjeta Login */}
      <div
        style={{ backgroundColor: c.surface, border: `1px solid ${c.border}` }}
        className="rounded-xl p-3 space-y-2 max-w-[260px] mx-auto shadow-xs"
      >
        <div className="text-center space-y-1">
          <img src="/Logo.png" alt="NEXO" className="w-8 h-8 object-contain mx-auto" />
          <p className="text-sm font-black tracking-tight leading-none">
            <span style={{ color: c.isDark ? '#F0EAF3' : '#41274A' }}>NE</span>
            <span style={{ color: c.isDark ? '#2D8682' : '#1C6462' }}>X</span>
            <span style={{ color: c.isDark ? '#F0EAF3' : '#41274A' }}>O</span>
          </p>
          <p
            className="text-[8px] font-extrabold tracking-widest uppercase"
            style={{ color: c.isDark ? '#EAE0EF' : '#41274A' }}
          >
            MEDICAL TEAM WORKFLOW
          </p>
          <svg className="w-24 h-2 mx-auto" viewBox="0 0 220 12" fill="none">
            <line x1="0" y1="6" x2="88" y2="6" stroke={c.isDark ? '#2D8682' : '#1C6462'} strokeWidth="2" />
            <polyline
              points="88,6 94,6 97,2 101,10 105,1 109,11 113,6 119,6"
              stroke={c.isDark ? '#2D8682' : '#1C6462'}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <line x1="119" y1="6" x2="220" y2="6" stroke={c.isDark ? '#2D8682' : '#1C6462'} strokeWidth="2" />
          </svg>
        </div>

        <div className="space-y-1.5">
          <div
            style={{
              backgroundColor: c.isDark ? c.canvas : c.surface,
              border: `1px solid ${c.border}`,
              color: c.textMuted,
            }}
            className="px-2 py-1 rounded-md text-[9px]"
          >
            doctora@hospital.com
          </div>
          <div
            style={{
              backgroundColor: c.isDark ? c.canvas : c.surface,
              border: `1px solid ${c.border}`,
              color: c.textMuted,
            }}
            className="px-2 py-1 rounded-md text-[9px]"
          >
            ••••••••••••
          </div>
          <div
            style={{ backgroundColor: theme.primaryAccent, color: c.primaryTextColor }}
            className="text-center py-1.5 rounded-md text-[10px] font-bold"
          >
            Iniciar Sesión
          </div>
        </div>
      </div>
    </div>
  )
}

export function SuperAdminThemeStudio({
  initialTheme,
}: {
  initialTheme: PlatformThemeConfig
}) {
  const router = useRouter()
  const [abierto, setAbierto] = useState(initialTheme.enabled)
  const [savedTheme, setSavedTheme] = useState<PlatformThemeConfig>(initialTheme)
  const [draft, setDraft] = useState<PlatformThemeConfig>(initialTheme)
  const [tab, setTab] = useState<StudioTab>('marca')
  const [categoriaFiltro, setCategoriaFiltro] = useState<CategoryFilter>('Todas')
  const [busquedaPaleta, setBusquedaPaleta] = useState('')
  const [pantallaPreview, setPantallaPreview] = useState<PreviewScreen>('nefrologia')
  const [modoTodas, setModoTodas] = useState<'light' | 'dark'>('light')
  const [previsualizarEnPagina, setPrevisualizarEnPagina] = useState(true)
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  // Actualizar la etiqueta <style id="nexo-platform-theme"> en vivo mientras se edita (sin guardar)
  useEffect(() => {
    const styleEl = document.getElementById('nexo-platform-theme')
    if (!styleEl) return
    const targetConfig = previsualizarEnPagina ? draft : savedTheme
    styleEl.textContent = generarCssTemaPlataforma(targetConfig)
  }, [draft, savedTheme, previsualizarEnPagina])

  // Restaurar el tema guardado si se sale sin guardar
  useEffect(() => {
    return () => {
      const styleEl = document.getElementById('nexo-platform-theme')
      if (styleEl) {
        styleEl.textContent = generarCssTemaPlataforma(savedTheme)
      }
    }
  }, [savedTheme])

  const hayCambiosSinGuardar = useMemo(
    () =>
      JSON.stringify(sanitizarTemaPlataforma(draft)) !==
      JSON.stringify(sanitizarTemaPlataforma(savedTheme)),
    [draft, savedTheme]
  )

  const paletasFiltradas = useMemo(() => {
    const q = busquedaPaleta.trim().toLowerCase()
    return PLATFORM_THEME_PRESETS.filter((p) => {
      if (categoriaFiltro !== 'Todas' && p.category !== categoriaFiltro) return false
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      )
    })
  }, [categoriaFiltro, busquedaPaleta])

  const actualizarCampo = (key: keyof PlatformThemeConfig, value: string | boolean) => {
    setMensaje(null)
    setDraft((prev) => ({
      ...prev,
      enabled:
        key === 'enabled'
          ? Boolean(value)
          : prev.presetId === 'nexo-original' && !prev.enabled
            ? true
            : prev.enabled,
      presetId: key === 'enabled' ? prev.presetId : 'personalizado',
      presetName: key === 'enabled' ? prev.presetName : 'Paleta Personalizada',
      [key]: value,
    }))
  }

  const aplicarPreset = (presetId: string) => {
    const preset = PLATFORM_THEME_PRESETS.find((p) => p.id === presetId)
    if (!preset) return
    setMensaje(null)
    setDraft((prev) => ({
      ...prev,
      ...preset.config,
      enabled: presetId !== 'nexo-original',
      presetId: preset.id,
      presetName: preset.name,
    }))
  }

  const handleGuardar = () => {
    setMensaje(null)
    startTransition(async () => {
      const res = await guardarTemaPlataformaAction(JSON.stringify(draft))
      if (!res.ok || !res.theme) {
        setMensaje({ tipo: 'error', texto: res.error ?? 'No se pudo guardar el tema global.' })
        return
      }
      setSavedTheme(res.theme)
      setDraft(res.theme)
      setMensaje({
        tipo: 'ok',
        texto: res.theme.enabled
          ? `Tema "${res.theme.presetName}" guardado y aplicado a toda la aplicación.`
          : 'Tema personalizado desactivado; toda la aplicación usa los colores originales de NEXO.',
      })
      router.refresh()
    })
  }

  const handleRestaurarOriginal = () => {
    setMensaje(null)
    startTransition(async () => {
      const res = await restaurarTemaOriginalAction()
      if (!res.ok || !res.theme) {
        setMensaje({ tipo: 'error', texto: res.error ?? 'No se pudo restaurar el tema original.' })
        return
      }
      setSavedTheme(res.theme)
      setDraft(res.theme)
      setMensaje({
        tipo: 'ok',
        texto: 'Se restauraron los colores originales de NEXO (Navy & Cyan) en toda la plataforma.',
      })
      router.refresh()
    })
  }

  const camposActivos =
    tab === 'marca'
      ? CAMPOS_MARCA_Y_BOTONES
      : tab === 'claro'
        ? CAMPOS_MODO_CLARO
        : CAMPOS_MODO_OSCURO

  return (
    <section
      id="tema-plataforma"
      className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden"
    >
      {/* Cabecera expandible */}
      <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setAbierto((v) => !v)}
          className="flex items-start gap-3 text-left cursor-pointer group flex-1 min-w-[260px]"
        >
          <span className="p-2 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 shrink-0 mt-0.5">
            <Palette className="w-5 h-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white group-hover:underline">
                Estudio Global de Colores y Apariencia (Toda la App)
              </h2>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md border ${
                  savedTheme.enabled
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800'
                    : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:border-slate-600'
                }`}
              >
                {savedTheme.enabled ? `Activo: ${savedTheme.presetName}` : 'Original NEXO'}
              </span>
              {hayCambiosSinGuardar && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800">
                  Previsualizando sin guardar
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {PLATFORM_THEME_PRESETS.length} combinaciones listas y ajuste manual de marca, modo claro y modo oscuro con vista previa en vivo de Nefrología, Landing Page e Inicio de Sesión.
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1 mr-1" aria-hidden="true">
            {[
              draft.brandPrimary,
              draft.brandSecondary,
              draft.primaryAccent,
              draft.secondaryAccent,
              draft.lightCanvas,
              draft.darkCanvas,
            ].map((hex, i) => (
              <span
                key={`${hex}-${i}`}
                style={{ backgroundColor: hex }}
                className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-600"
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => setAbierto((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            {abierto ? 'Ocultar estudio' : 'Configurar colores'}
            <ChevronDown
              className={`w-4 h-4 transition-transform ${abierto ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      {abierto && (
        <div className="border-t border-slate-200 dark:border-slate-700 p-6 space-y-6">
          {/* Mensajes de estado */}
          {mensaje && (
            <div
              className={`px-4 py-3 rounded-lg border text-sm font-medium ${
                mensaje.tipo === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-900/30 dark:border-emerald-800 dark:text-emerald-200'
                  : 'bg-red-50 border-red-200 text-red-800 dark:bg-red-900/30 dark:border-red-800 dark:text-red-200'
              }`}
            >
              {mensaje.texto}
            </div>
          )}

          {/* Barra superior de control */}
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
            <div className="flex flex-wrap items-center gap-5">
              <label className="inline-flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.enabled}
                  onChange={(e) => actualizarCampo('enabled', e.target.checked)}
                  className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                />
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Activar tema personalizado global
                </span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={previsualizarEnPagina}
                  onChange={(e) => setPrevisualizarEnPagina(e.target.checked)}
                  className="w-4 h-4 accent-teal-600 rounded cursor-pointer"
                />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" />
                  Previsualizar en vivo en Super Admin
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hayCambiosSinGuardar && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setDraft(savedTheme)
                    setMensaje(null)
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  Descartar
                </button>
              )}

              <button
                type="button"
                disabled={isPending}
                onClick={handleRestaurarOriginal}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restaurar Original NEXO
              </button>

              <button
                type="button"
                disabled={isPending}
                onClick={handleGuardar}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {isPending ? 'Guardando...' : 'Guardar y Aplicar a Toda la App'}
              </button>
            </div>
          </div>

          {/* 54 Presets de 1 clic con buscador y categorías */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  Paletas Listas ({PLATFORM_THEME_PRESETS.length} combinaciones · 1 clic para probar sin guardar)
                </h3>
              </div>
              {savedTheme.updatedAt && savedTheme.updatedBy && (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Último guardado por {savedTheme.updatedBy}
                </span>
              )}
            </div>

            {/* Buscador + filtros de categoría */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {CATEGORIAS_FILTRO.map((cat) => {
                  const count =
                    cat === 'Todas'
                      ? PLATFORM_THEME_PRESETS.length
                      : PLATFORM_THEME_PRESETS.filter((p) => p.category === cat).length
                  const activo = categoriaFiltro === cat
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoriaFiltro(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        activo
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600'
                      }`}
                    >
                      {cat} ({count})
                    </button>
                  )
                })}
              </div>

              <div className="relative w-full lg:w-64 shrink-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={busquedaPaleta}
                  onChange={(e) => setBusquedaPaleta(e.target.value)}
                  placeholder="Buscar paleta por nombre..."
                  className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                />
                {busquedaPaleta && (
                  <button
                    type="button"
                    onClick={() => setBusquedaPaleta('')}
                    aria-label="Limpiar búsqueda de paletas"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Grid desplazable de tarjetas de paletas (mismo estilo de la foto) */}
            {paletasFiltradas.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 text-center text-xs text-slate-500 dark:text-slate-400">
                No se encontraron combinaciones para &ldquo;{busquedaPaleta}&rdquo;.
              </div>
            ) : (
              <div className="max-h-[360px] overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {paletasFiltradas.map((preset) => {
                  const seleccionado =
                    draft.presetId === preset.id &&
                    (preset.id === 'nexo-original' ? !draft.enabled : draft.enabled)
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => aplicarPreset(preset.id)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col ${
                        seleccionado
                          ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-900/20 dark:border-blue-500 ring-1 ring-blue-500/30'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 bg-white dark:bg-slate-900/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {preset.name}
                        </span>
                        {seleccionado ? (
                          <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                        ) : (
                          <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0">
                            {preset.category}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                        {preset.description}
                      </p>
                      <div className="flex items-center gap-1.5 mt-auto pt-2.5">
                        {[
                          preset.config.brandPrimary,
                          preset.config.brandSecondary,
                          preset.config.primaryAccent,
                          preset.config.secondaryAccent,
                          preset.config.lightCanvas,
                          preset.config.darkCanvas,
                        ].map((c, idx) => (
                          <span
                            key={`${preset.id}-${idx}`}
                            style={{ backgroundColor: c }}
                            className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-600"
                          />
                        ))}
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Editor por pestañas + Previsualización en vivo de Nefrología, Landing y Login */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Controles detallados */}
            <div className="xl:col-span-6 space-y-4">
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-700 pb-3">
                <button
                  type="button"
                  onClick={() => setTab('marca')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    tab === 'marca'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600'
                  }`}
                >
                  1. Marca, Botones y Módulos
                </button>
                <button
                  type="button"
                  onClick={() => setTab('claro')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    tab === 'claro'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  2. Modo Claro (Light)
                </button>
                <button
                  type="button"
                  onClick={() => setTab('oscuro')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    tab === 'oscuro'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  3. Modo Oscuro (Dark)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {camposActivos.map((campo) => (
                  <ColorTokenInput
                    key={campo.key}
                    label={campo.label}
                    hint={campo.hint}
                    value={String(draft[campo.key] ?? DEFAULT_PLATFORM_THEME[campo.key])}
                    defaultValue={String(DEFAULT_PLATFORM_THEME[campo.key])}
                    onChange={(nextHex) => actualizarCampo(campo.key, nextHex)}
                  />
                ))}
              </div>

              {/* Control opcional de barra superior para Claro / Oscuro */}
              {(tab === 'claro' || tab === 'oscuro') && (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-3">
                  <label className="inline-flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.overrideHeaderColors}
                      onChange={(e) => actualizarCampo('overrideHeaderColors', e.target.checked)}
                      className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                    />
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      Personalizar barra superior (Header) de forma independiente
                    </span>
                  </label>

                  {draft.overrideHeaderColors && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {tab === 'claro' ? (
                        <>
                          <ColorTokenInput
                            label="Fondo Barra Superior (Claro)"
                            hint="Color del encabezado fijo superior en modo claro."
                            value={draft.lightHeaderBg}
                            defaultValue={DEFAULT_PLATFORM_THEME.lightHeaderBg}
                            onChange={(v) => actualizarCampo('lightHeaderBg', v)}
                          />
                          <ColorTokenInput
                            label="Texto Barra Superior (Claro)"
                            hint="Color de títulos y enlaces sobre la barra superior clara."
                            value={draft.lightHeaderText}
                            defaultValue={DEFAULT_PLATFORM_THEME.lightHeaderText}
                            onChange={(v) => actualizarCampo('lightHeaderText', v)}
                          />
                        </>
                      ) : (
                        <>
                          <ColorTokenInput
                            label="Fondo Barra Superior (Oscuro)"
                            hint="Color del encabezado fijo superior en modo oscuro."
                            value={draft.darkHeaderBg}
                            defaultValue={DEFAULT_PLATFORM_THEME.darkHeaderBg}
                            onChange={(v) => actualizarCampo('darkHeaderBg', v)}
                          />
                          <ColorTokenInput
                            label="Texto Barra Superior (Oscuro)"
                            hint="Color de títulos y enlaces sobre la barra superior oscura."
                            value={draft.darkHeaderText}
                            defaultValue={DEFAULT_PLATFORM_THEME.darkHeaderText}
                            onChange={(v) => actualizarCampo('darkHeaderText', v)}
                          />
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Vista previa en vivo sin guardar: Nefrología + Landing Page + Inicio de Sesión */}
            <div className="xl:col-span-6 space-y-3 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Vista Previa en Vivo (Sin Guardar)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Paleta actual: <strong className="text-slate-800 dark:text-white">{draft.enabled ? draft.presetName : 'Original NEXO'}</strong>
                  </p>
                </div>

                {pantallaPreview === 'todas' && (
                  <div className="inline-flex items-center rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 p-0.5">
                    <button
                      type="button"
                      onClick={() => setModoTodas('light')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                        modoTodas === 'light'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Sun className="w-3 h-3" />
                      Claro
                    </button>
                    <button
                      type="button"
                      onClick={() => setModoTodas('dark')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                        modoTodas === 'dark'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Moon className="w-3 h-3" />
                      Oscuro
                    </button>
                  </div>
                )}
              </div>

              {/* Selector de interfaz a previsualizar */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPantallaPreview('nefrologia')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    pantallaPreview === 'nefrologia'
                      ? 'bg-teal-600 text-white'
                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <Stethoscope className="w-3.5 h-3.5" />
                  Nefrología
                </button>
                <button
                  type="button"
                  onClick={() => setPantallaPreview('landing')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    pantallaPreview === 'landing'
                      ? 'bg-teal-600 text-white'
                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  Landing Page
                </button>
                <button
                  type="button"
                  onClick={() => setPantallaPreview('login')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    pantallaPreview === 'login'
                      ? 'bg-teal-600 text-white'
                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Inicio de Sesión
                </button>
                <button
                  type="button"
                  onClick={() => setPantallaPreview('todas')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    pantallaPreview === 'todas'
                      ? 'bg-teal-600 text-white'
                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Ver las 3 juntas
                </button>
              </div>

              {/* Contenido de la vista previa */}
              {pantallaPreview === 'nefrologia' && (
                <div className="space-y-3">
                  <PreviewNefrologiaCard mode="light" theme={draft} />
                  <PreviewNefrologiaCard mode="dark" theme={draft} />
                </div>
              )}

              {pantallaPreview === 'landing' && (
                <div className="space-y-3">
                  <PreviewLandingCard mode="light" theme={draft} />
                  <PreviewLandingCard mode="dark" theme={draft} />
                </div>
              )}

              {pantallaPreview === 'login' && (
                <div className="space-y-3">
                  <PreviewLoginCard mode="light" theme={draft} />
                  <PreviewLoginCard mode="dark" theme={draft} />
                </div>
              )}

              {pantallaPreview === 'todas' && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      1. Interfaz de Nefrología ({modoTodas === 'light' ? 'Modo Claro' : 'Modo Oscuro'})
                    </p>
                    <PreviewNefrologiaCard mode={modoTodas} theme={draft} />
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      2. Landing Page ({modoTodas === 'light' ? 'Modo Claro' : 'Modo Oscuro'})
                    </p>
                    <PreviewLandingCard mode={modoTodas} theme={draft} />
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      3. Inicio de Sesión ({modoTodas === 'light' ? 'Modo Claro' : 'Modo Oscuro'})
                    </p>
                    <PreviewLoginCard mode={modoTodas} theme={draft} />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
