'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Eye,
  EyeOff,
  GripVertical,
  LayoutTemplate,
  Monitor,
  Moon,
  RotateCcw,
  Save,
  Smartphone,
  Sun,
  Trash2,
} from 'lucide-react'
import {
  UI_LAYOUT_INTERFACES,
  UI_LAYOUT_ITEMS_META,
  UI_LAYOUT_SECTIONS_META,
  UI_LAYOUT_ZONES_META,
  clasesZonaLayout,
  crearDefaultUiLayout,
  sanitizarUiLayout,
  type UiLayoutAlign,
  type UiLayoutConfig,
  type UiLayoutDirection,
  type UiLayoutItemId,
  type UiLayoutSectionId,
  type UiLayoutStore,
  type UiLayoutZoneKey,
} from '@/lib/ui-layout-config'
import {
  guardarUiLayoutInterfazAction,
  guardarUiLayoutResidenciaAction,
} from '@/app/dashboard/plataforma/actions'

export interface LayoutStudioResidencyOption {
  id: string
  name: string
  slug: string
  interfaceKey: string
  interfaceLabel: string
  isModel: boolean
  customLayout: UiLayoutConfig | null
}

type PreviewArea = 'completa' | 'acciones' | 'ubicacion' | 'paciente'

const ITEM_MAP = new Map(UI_LAYOUT_ITEMS_META.map((item) => [item.id, item]))
const INTERFACE_MAP = new Map(UI_LAYOUT_INTERFACES.map((i) => [i.key, i]))

function cloneConfig(cfg: UiLayoutConfig): UiLayoutConfig {
  return sanitizarUiLayout(JSON.parse(JSON.stringify(cfg)))
}

