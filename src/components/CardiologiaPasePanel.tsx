'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronDown, HeartPulse, Pencil, X } from 'lucide-react'
import { actualizarPaseCardiologiaDashboard } from '@/app/dashboard/actions-servicio'
import { etiquetaRolClinico } from '@/lib/consultas-auth'
import {
  AREAS_CARDIOLOGIA,
  inferirAreaCardiologia,
  type AreaCardiologia,
  type CardiologiaPaseMeta,
} from '@/lib/cardiologia-constants'

export type EpisodioCardiologiaPase = {
  id: string
  serviceType?: string | null
  room: string | null
  bed: string | null
  primaryDiagnosis: string | null
  secondaryDiagnoses?: string | null
  chiefComplaint: string | null
  currentTreatment?: string | null
  patient: {
    firstName: string
    lastName: string
    age: number | string | null
    expedienteNumber: string
  }
  latestFevi?: {
    value: number
    recordedBy: string
    createdAt: string
  } | null
  latestVital?: {
    systolic: number | null
    diastolic: number | null
    heartRate: number | null
    respiratoryRate: number | null
    temperature: number | null
    oxygenSat: number | null
    createdAt: string
  } | null
}

function fmtFechaHora(iso?: string | null): string {
  if (!iso) return ''
  return new Date(iso).toLocaleString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function CardiologiaPasePanel({
  episodes,
  paseMap,
  puedeEditar,
  ahoraIso = '',
}: {
  episodes: EpisodioCardiologiaPase[]
  paseMap: Record<string, CardiologiaPaseMeta>
  puedeEditar: boolean
  ahoraIso?: string
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [editId, setEditId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const fechaHoy = ahoraIso
    ? new Date(ahoraIso).toLocaleDateString('es-DO', {
        timeZone: 'America/Santo_Domingo',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    : ''

  const grupos: Record<AreaCardiologia, EpisodioCardiologiaPase[]> = {
    UCI: [],
    Planta: [],
    Observación: [],
  }

  for (const ep of episodes) {
    const meta = paseMap[ep.id]
    const area = meta?.areaGrupo ?? inferirAreaCardiologia(ep.room)
    grupos[area].push(ep)
  }

  for (const area of AREAS_CARDIOLOGIA) {
    grupos[area].sort((a, b) => {
      const locA = `${a.room ?? ''} ${a.bed ?? ''}`.trim()
      const locB = `${b.room ?? ''} ${b.bed ?? ''}`.trim()
      return locA.localeCompare(locB, undefined, { numeric: true, sensitivity: 'base' })
    })
  }

  const handleGuardar = (formData: FormData) => {
    setErrorMsg(null)
    startTransition(async () => {
      const res = await actualizarPaseCardiologiaDashboard(formData)
      if (!res.ok) {
        setErrorMsg(res.error ?? 'No se pudo actualizar la fila del pase de visita.')
        return
      }
      setEditId(null)
      router.refresh()
    })
  }

  return (
    <details className="group bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden mb-6">
      <summary className="list-none cursor-pointer px-4 py-3.5 flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-900/50 group-open:border-b border-slate-200 dark:border-slate-700 [&::-webkit-details-marker]:hidden">
        <div className="flex items-center gap-2 min-w-0">
          <ChevronDown className="w-4 h-4 text-slate-500 transition-transform group-open:rotate-0 -rotate-90 shrink-0" />
          <HeartPulse className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            Pase de Visita · Cardiología
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            · {fechaHoy} · {episodes.length} paciente{episodes.length === 1 ? '' : 's'}
          </span>
        </div>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 group-open:hidden">
          Expandir
        </span>
      </summary>

      <div className="p-3 sm:p-4 space-y-5">
        {errorMsg && (
          <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex justify-between items-center">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg(null)} className="cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {episodes.length === 0 ? (
          <p className="text-center py-6 text-xs text-slate-400">
            No hay pacientes activos registrados en Cardiología.
          </p>
        ) : (
          AREAS_CARDIOLOGIA.map((area) => {
            const lista = grupos[area]
            if (lista.length === 0) return null

            return (
              <div
                key={area}
                className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden"
              >
                <div className="px-3.5 py-2 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                    {area}
                  </h3>
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                    {lista.length} paciente{lista.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="px-3 py-2 font-bold min-w-44">Ubicación · Paciente · FEVI</th>
                        <th className="px-3 py-2 font-bold min-w-64">Diagnósticos</th>
                        <th className="px-3 py-2 font-bold min-w-28 whitespace-nowrap">Signos Vitales</th>
                        <th className="px-3 py-2 font-bold min-w-64">Vigilancia, Medicación y Pendientes</th>
                        {puedeEditar && <th className="px-3 py-2 font-bold text-right">Editar</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                      {lista.map((ep) => {
                        const meta = paseMap[ep.id]
                        const editando = editId === ep.id
                        const areaActual = meta?.areaGrupo ?? inferirAreaCardiologia(ep.room)
                        const v = ep.latestVital
                        const taText =
                          v?.systolic && v?.diastolic ? `${v.systolic}/${v.diastolic}` : '—'

                        if (editando) {
                          return (
                            <tr key={ep.id} className="bg-rose-50/30 dark:bg-rose-950/10">
                              <td colSpan={puedeEditar ? 5 : 4} className="p-3">
                                <form action={handleGuardar} className="space-y-3">
                                  <input type="hidden" name="episodeId" value={ep.id} />
                                  <div className="flex items-center justify-between border-b border-rose-200 dark:border-rose-800 pb-2">
                                    <span className="font-bold text-slate-900 dark:text-white">
                                      Editando Pase: {ep.patient.firstName} {ep.patient.lastName}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setEditId(null)}
                                      className="text-slate-400 hover:text-slate-600 cursor-pointer"
                                    >
                                      <X className="w-4 h-4" />
                                    </button>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                                    <div>
                                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                        Área del Pase
                                      </label>
                                      <select
                                        name="areaGrupo"
                                        defaultValue={areaActual}
                                        className="w-full px-2 py-1.5 border rounded text-xs bg-white dark:bg-slate-900"
                                      >
                                        {AREAS_CARDIOLOGIA.map((a) => (
                                          <option key={a} value={a}>
                                            {a}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                        Ubicación / Sala
                                      </label>
                                      <input
                                        name="room"
                                        defaultValue={ep.room ?? ''}
                                        placeholder="Ej. UCI, IT 314, IT EMG"
                                        className="w-full px-2 py-1.5 border rounded text-xs bg-white dark:bg-slate-900"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                        Cama
                                      </label>
                                      <input
                                        name="bed"
                                        defaultValue={ep.bed ?? ''}
                                        placeholder="Ej. C1"
                                        className="w-full px-2 py-1.5 border rounded text-xs bg-white dark:bg-slate-900"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                        FEVI (%)
                                      </label>
                                      <input
                                        name="fevi"
                                        type="number"
                                        step="0.1"
                                        min={0}
                                        max={100}
                                        defaultValue={ep.latestFevi?.value ?? ''}
                                        placeholder="Ej. 47"
                                        className="w-full px-2 py-1.5 border rounded text-xs bg-white dark:bg-slate-900 tabular-nums"
                                      />
                                    </div>

                                    <div className="sm:col-span-2">
                                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                        Consentimiento / Nota clínica breve
                                      </label>
                                      <input
                                        name="consentimiento"
                                        defaultValue={meta?.consentimiento ?? ''}
                                        placeholder="Ej. Consentimiento firmado VMI"
                                        className="w-full px-2 py-1.5 border rounded text-xs bg-white dark:bg-slate-900"
                                      />
                                    </div>
                                    <div className="sm:col-span-2">
                                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                        Diagnóstico Principal
                                      </label>
                                      <input
                                        name="primaryDiagnosis"
                                        defaultValue={ep.primaryDiagnosis ?? ''}
                                        className="w-full px-2 py-1.5 border rounded text-xs bg-white dark:bg-slate-900"
                                      />
                                    </div>
                                    <div className="sm:col-span-4">
                                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                        Diagnósticos Secundarios (separados por //)
                                      </label>
                                      <textarea
                                        name="secondaryDiagnoses"
                                        rows={2}
                                        defaultValue={ep.secondaryDiagnoses ?? ''}
                                        className="w-full px-2 py-1.5 border rounded text-xs bg-white dark:bg-slate-900"
                                      />
                                    </div>

                                    {/* Signos Vitales */}
                                    <div className="sm:col-span-4 grid grid-cols-2 sm:grid-cols-6 gap-2 bg-slate-50 dark:bg-slate-900/60 p-2 rounded-lg border border-slate-200 dark:border-slate-700">
                                      <div>
                                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                          TA Sist.
                                        </label>
                                        <input
                                          name="systolic"
                                          type="number"
                                          defaultValue={v?.systolic ?? ''}
                                          placeholder="120"
                                          className="w-full px-2 py-1 border rounded text-xs bg-white dark:bg-slate-900"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                          TA Diast.
                                        </label>
                                        <input
                                          name="diastolic"
                                          type="number"
                                          defaultValue={v?.diastolic ?? ''}
                                          placeholder="80"
                                          className="w-full px-2 py-1 border rounded text-xs bg-white dark:bg-slate-900"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                          FC
                                        </label>
                                        <input
                                          name="heartRate"
                                          type="number"
                                          defaultValue={v?.heartRate ?? ''}
                                          placeholder="78"
                                          className="w-full px-2 py-1 border rounded text-xs bg-white dark:bg-slate-900"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                          FR
                                        </label>
                                        <input
                                          name="respiratoryRate"
                                          type="number"
                                          defaultValue={v?.respiratoryRate ?? ''}
                                          placeholder="18"
                                          className="w-full px-2 py-1 border rounded text-xs bg-white dark:bg-slate-900"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                          TEM (°C)
                                        </label>
                                        <input
                                          name="temperature"
                                          type="number"
                                          step="0.1"
                                          defaultValue={v?.temperature ?? ''}
                                          placeholder="36.5"
                                          className="w-full px-2 py-1 border rounded text-xs bg-white dark:bg-slate-900"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                          SAT (%)
                                        </label>
                                        <input
                                          name="oxygenSat"
                                          type="number"
                                          defaultValue={v?.oxygenSat ?? ''}
                                          placeholder="98"
                                          className="w-full px-2 py-1 border rounded text-xs bg-white dark:bg-slate-900"
                                        />
                                      </div>
                                    </div>

                                    <div className="sm:col-span-2">
                                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                        Vigilancia / Indicaciones
                                      </label>
                                      <input
                                        name="indicacionesVigilancia"
                                        defaultValue={
                                          meta?.indicacionesVigilancia || 'Vigilar TA, FR, FC, SAT'
                                        }
                                        className="w-full px-2 py-1.5 border rounded text-xs bg-white dark:bg-slate-900"
                                      />
                                    </div>
                                    <div className="sm:col-span-2">
                                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                        Medicación / Plan Actual
                                      </label>
                                      <textarea
                                        name="currentTreatment"
                                        rows={2}
                                        defaultValue={ep.currentTreatment ?? ''}
                                        placeholder="AAS 81mg, Clopidogrel 75mg, Atorvastatina 80mg..."
                                        className="w-full px-2 py-1.5 border rounded text-xs bg-white dark:bg-slate-900"
                                      />
                                    </div>
                                    <div className="sm:col-span-4">
                                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                        Pendientes Destacados
                                      </label>
                                      <input
                                        name="pendientesDestacados"
                                        defaultValue={meta?.pendientesDestacados ?? ''}
                                        placeholder="Ej. PDTE REPORTE HEMOCULTIVO, ECO TT, Repetir Proca HOY..."
                                        className="w-full px-2 py-1.5 border rounded text-xs bg-white dark:bg-slate-900"
                                      />
                                    </div>
                                  </div>

                                  <div className="flex justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setEditId(null)}
                                      className="px-3 py-1 border rounded text-xs font-semibold cursor-pointer"
                                    >
                                      Cancelar
                                    </button>
                                    <button
                                      type="submit"
                                      disabled={isPending}
                                      className="px-3.5 py-1 bg-rose-700 hover:bg-rose-800 text-white rounded text-xs font-bold cursor-pointer"
                                    >
                                      {isPending ? 'Guardando...' : 'Guardar Fila'}
                                    </button>
                                  </div>
                                </form>
                              </td>
                            </tr>
                          )
                        }

                        const diagnosticos = [
                          ep.primaryDiagnosis || ep.chiefComplaint,
                          ep.secondaryDiagnoses,
                        ]
                          .filter(Boolean)
                          .join(' // ')

                        return (
                          <tr
                            key={ep.id}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-700/30 align-top"
                          >
                            {/* 1. Ubicación + Nombre + Edad + FEVI + Consentimiento */}
                            <td className="px-3 py-2.5 space-y-1">
                              <p className="font-bold text-slate-900 dark:text-white tabular-nums">
                                {ep.room || 'Sin área'}
                                {ep.bed ? ` ${ep.bed}` : ''}
                              </p>
                              <div className="flex items-baseline justify-between gap-2">
                                <Link
                                  href={`/dashboard/paciente/${ep.id}`}
                                  className="font-bold text-blue-700 dark:text-blue-400 hover:underline"
                                >
                                  {ep.patient.firstName} {ep.patient.lastName}
                                </Link>
                                <span className="text-slate-600 dark:text-slate-300 font-semibold tabular-nums shrink-0">
                                  {ep.patient.age ? `${ep.patient.age}a` : '—'}
                                </span>
                              </div>
                              <p className="inline-block bg-amber-100/90 dark:bg-amber-900/40 text-amber-950 dark:text-amber-200 px-1.5 py-0.5 rounded font-bold tabular-nums">
                                FEVI:{' '}
                                {ep.latestFevi ? `${ep.latestFevi.value}%` : 'Pendiente'}
                              </p>
                              {meta?.consentimiento && (
                                <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                                  {meta.consentimiento}
                                </p>
                              )}
                            </td>

                            {/* 2. Diagnósticos */}
                            <td className="px-3 py-2.5 text-slate-800 dark:text-slate-100 leading-relaxed">
                              {diagnosticos || <span className="text-slate-400">Sin diagnóstico</span>}
                            </td>

                            {/* 3. Signos Vitales */}
                            <td className="px-3 py-2.5 tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-200 space-y-0.5">
                              <div>
                                <span className="font-bold text-slate-500">TA:</span> {taText}
                              </div>
                              <div>
                                <span className="font-bold text-slate-500">FC:</span>{' '}
                                {v?.heartRate ?? '—'}
                              </div>
                              <div>
                                <span className="font-bold text-slate-500">FR:</span>{' '}
                                {v?.respiratoryRate ?? '—'}
                              </div>
                              <div>
                                <span className="font-bold text-slate-500">TEM:</span>{' '}
                                {v?.temperature ?? '—'}
                              </div>
                              <div>
                                <span className="font-bold text-slate-500">SAT:</span>{' '}
                                {v?.oxygenSat !== null && v?.oxygenSat !== undefined
                                  ? `${v.oxygenSat}%`
                                  : '—'}
                              </div>
                            </td>

                            {/* 4. Vigilancia, Medicación y Pendientes */}
                            <td className="px-3 py-2.5 space-y-1.5">
                              <p className="font-semibold text-slate-800 dark:text-slate-100">
                                {meta?.indicacionesVigilancia || 'Vigilar TA, FR, FC, SAT'}
                              </p>
                              {ep.currentTreatment && (
                                <p className="text-slate-700 dark:text-slate-200 whitespace-pre-line leading-snug">
                                  {ep.currentTreatment}
                                </p>
                              )}
                              {meta?.pendientesDestacados && (
                                <p className="bg-amber-100/90 dark:bg-amber-900/40 text-amber-950 dark:text-amber-100 px-2 py-1 rounded font-bold">
                                  {meta.pendientesDestacados}
                                </p>
                              )}
                              {meta?.updatedAt && (
                                <p className="text-[10px] text-slate-500 dark:text-slate-400 pt-1 tabular-nums">
                                  Modif.: {meta.updatedByName ?? meta.updatedBy ?? 'Personal'}
                                  {meta.updatedByRole
                                    ? ` (${etiquetaRolClinico(meta.updatedByRole)})`
                                    : ''}
                                  {' · '}
                                  {fmtFechaHora(meta.updatedAt)}
                                </p>
                              )}
                            </td>

                            {puedeEditar && (
                              <td className="px-3 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => setEditId(ep.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-600 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>Editar</span>
                                </button>
                              </td>
                            )}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          })
        )}
      </div>
    </details>
  )
}
