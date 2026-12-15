'use client'

import { useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ChevronDown,
  ClipboardList,
  Highlighter,
  Pencil,
  Plus,
  X,
} from 'lucide-react'
import {
  actualizarResumenEmergenciaDashboard,
  crearPacienteDesdeListadoEmergencia,
} from '@/app/dashboard/paciente/[id]/actions-clinicas'
import { toggleResaltadoEmergencia } from '@/app/dashboard/actions-servicio'
import { etiquetaRolClinico } from '@/lib/consultas-auth'
import {
  ESPECIALIDADES_EMERGENCIA,
  ESTADOS_CLINICOS_EMERGENCIA,
  NIVELES_TRIAJE_EMERGENCIA,
} from '@/lib/emergencia-constants'
import { renderTextoClinico } from '@/lib/texto-clinico'

export type EpisodioEmergenciaTabla = {
  id: string
  room: string | null
  bed: string | null
  admissionDate: Date | string
  primaryDiagnosis: string | null
  chiefComplaint: string | null
  patient: {
    firstName: string
    lastName: string
    age: number | string | null
    expedienteNumber: string
  }
  emergencyProfile?: {
    amc: string | null
    specialty: string | null
    relevantLabsStudies: string | null
    interestsPending: string | null
    triageLevel: string
    clinicalStatus: string
    updatedBy?: string | null
    updatedByName?: string | null
    updatedByRole?: string | null
    updatedAt?: string | null
  } | null
}

