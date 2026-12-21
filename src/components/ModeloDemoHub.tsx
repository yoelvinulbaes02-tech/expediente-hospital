'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowRight,
  BedDouble,
  Check,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Pencil,
  Stethoscope,
  X,
} from 'lucide-react'
import type { ModeloInterfaceResumen } from '@/lib/modelo-demo-bootstrap'
import {
  etiquetaInterfazResidencia,
  type EspecialidadClinica,
} from '@/lib/especialidad-clinica'

const CONSULTA_MODES = new Set(['CONSULTAS', 'PSIQUIATRIA', 'HEMODIALISIS'])

const OPCIONES_INTERFAZ_CONSULTAS = [
  { value: 'CONSULTAS', label: 'Consulta de Nefrología (Ambulatorio)' },
  { value: 'CONSULTAS_MEDICINA_INTERNA', label: 'Consulta de Medicina Interna (Ambulatorio)' },
  { value: 'CONSULTAS_UNICO', label: 'Consulta Único (Personalizable · 1 usuario)' },
  { value: 'CONSULTAS_NEUROLOGIA', label: 'Consulta de Neurología (Ambulatorio)' },
  { value: 'CONSULTAS_COSMIATRIA', label: 'Consulta de Medicina Estética (Estética / Piel)' },
  { value: 'PSIQUIATRIA', label: 'Psiquiatría (Consulta Individual)' },
  { value: 'HEMODIALISIS', label: 'Interfaz de Hemodiálisis (Unidad Ambulatoria)' },
] as const

const OPCIONES_INTERFAZ_HOSPITALIZACION = [
  { value: 'HOSPITALIZACION', label: 'Interfaz de Hospitalización / Nefrología' },
  { value: 'HOSP_NEUROLOGIA', label: 'Interfaz de Neurología (Hospitalización)' },
  { value: 'HOSP_COSMIATRIA', label: 'Interfaz de Medicina Estética (Clínica / Cabina)' },
  { value: 'MEDICINA_INTERNA', label: 'Interfaz de Medicina Interna (Hospitalización)' },
  { value: 'CIRUGIA', label: 'Interfaz de Cirugía (Quirúrgico y Curas)' },
  { value: 'ORTOPEDIA', label: 'Interfaz de Ortopedia y Traumatología' },
  { value: 'EMERGENCIA', label: 'Interfaz de Emergencia (Trauma Shock / Observación)' },
  { value: 'HEMATOLOGIA', label: 'Interfaz de Hematología (Sala y Pase)' },
  { value: 'CARDIOLOGIA', label: 'Interfaz de Cardiología (Sala, UCI y Pase)' },
] as const

const DESCRIPCION_POR_SLUG: Record<string, string> = {
  'modelo-demo-consultas': 'Consulta externa, citas y seguimiento renal',
  'modelo-demo-consulta-cardiologia': 'Consulta ambulatoria cardiovascular',
  'modelo-demo-psiquiatria': 'Consulta individual por clínica y expediente clínico',
  'modelo-demo-hemodialisis': 'Unidad ambulatoria, sesiones y accesos vasculares',
  'modelo-demo-nefrologia': 'Hospitalización nueva · Sala, interconsultas, HD y biopsias',
  'modelo-demo-medicina-interna': 'Sala hospitalaria, laboratorios y pase médico',
  'modelo-demo-cirugia': 'Pacientes quirúrgicos, curas y dispositivos',
  'modelo-demo-ortopedia': 'Traumatología, estado neurovascular y procedimientos',
  'modelo-demo-emergencia': 'Triage, observación y área de trauma shock',
  'modelo-demo-hematologia': 'Sala hematológica, hemoderivados y vigilancia',
  'modelo-demo-cardiologia': 'Hospitalización cardiovascular, UCI y pase de visita',
}

function etiquetaLimpia(item: ModeloInterfaceResumen, tieneNombreEditado = false): string {
  if (tieneNombreEditado) return item.name
  if (item.slug === 'modelo-demo-consultas') return 'Consulta de Nefrología'
  if (item.slug === 'modelo-demo-consulta-cardiologia') return 'Consulta de Cardiología'
  if (item.slug === 'modelo-demo-hemodialisis') return 'Hemodiálisis Ambulatoria'
  return item.shortLabel
}