export function SuperAdminLayoutStudio({
  initialStore,
  residencies,
}: {
  initialStore: UiLayoutStore
  residencies: LayoutStudioResidencyOption[]
}) {
  const router = useRouter()
  const [store, setStore] = useState<UiLayoutStore>(initialStore)
  const [customByResidency, setCustomByResidency] = useState<Record<string, UiLayoutConfig | null>>(
    () => {
      const map: Record<string, UiLayoutConfig | null> = {}
      for (const r of residencies) {
        map[r.id] = r.customLayout
      }
      return map
    }
  )

  const [scopeType, setScopeType] = useState<'INTERFAZ' | 'RESIDENCIA'>('INTERFAZ')
  const [selectedInterface, setSelectedInterface] = useState<string>('MEDICINA_INTERNA')
  const [selectedResidencyId, setSelectedResidencyId] = useState<string>(
    residencies.find((r) => r.interfaceKey === 'MEDICINA_INTERNA')?.id ??
      residencies[0]?.id ??
      ''
  )

  const activeResidency = useMemo(
    () => residencies.find((r) => r.id === selectedResidencyId) ?? null,
    [residencies, selectedResidencyId]
  )
  const effectiveInterfaceKey =
    scopeType === 'INTERFAZ'
      ? selectedInterface
      : activeResidency?.interfaceKey ?? selectedInterface
  const effectiveInterfaceLabel =
    INTERFACE_MAP.get(effectiveInterfaceKey)?.label ?? effectiveInterfaceKey

  const computeBaseConfig = (
    nextScopeType: 'INTERFAZ' | 'RESIDENCIA',
    nextIface: string,
    nextResId: string,
    nextStore: UiLayoutStore,
    nextCustoms: Record<string, UiLayoutConfig | null>
  ): UiLayoutConfig => {
    if (nextScopeType === 'RESIDENCIA' && nextResId) {
      const override = nextCustoms[nextResId]
      if (override) return cloneConfig(override)
      const res = residencies.find((r) => r.id === nextResId)
      const ifaceCfg = res ? nextStore.byInterface[res.interfaceKey] : undefined
      return ifaceCfg ? cloneConfig(ifaceCfg) : crearDefaultUiLayout()
    }
    const ifaceCfg = nextStore.byInterface[nextIface]
    return ifaceCfg ? cloneConfig(ifaceCfg) : crearDefaultUiLayout()
  }

  const [draft, setDraft] = useState<UiLayoutConfig>(() =>
    computeBaseConfig(scopeType, selectedInterface, selectedResidencyId, store, customByResidency)
  )
  const [dirty, setDirty] = useState(false)
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  // Preview controls
  const [previewArea, setPreviewArea] = useState<PreviewArea>('completa')
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop')
  const [previewDark, setPreviewDark] = useState(false)

  // Drag & drop state
  const [draggingItem, setDraggingItem] = useState<UiLayoutItemId | null>(null)
  const [dragOverZone, setDragOverZone] = useState<UiLayoutZoneKey | null>(null)

  const handleSelectInterface = (key: string) => {
    setScopeType('INTERFAZ')
    setSelectedInterface(key)
    setDraft(computeBaseConfig('INTERFAZ', key, selectedResidencyId, store, customByResidency))
    setDirty(false)
    setMensaje(null)
  }

  const handleSelectResidency = (resId: string) => {
    setScopeType('RESIDENCIA')
    setSelectedResidencyId(resId)
    setDraft(computeBaseConfig('RESIDENCIA', selectedInterface, resId, store, customByResidency))
    setDirty(false)
    setMensaje(null)
  }

  const findZoneOfItem = (cfg: UiLayoutConfig, itemId: UiLayoutItemId): UiLayoutZoneKey => {
    for (const z of UI_LAYOUT_ZONES_META) {
      if (cfg.zones[z.key].items.includes(itemId)) return z.key
    }
    return 'acciones'
  }

  const moveItemToZone = (itemId: UiLayoutItemId, targetZone: UiLayoutZoneKey, targetIndex?: number) => {
    setDraft((prev) => {
      const next = cloneConfig(prev)
      for (const z of UI_LAYOUT_ZONES_META) {
        next.zones[z.key].items = next.zones[z.key].items.filter((id) => id !== itemId)
      }
      const list = next.zones[targetZone].items
      if (typeof targetIndex === 'number' && targetIndex >= 0 && targetIndex <= list.length) {
        list.splice(targetIndex, 0, itemId)
      } else {
        list.push(itemId)
      }
      return next
    })
    setDirty(true)
    setMensaje(null)
  }

  const moveItemStep = (zone: UiLayoutZoneKey, itemId: UiLayoutItemId, delta: -1 | 1) => {
    setDraft((prev) => {
      const next = cloneConfig(prev)
      const list = next.zones[zone].items
      const idx = list.indexOf(itemId)
      if (idx === -1) return prev
      const newIdx = idx + delta
      if (newIdx < 0 || newIdx >= list.length) return prev
      ;[list[idx], list[newIdx]] = [list[newIdx], list[idx]]
      return next
    })
    setDirty(true)
    setMensaje(null)
  }

  const toggleItemHidden = (itemId: UiLayoutItemId) => {
    setDraft((prev) => {
      const next = cloneConfig(prev)
      if (next.hiddenItems.includes(itemId)) {
        next.hiddenItems = next.hiddenItems.filter((id) => id !== itemId)
      } else {
        next.hiddenItems.push(itemId)
      }
      return next
    })
    setDirty(true)
    setMensaje(null)
  }

  const toggleSectionHidden = (secId: UiLayoutSectionId) => {
    setDraft((prev) => {
      const next = cloneConfig(prev)
      if (next.hiddenSections.includes(secId)) {
        next.hiddenSections = next.hiddenSections.filter((id) => id !== secId)
      } else {
        next.hiddenSections.push(secId)
      }
      return next
    })
    setDirty(true)
    setMensaje(null)
  }

  const updateZoneStyle = (
    zone: UiLayoutZoneKey,
    patch: { align?: UiLayoutAlign; direction?: UiLayoutDirection }
  ) => {
    setDraft((prev) => {
      const next = cloneConfig(prev)
      next.zones[zone] = { ...next.zones[zone], ...patch }
      return next
    })
    setDirty(true)
    setMensaje(null)
  }

  const handleResetRecommended = () => {
    setDraft(crearDefaultUiLayout())
    setDirty(true)
    setMensaje(null)
  }

  const handleSave = () => {
    setMensaje(null)
    startTransition(async () => {
      const payload = JSON.stringify(draft)
      if (scopeType === 'INTERFAZ') {
        const res = await guardarUiLayoutInterfazAction(selectedInterface, payload)
        if (!res.ok || !res.store) {
          setMensaje({ tipo: 'err', texto: res.error ?? 'Error al guardar.' })
          return
        }
        setStore(res.store)
        setDirty(false)
        setMensaje({
          tipo: 'ok',
          texto: `Diseño guardado para todas las residencias de ${effectiveInterfaceLabel}.`,
        })
        router.refresh()
      } else if (activeResidency) {
        const res = await guardarUiLayoutResidenciaAction(activeResidency.id, payload)
        if (!res.ok) {
          setMensaje({ tipo: 'err', texto: res.error ?? 'Error al guardar.' })
          return
        }
        setCustomByResidency((prev) => ({ ...prev, [activeResidency.id]: res.layout ?? null }))
        setDirty(false)
        setMensaje({
          tipo: 'ok',
          texto: `Diseño guardado exclusivamente para "${activeResidency.name}".`,
        })
        router.refresh()
      }
    })
  }

  const handleRemoveOverride = () => {
    if (!activeResidency) return
    setMensaje(null)
    startTransition(async () => {
      const res = await guardarUiLayoutResidenciaAction(activeResidency.id, null)
      if (!res.ok) {
        setMensaje({ tipo: 'err', texto: res.error ?? 'No se pudo quitar la personalización.' })
        return
      }
      const nextCustoms = { ...customByResidency, [activeResidency.id]: null }
      setCustomByResidency(nextCustoms)
      setDraft(
        computeBaseConfig('RESIDENCIA', selectedInterface, activeResidency.id, store, nextCustoms)
      )
      setDirty(false)
      setMensaje({
        tipo: 'ok',
        texto: `"${activeResidency.name}" volvió a heredar el diseño global de ${effectiveInterfaceLabel}.`,
      })
      router.refresh()
    })
  }

  const handleResetInterfaceGlobal = () => {
    setMensaje(null)
    startTransition(async () => {
      const res = await guardarUiLayoutInterfazAction(selectedInterface, null)
      if (!res.ok || !res.store) {
        setMensaje({ tipo: 'err', texto: res.error ?? 'No se pudo restaurar.' })
        return
      }
      setStore(res.store)
      setDraft(crearDefaultUiLayout())
      setDirty(false)
      setMensaje({
        tipo: 'ok',
        texto: `Se restauró el diseño recomendado para ${effectiveInterfaceLabel}.`,
      })
      router.refresh()
    })
  }

  const esMI = effectiveInterfaceKey === 'MEDICINA_INTERNA'
  const residencyHasOverride = Boolean(activeResidency && customByResidency[activeResidency.id])
  const interfaceHasCustom = Boolean(store.byInterface[selectedInterface])

  const renderPreviewItem = (itemId: UiLayoutItemId) => {
    const isHidden = draft.hiddenItems.includes(itemId)
    if (isHidden) return null
    if (itemId === 'chip_area_mi' && !esMI) return null

    switch (itemId) {
      case 'btn_ingreso_anterior':
        return (
          <span
            key={itemId}
            className="inline-flex items-center gap-1 bg-slate-800 text-white px-3 py-1.5 rounded-lg text-[11px] font-bold shadow-xs whitespace-nowrap"
          >
            📂 Ingreso anterior
          </span>
        )
      case 'btn_turno':
        return (
          <span
            key={itemId}
            className="inline-flex items-center gap-1 bg-indigo-600 text-white px-3 py-1.5 rounded-lg text-[11px] font-bold shadow-xs whitespace-nowrap"
          >
            📋 Entrega de Turno
          </span>
        )
      case 'btn_pasar_interconsulta':
        return (
          <span
            key={itemId}
            className="inline-flex items-center gap-1 bg-purple-600 text-white px-3 py-1.5 rounded-lg text-[11px] font-bold shadow-xs whitespace-nowrap"
          >
            🔄 Pasar a Interconsulta
          </span>
        )
      case 'btn_ingresar_sala':
        return (
          <span
            key={itemId}
            className="inline-flex items-center gap-1 bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-[11px] font-bold shadow-xs whitespace-nowrap"
          >
            🔄 Ingresar a Sala
          </span>
        )
      case 'btn_alta':
        return (
          <span
            key={itemId}
            className="inline-flex items-center gap-1 bg-red-600 text-white px-3 py-1.5 rounded-lg text-[11px] font-bold shadow-xs whitespace-nowrap"
          >
            🚪 Dar de Alta
          </span>
        )
      case 'chip_ubicacion':
        return (
          <span
            key={itemId}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-bold tabular-nums whitespace-nowrap ${
              previewDark
                ? 'bg-blue-950/60 border-blue-800 text-blue-100'
                : 'bg-blue-50 border-blue-200 text-blue-900'
            }`}
          >
            <span>Hab. 210 · Cama 2</span>
            <span className="px-1.5 py-0.5 rounded bg-white text-blue-700 border border-blue-300 text-[10px] font-semibold">
              ✏️ Cambiar
            </span>
          </span>
        )
      case 'chip_dpto_base':
        return (
          <span
            key={itemId}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs whitespace-nowrap ${
              previewDark
                ? 'bg-slate-800 border-slate-700 text-slate-200'
                : 'bg-slate-100 border-slate-200 text-slate-800'
            }`}
          >
            <span>
              <strong>Dpto. de base:</strong>{' '}
              {esMI ? 'Medicina Interna' : effectiveInterfaceLabel}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-white text-blue-700 border border-slate-300 text-[10px] font-semibold">
              ✏️ Editar
            </span>
          </span>
        )
      case 'chip_area_mi':
        return (
          <span
            key={itemId}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs whitespace-nowrap ${
              previewDark
                ? 'bg-indigo-950/60 border-indigo-800 text-indigo-100'
                : 'bg-indigo-50 border-indigo-200 text-indigo-900'
            }`}
          >
            <span>
              <strong>Área MI:</strong> Planta alta
            </span>
            <span className="px-1.5 py-0.5 rounded bg-white text-indigo-700 border border-indigo-300 text-[10px] font-semibold">
              ⇄ Cambiar área
            </span>
          </span>
        )
      default:
        return null
    }
  }

  const countVisibleInZone = (zone: UiLayoutZoneKey) =>
    draft.zones[zone].items.filter(
      (id) => !draft.hiddenItems.includes(id) && (id !== 'chip_area_mi' || esMI)
    ).length

  return (
    <details
      id="diseno-botones"
      className="group bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden scroll-mt-20"
    >
      <summary className="list-none cursor-pointer px-6 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-700/30 transition-colors">
        <div className="flex items-start gap-2.5">
          <LayoutTemplate className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Editor de Diseño, Posición y Visibilidad de Botones
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Arrastra botones y tarjetas (Entrega de Turno, Dar de Alta, Habitación, Dpto. de base, Área MI…), oculta elementos y guárdalo para una residencia específica o para todas las de una interfaz.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 text-xs">
          <span className="px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-200 font-bold">
            {UI_LAYOUT_INTERFACES.length} interfaces · Vista previa en vivo
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-semibold">
            <ChevronDown className="w-4 h-4 transition-transform -rotate-90 group-open:rotate-0" />
            <span className="group-open:hidden">Expandir</span>
            <span className="hidden group-open:inline">Contraer</span>
          </span>
        </div>
      </summary>

      <div className="border-t border-slate-200 dark:border-slate-700 p-5 space-y-5">
        {/* SELECTOR DE ALCANCE */}
        <div className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-600 overflow-hidden text-xs font-bold">
              <button
                type="button"
                onClick={() => handleSelectInterface(selectedInterface)}
                className={`px-3 py-1.5 cursor-pointer ${
                  scopeType === 'INTERFAZ'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                Por tipo de interfaz (Todas)
              </button>
              <button
                type="button"
                onClick={() => handleSelectResidency(selectedResidencyId)}
                className={`px-3 py-1.5 cursor-pointer border-l border-slate-300 dark:border-slate-600 ${
                  scopeType === 'RESIDENCIA'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                Solo una residencia / modelo
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {scopeType === 'INTERFAZ' ? (
                <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200">
                  {interfaceHasCustom
                    ? `Personalizado global: ${effectiveInterfaceLabel}`
                    : `Usando diseño recomendado`}
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200">
                  {residencyHasOverride
                    ? 'Tiene diseño exclusivo'
                    : `Hereda de: ${effectiveInterfaceLabel}`}
                </span>
              )}
              {dirty && (
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-bold text-[11px]">
                  Cambios sin guardar
                </span>
              )}
            </div>
          </div>

          {scopeType === 'INTERFAZ' ? (
            <div className="flex flex-wrap gap-1.5">
              {UI_LAYOUT_INTERFACES.map((iface) => {
                const active = selectedInterface === iface.key
                const hasCfg = Boolean(store.byInterface[iface.key])
                return (
                  <button
                    key={iface.key}
                    type="button"
                    onClick={() => handleSelectInterface(iface.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 dark:bg-indigo-600 text-white border-slate-900 dark:border-indigo-600'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {iface.shortLabel}
                    {hasCfg && <span className="ml-1.5 text-[10px] opacity-80">●</span>}
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={selectedResidencyId}
                onChange={(e) => handleSelectResidency(e.target.value)}
                className="flex-1 min-w-64 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
              >
                {residencies.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} · {r.interfaceLabel}
                    {r.isModel ? ' [Modelo]' : ''}
                    {customByResidency[r.id] ? ' (Personalizado)' : ''}
                  </option>
                ))}
              </select>
              {residencyHasOverride && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleRemoveOverride}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Quitar personalización (heredar interfaz)
                </button>
              )}
            </div>
          )}
        </div>

        {mensaje && (
          <div
            className={`px-4 py-2.5 rounded-lg text-xs font-semibold border ${
              mensaje.tipo === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {mensaje.texto}
          </div>
        )}

        {/* GRID: CONTROLES + PREVISUALIZACIÓN */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* COLUMNA IZQUIERDA: ZONAS Y ELEMENTOS */}
          <div className="xl:col-span-5 space-y-3">
            {UI_LAYOUT_ZONES_META.map((zoneMeta) => {
              const zoneCfg = draft.zones[zoneMeta.key]
              const isOver = dragOverZone === zoneMeta.key
              return (
                <div
                  key={zoneMeta.key}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setDragOverZone(zoneMeta.key)
                  }}
                  onDragLeave={() => setDragOverZone((z) => (z === zoneMeta.key ? null : z))}
                  onDrop={(e) => {
                    e.preventDefault()
                    const dropped =
                      draggingItem || (e.dataTransfer.getData('text/plain') as UiLayoutItemId)
                    if (dropped && ITEM_MAP.has(dropped)) {
                      moveItemToZone(dropped, zoneMeta.key)
                    }
                    setDraggingItem(null)
                    setDragOverZone(null)
                  }}
                  className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
                    isOver
                      ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {zoneMeta.label}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {zoneMeta.description}
                      </p>
                    </div>
                  </div>

                  {/* Alineación y disposición */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <select
                      aria-label={`Alineación de ${zoneMeta.label}`}
                      value={zoneCfg.align}
                      onChange={(e) =>
                        updateZoneStyle(zoneMeta.key, { align: e.target.value as UiLayoutAlign })
                      }
                      className="px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-semibold text-slate-800 dark:text-slate-100"
                    >
                      <option value="start">Alinear: Izquierda</option>
                      <option value="center">Alinear: Centro</option>
                      <option value="end">Alinear: Derecha</option>
                    </select>
                    <select
                      aria-label={`Disposición de ${zoneMeta.label}`}
                      value={zoneCfg.direction}
                      onChange={(e) =>
                        updateZoneStyle(zoneMeta.key, {
                          direction: e.target.value as UiLayoutDirection,
                        })
                      }
                      className="px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-semibold text-slate-800 dark:text-slate-100"
                    >
                      <option value="row">En fila (horizontal)</option>
                      <option value="col">En columna (vertical)</option>
                      <option value="grid">Cuadrícula limpia</option>
                    </select>
                  </div>

                  {/* Items */}
                  <div className="space-y-1.5 min-h-8">
                    {zoneCfg.items.length === 0 ? (
                      <p className="text-[11px] italic text-slate-400 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg py-2.5 text-center">
                        Arrastra aquí un botón o tarjeta
                      </p>
                    ) : (
                      zoneCfg.items.map((itemId, idx) => {
                        const meta = ITEM_MAP.get(itemId)
                        if (!meta) return null
                        const oculto = draft.hiddenItems.includes(itemId)
                        const soloMIOtra = Boolean(meta.onlyMedicinaInterna && !esMI)
                        return (
                          <div
                            key={itemId}
                            draggable
                            onDragStart={(e) => {
                              setDraggingItem(itemId)
                              e.dataTransfer.setData('text/plain', itemId)
                            }}
                            onDragEnd={() => {
                              setDraggingItem(null)
                              setDragOverZone(null)
                            }}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              const dropped =
                                draggingItem ||
                                (e.dataTransfer.getData('text/plain') as UiLayoutItemId)
                              if (dropped && dropped !== itemId && ITEM_MAP.has(dropped)) {
                                moveItemToZone(dropped, zoneMeta.key, idx)
                              }
                              setDraggingItem(null)
                              setDragOverZone(null)
                            }}
                            className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs bg-white dark:bg-slate-800 transition-opacity ${
                              oculto
                                ? 'border-slate-200 dark:border-slate-700 opacity-55'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <GripVertical className="w-3.5 h-3.5 text-slate-400 cursor-grab shrink-0" />
                              <div className="min-w-0">
                                <p
                                  className={`font-bold truncate ${
                                    oculto
                                      ? 'line-through text-slate-500'
                                      : 'text-slate-800 dark:text-slate-100'
                                  }`}
                                >
                                  {meta.shortLabel}
                                  {soloMIOtra && (
                                    <span className="ml-1 text-[10px] font-normal text-slate-400">
                                      (solo MI)
                                    </span>
                                  )}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <select
                                aria-label={`Mover ${meta.shortLabel} de zona`}
                                value={findZoneOfItem(draft, itemId)}
                                onChange={(e) =>
                                  moveItemToZone(itemId, e.target.value as UiLayoutZoneKey)
                                }
                                className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-[10px] font-semibold text-slate-700 dark:text-slate-200"
                              >
                                <option value="acciones">Acciones</option>
                                <option value="ubicacion">Ubicación</option>
                                <option value="paciente">Paciente</option>
                              </select>
                              <button
                                type="button"
                                title="Subir"
                                disabled={idx === 0}
                                onClick={() => moveItemStep(zoneMeta.key, itemId, -1)}
                                className="p-1 rounded border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                title="Bajar"
                                disabled={idx === zoneCfg.items.length - 1}
                                onClick={() => moveItemStep(zoneMeta.key, itemId, 1)}
                                className="p-1 rounded border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                title={oculto ? 'Mostrar elemento' : 'Ocultar elemento'}
                                onClick={() => toggleItemHidden(itemId)}
                                className={`inline-flex items-center gap-1 px-1.5 py-1 rounded border text-[10px] font-bold cursor-pointer ${
                                  oculto
                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                                    : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-rose-50 hover:border-rose-300 hover:text-rose-700'
                                }`}
                              >
                                {oculto ? (
                                  <>
                                    <Eye className="w-3 h-3" /> Mostrar
                                  </>
                                ) : (
                                  <>
                                    <EyeOff className="w-3 h-3" /> Ocultar
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>
              )
            })}

            {/* SECCIONES EXTRA VISIBLES / OCULTABLES */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-3 space-y-2">
              <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                Otras secciones del expediente
              </p>
              {UI_LAYOUT_SECTIONS_META.map((sec) => {
                const oculto = draft.hiddenSections.includes(sec.id)
                return (
                  <div
                    key={sec.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-800 dark:text-slate-100">{sec.label}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {sec.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleSectionHidden(sec.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold shrink-0 cursor-pointer ${
                        oculto
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                          : 'bg-rose-50 border-rose-200 text-rose-700'
                      }`}
                    >
                      {oculto ? (
                        <>
                          <Eye className="w-3.5 h-3.5" /> Mostrar
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" /> Ocultar
                        </>
                      )}
                    </button>
                  </div>
                )
              })}
            </div>
          </div>

          {/* COLUMNA DERECHA: PREVISUALIZACIÓN EN VIVO */}
          <div className="xl:col-span-7 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1 text-[11px] font-bold">
                {(
                  [
                    ['completa', 'Vista completa'],
                    ['acciones', 'Solo Acciones'],
                    ['ubicacion', 'Solo Ubicación'],
                    ['paciente', 'Solo Paciente'],
                  ] as Array<[PreviewArea, string]>
                ).map(([area, label]) => (
                  <button
                    key={area}
                    type="button"
                    onClick={() => setPreviewArea(area)}
                    className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                      previewArea === area
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  title="Vista escritorio"
                  className={`p-1.5 rounded-lg border cursor-pointer ${
                    previewDevice === 'desktop'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  title="Vista móvil"
                  className={`p-1.5 rounded-lg border cursor-pointer ${
                    previewDevice === 'mobile'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDark((d) => !d)}
                  title="Alternar claro/oscuro"
                  className="p-1.5 rounded-lg border bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 cursor-pointer"
                >
                  {previewDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-200/70 dark:bg-slate-950 p-4 flex justify-center min-h-80">
              <div
                className={`w-full transition-all rounded-xl border p-4 space-y-3 shadow-sm ${
                  previewDevice === 'mobile' ? 'max-w-sm' : 'max-w-full'
                } ${
                  previewDark
                    ? 'bg-slate-900 border-slate-700 text-slate-100'
                    : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <span>Previsualización · {effectiveInterfaceLabel}</span>
                  <span>{previewArea === 'completa' ? 'Expediente' : previewArea}</span>
                </div>

                {/* CABECERA PACIENTE + ACCIONES */}
                {(previewArea === 'completa' ||
                  previewArea === 'paciente' ||
                  previewArea === 'acciones') && (
                  <div
                    className={`flex gap-3 ${
                      previewDevice === 'mobile'
                        ? 'flex-col'
                        : 'flex-col lg:flex-row lg:items-start lg:justify-between'
                    }`}
                  >
                    {(previewArea === 'completa' || previewArea === 'paciente') && (
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p className="text-[11px] text-blue-600 font-medium">← Volver al panel</p>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-extrabold tracking-tight">
                            Juan Pérez Rodríguez
                          </h3>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                            ✏️ Corregir Datos
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Exp: <strong>104</strong> • Cédula: 001-0000000-0 • 62 años • Masculino
                        </p>
                        <div className="inline-flex flex-wrap items-center gap-2 bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg text-[10px] tabular-nums">
                          <span>Ingreso: 18/12/2026 09:30 AM</span>
                          <span className="px-1.5 py-0.5 rounded bg-white text-blue-700 font-bold">
                            Día 3 de internamiento
                          </span>
                        </div>

                        {countVisibleInZone('paciente') > 0 && (
                          <div
                            className={`pt-2 border-t border-dashed border-slate-300/70 ${clasesZonaLayout(
                              draft.zones.paciente
                            )}`}
                          >
                            {draft.zones.paciente.items.map((id) => renderPreviewItem(id))}
                          </div>
                        )}
                      </div>
                    )}

                    {(previewArea === 'completa' || previewArea === 'acciones') && (
                      <div
                        className={`rounded-lg border border-dashed border-indigo-300/80 p-2 ${
                          previewArea === 'acciones' ? 'w-full' : 'shrink-0 lg:max-w-[55%]'
                        }`}
                      >
                        <p className="text-[9px] uppercase font-bold text-indigo-500 mb-1.5">
                          Barra superior de acciones
                        </p>
                        <div className={clasesZonaLayout(draft.zones.acciones)}>
                          {countVisibleInZone('acciones') > 0 ? (
                            draft.zones.acciones.items.map((id) => renderPreviewItem(id))
                          ) : (
                            <span className="text-[11px] italic text-slate-400">Sin elementos visibles</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* FRANJA DE UBICACIÓN */}
                {(previewArea === 'completa' || previewArea === 'ubicacion') && (
                  <div className="rounded-lg border border-dashed border-sky-300/80 bg-sky-50/40 dark:bg-slate-800/60 p-2.5">
                    <p className="text-[9px] uppercase font-bold text-sky-600 mb-1.5">
                      Franja de ubicación y servicio
                    </p>
                    <div className={clasesZonaLayout(draft.zones.ubicacion)}>
                      {countVisibleInZone('ubicacion') > 0 ? (
                        draft.zones.ubicacion.items.map((id) => renderPreviewItem(id))
                      ) : (
                        <span className="text-[11px] italic text-slate-400">
                          Sin elementos visibles en esta franja
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* PREVIEW SECCIONES */}
                {previewArea === 'completa' && (
                  <div className="space-y-2 pt-1">
                    {!draft.hiddenSections.includes('sec_diagnosticos') ? (
                      <div
                        className={`rounded-lg border p-3 text-xs ${
                          previewDark
                            ? 'bg-slate-800 border-slate-700'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <p className="text-[10px] font-bold uppercase text-slate-500">
                          Diagnósticos del Paciente
                        </p>
                        <p className="font-bold mt-1">Neumonía adquirida en la comunidad</p>
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-rose-300 bg-rose-50/50 px-3 py-2 text-[11px] font-semibold text-rose-700">
                        Sección Diagnósticos oculta en esta configuración
                      </div>
                    )}

                    {!draft.hiddenSections.includes('sec_alergias') ? (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-900">
                        ⚠️ Alergias: Ninguna alergia conocida
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-rose-300 bg-rose-50/50 px-3 py-1.5 text-[11px] font-semibold text-rose-700">
                        Banner de Alergias oculto en esta configuración
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* BARRA DE GUARDADO */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetRecommended}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Cargar diseño recomendado
                </button>
                {scopeType === 'INTERFAZ' && interfaceHasCustom && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleResetInterfaceGlobal}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Limpiar regla global
                  </button>
                )}
              </div>

              <button
                type="button"
                disabled={isPending}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {isPending
                  ? 'Guardando...'
                  : scopeType === 'INTERFAZ'
                    ? `Guardar para todas las de ${effectiveInterfaceLabel}`
                    : `Guardar solo para ${activeResidency?.name ?? 'esta residencia'}`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </details>
  )
}
