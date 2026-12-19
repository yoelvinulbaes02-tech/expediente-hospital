'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  Activity,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Eraser,
  Eye,
  Globe,
  Home,
  Layers,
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
  DEFAULT_PSYCHIATRIST_HIGHLIGHT,
  PLATFORM_INTERFACE_KEYS,
  PLATFORM_INTERFACE_META,
  PLATFORM_THEME_PRESETS,
  generarCssTemaPlataforma,
  isHexLight,
  mixHex,
  resolverTemaEfectivoInterfaz,
  sanitizarTemaPlataforma,
  type InterfaceOverrideTokenKey,
  type InterfaceThemeOverride,
  type PlatformInterfaceKey,
  type PlatformThemeCategory,
  type PlatformThemeConfig,
  type PsychiatristHighlightTheme,
} from '@/lib/platform-theme'
import {
  guardarTemaPlataformaAction,
  restaurarTemaOriginalAction,
} from '@/app/dashboard/plataforma/actions'

type StudioScope = 'GLOBAL' | PlatformInterfaceKey | `MODELO:${string}`
type GlobalTab = 'marca' | 'claro' | 'oscuro'
type InterfaceTab = 'botones' | 'encabezado' | 'claro' | 'oscuro'
type PreviewScreen = 'auto' | 'psiquiatria' | 'nefrologia' | 'landing' | 'login' | 'todas'
type CategoryFilter = 'Todas' | PlatformThemeCategory

export interface ModeloThemeTarget {
  slug: string
  label: string
  shortLabel: string
  description: string
  interfaceSelector: string
}

function esScopeModelo(scope: StudioScope): scope is `MODELO:${string}` {
  return scope.startsWith('MODELO:')
}

function obtenerSlugModelo(scope: `MODELO:${string}`): string {
  return scope.slice('MODELO:'.length)
}

interface GlobalFieldDescriptor {
  key:
    | 'brandPrimary'
    | 'brandSecondary'
    | 'primaryAccent'
    | 'secondaryAccent'
    | 'tertiaryAccent'
    | 'highlightAccent'
    | 'successAccent'
    | 'dangerAccent'
    | 'lightCanvas'
    | 'lightSurface'
    | 'lightSurfaceAlt'
    | 'lightBorder'
    | 'lightText'
    | 'lightTextMuted'
    | 'darkCanvas'
    | 'darkSurface'
    | 'darkSurfaceAlt'
    | 'darkBorder'
    | 'darkText'
    | 'darkTextMuted'
  label: string
  hint: string
}