export function ModeloDemoHub({
  interfaces,
  activeResidencyId,
}: {
  interfaces: ModeloInterfaceResumen[]
  activeResidencyId?: string | null
}) {
  const router = useRouter()
  const [overrides, setOverrides] = useState<
    Record<
      string,
      {
        interfaceMode?: ModeloInterfaceResumen['interfaceMode']
        interfaceSelector?: string
        especialidadClinica?: EspecialidadClinica
        name?: string
        specialty?: string
      }
    >
  >({})
  const [consultasAbierto, setConsultasAbierto] = useState(false)
  const [ingresadosAbierto, setIngresadosAbierto] = useState(false)
  const [switchingId, setSwitchingId] = useState<string | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [editingNameId, setEditingNameId] = useState<string | null>(null)
  const [nameDraft, setNameDraft] = useState('')
  const [specialtyDraft, setSpecialtyDraft] = useState('')
  const [savingNameId, setSavingNameId] = useState<string | null>(null)
  const [okMsg, setOkMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const items = interfaces.map((row) => {
    const ov = overrides[row.residencyId]
    return ov ? { ...row, ...ov } : row
  })

  const consultasList = items.filter((i) => CONSULTA_MODES.has(i.interfaceMode))
  const ingresadosList = items.filter((i) => !CONSULTA_MODES.has(i.interfaceMode))
  const activaActual = activeResidencyId
    ? items.find((i) => i.residencyId === activeResidencyId) ?? null
    : null

  async function abrirInterfaz(targetId: string) {
    if (!targetId || switchingId || updatingId) return
    setSwitchingId(targetId)
    setErrorMsg(null)
    setOkMsg(null)
    try {
      const resp = await fetch('/api/modelo-demo/switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ residencyId: targetId }),
      })
      const data = (await resp.json().catch(() => null)) as { ok?: boolean; error?: string } | null
      if (!resp.ok || !data?.ok) {
        setErrorMsg(data?.error || 'No se pudo abrir la interfaz seleccionada.')
        setSwitchingId(null)
        return
      }
      router.push('/dashboard')
      router.refresh()
    } catch {
      setErrorMsg('Error de conexión al abrir la interfaz seleccionada.')
      setSwitchingId(null)
    }
  }

  async function cambiarInterfazItem(item: ModeloInterfaceResumen, nextSelector: string) {
    if (!nextSelector || nextSelector === item.interfaceSelector || updatingId || switchingId) {
      return
    }
    const eraConsulta = CONSULTA_MODES.has(item.interfaceMode)
    setUpdatingId(item.residencyId)
    setErrorMsg(null)
    setOkMsg(null)
    try {
      const resp = await fetch('/api/modelo-demo/update-interface', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          residencyId: item.residencyId,
          interfaceMode: nextSelector,
        }),
      })
      const data = (await resp.json().catch(() => null)) as {
        ok?: boolean
        error?: string
        interfaceMode?: ModeloInterfaceResumen['interfaceMode']
        interfaceSelector?: string
        especialidadClinica?: EspecialidadClinica
        label?: string
      } | null

      if (!resp.ok || !data?.ok || !data.interfaceMode || !data.interfaceSelector) {
        setErrorMsg(data?.error || 'No se pudo cambiar la interfaz asignada.')
        setUpdatingId(null)
        return
      }

      const nextMode = data.interfaceMode
      const nextSelectorConfirmado = data.interfaceSelector
      const nextEspecialidad = data.especialidadClinica ?? item.especialidadClinica

      setOverrides((prev) => ({
        ...prev,
        [item.residencyId]: {
          ...prev[item.residencyId],
          interfaceMode: nextMode,
          interfaceSelector: nextSelectorConfirmado,
          especialidadClinica: nextEspecialidad,
        },
      }))

      const esConsultaAhora = CONSULTA_MODES.has(nextMode)
      if (eraConsulta !== esConsultaAhora) {
        if (esConsultaAhora) {
          setConsultasAbierto(true)
        } else {
          setIngresadosAbierto(true)
        }
      }

      const destinoLabel =
        data.label ||
        etiquetaInterfazResidencia({
          interfaceMode: nextMode,
          name: item.name,
          specialty: item.specialty,
          slug: item.slug,
          surgicalStatsExtra: { especialidadClinica: nextEspecialidad },
        })
      setOkMsg(
        eraConsulta !== esConsultaAhora
          ? `Interfaz de "${etiquetaLimpia(item)}" actualizada a ${destinoLabel} y movida a ${esConsultaAhora ? 'Consultas' : 'Pacientes Ingresados'}.`
          : `Interfaz de "${etiquetaLimpia(item)}" actualizada a ${destinoLabel}.`
      )
      router.refresh()
    } catch {
      setErrorMsg('Error de conexión al guardar la interfaz asignada.')
    } finally {
      setUpdatingId(null)
    }
  }

  async function guardarNombreItem(item: ModeloInterfaceResumen) {
    if (savingNameId || switchingId || updatingId) return
    const nextName = nameDraft.trim()
    const nextSpecialty = specialtyDraft.trim()
    if (nextName.length < 2) {
      setErrorMsg('El nombre debe tener al menos 2 caracteres.')
      return
    }
    if (nextSpecialty.length < 2) {
      setErrorMsg('La especialidad debe tener al menos 2 caracteres.')
      return
    }
    setSavingNameId(item.residencyId)
    setErrorMsg(null)
    setOkMsg(null)
    try {
      const resp = await fetch('/api/residencia/rename', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          residencyId: item.residencyId,
          name: nextName,
          specialty: nextSpecialty,
        }),
      })
      const data = (await resp.json().catch(() => null)) as {
        ok?: boolean
        error?: string
        name?: string
        specialty?: string
      } | null
      if (!resp.ok || !data?.ok || !data.name || !data.specialty) {
        setErrorMsg(data?.error || 'No se pudo cambiar el nombre.')
        return
      }
      setOverrides((prev) => ({
        ...prev,
        [item.residencyId]: {
          ...prev[item.residencyId],
          name: data.name,
          specialty: data.specialty,
        },
      }))
      setEditingNameId(null)
      setOkMsg(`Nombre actualizado a "${data.name}".`)
      router.refresh()
    } catch {
      setErrorMsg('Error de conexión al cambiar el nombre.')
    } finally {
      setSavingNameId(null)
    }
  }

  function renderFila(item: ModeloInterfaceResumen, tone: 'teal' | 'blue') {
    const cargandoAbrir = switchingId === item.residencyId
    const cargandoGuardar = updatingId === item.residencyId
    const cargandoNombre = savingNameId === item.residencyId
    const editandoNombre = editingNameId === item.residencyId
    const ocupado = Boolean(switchingId || updatingId || savingNameId)
    const esActiva = activaActual?.residencyId === item.residencyId
    const tieneNombreEditado = Boolean(overrides[item.residencyId]?.name)
    const nombre = etiquetaLimpia(item, tieneNombreEditado)
    const selectorValue = item.interfaceSelector
    const interfazLabel = etiquetaInterfazResidencia({
      interfaceMode: item.interfaceMode,
      name: item.name,
      specialty: item.specialty,
      slug: item.slug,
      surgicalStatsExtra: { especialidadClinica: item.especialidadClinica },
    })

    const activeRowClass =
      tone === 'teal'
        ? 'bg-teal-50/70 dark:bg-teal-950/30'
        : 'bg-blue-50/70 dark:bg-blue-950/30'
    const btnClass =
      tone === 'teal'
        ? 'bg-teal-600 hover:bg-teal-700 text-white'
        : 'bg-blue-600 hover:bg-blue-700 text-white'
    const badgeClass =
      tone === 'teal'
        ? 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/50 dark:text-teal-200 dark:border-teal-800'
        : 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/50 dark:text-blue-200 dark:border-blue-800'
    const focusClass =
      tone === 'teal' ? 'focus:ring-teal-500 focus:border-teal-500' : 'focus:ring-blue-500 focus:border-blue-500'

    return (
      <div
        key={item.residencyId}
        className={`w-full px-5 sm:px-6 py-4 space-y-3 transition-colors ${
          esActiva ? activeRowClass : 'hover:bg-slate-50/70 dark:hover:bg-slate-700/25'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {editandoNombre ? (
              <div className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={nameDraft}
                    maxLength={100}
                    aria-label={`Nuevo nombre para ${nombre}`}
                    placeholder="Nombre (ej. Medicina Estética)"
                    onChange={(e) => setNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        void guardarNombreItem(item)
                      } else if (e.key === 'Escape') {
                        setEditingNameId(null)
                      }
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <input
                    type="text"
                    value={specialtyDraft}
                    maxLength={80}
                    aria-label={`Nueva especialidad para ${nombre}`}
                    placeholder="Especialidad (ej. Medicina Estética)"
                    onChange={(e) => setSpecialtyDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        void guardarNombreItem(item)
                      } else if (e.key === 'Escape') {
                        setEditingNameId(null)
                      }
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={cargandoNombre}
                    onClick={() => void guardarNombreItem(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
                  >
                    {cargandoNombre ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Check className="w-3 h-3" />
                    )}
                    Guardar
                  </button>
                  <button
                    type="button"
                    disabled={cargandoNombre}
                    onClick={() => setEditingNameId(null)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-600 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-60"
                  >
                    <X className="w-3 h-3" />
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{nombre}</p>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap ${badgeClass}`}
                  >
                    {interfazLabel}
                  </span>
                  <button
                    type="button"
                    disabled={ocupado}
                    onClick={() => {
                      setNameDraft(item.name)
                      setSpecialtyDraft(item.specialty)
                      setEditingNameId(item.residencyId)
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/60 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Pencil className="w-2.5 h-2.5" />
                    Cambiar nombre
                  </button>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {item.description ?? DESCRIPCION_POR_SLUG[item.slug] ?? item.specialty}
                </p>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <label className="sr-only" htmlFor={`modelo-interfaz-${item.residencyId}`}>
              Interfaz asignada para {nombre}
            </label>
            <select
              id={`modelo-interfaz-${item.residencyId}`}
              aria-label={`Interfaz asignada para ${nombre}`}
              value={selectorValue}
              disabled={ocupado}
              onChange={(e) => void cambiarInterfazItem(item, e.target.value)}
              className={`w-full appearance-none pl-3 pr-9 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 disabled:opacity-60 cursor-pointer ${focusClass}`}
            >
              <optgroup label="Consultas / Ambulatorio">
                {OPCIONES_INTERFAZ_CONSULTAS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Pacientes Ingresados / Sala">
                {OPCIONES_INTERFAZ_HOSPITALIZACION.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </optgroup>
            </select>
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400">
              {cargandoGuardar ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </span>
          </div>

          <button
            type="button"
            disabled={ocupado}
            onClick={() => void abrirInterfaz(item.residencyId)}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-60 ${btnClass}`}
          >
            {cargandoAbrir ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Abriendo</span>
              </>
            ) : (
              <>
                <span>Abrir</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 py-2">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
            Modelo de Presentación por Interfaz
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Abre cualquiera de los dos bloques para elegir la especialidad o cambiar su interfaz asignada.
          </p>
        </div>

        {activaActual && (
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Volver a {etiquetaLimpia(activaActual)}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>

      {okMsg && (
        <div className="px-4 py-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-sm text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{okMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setOkMsg(null)}
            aria-label="Cerrar notificación"
            className="p-1 rounded-md hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="px-4 py-3 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-800 dark:text-rose-200 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Cerrar error"
            className="p-1 rounded-md hover:bg-rose-100 dark:hover:bg-rose-900/50 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        {/* COLUMNA 1: CONSULTAS */}
        <section className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
          <button
            type="button"
            aria-expanded={consultasAbierto}
            onClick={() => setConsultasAbierto((v) => !v)}
            className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left hover:bg-slate-50/80 dark:hover:bg-slate-700/30 transition-colors cursor-pointer"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200/80 dark:border-teal-800/80 flex items-center justify-center text-teal-700 dark:text-teal-300 shrink-0">
                <Stethoscope className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Consultas</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  Atención ambulatoria · {consultasList.length} especialidades
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
              <span>{consultasAbierto ? 'Ocultar' : 'Abrir'}</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  consultasAbierto ? 'rotate-0' : '-rotate-90'
                }`}
              />
            </span>
          </button>

          {consultasAbierto && (
            <div className="border-t border-slate-200 dark:border-slate-700 divide-y divide-slate-200 dark:divide-slate-700">
              {consultasList.map((item) => renderFila(item, 'teal'))}
            </div>
          )}
        </section>

        {/* COLUMNA 2: PACIENTES INGRESADOS */}
        <section className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
          <button
            type="button"
            aria-expanded={ingresadosAbierto}
            onClick={() => setIngresadosAbierto((v) => !v)}
            className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left hover:bg-slate-50/80 dark:hover:bg-slate-700/30 transition-colors cursor-pointer"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200/80 dark:border-blue-800/80 flex items-center justify-center text-blue-700 dark:text-blue-300 shrink-0">
                <BedDouble className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Pacientes Ingresados
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  Hospitalización, sala y urgencias · {ingresadosList.length} especialidades
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
              <span>{ingresadosAbierto ? 'Ocultar' : 'Abrir'}</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  ingresadosAbierto ? 'rotate-0' : '-rotate-90'
                }`}
              />
            </span>
          </button>

          {ingresadosAbierto && (
            <div className="border-t border-slate-200 dark:border-slate-700 divide-y divide-slate-200 dark:divide-slate-700">
              {ingresadosList.map((item) => renderFila(item, 'blue'))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