function fmtModificacion(fecha?: string | null): string {
  if (!fecha) return ''
  return new Date(fecha).toLocaleString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function fmtTiempoIngreso(
  fecha: Date | string,
  ahoraIso?: string
): { duracion: string | null; fechaStr: string } {
  const f = new Date(fecha)
  const fechaStr = f.toLocaleString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
  if (!ahoraIso) return { duracion: null, fechaStr }
  const refMs = new Date(ahoraIso).getTime()
  const diffMs = Math.max(0, refMs - f.getTime())
  const totalMin = Math.floor(diffMs / 60000)
  const dias = Math.floor(totalMin / (60 * 24))
  const horas = Math.floor((totalMin % (60 * 24)) / 60)
  if (dias >= 1) return { duracion: `${dias}d ${horas}h`, fechaStr }
  if (horas >= 1) return { duracion: `${horas}h`, fechaStr }
  return { duracion: `${Math.max(1, totalMin)}m`, fechaStr }
}

function fechaHoraLocalActual(): string {
  const ahora = new Date()
  const local = new Date(ahora.getTime() - ahora.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 16)
}

function aplicarResaltadoEnTextarea(
  formEl: HTMLFormElement | null,
  fieldName: string
) {
  if (!formEl) return
  const el = formEl.elements.namedItem(fieldName)
  if (!(el instanceof HTMLTextAreaElement)) return
  const start = el.selectionStart ?? el.value.length
  const end = el.selectionEnd ?? el.value.length
  const seleccionado = el.value.slice(start, end)
  const insercion = seleccionado ? `==${seleccionado}==` : '==texto=='
  el.value = el.value.slice(0, start) + insercion + el.value.slice(end)
  el.focus()
  const cursorPos = seleccionado
    ? start + insercion.length
    : start + 2
  const cursorEnd = seleccionado ? cursorPos : start + insercion.length - 2
  el.setSelectionRange(cursorPos, cursorEnd)
}

export function EmergenciaTablaPanel({
  episodes,
  puedeEditar,
  ahoraIso = '',
  resaltadosIds = [],
  serviceType = 'propio',
}: {
  episodes: EpisodioEmergenciaTabla[]
  puedeEditar: boolean
  ahoraIso?: string
  resaltadosIds?: string[]
  serviceType?: 'propio' | 'interconsulta'
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [abierto, setAbierto] = useState(false)
  const [creando, setCreando] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [resaltadoOverrides, setResaltadoOverrides] = useState<Record<string, boolean>>({})
  const [createTriage, setCreateTriage] = useState<string>('Emergencia')
  const [createStatus, setCreateStatus] = useState<string>('En observación')
  const [editTriage, setEditTriage] = useState<string>('Emergencia')
  const [editStatus, setEditStatus] = useState<string>('En observación')

  const createFormRef = useRef<HTMLFormElement>(null)
  const editFormRef = useRef<HTMLFormElement>(null)

  const resaltadoDe = (episodeId: string): boolean => {
    if (episodeId in resaltadoOverrides) return resaltadoOverrides[episodeId]
    return resaltadosIds.includes(episodeId)
  }

  const ordenados = [...episodes].sort((a, b) => {
    const rA = (a.room ?? '').trim()
    const rB = (b.room ?? '').trim()
    const c1 = rA.localeCompare(rB, undefined, { numeric: true, sensitivity: 'base' })
    if (c1 !== 0) return c1
    return (a.bed ?? '').trim().localeCompare((b.bed ?? '').trim(), undefined, {
      numeric: true,
      sensitivity: 'base',
    })
  })

  const handleSave = (formData: FormData) => {
    setErrorMsg(null)
    startTransition(async () => {
      const res = await actualizarResumenEmergenciaDashboard(formData)
      if (!res.ok) {
        setErrorMsg(res.error ?? 'No se pudo actualizar el paciente en Emergencia.')
        return
      }
      setEditId(null)
      router.refresh()
    })
  }

  const handleCreate = (formData: FormData) => {
    setErrorMsg(null)
    startTransition(async () => {
      const res = await crearPacienteDesdeListadoEmergencia(formData)
      if (!res.ok) {
        setErrorMsg(res.error ?? 'No se pudo agregar el paciente al listado.')
        return
      }
      createFormRef.current?.reset()
      setCreando(false)
      router.refresh()
    })
  }

  const handleToggleResaltar = (episodeId: string) => {
    setErrorMsg(null)
    const estabaResaltado = resaltadoDe(episodeId)
    setResaltadoOverrides((prev) => ({ ...prev, [episodeId]: !estabaResaltado }))

    const fd = new FormData()
    fd.set('episodeId', episodeId)
    startTransition(async () => {
      const res = await toggleResaltadoEmergencia(fd)
      if (!res.ok) {
        setResaltadoOverrides((prev) => {
          const next = { ...prev }
          delete next[episodeId]
          return next
        })
        setErrorMsg(res.error ?? 'No se pudo guardar el resaltado.')
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl mb-6 overflow-hidden">
      <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50/70 dark:hover:bg-slate-700/30">
        <button
          type="button"
          onClick={() => setAbierto((v) => !v)}
          aria-expanded={abierto}
          className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
        >
          <ChevronDown
            className={`w-4 h-4 text-slate-500 transition-transform shrink-0 ${
              abierto ? 'rotate-0' : '-rotate-90'
            }`}
          />
          <ClipboardList className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm md:text-base font-bold text-slate-900 dark:text-white">
              Listado General de Pacientes en Emergencia ({ordenados.length})
            </h2>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {puedeEditar && (
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null)
                const next = !creando
                setCreando(next)
                if (next) {
                  setAbierto(true)
                  setEditId(null)
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer whitespace-nowrap"
            >
              {creando ? (
                <>
                  <X className="w-3.5 h-3.5" />
                  <span>Cerrar</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agregar paciente</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setAbierto((v) => !v)}
            className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer px-1"
          >
            {abierto ? 'Ocultar' : 'Expandir tabla'}
          </button>
        </div>
      </div>

      {abierto && (
        <div className="border-t border-slate-200 dark:border-slate-700">
          {errorMsg && (
            <div className="mx-4 mt-3 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {errorMsg}
            </div>
          )}

          {creando && puedeEditar && (
            <form
              ref={createFormRef}
              action={handleCreate}
              className="p-4 bg-rose-50/40 dark:bg-rose-950/15 border-b border-slate-200 dark:border-slate-700 space-y-3"
            >
              <input type="hidden" name="serviceType" value={serviceType} />
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                  Nuevo paciente con datos del listado ({serviceType === 'interconsulta' ? 'Sala de emergencia polivalente' : 'Servicio de emergencia'})
                </h3>
                <button
                  type="button"
                  onClick={() => setCreando(false)}
                  className="text-slate-500 hover:text-slate-700 cursor-pointer p-1"
                  aria-label="Cerrar formulario"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Área / Cubículo
                  </label>
                  <input
                    name="room"
                    placeholder="TS 1 / Obs"
                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Cama
                  </label>
                  <input
                    name="bed"
                    placeholder="1"
                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Fecha y hora de ingreso
                  </label>
                  <input
                    type="datetime-local"
                    name="admissionDate"
                    defaultValue={fechaHoraLocalActual()}
                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    AMC
                  </label>
                  <input
                    name="amc"
                    placeholder="Código / AMC"
                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Nombres *
                  </label>
                  <input
                    name="firstName"
                    required
                    placeholder="Nombres"
                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Apellidos *
                  </label>
                  <input
                    name="lastName"
                    required
                    placeholder="Apellidos"
                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Edad
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={130}
                    name="age"
                    placeholder="Años"
                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Sexo
                  </label>
                  <select
                    name="sex"
                    defaultValue="Masculino"
                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="Masculino">Masculino</option>
                    <option value="Femenino">Femenino</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    No. Expediente
                  </label>
                  <input
                    name="expedienteNumber"
                    placeholder="Auto si vacío"
                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Especialidad
                  </label>
                  <select
                    name="specialty"
                    defaultValue="Emergenciología"
                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    {ESPECIALIDADES_EMERGENCIA.map((esp) => (
                      <option key={esp} value={esp}>
                        {esp}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Triaje
                  </label>
                  <select
                    name="triageLevel"
                    value={createTriage}
                    onChange={(e) => setCreateTriage(e.target.value)}
                    className={`w-full px-2 py-1.5 border rounded text-xs ${
                      createTriage === 'Trauma Shock'
                        ? 'border-red-500 bg-red-50 text-red-700 font-bold dark:bg-red-950/50 dark:border-red-700 dark:text-red-300'
                        : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
                    }`}
                  >
                    {NIVELES_TRIAJE_EMERGENCIA.map((nv) => (
                      <option
                        key={nv}
                        value={nv}
                        className={nv === 'Trauma Shock' ? 'text-red-600 font-bold' : ''}
                      >
                        {nv}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Estado
                  </label>
                  <select
                    name="clinicalStatus"
                    value={createStatus}
                    onChange={(e) => setCreateStatus(e.target.value)}
                    className={`w-full px-2 py-1.5 border rounded text-xs ${
                      createStatus === 'Trauma Shock'
                        ? 'border-red-500 bg-red-50 text-red-700 font-bold dark:bg-red-950/50 dark:border-red-700 dark:text-red-300'
                        : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
                    }`}
                  >
                    {ESTADOS_CLINICOS_EMERGENCIA.map((st) => (
                      <option
                        key={st}
                        value={st}
                        className={st === 'Trauma Shock' ? 'text-red-600 font-bold' : ''}
                      >
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Residente
                  </label>
                  <input
                    name="attendingDoctor"
                    placeholder="Dr./Dra. residente"
                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    MA que recibió
                  </label>
                  <input
                    name="admittingDoctor"
                    placeholder="Dr./Dra. médico asistente"
                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                      Diagnóstico (Enter = nueva línea)
                    </label>
                    <button
                      type="button"
                      onClick={() => aplicarResaltadoEnTextarea(createFormRef.current, 'primaryDiagnosis')}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold cursor-pointer"
                    >
                      <Highlighter className="w-2.5 h-2.5" />
                      <span>Resaltar</span>
                    </button>
                  </div>
                  <textarea
                    name="primaryDiagnosis"
                    rows={2}
                    placeholder="Diagnóstico principal..."
                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-[#1D4ED8] dark:text-[#60A5FA] font-semibold"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                      Analíticas y estudios relevantes
                    </label>
                    <button
                      type="button"
                      onClick={() => aplicarResaltadoEnTextarea(createFormRef.current, 'relevantLabsStudies')}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold cursor-pointer"
                    >
                      <Highlighter className="w-2.5 h-2.5" />
                      <span>Resaltar</span>
                    </button>
                  </div>
                  <textarea
                    name="relevantLabsStudies"
                    rows={2}
                    placeholder="Hb, Cr, Rx, TAC..."
                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                      Pendientes / Interés
                    </label>
                    <button
                      type="button"
                      onClick={() => aplicarResaltadoEnTextarea(createFormRef.current, 'interestsPending')}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold cursor-pointer"
                    >
                      <Highlighter className="w-2.5 h-2.5" />
                      <span>Resaltar</span>
                    </button>
                  </div>
                  <textarea
                    name="interestsPending"
                    rows={2}
                    placeholder="Interconsultas, estudios..."
                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    name="highlight"
                    className="rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                  />
                  <span>Resaltar paciente en el listado</span>
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCreando(false)}
                    className="px-3 py-1.5 rounded text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="px-4 py-1.5 rounded text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-50"
                  >
                    {isPending ? 'Agregando...' : 'Agregar al Listado'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {ordenados.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Aún no hay pacientes en esta lista de Emergencia. Usa el botón &ldquo;+ Agregar paciente&rdquo; para registrarlo directamente.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold">
                    <th className="px-3 py-2.5 whitespace-nowrap">Cama</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Tiempo de ingreso</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">AMC</th>
                    <th className="px-3 py-2.5">Nombre y Apellido</th>
                    <th className="px-3 py-2.5">Especialidad</th>
                    <th className="px-3 py-2.5">Diagnóstico</th>
                    <th className="px-3 py-2.5">Analíticas y estudios relevantes</th>
                    <th className="px-3 py-2.5">Pendientes / Interés</th>
                    <th className="px-2 py-2.5 text-right whitespace-nowrap w-16">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {ordenados.map((ep) => {
                    const estaEditando = editId === ep.id
                    const estaResaltado = resaltadoDe(ep.id)
                    const prof = ep.emergencyProfile
                    const camaLabel = `${ep.room || '—'}${ep.bed ? ` · ${ep.bed}` : ''}`

                    if (estaEditando && puedeEditar) {
                      return (
                        <tr key={ep.id} className="bg-rose-50/40 dark:bg-rose-950/10">
                          <td colSpan={9} className="p-3.5">
                            <form ref={editFormRef} action={handleSave} className="space-y-3">
                              <input type="hidden" name="episodeId" value={ep.id} />
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-bold text-slate-900 dark:text-white">
                                  Editando: {ep.patient.firstName} {ep.patient.lastName}
                                </p>
                                <button
                                  type="button"
                                  onClick={() => setEditId(null)}
                                  className="text-slate-500 hover:text-slate-700 cursor-pointer p-1"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                                <div className="grid grid-cols-2 gap-1.5">
                                  <div>
                                    <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                                      Área / Cubículo
                                    </label>
                                    <input
                                      name="room"
                                      defaultValue={ep.room ?? ''}
                                      placeholder="TS 1 / Obs"
                                      className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                                      Cama
                                    </label>
                                    <input
                                      name="bed"
                                      defaultValue={ep.bed ?? ''}
                                      placeholder="1"
                                      className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                                    />
                                  </div>
                                </div>

                                <div>
                                  <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                                    AMC
                                  </label>
                                  <input
                                    name="amc"
                                    defaultValue={prof?.amc ?? ''}
                                    placeholder="Código / AMC..."
                                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                                    Especialidad
                                  </label>
                                  <select
                                    name="specialty"
                                    defaultValue={prof?.specialty ?? 'Emergenciología'}
                                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                                  >
                                    {ESPECIALIDADES_EMERGENCIA.map((esp) => (
                                      <option key={esp} value={esp}>
                                        {esp}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <div className="grid grid-cols-2 gap-1.5">
                                  <div>
                                    <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                                      Triaje
                                    </label>
                                    <select
                                      name="triageLevel"
                                      value={editTriage}
                                      onChange={(e) => setEditTriage(e.target.value)}
                                      className={`w-full px-2 py-1.5 border rounded text-xs ${
                                        editTriage === 'Trauma Shock'
                                          ? 'border-red-500 bg-red-50 text-red-700 font-bold dark:bg-red-950/50 dark:border-red-700 dark:text-red-300'
                                          : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
                                      }`}
                                    >
                                      {NIVELES_TRIAJE_EMERGENCIA.map((nv) => (
                                        <option
                                          key={nv}
                                          value={nv}
                                          className={nv === 'Trauma Shock' ? 'text-red-600 font-bold' : ''}
                                        >
                                          {nv}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div>
                                    <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                                      Estado
                                    </label>
                                    <select
                                      name="clinicalStatus"
                                      value={editStatus}
                                      onChange={(e) => setEditStatus(e.target.value)}
                                      className={`w-full px-2 py-1.5 border rounded text-xs ${
                                        editStatus === 'Trauma Shock'
                                          ? 'border-red-500 bg-red-50 text-red-700 font-bold dark:bg-red-950/50 dark:border-red-700 dark:text-red-300'
                                          : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
                                      }`}
                                    >
                                      {ESTADOS_CLINICOS_EMERGENCIA.map((st) => (
                                        <option
                                          key={st}
                                          value={st}
                                          className={st === 'Trauma Shock' ? 'text-red-600 font-bold' : ''}
                                        >
                                          {st}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
                                <div>
                                  <div className="flex items-center justify-between mb-0.5">
                                    <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                                      Diagnóstico (Enter = nueva línea)
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => aplicarResaltadoEnTextarea(editFormRef.current, 'primaryDiagnosis')}
                                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold cursor-pointer"
                                    >
                                      <Highlighter className="w-2.5 h-2.5" />
                                      <span>Resaltar</span>
                                    </button>
                                  </div>
                                  <textarea
                                    name="primaryDiagnosis"
                                    rows={2}
                                    defaultValue={ep.primaryDiagnosis ?? ep.chiefComplaint ?? ''}
                                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-[#1D4ED8] dark:text-[#60A5FA] font-semibold"
                                  />
                                </div>
                                <div>
                                  <div className="flex items-center justify-between mb-0.5">
                                    <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                                      Analíticas y estudios relevantes
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => aplicarResaltadoEnTextarea(editFormRef.current, 'relevantLabsStudies')}
                                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold cursor-pointer"
                                    >
                                      <Highlighter className="w-2.5 h-2.5" />
                                      <span>Resaltar</span>
                                    </button>
                                  </div>
                                  <textarea
                                    name="relevantLabsStudies"
                                    rows={2}
                                    defaultValue={prof?.relevantLabsStudies ?? ''}
                                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                                  />
                                </div>
                                <div>
                                  <div className="flex items-center justify-between mb-0.5">
                                    <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                                      Pendientes / Interés
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => aplicarResaltadoEnTextarea(editFormRef.current, 'interestsPending')}
                                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold cursor-pointer"
                                    >
                                      <Highlighter className="w-2.5 h-2.5" />
                                      <span>Resaltar</span>
                                    </button>
                                  </div>
                                  <textarea
                                    name="interestsPending"
                                    rows={2}
                                    defaultValue={prof?.interestsPending ?? ''}
                                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                                  />
                                </div>
                              </div>

                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditId(null)}
                                  className="px-3 py-1.5 rounded text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="submit"
                                  disabled={isPending}
                                  className="px-4 py-1.5 rounded text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-50"
                                >
                                  {isPending ? 'Guardando...' : 'Guardar Cambios'}
                                </button>
                              </div>
                            </form>
                          </td>
                        </tr>
                      )
                    }

                    const tiempo = fmtTiempoIngreso(ep.admissionDate, ahoraIso)
                    const esTraumaShock =
                      prof?.triageLevel === 'Trauma Shock' || prof?.clinicalStatus === 'Trauma Shock'

                    return (
                      <tr
                        key={ep.id}
                        className={`align-top transition-colors ${
                          estaResaltado
                            ? 'bg-amber-50/90 dark:bg-amber-950/30 border-l-4 border-l-amber-500 hover:bg-amber-100/80 dark:hover:bg-amber-950/45'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-700/30'
                        }`}
                      >
                        <td className="px-3 py-2.5 font-bold text-slate-900 dark:text-white whitespace-nowrap tabular-nums">
                          {camaLabel}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                          {tiempo.duracion ? (
                            <>
                              <strong className="font-bold text-slate-900 dark:text-white">
                                {tiempo.duracion}
                              </strong>
                              {' · '}
                              <span>{tiempo.fechaStr}</span>
                            </>
                          ) : (
                            <span>{tiempo.fechaStr}</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-slate-800 dark:text-slate-100 whitespace-nowrap tabular-nums">
                          {prof?.amc?.trim() || '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          <Link
                            href={`/dashboard/paciente/${ep.id}?vista=interconsulta`}
                            className="font-bold text-slate-900 dark:text-white hover:text-rose-700 dark:hover:text-rose-300 hover:underline"
                          >
                            {ep.patient.firstName} {ep.patient.lastName}
                          </Link>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {ep.patient.age ? `${ep.patient.age} años · ` : ''}Exp: {ep.patient.expedienteNumber}
                          </span>
                          {prof?.updatedByName && (
                            <span className="block text-[10px] text-slate-400 dark:text-slate-500 tabular-nums mt-0.5">
                              Modif.: {prof.updatedByName}
                              {prof.updatedByRole ? ` (${etiquetaRolClinico(prof.updatedByRole)})` : ''}
                              {prof.updatedAt ? ` · ${fmtModificacion(prof.updatedAt)}` : ''}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700 dark:text-slate-200">
                          <span className="font-semibold block">{prof?.specialty?.trim() || 'Emergenciología'}</span>
                          <span
                            className={`inline-block text-[11px] mt-0.5 ${
                              esTraumaShock
                                ? 'text-red-600 dark:text-red-400 font-extrabold bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-1.5 py-0.5 rounded'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {prof?.triageLevel === 'Trauma Shock'
                              ? 'Trauma Shock'
                              : prof?.clinicalStatus === 'Trauma Shock'
                                ? `${prof?.triageLevel ?? 'Emergencia'} · Trauma Shock`
                                : prof?.triageLevel ?? 'Emergencia'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 max-w-xs whitespace-pre-wrap font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
                          {renderTextoClinico(ep.primaryDiagnosis || ep.chiefComplaint || 'Sin diagnóstico')}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700 dark:text-slate-200 whitespace-pre-wrap max-w-xs tabular-nums">
                          {prof?.relevantLabsStudies?.trim()
                            ? renderTextoClinico(prof.relevantLabsStudies.trim())
                            : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700 dark:text-slate-200 whitespace-pre-wrap max-w-xs">
                          {prof?.interestsPending?.trim()
                            ? renderTextoClinico(prof.interestsPending.trim())
                            : '—'}
                        </td>
                        <td className="px-2 py-2.5 text-right whitespace-nowrap">
                          {puedeEditar && (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleToggleResaltar(ep.id)}
                                title={estaResaltado ? 'Quitar resaltado' : 'Resaltar paciente'}
                                aria-label={estaResaltado ? 'Quitar resaltado' : 'Resaltar paciente'}
                                className={`p-1.5 rounded border cursor-pointer transition-colors ${
                                  estaResaltado
                                    ? 'bg-amber-200 border-amber-400 text-amber-950 dark:bg-amber-600/40 dark:border-amber-500 dark:text-amber-100'
                                    : 'border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-300 hover:bg-amber-50 hover:text-amber-700 dark:hover:bg-slate-700'
                                }`}
                              >
                                <Highlighter className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditId(ep.id)
                                  setEditTriage(prof?.triageLevel ?? 'Emergencia')
                                  setEditStatus(prof?.clinicalStatus ?? 'En observación')
                                  setCreando(false)
                                }}
                                title="Editar fila"
                                aria-label="Editar paciente"
                                className="p-1.5 rounded border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