interface InterfaceFieldDescriptor {
  key: InterfaceOverrideTokenKey
  label: string
  hint: string
  fallback: string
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

const CAMPOS_MARCA_Y_BOTONES: GlobalFieldDescriptor[] = [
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

const CAMPOS_MODO_CLARO: GlobalFieldDescriptor[] = [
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

const CAMPOS_MODO_OSCURO: GlobalFieldDescriptor[] = [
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

const IFACE_CAMPOS_BOTONES: InterfaceFieldDescriptor[] = [
  {
    key: 'brandPrimary',
    label: 'Marca Principal de la Interfaz',
    hint: 'Titulares corporativos y botones oscuros propios de esta interfaz.',
    fallback: DEFAULT_PLATFORM_THEME.brandPrimary,
  },
  {
    key: 'brandSecondary',
    label: 'Marca Secundaria de la Interfaz',
    hint: 'Detalles e íconos destacados dentro de esta interfaz.',
    fallback: DEFAULT_PLATFORM_THEME.brandSecondary,
  },
  {
    key: 'primaryAccent',
    label: 'Acento Primario (Azul / Índigo)',
    hint: 'Botones principales, enlaces activos y selectores de acción.',
    fallback: DEFAULT_PLATFORM_THEME.primaryAccent,
  },
  {
    key: 'secondaryAccent',
    label: 'Acento Secundario (Teal / Cian)',
    hint: 'Pestañas activas, botones clínicos y etiquetas de servicio.',
    fallback: DEFAULT_PLATFORM_THEME.secondaryAccent,
  },
  {
    key: 'tertiaryAccent',
    label: 'Acento Terciario (Seguimiento / Especialidad)',
    hint: 'Tarjetas de seguimiento, interconsultas y etiquetas violeta/índigo.',
    fallback: DEFAULT_PLATFORM_THEME.tertiaryAccent,
  },
  {
    key: 'highlightAccent',
    label: 'Acento Destacado (Pendientes / Ámbar)',
    hint: 'Badges de espera, recordatorios y turnos pendientes.',
    fallback: DEFAULT_PLATFORM_THEME.highlightAccent,
  },
  {
    key: 'successAccent',
    label: 'Acento Éxito (Confirmado / Verde)',
    hint: 'Altas, estados completados y confirmaciones clínicas.',
    fallback: DEFAULT_PLATFORM_THEME.successAccent,
  },
  {
    key: 'dangerAccent',
    label: 'Acento Alerta Crítica (Rojo)',
    hint: 'Trauma shock, alergias, cancelaciones y alertas críticas.',
    fallback: DEFAULT_PLATFORM_THEME.dangerAccent,
  },
  {
    key: 'lightButtonPrimaryBg',
    label: 'Botón Primario (Fondo · Claro)',
    hint: 'Sobrescribe el color de fondo de los botones principales en modo claro.',
    fallback: '#2563EB',
  },
  {
    key: 'lightButtonPrimaryText',
    label: 'Botón Primario (Texto · Claro)',
    hint: 'Color del texto dentro de los botones principales en modo claro.',
    fallback: '#FFFFFF',
  },
  {
    key: 'darkButtonPrimaryBg',
    label: 'Botón Primario (Fondo · Oscuro)',
    hint: 'Sobrescribe el color de fondo de los botones principales en modo oscuro.',
    fallback: '#2563EB',
  },
  {
    key: 'darkButtonPrimaryText',
    label: 'Botón Primario (Texto · Oscuro)',
    hint: 'Color del texto dentro de los botones principales en modo oscuro.',
    fallback: '#FFFFFF',
  },
  {
    key: 'lightButtonSecondaryBg',
    label: 'Botón Clínico Teal (Fondo · Claro)',
    hint: 'Botones de consulta/registro (+ Nueva Consulta, Atender, Guardar) en modo claro.',
    fallback: '#0D9488',
  },
  {
    key: 'lightButtonSecondaryText',
    label: 'Botón Clínico Teal (Texto · Claro)',
    hint: 'Texto de los botones clínicos en modo claro.',
    fallback: '#FFFFFF',
  },
  {
    key: 'darkButtonSecondaryBg',
    label: 'Botón Clínico Teal (Fondo · Oscuro)',
    hint: 'Botones de consulta/registro en modo oscuro.',
    fallback: '#0D9488',
  },
  {
    key: 'darkButtonSecondaryText',
    label: 'Botón Clínico Teal (Texto · Oscuro)',
    hint: 'Texto de los botones clínicos en modo oscuro.',
    fallback: '#FFFFFF',
  },
]

const IFACE_CAMPOS_HEADER: InterfaceFieldDescriptor[] = [
  {
    key: 'lightHeaderBg',
    label: 'Barra Superior (Fondo · Claro)',
    hint: 'Color del encabezado superior donde aparece el logo NEXO en modo claro.',
    fallback: DEFAULT_PLATFORM_THEME.lightHeaderBg,
  },
  {
    key: 'lightHeaderText',
    label: 'Barra Superior (Texto · Claro)',
    hint: 'Color de textos y enlaces dentro del encabezado en modo claro.',
    fallback: DEFAULT_PLATFORM_THEME.lightHeaderText,
  },
  {
    key: 'darkHeaderBg',
    label: 'Barra Superior (Fondo · Oscuro)',
    hint: 'Color del encabezado superior en modo oscuro.',
    fallback: DEFAULT_PLATFORM_THEME.darkHeaderBg,
  },
  {
    key: 'darkHeaderText',
    label: 'Barra Superior (Texto · Oscuro)',
    hint: 'Color de textos y enlaces del encabezado en modo oscuro.',
    fallback: DEFAULT_PLATFORM_THEME.darkHeaderText,
  },
]

const IFACE_CAMPOS_CLARO: InterfaceFieldDescriptor[] = [
  {
    key: 'lightCanvas',
    label: 'Fondo General de Página (Claro)',
    hint: 'Lienzo de fondo principal de esta interfaz en modo claro.',
    fallback: DEFAULT_PLATFORM_THEME.lightCanvas,
  },
  {
    key: 'lightSurface',
    label: 'Superficie General Blanca (Claro)',
    hint: 'Paneles, modales y menús en modo claro.',
    fallback: DEFAULT_PLATFORM_THEME.lightSurface,
  },
  {
    key: 'lightCardBg',
    label: 'Tarjetas de Pacientes y Bloques (Fondo · Claro)',
    hint: 'Color específico de las tarjetas y cajas clínicas en modo claro.',
    fallback: DEFAULT_PLATFORM_THEME.lightSurface,
  },
  {
    key: 'lightCardBorder',
    label: 'Tarjetas de Pacientes (Borde · Claro)',
    hint: 'Contorno de tarjetas y contenedores en modo claro.',
    fallback: DEFAULT_PLATFORM_THEME.lightBorder,
  },
  {
    key: 'lightSurfaceAlt',
    label: 'Superficie Secundaria / Fondos Suaves (Claro)',
    hint: 'Pestañas inactivas, sub-bloques y encabezados suaves.',
    fallback: DEFAULT_PLATFORM_THEME.lightSurfaceAlt,
  },
  {
    key: 'lightInputBg',
    label: 'Campos de Texto y Selectores (Fondo · Claro)',
    hint: 'Inputs, selectores y áreas de notas clínicas en modo claro.',
    fallback: '#FFFFFF',
  },
  {
    key: 'lightInputBorder',
    label: 'Campos de Texto y Selectores (Borde · Claro)',
    hint: 'Borde de inputs, selectores y buscadores en modo claro.',
    fallback: '#CBD5E1',
  },
  {
    key: 'lightBorder',
    label: 'Bordes y Divisores Generales (Claro)',
    hint: 'Líneas separadoras dentro de listas y tablas.',
    fallback: DEFAULT_PLATFORM_THEME.lightBorder,
  },
  {
    key: 'lightText',
    label: 'Texto Principal (Claro)',
    hint: 'Títulos, nombres de pacientes y textos principales.',
    fallback: DEFAULT_PLATFORM_THEME.lightText,
  },
  {
    key: 'lightTextMuted',
    label: 'Texto Secundario / Metadatos (Claro)',
    hint: 'Subtítulos, fechas, números de expediente y etiquetas auxiliares.',
    fallback: DEFAULT_PLATFORM_THEME.lightTextMuted,
  },
]

const IFACE_CAMPOS_OSCURO: InterfaceFieldDescriptor[] = [
  {
    key: 'darkCanvas',
    label: 'Fondo General de Página (Oscuro)',
    hint: 'Lienzo nocturno principal de esta interfaz en modo oscuro.',
    fallback: DEFAULT_PLATFORM_THEME.darkCanvas,
  },
  {
    key: 'darkSurface',
    label: 'Superficie General Oscura',
    hint: 'Paneles, modales y menús en modo oscuro.',
    fallback: DEFAULT_PLATFORM_THEME.darkSurface,
  },
  {
    key: 'darkCardBg',
    label: 'Tarjetas de Pacientes y Bloques (Fondo · Oscuro)',
    hint: 'Color específico de las tarjetas y cajas clínicas en modo oscuro.',
    fallback: DEFAULT_PLATFORM_THEME.darkSurface,
  },
  {
    key: 'darkCardBorder',
    label: 'Tarjetas de Pacientes (Borde · Oscuro)',
    hint: 'Contorno de tarjetas y contenedores en modo oscuro.',
    fallback: DEFAULT_PLATFORM_THEME.darkBorder,
  },
  {
    key: 'darkSurfaceAlt',
    label: 'Superficie Secundaria (Oscuro)',
    hint: 'Pestañas inactivas, filas alternas y estados hover oscuros.',
    fallback: DEFAULT_PLATFORM_THEME.darkSurfaceAlt,
  },
  {
    key: 'darkInputBg',
    label: 'Campos de Texto y Selectores (Fondo · Oscuro)',
    hint: 'Inputs, selectores y áreas de notas clínicas en modo oscuro.',
    fallback: '#0F172A',
  },
  {
    key: 'darkInputBorder',
    label: 'Campos de Texto y Selectores (Borde · Oscuro)',
    hint: 'Borde de inputs, selectores y buscadores en modo oscuro.',
    fallback: '#475569',
  },
  {
    key: 'darkBorder',
    label: 'Bordes y Divisores Generales (Oscuro)',
    hint: 'Líneas separadoras dentro de listas y tablas oscuras.',
    fallback: DEFAULT_PLATFORM_THEME.darkBorder,
  },
  {
    key: 'darkText',
    label: 'Texto Principal (Oscuro)',
    hint: 'Títulos, nombres de pacientes y textos principales en modo oscuro.',
    fallback: DEFAULT_PLATFORM_THEME.darkText,
  },
  {
    key: 'darkTextMuted',
    label: 'Texto Secundario / Metadatos (Oscuro)',
    hint: 'Subtítulos, fechas y etiquetas auxiliares en modo oscuro.',
    fallback: DEFAULT_PLATFORM_THEME.darkTextMuted,
  },
]

const HEX_PARCIAL_RE = /^#[0-9a-fA-F]{0,6}$/
const HEX_COMPLETO_RE = /^#[0-9a-fA-F]{6}$/

function ColorTokenInput({
  label,
  hint,
  value,
  defaultValue,
  isCustom = false,
  badgeCustomLabel,
  onChange,
  onResetCustom,
}: {
  label: string
  hint: string
  value: string
  defaultValue: string
  isCustom?: boolean
  badgeCustomLabel?: string
  onChange: (nextHex: string) => void
  onResetCustom?: () => void
}) {
  const [editingText, setEditingText] = useState<string | null>(null)
  const displayedText = editingText ?? value

  const esDistinto = isCustom || value.toUpperCase() !== defaultValue.toUpperCase()

  return (
    <div
      className={`p-3 rounded-xl border flex flex-col gap-2 ${
        isCustom
          ? 'border-blue-300 dark:border-blue-700 bg-blue-50/40 dark:bg-blue-950/20'
          : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight">{label}</p>
            {isCustom && badgeCustomLabel && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200">
                {badgeCustomLabel}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
            {hint}
          </p>
        </div>
        {esDistinto && (
          <button
            type="button"
            onClick={() => {
              setEditingText(null)
              if (onResetCustom) {
                onResetCustom()
              } else {
                onChange(defaultValue)
              }
            }}
            title={onResetCustom ? 'Quitar color independiente' : `Restaurar a ${defaultValue}`}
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
          title="Color base"
        >
          Base: {defaultValue}
        </span>
      </div>
    </div>
  )
}

function PsychiatristHighlightEditor({
  highlight,
  onChange,
  onReset,
}: {
  highlight: PsychiatristHighlightTheme
  onChange: (next: PsychiatristHighlightTheme) => void
  onReset: () => void
}) {
  const def = DEFAULT_PSYCHIATRIST_HIGHLIGHT

  return (
    <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/15 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-xs font-bold text-slate-900 dark:text-white">
            Resaltado del Médico en Psiquiatría (debajo del logo NEXO)
          </h4>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
            Personaliza el fondo, texto y borde del resaltado donde aparece el nombre (ej. Dra. María Pérez · Psiquiatra) tanto en modo claro como en modo oscuro.
          </p>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shrink-0"
        >
          <Undo2 className="w-3 h-3" />
          Restaurar resaltado
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={highlight.enabled}
            onChange={(e) => onChange({ ...highlight, enabled: e.target.checked })}
            className="w-4 h-4 accent-amber-600 rounded cursor-pointer"
          />
          <span className="text-xs font-bold text-slate-900 dark:text-white">
            Usar colores personalizados en el resaltado de Psiquiatría
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <span
            style={{
              backgroundColor: highlight.enabled ? highlight.lightBg : def.lightBg,
              color: highlight.enabled ? highlight.lightText : def.lightText,
              borderColor: highlight.enabled ? highlight.lightBorder : def.lightBorder,
            }}
            className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold border"
          >
            Claro: Dra. María Pérez · Psiquiatra
          </span>
          <span
            style={{
              backgroundColor: highlight.enabled ? highlight.darkBg : def.darkBg,
              color: highlight.enabled ? highlight.darkText : def.darkText,
              borderColor: highlight.enabled ? highlight.darkBorder : def.darkBorder,
            }}
            className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold border"
          >
            Oscuro: Dra. María Pérez · Psiquiatra
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <ColorTokenInput
          label="Fondo Resaltado (Claro)"
          hint="Color de fondo detrás del nombre en modo claro."
          value={highlight.lightBg}
          defaultValue={def.lightBg}
          onChange={(v) => onChange({ ...highlight, enabled: true, lightBg: v })}
        />
        <ColorTokenInput
          label="Texto Resaltado (Claro)"
          hint="Color del nombre y especialidad en modo claro."
          value={highlight.lightText}
          defaultValue={def.lightText}
          onChange={(v) => onChange({ ...highlight, enabled: true, lightText: v })}
        />
        <ColorTokenInput
          label="Borde Resaltado (Claro)"
          hint="Contorno del resaltado en modo claro."
          value={highlight.lightBorder}
          defaultValue={def.lightBorder}
          onChange={(v) => onChange({ ...highlight, enabled: true, lightBorder: v })}
        />
        <ColorTokenInput
          label="Fondo Resaltado (Oscuro)"
          hint="Color de fondo detrás del nombre en modo oscuro."
          value={highlight.darkBg}
          defaultValue={def.darkBg}
          onChange={(v) => onChange({ ...highlight, enabled: true, darkBg: v })}
        />
        <ColorTokenInput
          label="Texto Resaltado (Oscuro)"
          hint="Color del nombre y especialidad en modo oscuro."
          value={highlight.darkText}
          defaultValue={def.darkText}
          onChange={(v) => onChange({ ...highlight, enabled: true, darkText: v })}
        />
        <ColorTokenInput
          label="Borde Resaltado (Oscuro)"
          hint="Contorno del resaltado en modo oscuro."
          value={highlight.darkBorder}
          defaultValue={def.darkBorder}
          onChange={(v) => onChange({ ...highlight, enabled: true, darkBorder: v })}
        />
      </div>
    </div>
  )
}

function getPreviewColors(
  mode: 'light' | 'dark',
  theme: PlatformThemeConfig,
  tokens?: Partial<Record<InterfaceOverrideTokenKey, string>>
) {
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

  const cardBg = isDark
    ? tokens?.darkCardBg ?? surface
    : tokens?.lightCardBg ?? surface
  const cardBorder = isDark
    ? tokens?.darkCardBorder ?? border
    : tokens?.lightCardBorder ?? border
  const inputBg = isDark
    ? tokens?.darkInputBg ?? surface
    : tokens?.lightInputBg ?? '#FFFFFF'
  const inputBorder = isDark
    ? tokens?.darkInputBorder ?? border
    : tokens?.lightInputBorder ?? border

  const btnPrimaryBg = isDark
    ? tokens?.darkButtonPrimaryBg ?? theme.primaryAccent
    : tokens?.lightButtonPrimaryBg ?? theme.primaryAccent
  const btnPrimaryText = isDark
    ? tokens?.darkButtonPrimaryText ?? (isHexLight(btnPrimaryBg) ? '#0F172A' : '#FFFFFF')
    : tokens?.lightButtonPrimaryText ?? (isHexLight(btnPrimaryBg) ? '#0F172A' : '#FFFFFF')

  const btnSecondaryBg = isDark
    ? tokens?.darkButtonSecondaryBg ?? theme.secondaryAccent
    : tokens?.lightButtonSecondaryBg ?? theme.secondaryAccent
  const btnSecondaryText = isDark
    ? tokens?.darkButtonSecondaryText ?? (isHexLight(btnSecondaryBg) ? '#0F172A' : '#FFFFFF')
    : tokens?.lightButtonSecondaryText ?? (isHexLight(btnSecondaryBg) ? '#0F172A' : '#FFFFFF')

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
    cardBg,
    cardBorder,
    inputBg,
    inputBorder,
    primaryTextColor: btnPrimaryText,
    primaryBtnBg: btnPrimaryBg,
    secondaryTextColor: btnSecondaryText,
    secondaryBtnBg: btnSecondaryBg,
    brandPrimaryTextColor,
    brandTitleColor,
  }
}

function PreviewPsiquiatriaCard({
  mode,
  theme,
  tokens,
}: {
  mode: 'light' | 'dark'
  theme: PlatformThemeConfig
  tokens?: Partial<Record<InterfaceOverrideTokenKey, string>>
}) {
  const c = getPreviewColors(mode, theme, tokens)
  const darkBrandHeader = !isHexLight(c.headerBg)
  const ph = theme.psychiatristHighlight ?? DEFAULT_PSYCHIATRIST_HIGHLIGHT
  const hlBg = ph.enabled
    ? c.isDark
      ? ph.darkBg
      : ph.lightBg
    : c.isDark
      ? DEFAULT_PSYCHIATRIST_HIGHLIGHT.darkBg
      : DEFAULT_PSYCHIATRIST_HIGHLIGHT.lightBg
  const hlText = ph.enabled
    ? c.isDark
      ? ph.darkText
      : ph.lightText
    : c.isDark
      ? DEFAULT_PSYCHIATRIST_HIGHLIGHT.darkText
      : DEFAULT_PSYCHIATRIST_HIGHLIGHT.lightText
  const hlBorder = ph.enabled
    ? c.isDark
      ? ph.darkBorder
      : ph.lightBorder
    : c.isDark
      ? DEFAULT_PSYCHIATRIST_HIGHLIGHT.darkBorder
      : DEFAULT_PSYCHIATRIST_HIGHLIGHT.lightBorder

  return (
    <div
      data-theme-preview="true"
      style={{ backgroundColor: c.canvas, borderColor: c.border, color: c.text }}
      className="rounded-xl border overflow-hidden shadow-sm"
    >
      {/* Header Psiquiatría */}
      <div
        style={{
          backgroundColor: c.headerBg,
          color: c.headerText,
          borderBottom: `1px solid ${c.border}`,
        }}
        className="px-3 py-2 flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <img
            src={darkBrandHeader ? '/Logo-dark.png' : '/Logo.png'}
            alt="NEXO"
            className="h-7 w-auto object-contain shrink-0"
          />
          <div className="min-w-0 flex flex-col">
            <img
              src={darkBrandHeader ? '/nexo-wordmark-dark.png' : '/nexo-wordmark.png'}
              alt="NEXO Medical Team Workflow"
              className="h-6 w-auto object-contain object-left"
            />
            <span
              style={{
                backgroundColor: hlBg,
                color: hlText,
                borderColor: hlBorder,
              }}
              className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold border mt-0.5 w-fit max-w-full truncate"
            >
              Dra. María Pérez · Psiquiatra
            </span>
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

      {/* Contenido Psiquiatría */}
      <div className="p-3 space-y-2.5">
        {/* 3 Clínicas */}
        <div
          style={{ backgroundColor: c.cardBg, border: `1px solid ${c.cardBorder}` }}
          className="grid grid-cols-3 gap-1.5 p-1.5 rounded-lg"
        >
          <span
            style={{ backgroundColor: c.secondaryBtnBg, color: c.secondaryTextColor }}
            className="text-[9px] font-bold px-2 py-1 rounded text-center truncate"
          >
            Clínica 1 (1)
          </span>
          <span
            style={{
              backgroundColor: c.surfaceAlt,
              color: c.textMuted,
              border: `1px solid ${c.border}`,
            }}
            className="text-[9px] font-semibold px-2 py-1 rounded text-center truncate"
          >
            Clínica 2 (0)
          </span>
          <span
            style={{
              backgroundColor: c.surfaceAlt,
              color: c.textMuted,
              border: `1px solid ${c.border}`,
            }}
            className="text-[9px] font-semibold px-2 py-1 rounded text-center truncate"
          >
            Clínica 3 (0)
          </span>
        </div>

        {/* Buscador */}
        <div
          style={{
            backgroundColor: c.inputBg,
            border: `1px solid ${c.inputBorder}`,
            color: c.textMuted,
          }}
          className="px-2.5 py-1 rounded-md text-[9px]"
        >
          Buscar paciente, expediente, diagnóstico...
        </div>

        {/* Tarjeta Seguimiento + Activa */}
        <div
          style={{ backgroundColor: c.cardBg, border: `1px solid ${c.cardBorder}` }}
          className="rounded-lg p-2.5 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold" style={{ color: c.text }}>
                María González · Exp: 0004
              </p>
              <p className="text-[10px]" style={{ color: c.textMuted }}>
                Control de seguimiento · Insomnio
              </p>
            </div>
            <span
              style={{
                backgroundColor: c.isDark
                  ? mixHex(theme.highlightAccent, c.surface, 0.72)
                  : mixHex(theme.highlightAccent, '#FFFFFF', 0.85),
                color: c.isDark
                  ? mixHex(theme.highlightAccent, '#FFFFFF', 0.42)
                  : mixHex(theme.highlightAccent, '#000000', 0.25),
              }}
              className="text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0"
            >
              En sala de espera
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              style={{ backgroundColor: c.secondaryBtnBg, color: c.secondaryTextColor }}
              className="text-[9px] font-bold px-2 py-1 rounded-md"
            >
              Atender consulta →
            </span>
            <span
              style={{ backgroundColor: c.primaryBtnBg, color: c.primaryTextColor }}
              className="text-[9px] font-bold px-2 py-1 rounded-md"
            >
              Abrir expediente →
            </span>
            <span
              style={{
                backgroundColor: c.isDark
                  ? mixHex(theme.dangerAccent, c.surface, 0.78)
                  : mixHex(theme.dangerAccent, '#FFFFFF', 0.9),
                color: c.isDark
                  ? mixHex(theme.dangerAccent, '#FFFFFF', 0.42)
                  : theme.dangerAccent,
              }}
              className="text-[9px] font-bold px-2 py-1 rounded-md ml-auto"
            >
              Alerta
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

function PreviewNefrologiaCard({
  mode,
  theme,
  tokens,
  titleLabel,
}: {
  mode: 'light' | 'dark'
  theme: PlatformThemeConfig
  tokens?: Partial<Record<InterfaceOverrideTokenKey, string>>
  titleLabel?: string
}) {
  const c = getPreviewColors(mode, theme, tokens)
  const darkBrandHeader = !isHexLight(c.headerBg)
  return (
    <div
      data-theme-preview="true"
      style={{ backgroundColor: c.canvas, borderColor: c.border, color: c.text }}
      className="rounded-xl border overflow-hidden shadow-sm"
    >
      {/* Header Clínico */}
      <div
        style={{
          backgroundColor: c.headerBg,
          color: c.headerText,
          borderBottom: `1px solid ${c.border}`,
        }}
        className="px-3 py-2 flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <img
            src={darkBrandHeader ? '/Logo-dark.png' : '/Logo.png'}
            alt="NEXO"
            className="h-7 w-auto object-contain shrink-0"
          />
          <div className="min-w-0 flex flex-col">
            <img
              src={darkBrandHeader ? '/nexo-wordmark-dark.png' : '/nexo-wordmark.png'}
              alt="NEXO Medical Team Workflow"
              className="h-6 w-auto object-contain object-left"
            />
            <p
              className="text-[9px] truncate mt-0.5 pl-0.5"
              style={{
                color: theme.overrideHeaderColors
                  ? mixHex(c.headerText, c.headerBg, 0.28)
                  : c.textMuted,
              }}
            >
              {titleLabel ?? 'Consulta de Nefrología · Dra. Pérez'}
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

      {/* Contenido Clínico */}
      <div className="p-3 space-y-2.5">
        <div className="flex flex-wrap items-center gap-1">
          <span
            style={{ backgroundColor: c.secondaryBtnBg, color: c.secondaryTextColor }}
            className="text-[10px] font-bold px-2 py-0.5 rounded-md"
          >
            Área Principal
          </span>
          <span
            style={{
              backgroundColor: c.surfaceAlt,
              color: c.textMuted,
              border: `1px solid ${c.border}`,
            }}
            className="text-[10px] font-semibold px-2 py-0.5 rounded-md"
          >
            Interconsultas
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

        {/* Buscador */}
        <div
          style={{
            backgroundColor: c.inputBg,
            border: `1px solid ${c.inputBorder}`,
            color: c.textMuted,
          }}
          className="px-2.5 py-1 rounded-md text-[9px]"
        >
          Buscar paciente, cama o diagnóstico...
        </div>

        {/* Tarjeta paciente */}
        <div
          style={{ backgroundColor: c.cardBg, border: `1px solid ${c.cardBorder}` }}
          className="rounded-lg p-2.5 space-y-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold" style={{ color: c.text }}>
                María Rodríguez · Exp. 4021
              </p>
              <p className="text-[10px]" style={{ color: c.textMuted }}>
                Diagnóstico activo · Evolución del día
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
            Alergias / Alerta clínica crítica
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              style={{ backgroundColor: c.primaryBtnBg, color: c.primaryTextColor }}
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
  tokens,
}: {
  mode: 'light' | 'dark'
  theme: PlatformThemeConfig
  tokens?: Partial<Record<InterfaceOverrideTokenKey, string>>
}) {
  const c = getPreviewColors(mode, theme, tokens)
  const darkBrandHeader = !isHexLight(c.headerBg)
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
        <div className="flex items-center gap-1.5 shrink-0">
          <img
            src={darkBrandHeader ? '/Logo-dark.png' : '/Logo.png'}
            alt="NEXO"
            className="h-6 w-auto object-contain shrink-0"
          />
          <img
            src={darkBrandHeader ? '/nexo-wordmark-dark.png' : '/nexo-wordmark.png'}
            alt="NEXO Medical Team Workflow"
            className="h-6 w-auto object-contain shrink-0"
          />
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
        style={{ backgroundColor: c.cardBg }}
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

        <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
          <span
            style={{ backgroundColor: c.primaryBtnBg, color: c.primaryTextColor }}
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
  tokens,
}: {
  mode: 'light' | 'dark'
  theme: PlatformThemeConfig
  tokens?: Partial<Record<InterfaceOverrideTokenKey, string>>
}) {
  const c = getPreviewColors(mode, theme, tokens)
  const darkBrandCard = !isHexLight(c.cardBg)
  return (
    <div
      data-theme-preview="true"
      style={{ backgroundColor: c.canvas, borderColor: c.border, color: c.text }}
      className="rounded-xl border overflow-hidden shadow-sm p-3 space-y-2.5"
    >
      <div className="flex items-center justify-between">
        <span
          style={{
            backgroundColor: c.cardBg,
            border: `1px solid ${c.cardBorder}`,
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

      <div
        style={{ backgroundColor: c.cardBg, border: `1px solid ${c.cardBorder}` }}
        className="rounded-xl p-3 space-y-2 max-w-[260px] mx-auto shadow-xs"
      >
        <div className="flex items-center justify-center gap-2 py-0.5">
          <img
            src={darkBrandCard ? '/Logo-dark.png' : '/Logo.png'}
            alt="NEXO"
            className="h-8 w-auto object-contain shrink-0"
          />
          <img
            src={darkBrandCard ? '/nexo-wordmark-dark.png' : '/nexo-wordmark.png'}
            alt="NEXO Medical Team Workflow"
            className="h-8 w-auto object-contain shrink-0"
          />
        </div>

        <div className="space-y-1.5">
          <div
            style={{
              backgroundColor: c.inputBg,
              border: `1px solid ${c.inputBorder}`,
              color: c.textMuted,
            }}
            className="px-2 py-1 rounded-md text-[9px]"
          >
            doctora@hospital.com
          </div>
          <div
            style={{
              backgroundColor: c.inputBg,
              border: `1px solid ${c.inputBorder}`,
              color: c.textMuted,
            }}
            className="px-2 py-1 rounded-md text-[9px]"
          >
            ••••••••••••
          </div>
          <div
            style={{ backgroundColor: c.primaryBtnBg, color: c.primaryTextColor }}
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
  modeloInterfaces = [],
}: {
  initialTheme: PlatformThemeConfig
  modeloInterfaces?: ModeloThemeTarget[]
}) {
  const router = useRouter()
  const [abierto, setAbierto] = useState(false)
  const [savedTheme, setSavedTheme] = useState<PlatformThemeConfig>(initialTheme)
  const [draft, setDraft] = useState<PlatformThemeConfig>(initialTheme)
  const [scope, setScope] = useState<StudioScope>('GLOBAL')
  const [tab, setTab] = useState<GlobalTab>('marca')
  const [ifaceTab, setIfaceTab] = useState<InterfaceTab>('botones')
  const [categoriaFiltro, setCategoriaFiltro] = useState<CategoryFilter>('Todas')
  const [busquedaPaleta, setBusquedaPaleta] = useState('')
  const [pantallaPreview, setPantallaPreview] = useState<PreviewScreen>('auto')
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

  useEffect(() => {
    const abrirSiHash = () => {
      if (window.location.hash === '#tema-plataforma') {
        setAbierto(true)
      }
    }
    abrirSiHash()
    window.addEventListener('hashchange', abrirSiHash)
    return () => window.removeEventListener('hashchange', abrirSiHash)
  }, [])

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

  const modeloMap = useMemo(() => {
    const map = new Map<string, ModeloThemeTarget>()
    for (const item of modeloInterfaces) {
      map.set(item.slug, item)
    }
    return map
  }, [modeloInterfaces])

  const interfacesConOverride = useMemo(
    () =>
      PLATFORM_INTERFACE_KEYS.filter((k) => {
        const ov = draft.interfaceOverrides?.[k]
        return Boolean(ov?.enabled && Object.keys(ov.tokens ?? {}).length > 0)
      }),
    [draft.interfaceOverrides]
  )

  const modelosConOverride = useMemo(
    () =>
      Object.entries(draft.modeloOverrides ?? {})
        .filter(([, ov]) => Boolean(ov?.enabled && Object.keys(ov.tokens ?? {}).length > 0))
        .map(([slug]) => slug),
    [draft.modeloOverrides]
  )

  const obtenerMetaScope = (s: StudioScope): { label: string; shortLabel: string; description: string } => {
    if (s === 'GLOBAL') {
      return {
        label: 'Toda la App',
        shortLabel: 'Global',
        description: 'Configuración base aplicada a toda la plataforma.',
      }
    }
    if (esScopeModelo(s)) {
      const slug = obtenerSlugModelo(s)
      const info = modeloMap.get(slug)
      if (info) {
        return {
          label: `Modelo · ${info.shortLabel}`,
          shortLabel: info.shortLabel,
          description: info.description,
        }
      }
      return {
        label: `Modelo · ${slug}`,
        shortLabel: slug,
        description: 'Interfaz del Modelo de Presentación.',
      }
    }
    return PLATFORM_INTERFACE_META[s]
  }

  const scopeMeta = obtenerMetaScope(scope)

  const actualizarCampoGlobal = (key: keyof PlatformThemeConfig, value: string | boolean) => {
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

  const actualizarResaltadoPsiquiatria = (next: PsychiatristHighlightTheme) => {
    setMensaje(null)
    setDraft((prev) => ({
      ...prev,
      psychiatristHighlight: next,
    }))
  }

  const actualizarToggleInterfaz = (targetScope: Exclude<StudioScope, 'GLOBAL'>, enabled: boolean) => {
    setMensaje(null)
    setDraft((prev) => {
      if (esScopeModelo(targetScope)) {
        const slug = obtenerSlugModelo(targetScope)
        const prevMap = { ...(prev.modeloOverrides ?? {}) }
        const current: InterfaceThemeOverride = prevMap[slug] ?? { enabled: false, tokens: {} }
        prevMap[slug] = { ...current, enabled }
        return { ...prev, modeloOverrides: prevMap }
      }
      const prevMap = { ...(prev.interfaceOverrides ?? {}) }
      const current: InterfaceThemeOverride = prevMap[targetScope] ?? { enabled: false, tokens: {} }
      prevMap[targetScope] = { ...current, enabled }
      return { ...prev, interfaceOverrides: prevMap }
    })
  }

  const actualizarTokenInterfaz = (
    targetScope: Exclude<StudioScope, 'GLOBAL'>,
    tokenKey: InterfaceOverrideTokenKey,
    hex: string
  ) => {
    setMensaje(null)
    setDraft((prev) => {
      if (esScopeModelo(targetScope)) {
        const slug = obtenerSlugModelo(targetScope)
        const prevMap = { ...(prev.modeloOverrides ?? {}) }
        const current: InterfaceThemeOverride = prevMap[slug] ?? { enabled: true, tokens: {} }
        prevMap[slug] = {
          enabled: true,
          tokens: { ...current.tokens, [tokenKey]: hex },
        }
        return { ...prev, modeloOverrides: prevMap }
      }
      const prevMap = { ...(prev.interfaceOverrides ?? {}) }
      const current: InterfaceThemeOverride = prevMap[targetScope] ?? { enabled: true, tokens: {} }
      prevMap[targetScope] = {
        enabled: true,
        tokens: { ...current.tokens, [tokenKey]: hex },
      }
      return { ...prev, interfaceOverrides: prevMap }
    })
  }

  const quitarTokenInterfaz = (
    targetScope: Exclude<StudioScope, 'GLOBAL'>,
    tokenKey: InterfaceOverrideTokenKey
  ) => {
    setMensaje(null)
    setDraft((prev) => {
      if (esScopeModelo(targetScope)) {
        const slug = obtenerSlugModelo(targetScope)
        const prevMap = { ...(prev.modeloOverrides ?? {}) }
        const current = prevMap[slug]
        if (!current) return prev
        const nextTokens = { ...current.tokens }
        delete nextTokens[tokenKey]
        if (Object.keys(nextTokens).length === 0) {
          delete prevMap[slug]
        } else {
          prevMap[slug] = { ...current, tokens: nextTokens }
        }
        return { ...prev, modeloOverrides: prevMap }
      }
      const prevMap = { ...(prev.interfaceOverrides ?? {}) }
      const current = prevMap[targetScope]
      if (!current) return prev
      const nextTokens = { ...current.tokens }
      delete nextTokens[tokenKey]
      if (Object.keys(nextTokens).length === 0) {
        delete prevMap[targetScope]
      } else {
        prevMap[targetScope] = { ...current, tokens: nextTokens }
      }
      return { ...prev, interfaceOverrides: prevMap }
    })
  }

  const limpiarInterfazCompleta = (targetScope: Exclude<StudioScope, 'GLOBAL'>) => {
    setMensaje(null)
    setDraft((prev) => {
      if (esScopeModelo(targetScope)) {
        const slug = obtenerSlugModelo(targetScope)
        const prevMap = { ...(prev.modeloOverrides ?? {}) }
        delete prevMap[slug]
        return { ...prev, modeloOverrides: prevMap }
      }
      const prevMap = { ...(prev.interfaceOverrides ?? {}) }
      delete prevMap[targetScope]
      return { ...prev, interfaceOverrides: prevMap }
    })
  }

  const aplicarPreset = (presetId: string) => {
    const preset = PLATFORM_THEME_PRESETS.find((p) => p.id === presetId)
    if (!preset) return
    setMensaje(null)

    if (scope === 'GLOBAL') {
      setDraft((prev) => ({
        ...prev,
        ...preset.config,
        enabled: presetId !== 'nexo-original',
        presetId: preset.id,
        presetName: preset.name,
      }))
      return
    }

    const c = preset.config
    const presetOverride: InterfaceThemeOverride = {
      enabled: true,
      tokens: {
        brandPrimary: c.brandPrimary,
        brandSecondary: c.brandSecondary,
        primaryAccent: c.primaryAccent,
        secondaryAccent: c.secondaryAccent,
        tertiaryAccent: c.tertiaryAccent,
        highlightAccent: c.highlightAccent,
        successAccent: c.successAccent,
        dangerAccent: c.dangerAccent,
        lightCanvas: c.lightCanvas,
        lightSurface: c.lightSurface,
        lightSurfaceAlt: c.lightSurfaceAlt,
        lightBorder: c.lightBorder,
        lightText: c.lightText,
        lightTextMuted: c.lightTextMuted,
        darkCanvas: c.darkCanvas,
        darkSurface: c.darkSurface,
        darkSurfaceAlt: c.darkSurfaceAlt,
        darkBorder: c.darkBorder,
        darkText: c.darkText,
        darkTextMuted: c.darkTextMuted,
        ...(c.overrideHeaderColors
          ? {
              lightHeaderBg: c.lightHeaderBg,
              lightHeaderText: c.lightHeaderText,
              darkHeaderBg: c.darkHeaderBg,
              darkHeaderText: c.darkHeaderText,
            }
          : {}),
      },
    }

    setDraft((prev) => {
      if (esScopeModelo(scope)) {
        const slug = obtenerSlugModelo(scope)
        const prevMap = { ...(prev.modeloOverrides ?? {}) }
        prevMap[slug] = presetOverride
        return { ...prev, modeloOverrides: prevMap }
      }
      const prevMap = { ...(prev.interfaceOverrides ?? {}) }
      prevMap[scope] = presetOverride
      return { ...prev, interfaceOverrides: prevMap }
    })
  }

  const handleGuardar = () => {
    setMensaje(null)
    startTransition(async () => {
      const res = await guardarTemaPlataformaAction(JSON.stringify(draft))
      if (!res.ok || !res.theme) {
        setMensaje({ tipo: 'error', texto: res.error ?? 'No se pudo guardar la configuración.' })
        return
      }
      setSavedTheme(res.theme)
      setDraft(res.theme)
      const countIfaces = Object.values(res.theme.interfaceOverrides ?? {}).filter(
        (ov) => ov?.enabled && Object.keys(ov.tokens ?? {}).length > 0
      ).length
      const countModelos = Object.values(res.theme.modeloOverrides ?? {}).filter(
        (ov) => ov?.enabled && Object.keys(ov.tokens ?? {}).length > 0
      ).length
      setMensaje({
        tipo: 'ok',
        texto: `Colores guardados correctamente (${res.theme.enabled ? `Global: ${res.theme.presetName}` : 'Global: Original NEXO'}${
          countIfaces > 0 ? ` · ${countIfaces} interfaz/es independiente(s)` : ''
        }${
          countModelos > 0 ? ` · ${countModelos} interfaz/es de Modelo` : ''
        }${res.theme.psychiatristHighlight?.enabled ? ' · Resaltado Psiquiatría activo' : ''}).`,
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

  const camposGlobalesActivos =
    tab === 'marca'
      ? CAMPOS_MARCA_Y_BOTONES
      : tab === 'claro'
        ? CAMPOS_MODO_CLARO
        : CAMPOS_MODO_OSCURO

  const currentOverride: InterfaceThemeOverride | undefined =
    scope === 'GLOBAL'
      ? undefined
      : esScopeModelo(scope)
        ? draft.modeloOverrides?.[obtenerSlugModelo(scope)]
        : draft.interfaceOverrides?.[scope]

  const camposInterfazActivos =
    ifaceTab === 'botones'
      ? IFACE_CAMPOS_BOTONES
      : ifaceTab === 'encabezado'
        ? IFACE_CAMPOS_HEADER
        : ifaceTab === 'claro'
          ? IFACE_CAMPOS_CLARO
          : IFACE_CAMPOS_OSCURO

  const resolvedPreviewTheme = useMemo(
    () => resolverTemaEfectivoInterfaz(draft, scope),
    [draft, scope]
  )

  const resolvedPreviewTokens =
    scope !== 'GLOBAL' && currentOverride?.enabled ? currentOverride.tokens : undefined

  const scopeBaseSelector = esScopeModelo(scope)
    ? modeloMap.get(obtenerSlugModelo(scope))?.interfaceSelector
    : scope

  const effectivePreviewMode: Exclude<PreviewScreen, 'auto'> =
    pantallaPreview !== 'auto'
      ? pantallaPreview
      : scopeBaseSelector === 'PSIQUIATRIA'
        ? 'psiquiatria'
        : scopeBaseSelector === 'PUBLIC_LANDING'
          ? 'landing'
          : scopeBaseSelector === 'AUTH_LOGIN'
            ? 'login'
            : 'nefrologia'

  const psychiatristHighlightState =
    draft.psychiatristHighlight ?? { ...DEFAULT_PSYCHIATRIST_HIGHLIGHT }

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
                Estudio de Colores Global y por Interfaz Independiente
              </h2>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md border ${
                  savedTheme.enabled
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800'
                    : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:border-slate-600'
                }`}
              >
                {savedTheme.enabled ? `Global: ${savedTheme.presetName}` : 'Global: Original NEXO'}
              </span>
              {interfacesConOverride.length > 0 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800">
                  {interfacesConOverride.length} interfaz{interfacesConOverride.length === 1 ? '' : 'ces'} personalizada{interfacesConOverride.length === 1 ? '' : 's'}
                </span>
              )}
              {modelosConOverride.length > 0 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 dark:bg-teal-900/30 dark:text-teal-300 dark:border-teal-800">
                  {modelosConOverride.length} de Modelo personalizada{modelosConOverride.length === 1 ? '' : 's'}
                </span>
              )}
              {hayCambiosSinGuardar && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800">
                  Previsualizando sin guardar
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Personaliza toda la app o ajusta componentes individuales de cualquier interfaz independiente (tarjetas, botones, encabezados, inputs, fondos, textos y el resaltado del médico en Psiquiatría).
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
            <ChevronDown
              className={`w-4 h-4 transition-transform ${abierto ? 'rotate-0' : '-rotate-90'}`}
            />
            {abierto ? 'Contraer' : 'Expandir'}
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

          {/* Barra superior de guardado y estado global */}
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
            <div className="flex flex-wrap items-center gap-5">
              <label className="inline-flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.enabled}
                  onChange={(e) => actualizarCampoGlobal('enabled', e.target.checked)}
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
                Restaurar Todo Original
              </button>

              <button
                type="button"
                disabled={isPending}
                onClick={handleGuardar}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {isPending ? 'Guardando...' : 'Guardar y Aplicar Cambios'}
              </button>
            </div>
          </div>

          {/* SELECTOR DE INTERFAZ INDEPENDIENTE O GLOBAL */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                    ¿Qué interfaz quieres personalizar?
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Elige Global para toda la aplicación o selecciona una interfaz específica para cambiar el color de cualquiera de sus componentes de forma independiente.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setScope('GLOBAL')
                  setPantallaPreview('auto')
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  scope === 'GLOBAL'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                Global (Toda la app)
              </button>

              {PLATFORM_INTERFACE_KEYS.map((ifaceKey) => {
                const meta = PLATFORM_INTERFACE_META[ifaceKey]
                const ov = draft.interfaceOverrides?.[ifaceKey]
                const tieneCustom = Boolean(ov?.enabled && Object.keys(ov.tokens ?? {}).length > 0)
                const activo = scope === ifaceKey
                return (
                  <button
                    key={ifaceKey}
                    type="button"
                    onClick={() => {
                      setScope(ifaceKey)
                      setPantallaPreview('auto')
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      activo
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                        : tieneCustom
                          ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700 text-indigo-900 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/50'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span>{meta.shortLabel}</span>
                    {tieneCustom && (
                      <span
                        className={`w-2 h-2 rounded-full ${
                          activo ? 'bg-amber-300' : 'bg-indigo-600 dark:bg-indigo-400'
                        }`}
                        title="Tiene colores independientes"
                      />
                    )}
                  </button>
                )
              })}
            </div>

            {/* Acápite dedicado: Modelo de Presentación (todas sus interfaces) */}
            {modeloInterfaces.length > 0 && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                    <div>
                      <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                        Modelo de Presentación ({modeloInterfaces.length} interfaces)
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Personaliza colores exclusivos para cada interfaz del Modelo (Neurología, Medicina Estética y las demás), sin afectar las residencias reales.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {modeloInterfaces.map((item) => {
                    const modeloScope: `MODELO:${string}` = `MODELO:${item.slug}`
                    const ov = draft.modeloOverrides?.[item.slug]
                    const tieneCustom = Boolean(ov?.enabled && Object.keys(ov.tokens ?? {}).length > 0)
                    const activo = scope === modeloScope
                    return (
                      <button
                        key={item.slug}
                        type="button"
                        title={item.description}
                        onClick={() => {
                          setScope(modeloScope)
                          setPantallaPreview('auto')
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                          activo
                            ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                            : tieneCustom
                              ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200 hover:bg-teal-100 dark:hover:bg-teal-900/50'
                              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        <span>{item.shortLabel}</span>
                        {tieneCustom && (
                          <span
                            className={`w-2 h-2 rounded-full ${
                              activo ? 'bg-amber-300' : 'bg-teal-600 dark:bg-teal-400'
                            }`}
                            title="Tiene tema independiente en Modelo"
                          />
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {scope !== 'GLOBAL' && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Interfaz seleccionada: {scopeMeta.label}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {scopeMeta.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(currentOverride?.enabled)}
                      onChange={(e) => actualizarToggleInterfaz(scope, e.target.checked)}
                      className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
                    />
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      Activar colores independientes en {scopeMeta.shortLabel}
                    </span>
                  </label>

                  {currentOverride && Object.keys(currentOverride.tokens).length > 0 && (
                    <button
                      type="button"
                      onClick={() => limpiarInterfazCompleta(scope)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30 text-[11px] font-bold text-red-700 dark:text-red-300 hover:bg-red-100 cursor-pointer"
                    >
                      <Eraser className="w-3 h-3" />
                      Limpiar esta interfaz
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 54 Presets de 1 clic con buscador y categorías (aplica a Global o a la Interfaz elegida) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  Paletas Listas ({PLATFORM_THEME_PRESETS.length} combinaciones · 1 clic para aplicar a{' '}
                  {scope === 'GLOBAL' ? 'Toda la App' : scopeMeta.label})
                </h3>
              </div>
              {savedTheme.updatedAt && savedTheme.updatedBy && (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Último guardado por {savedTheme.updatedBy}
                </span>
              )}
            </div>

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

            {paletasFiltradas.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 text-center text-xs text-slate-500 dark:text-slate-400">
                No se encontraron combinaciones para &ldquo;{busquedaPaleta}&rdquo;.
              </div>
            ) : (
              <div className="max-h-[300px] overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {paletasFiltradas.map((preset) => {
                  const seleccionado =
                    scope === 'GLOBAL' &&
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

          {/* Editor por pestañas + Vista previa en vivo */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Controles detallados */}
            <div className="xl:col-span-6 space-y-4">
              {scope === 'GLOBAL' ? (
                <>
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
                    {camposGlobalesActivos.map((campo) => (
                      <ColorTokenInput
                        key={campo.key}
                        label={campo.label}
                        hint={campo.hint}
                        value={String(draft[campo.key] ?? DEFAULT_PLATFORM_THEME[campo.key])}
                        defaultValue={String(DEFAULT_PLATFORM_THEME[campo.key])}
                        onChange={(nextHex) => actualizarCampoGlobal(campo.key, nextHex)}
                      />
                    ))}
                  </div>

                  {tab === 'marca' && (
                    <PsychiatristHighlightEditor
                      highlight={psychiatristHighlightState}
                      onChange={actualizarResaltadoPsiquiatria}
                      onReset={() =>
                        actualizarResaltadoPsiquiatria({ ...DEFAULT_PSYCHIATRIST_HIGHLIGHT })
                      }
                    />
                  )}

                  {(tab === 'claro' || tab === 'oscuro') && (
                    <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-3">
                      <label className="inline-flex items-center gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.overrideHeaderColors}
                          onChange={(e) =>
                            actualizarCampoGlobal('overrideHeaderColors', e.target.checked)
                          }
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
                                onChange={(v) => actualizarCampoGlobal('lightHeaderBg', v)}
                              />
                              <ColorTokenInput
                                label="Texto Barra Superior (Claro)"
                                hint="Color de títulos y enlaces sobre la barra superior clara."
                                value={draft.lightHeaderText}
                                defaultValue={DEFAULT_PLATFORM_THEME.lightHeaderText}
                                onChange={(v) => actualizarCampoGlobal('lightHeaderText', v)}
                              />
                            </>
                          ) : (
                            <>
                              <ColorTokenInput
                                label="Fondo Barra Superior (Oscuro)"
                                hint="Color del encabezado fijo superior en modo oscuro."
                                value={draft.darkHeaderBg}
                                defaultValue={DEFAULT_PLATFORM_THEME.darkHeaderBg}
                                onChange={(v) => actualizarCampoGlobal('darkHeaderBg', v)}
                              />
                              <ColorTokenInput
                                label="Texto Barra Superior (Oscuro)"
                                hint="Color de títulos y enlaces sobre la barra superior oscura."
                                value={draft.darkHeaderText}
                                defaultValue={DEFAULT_PLATFORM_THEME.darkHeaderText}
                                onChange={(v) => actualizarCampoGlobal('darkHeaderText', v)}
                              />
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <>
                  {/* Pestañas de componentes de interfaz independiente */}
                  <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-slate-700 pb-3">
                    <button
                      type="button"
                      onClick={() => setIfaceTab('botones')}
                      className={`px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                        ifaceTab === 'botones'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600'
                      }`}
                    >
                      1. Botones y Módulos
                    </button>
                    <button
                      type="button"
                      onClick={() => setIfaceTab('encabezado')}
                      className={`px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                        ifaceTab === 'encabezado'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600'
                      }`}
                    >
                      2. Encabezado{scopeBaseSelector === 'PSIQUIATRIA' ? ' y Resaltado Dra.' : ''}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIfaceTab('claro')}
                      className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                        ifaceTab === 'claro'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5" />
                      3. Claro (Tarjetas/Inputs)
                    </button>
                    <button
                      type="button"
                      onClick={() => setIfaceTab('oscuro')}
                      className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                        ifaceTab === 'oscuro'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600'
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5" />
                      4. Oscuro (Tarjetas/Inputs)
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {camposInterfazActivos.map((campo) => {
                      const overrideHex = currentOverride?.tokens?.[campo.key]
                      const baseGlobalVal =
                        campo.key in resolvedPreviewTheme
                          ? String(
                              (resolvedPreviewTheme as unknown as Record<string, unknown>)[
                                campo.key
                              ] ?? campo.fallback
                            )
                          : campo.fallback
                      return (
                        <ColorTokenInput
                          key={`${scope}-${campo.key}`}
                          label={campo.label}
                          hint={campo.hint}
                          value={overrideHex ?? baseGlobalVal}
                          defaultValue={campo.fallback}
                          isCustom={Boolean(overrideHex)}
                          badgeCustomLabel="Independiente"
                          onChange={(nextHex) =>
                            actualizarTokenInterfaz(scope, campo.key, nextHex)
                          }
                          onResetCustom={
                            overrideHex ? () => quitarTokenInterfaz(scope, campo.key) : undefined
                          }
                        />
                      )
                    })}
                  </div>

                  {(ifaceTab === 'encabezado' || scopeBaseSelector === 'PSIQUIATRIA') && (
                    <PsychiatristHighlightEditor
                      highlight={psychiatristHighlightState}
                      onChange={actualizarResaltadoPsiquiatria}
                      onReset={() =>
                        actualizarResaltadoPsiquiatria({ ...DEFAULT_PSYCHIATRIST_HIGHLIGHT })
                      }
                    />
                  )}
                </>
              )}
            </div>

            {/* Vista previa en vivo sin guardar */}
            <div className="xl:col-span-6 space-y-3 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Vista Previa en Vivo (Sin Guardar)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {scope === 'GLOBAL' ? (
                      <>
                        Paleta global:{' '}
                        <strong className="text-slate-800 dark:text-white">
                          {draft.enabled ? draft.presetName : 'Original NEXO'}
                        </strong>
                      </>
                    ) : (
                      <>
                        Interfaz:{' '}
                        <strong className="text-slate-800 dark:text-white">
                          {scopeMeta.label}
                        </strong>{' '}
                        ({currentOverride?.enabled ? 'Personalizada' : 'Heredando global'})
                      </>
                    )}
                  </p>
                </div>

                {effectivePreviewMode === 'todas' && (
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

              {/* Selector de pantalla a previsualizar */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPantallaPreview('psiquiatria')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    effectivePreviewMode === 'psiquiatria'
                      ? 'bg-teal-600 text-white'
                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  Psiquiatría
                </button>
                <button
                  type="button"
                  onClick={() => setPantallaPreview('nefrologia')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    effectivePreviewMode === 'nefrologia'
                      ? 'bg-teal-600 text-white'
                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <Stethoscope className="w-3.5 h-3.5" />
                  {scope !== 'GLOBAL' &&
                  scopeBaseSelector !== 'PSIQUIATRIA' &&
                  scopeBaseSelector !== 'PUBLIC_LANDING' &&
                  scopeBaseSelector !== 'AUTH_LOGIN'
                    ? scopeMeta.shortLabel
                    : 'Clínica'}
                </button>
                <button
                  type="button"
                  onClick={() => setPantallaPreview('landing')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    effectivePreviewMode === 'landing'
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
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    effectivePreviewMode === 'login'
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
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    effectivePreviewMode === 'todas'
                      ? 'bg-teal-600 text-white'
                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Ver todas
                </button>
              </div>

              {/* Contenido de la vista previa */}
              {effectivePreviewMode === 'psiquiatria' && (
                <div className="space-y-3">
                  <PreviewPsiquiatriaCard
                    mode="light"
                    theme={resolvedPreviewTheme}
                    tokens={resolvedPreviewTokens}
                  />
                  <PreviewPsiquiatriaCard
                    mode="dark"
                    theme={resolvedPreviewTheme}
                    tokens={resolvedPreviewTokens}
                  />
                </div>
              )}

              {effectivePreviewMode === 'nefrologia' && (
                <div className="space-y-3">
                  <PreviewNefrologiaCard
                    mode="light"
                    theme={resolvedPreviewTheme}
                    tokens={resolvedPreviewTokens}
                    titleLabel={
                      scope !== 'GLOBAL'
                        ? `${scopeMeta.label} · Equipo Médico`
                        : undefined
                    }
                  />
                  <PreviewNefrologiaCard
                    mode="dark"
                    theme={resolvedPreviewTheme}
                    tokens={resolvedPreviewTokens}
                    titleLabel={
                      scope !== 'GLOBAL'
                        ? `${scopeMeta.label} · Equipo Médico`
                        : undefined
                    }
                  />
                </div>
              )}

              {effectivePreviewMode === 'landing' && (
                <div className="space-y-3">
                  <PreviewLandingCard
                    mode="light"
                    theme={resolvedPreviewTheme}
                    tokens={resolvedPreviewTokens}
                  />
                  <PreviewLandingCard
                    mode="dark"
                    theme={resolvedPreviewTheme}
                    tokens={resolvedPreviewTokens}
                  />
                </div>
              )}

              {effectivePreviewMode === 'login' && (
                <div className="space-y-3">
                  <PreviewLoginCard
                    mode="light"
                    theme={resolvedPreviewTheme}
                    tokens={resolvedPreviewTokens}
                  />
                  <PreviewLoginCard
                    mode="dark"
                    theme={resolvedPreviewTheme}
                    tokens={resolvedPreviewTokens}
                  />
                </div>
              )}

              {effectivePreviewMode === 'todas' && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      1. Psiquiatría ({modoTodas === 'light' ? 'Modo Claro' : 'Modo Oscuro'})
                    </p>
                    <PreviewPsiquiatriaCard
                      mode={modoTodas}
                      theme={resolverTemaEfectivoInterfaz(draft, 'PSIQUIATRIA')}
                      tokens={
                        draft.interfaceOverrides?.PSIQUIATRIA?.enabled
                          ? draft.interfaceOverrides.PSIQUIATRIA.tokens
                          : undefined
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      2. Interfaz Clínica ({modoTodas === 'light' ? 'Modo Claro' : 'Modo Oscuro'})
                    </p>
                    <PreviewNefrologiaCard
                      mode={modoTodas}
                      theme={resolvedPreviewTheme}
                      tokens={resolvedPreviewTokens}
                    />
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      3. Landing Page ({modoTodas === 'light' ? 'Modo Claro' : 'Modo Oscuro'})
                    </p>
                    <PreviewLandingCard
                      mode={modoTodas}
                      theme={resolverTemaEfectivoInterfaz(draft, 'PUBLIC_LANDING')}
                      tokens={
                        draft.interfaceOverrides?.PUBLIC_LANDING?.enabled
                          ? draft.interfaceOverrides.PUBLIC_LANDING.tokens
                          : undefined
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      4. Inicio de Sesión ({modoTodas === 'light' ? 'Modo Claro' : 'Modo Oscuro'})
                    </p>
                    <PreviewLoginCard
                      mode={modoTodas}
                      theme={resolverTemaEfectivoInterfaz(draft, 'AUTH_LOGIN')}
                      tokens={
                        draft.interfaceOverrides?.AUTH_LOGIN?.enabled
                          ? draft.interfaceOverrides.AUTH_LOGIN.tokens
                          : undefined
                      }
                    />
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
