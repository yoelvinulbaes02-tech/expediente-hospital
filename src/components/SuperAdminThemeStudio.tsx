'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  Check,
  ChevronDown,
  Eye,
  Moon,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
  Sun,
  Undo2,
} from 'lucide-react'
import {
  DEFAULT_PLATFORM_THEME,
  PLATFORM_THEME_PRESETS,
  generarCssTemaPlataforma,
  isHexLight,
  mixHex,
  sanitizarTemaPlataforma,
  type PlatformThemeConfig,
} from '@/lib/platform-theme'
import {
  guardarTemaPlataformaAction,
  restaurarTemaOriginalAction,
} from '@/app/dashboard/plataforma/actions'

type StudioTab = 'marca' | 'claro' | 'oscuro'

interface ColorFieldDescriptor {
  key: keyof PlatformThemeConfig
  label: string
  hint: string
}

const CAMPOS_MARCA_Y_BOTONES: ColorFieldDescriptor[] = [
  {
    key: 'brandPrimary',
    label: 'Color Marca Principal',
    hint: 'Botones corporativos, encabezados NEXO, barras hero y acentos de identidad (#0D2344 por defecto).',
  },
  {
    key: 'brandSecondary',
    label: 'Color Marca Secundario',
    hint: 'Acentos de marca, resaltado de textos clínicos e íconos NEXO (#00A8B5 por defecto).',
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

function DualThemePreviewCard({
  mode,
  theme,
}: {
  mode: 'light' | 'dark'
  theme: PlatformThemeConfig
}) {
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

  return (
    <div
      data-theme-preview="true"
      style={{ backgroundColor: canvas, borderColor: border, color: text }}
      className="rounded-xl border overflow-hidden shadow-sm"
    >
      {/* Barra superior simulada */}
      <div
        style={{
          backgroundColor: headerBg,
          color: headerText,
          borderBottom: `1px solid ${border}`,
        }}
        className="px-3.5 py-2.5 flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2">
          <span
            style={{ backgroundColor: theme.brandPrimary, color: brandPrimaryTextColor }}
            className="px-2 py-0.5 rounded-md text-[10px] font-black tracking-wide"
          >
            NEXO
          </span>
          <span className="text-xs font-bold flex items-center gap-1">
            {isDark ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            {isDark ? 'Vista Modo Oscuro' : 'Vista Modo Claro'}
          </span>
        </div>
        <span
          style={{
            color: theme.brandSecondary,
            backgroundColor: mixHex(theme.brandSecondary, headerBg, 0.85),
          }}
          className="text-[10px] font-bold px-2 py-0.5 rounded-md"
        >
          En vivo
        </span>
      </div>

      {/* Cuerpo simulado */}
      <div className="p-3.5 space-y-3">
        {/* Tabs clínicas simuladas */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            style={{ backgroundColor: theme.secondaryAccent, color: secondaryTextColor }}
            className="text-[11px] font-bold px-2.5 py-1 rounded-lg"
          >
            Propios (4)
          </span>
          <span
            style={{
              backgroundColor: surfaceAlt,
              color: textMuted,
              border: `1px solid ${border}`,
            }}
            className="text-[11px] font-semibold px-2.5 py-1 rounded-lg"
          >
            Interconsultas (2)
          </span>
          <span
            style={{
              backgroundColor: isDark
                ? mixHex(theme.highlightAccent, surface, 0.72)
                : mixHex(theme.highlightAccent, '#FFFFFF', 0.86),
              color: isDark
                ? mixHex(theme.highlightAccent, '#FFFFFF', 0.4)
                : mixHex(theme.highlightAccent, '#000000', 0.25),
            }}
            className="text-[10px] font-bold px-2 py-1 rounded-lg ml-auto"
          >
            2 pendientes
          </span>
        </div>

        {/* Tarjeta clínica simulada */}
        <div
          style={{
            backgroundColor: surface,
            border: `1px solid ${border}`,
          }}
          className="rounded-xl p-3 space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold" style={{ color: text }}>
                Juan Rodríguez · Hab. 204
              </p>
              <p className="text-[11px]" style={{ color: textMuted }}>
                Diagnóstico: Enfermedad renal crónica · Seguimiento
              </p>
            </div>
            <span
              style={{
                backgroundColor: isDark
                  ? mixHex(theme.tertiaryAccent, surface, 0.7)
                  : mixHex(theme.tertiaryAccent, '#FFFFFF', 0.86),
                color: isDark
                  ? mixHex(theme.tertiaryAccent, '#FFFFFF', 0.45)
                  : theme.tertiaryAccent,
              }}
              className="text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0"
            >
              Día 4
            </span>
          </div>

          {/* Alerta crítica simulada */}
          <div
            style={{
              backgroundColor: isDark
                ? mixHex(theme.dangerAccent, surface, 0.78)
                : mixHex(theme.dangerAccent, '#FFFFFF', 0.9),
              border: `1px solid ${mixHex(theme.dangerAccent, border, 0.55)}`,
              color: isDark
                ? mixHex(theme.dangerAccent, '#FFFFFF', 0.42)
                : mixHex(theme.dangerAccent, '#000000', 0.2),
            }}
            className="px-2.5 py-1.5 rounded-lg text-[10px] font-semibold"
          >
            Alergias registradas: Penicilina
          </div>

          {/* Botones de acción */}
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <span
              style={{ backgroundColor: theme.primaryAccent, color: primaryTextColor }}
              className="text-[11px] font-bold px-2.5 py-1 rounded-lg"
            >
              Guardar evolución
            </span>
            <span
              style={{
                backgroundColor: isDark
                  ? mixHex(theme.successAccent, surface, 0.72)
                  : mixHex(theme.successAccent, '#FFFFFF', 0.86),
                color: isDark
                  ? mixHex(theme.successAccent, '#FFFFFF', 0.45)
                  : mixHex(theme.successAccent, '#000000', 0.25),
              }}
              className="text-[11px] font-bold px-2.5 py-1 rounded-lg"
            >
              Estable
            </span>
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
  const [previsualizarEnPagina, setPrevisualizarEnPagina] = useState(true)
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  // Actualizar la etiqueta <style id="nexo-platform-theme"> en vivo mientras se edita
  useEffect(() => {
    const styleEl = document.getElementById('nexo-platform-theme')
    if (!styleEl) return
    const targetConfig = previsualizarEnPagina ? draft : savedTheme
    styleEl.textContent = generarCssTemaPlataforma(targetConfig)
  }, [draft, savedTheme, previsualizarEnPagina])

  // Restaurar el tema guardado si se cierra/sale sin guardar
  useEffect(() => {
    return () => {
      const styleEl = document.getElementById('nexo-platform-theme')
      if (styleEl) {
        styleEl.textContent = generarCssTemaPlataforma(savedTheme)
      }
    }
  }, [savedTheme])

  const hayCambiosSinGuardar = useMemo(
    () => JSON.stringify(sanitizarTemaPlataforma(draft)) !== JSON.stringify(sanitizarTemaPlataforma(savedTheme)),
    [draft, savedTheme]
  )

  const actualizarCampo = (key: keyof PlatformThemeConfig, value: string | boolean) => {
    setMensaje(null)
    setDraft((prev) => ({
      ...prev,
      enabled: key === 'enabled' ? Boolean(value) : prev.presetId === 'nexo-original' && !prev.enabled ? true : prev.enabled,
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
                  Cambios sin guardar
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Personaliza marca, botones, módulos clínicos, modo claro y modo oscuro para todas las residencias, login y landing desde aquí.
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
                  Previsualizar en vivo en esta página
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

          {/* Presets de 1 clic */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                Paletas Listas (1 clic para cargar y ajustar)
              </h3>
              {savedTheme.updatedAt && savedTheme.updatedBy && (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Última actualización por {savedTheme.updatedBy}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {PLATFORM_THEME_PRESETS.map((preset) => {
                const seleccionado =
                  draft.presetId === preset.id &&
                  (preset.id === 'nexo-original' ? !draft.enabled : draft.enabled)
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => aplicarPreset(preset.id)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      seleccionado
                        ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-900/20 dark:border-blue-500 ring-1 ring-blue-500/30'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 bg-white dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {preset.name}
                      </span>
                      {seleccionado && <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                      {preset.description}
                    </p>
                    <div className="flex items-center gap-1.5 mt-2.5">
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
          </div>

          {/* Editor por pestañas + Vista previa dual */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Controles detallados */}
            <div className="xl:col-span-7 space-y-4">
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

            {/* Vista previa dual simultánea */}
            <div className="xl:col-span-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Vista Previa Simultánea (Claro y Oscuro)
                </h3>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {draft.enabled ? draft.presetName : 'Original NEXO'}
                </span>
              </div>

              <div className="space-y-3">
                <DualThemePreviewCard mode="light" theme={draft} />
                <DualThemePreviewCard mode="dark" theme={draft} />
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
