'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ChevronDown, Pencil } from 'lucide-react'
import {
  type AntecedentesConsultaState,
  etiquetaRolClinico,
} from '@/lib/consultas-auth'
import { guardarAntecedentesConsulta } from '@/app/dashboard/consultas/actions'
import { useSeccionRetraible } from '@/components/ConsultaRetraibleContext'

function fmtFechaHora(iso: string) {
  return new Date(iso).toLocaleString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function AntecedentesConsultasRetraibles({
  consultationId,
  inicial,
  puedeEditar,
  ocultarAutoria = false,
  abiertoPorDefecto = false,
  esPsiquiatria = false,
  esNeurologia = false,
  esConsultaUnico = false,
}: {
  consultationId: string
  inicial: AntecedentesConsultaState
  puedeEditar: boolean
  ocultarAutoria?: boolean
  abiertoPorDefecto?: boolean
  esPsiquiatria?: boolean
  esNeurologia?: boolean
  esConsultaUnico?: boolean
}) {
  const router = useRouter()
  const { abierto, toggle, abrir } = useSeccionRetraible(abiertoPorDefecto)
  const [datos, setDatos] = useState<AntecedentesConsultaState>({
    ...inicial,
    psychiatricPast: inicial.psychiatricPast ?? '',
    psychiatricFamily: inicial.psychiatricFamily ?? '',
    transfusions: inicial.transfusions ?? '',
    traumatic: inicial.traumatic ?? '',
    others: inicial.others ?? '',
  })
  const [editando, setEditando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [estadoMsg, setEstadoMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const dirtyRef = useRef(false)
  const datosRef = useRef(datos)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mountedRef = useRef(true)

  const tieneDatos = Boolean(
    datos.pathological.trim() ||
      datos.medications.trim() ||
      datos.surgical.trim() ||
      datos.family.trim() ||
      datos.habits.trim() ||
      (datos.psychiatricPast ?? '').trim() ||
      (datos.psychiatricFamily ?? '').trim() ||
      (datos.transfusions ?? '').trim() ||
      (datos.traumatic ?? '').trim() ||
      (datos.others ?? '').trim()
  )

  const guardarAhora = useCallback(
    async (cerrarLuego = false) => {
      if (!puedeEditar) return
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
      if (!dirtyRef.current) {
        if (cerrarLuego && mountedRef.current) setEditando(false)
        return
      }
      const actual = datosRef.current
      const fd = new FormData()
      fd.set('consultationId', consultationId)
      fd.set('pathological', actual.pathological)
      fd.set('medications', actual.medications)
      fd.set('surgical', actual.surgical)
      fd.set('family', actual.family)
      fd.set('habits', actual.habits)
      if (esPsiquiatria) {
        fd.set('psychiatricPast', actual.psychiatricPast ?? '')
        fd.set('psychiatricFamily', actual.psychiatricFamily ?? '')
      }
      if (esNeurologia) {
        fd.set('transfusions', actual.transfusions ?? '')
        fd.set('traumatic', actual.traumatic ?? '')
      }
      if (esConsultaUnico) {
        fd.set('others', actual.others ?? '')
      }

      dirtyRef.current = false
      if (mountedRef.current) {
        setGuardando(true)
        setError(null)
      }
      try {
        const res = await guardarAntecedentesConsulta(fd)
        if (!res.ok) {
          dirtyRef.current = true
          if (mountedRef.current) {
            setError(res.error ?? 'No se pudieron guardar los antecedentes.')
          }
          return
        }
        if (!mountedRef.current) return
        setDatos((prev) => {
          const next = {
            ...prev,
            authorName: res.authorName ?? prev.authorName,
            authorRole: res.authorRole ?? prev.authorRole,
            updatedAtIso: res.updatedAtIso ?? new Date().toISOString(),
          }
          datosRef.current = next
          return next
        })
        setEstadoMsg('Guardado automático')
        if (cerrarLuego) {
          setEditando(false)
          router.refresh()
        }
      } finally {
        if (mountedRef.current) setGuardando(false)
      }
    },
    [consultationId, esConsultaUnico, esNeurologia, esPsiquiatria, puedeEditar, router]
  )

  useEffect(() => {
    mountedRef.current = true
    const flush = () => {
      if (dirtyRef.current && puedeEditar) {
        void guardarAhora(false)
      }
    }
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    document.addEventListener('visibilitychange', onVisChange)
    return () => {
      mountedRef.current = false
      document.removeEventListener('visibilitychange', onVisChange)
      if (timerRef.current) clearTimeout(timerRef.current)
      flush()
    }
  }, [guardarAhora, puedeEditar])

  const actualizarCampo = (
    campo:
      | 'pathological'
      | 'medications'
      | 'surgical'
      | 'family'
      | 'habits'
      | 'psychiatricPast'
      | 'psychiatricFamily'
      | 'transfusions'
      | 'traumatic'
      | 'others',
    valor: string
  ) => {
    dirtyRef.current = true
    setEstadoMsg(null)
    setDatos((prev) => {
      const next = { ...prev, [campo]: valor }
      datosRef.current = next
      return next
    })
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      void guardarAhora(false)
    }, 700)
  }

  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5">
      <div
        className={`flex flex-wrap items-center justify-between gap-2 ${
          abierto ? 'pb-2 border-b border-slate-200 dark:border-slate-700' : ''
        }`}
      >
        <button
          type="button"
          onClick={toggle}
          aria-expanded={abierto}
          className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
        >
          <ChevronDown
            className={`w-4 h-4 text-slate-500 transition-transform shrink-0 ${
              abierto ? 'rotate-0' : '-rotate-90'
            }`}
          />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
            {esPsiquiatria || esConsultaUnico ? 'Antecedentes' : 'Antecedentes Médicos'}
          </h2>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {!ocultarAutoria && datos.authorName && (
            <span className="inline-flex flex-wrap items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
              <span>✍️</span>
              <strong className="text-slate-700 dark:text-slate-200">{datos.authorName}</strong>
              {datos.authorRole && (
                <span className="bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-1.5 py-0.5 rounded font-bold">
                  {etiquetaRolClinico(datos.authorRole)}
                </span>
              )}
              {datos.updatedAtIso && (
                <span className="tabular-nums">· {fmtFechaHora(datos.updatedAtIso)}</span>
              )}
            </span>
          )}

          {puedeEditar && (
            <button
              type="button"
              onClick={async (e) => {
                e.preventDefault()
                if (editando) {
                  await guardarAhora(true)
                } else {
                  setEditando(true)
                  abrir()
                }
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer shrink-0 ${
                editando
                  ? 'bg-teal-600 hover:bg-teal-700 text-white border-teal-600'
                  : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-blue-700 dark:text-blue-300 border-slate-300 dark:border-slate-600'
              }`}
            >
              {editando ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>{guardando ? 'Guardando...' : 'Listo'}</span>
                </>
              ) : (
                <>
                  <Pencil className="w-3 h-3" />
                  <span>{tieneDatos ? 'Editar' : 'Registrar'}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {abierto && (
        <div className="pt-3 space-y-2.5">
        {error && (
          <div className="px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-red-800 text-xs font-medium">
            {error}
          </div>
        )}

        {estadoMsg && !editando && (
          <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
            ✓ {estadoMsg}
          </p>
        )}

        {editando ? (
          <div className="space-y-2.5">
            {esPsiquiatria && (
              <>
                <div>
                  <label className="block text-[11px] font-bold text-indigo-800 dark:text-indigo-300 mb-0.5">
                    Historia Psiquiátrica Anterior
                  </label>
                  <textarea
                    rows={2}
                    value={datos.psychiatricPast ?? ''}
                    onChange={(e) => actualizarCampo('psychiatricPast', e.target.value)}
                    onBlur={() => void guardarAhora(false)}
                    placeholder="Episodios previos, hospitalizaciones psiquiátricas, tratamientos anteriores..."
                    className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-indigo-800 dark:text-indigo-300 mb-0.5">
                    Historia Psiquiátrica Familiar
                  </label>
                  <textarea
                    rows={2}
                    value={datos.psychiatricFamily ?? ''}
                    onChange={(e) => actualizarCampo('psychiatricFamily', e.target.value)}
                    onBlur={() => void guardarAhora(false)}
                    placeholder="Antecedentes psiquiátricos en familiares..."
                    className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                Patológicos
              </label>
              <textarea
                rows={2}
                value={datos.pathological}
                onChange={(e) => actualizarCampo('pathological', e.target.value)}
                onBlur={() => void guardarAhora(false)}
                placeholder="Ej. HTA, DM2, asma..."
                className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-blue-800 dark:text-blue-300 mb-0.5">
                {esNeurologia ? 'Medicamentosos' : 'Medicación Habitual'}
              </label>
              <textarea
                rows={2}
                value={datos.medications}
                onChange={(e) => actualizarCampo('medications', e.target.value)}
                onBlur={() => void guardarAhora(false)}
                placeholder="Fármacos que toma actualmente..."
                className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                Quirúrgicos
              </label>
              <textarea
                rows={2}
                value={datos.surgical}
                onChange={(e) => actualizarCampo('surgical', e.target.value)}
                onBlur={() => void guardarAhora(false)}
                placeholder="Cirugías previas..."
                className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>

            {esNeurologia ? (
              <>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Transfusionales
                  </label>
                  <textarea
                    rows={2}
                    value={datos.transfusions ?? ''}
                    onChange={(e) => actualizarCampo('transfusions', e.target.value)}
                    onBlur={() => void guardarAhora(false)}
                    placeholder="Ej. negados. / Fecha, tipo de hemoderivado, reacciones..."
                    className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Traumáticos
                  </label>
                  <textarea
                    rows={2}
                    value={datos.traumatic ?? ''}
                    onChange={(e) => actualizarCampo('traumatic', e.target.value)}
                    onBlur={() => void guardarAhora(false)}
                    placeholder="Ej. negados. / TCE, fracturas, accidentes previos..."
                    className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Tóxicos
                  </label>
                  <textarea
                    rows={2}
                    value={datos.habits}
                    onChange={(e) => actualizarCampo('habits', e.target.value)}
                    onBlur={() => void guardarAhora(false)}
                    placeholder="Tabaquismo, alcohol..."
                    className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Heredofamiliares
                  </label>
                  <textarea
                    rows={2}
                    value={datos.family}
                    onChange={(e) => actualizarCampo('family', e.target.value)}
                    onBlur={() => void guardarAhora(false)}
                    placeholder="Antecedentes familiares..."
                    className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
              </>
            ) : esConsultaUnico ? (
              <>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Otros
                  </label>
                  <textarea
                    rows={2}
                    value={datos.others ?? ''}
                    onChange={(e) => actualizarCampo('others', e.target.value)}
                    onBlur={() => void guardarAhora(false)}
                    placeholder="Otros antecedentes relevantes..."
                    className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Hábitos Tóxicos
                  </label>
                  <textarea
                    rows={2}
                    value={datos.habits}
                    onChange={(e) => actualizarCampo('habits', e.target.value)}
                    onBlur={() => void guardarAhora(false)}
                    placeholder="Tabaquismo, alcohol..."
                    className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Heredofamiliares
                  </label>
                  <textarea
                    rows={2}
                    value={datos.family}
                    onChange={(e) => actualizarCampo('family', e.target.value)}
                    onBlur={() => void guardarAhora(false)}
                    placeholder="Antecedentes familiares..."
                    className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Heredofamiliares
                  </label>
                  <textarea
                    rows={2}
                    value={datos.family}
                    onChange={(e) => actualizarCampo('family', e.target.value)}
                    onBlur={() => void guardarAhora(false)}
                    placeholder="Antecedentes familiares..."
                    className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Hábitos Tóxicos
                  </label>
                  <textarea
                    rows={2}
                    value={datos.habits}
                    onChange={(e) => actualizarCampo('habits', e.target.value)}
                    onBlur={() => void guardarAhora(false)}
                    placeholder="Tabaquismo, alcohol..."
                    className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
              </>
            )}
          </div>
        ) : tieneDatos ? (
          <div className="space-y-2 text-xs text-slate-700 dark:text-slate-200">
            {esPsiquiatria && (
              <>
                <div>
                  <span className="font-bold text-indigo-800 dark:text-indigo-300">
                    Historia Psiquiátrica Anterior:{' '}
                  </span>
                  <span className="whitespace-pre-wrap">
                    {datos.psychiatricPast?.trim() || 'No referida'}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-indigo-800 dark:text-indigo-300">
                    Historia Psiquiátrica Familiar:{' '}
                  </span>
                  <span className="whitespace-pre-wrap">
                    {datos.psychiatricFamily?.trim() || 'No referida'}
                  </span>
                </div>
              </>
            )}
            <div>
              <span className="font-bold text-slate-700 dark:text-slate-300">Patológicos: </span>
              <span className="whitespace-pre-wrap">{datos.pathological || 'No referidos'}</span>
            </div>
            <div>
              <span className="font-bold text-blue-800 dark:text-blue-300">
                {esNeurologia ? 'Medicamentosos: ' : 'Medicamentos: '}
              </span>
              <span className="whitespace-pre-wrap font-medium">{datos.medications || 'No referidos'}</span>
            </div>
            <div>
              <span className="font-bold text-slate-700 dark:text-slate-300">Quirúrgicos: </span>
              <span className="whitespace-pre-wrap">{datos.surgical || 'No referidos'}</span>
            </div>
            {esNeurologia ? (
              <>
                <div>
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    Transfusionales:{' '}
                  </span>
                  <span className="whitespace-pre-wrap">
                    {datos.transfusions?.trim() || 'No referidos'}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    Traumáticos:{' '}
                  </span>
                  <span className="whitespace-pre-wrap">
                    {datos.traumatic?.trim() || 'No referidos'}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-700 dark:text-slate-300">Tóxicos: </span>
                  <span className="whitespace-pre-wrap">{datos.habits || 'No referidos'}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-700 dark:text-slate-300">Heredofamiliares: </span>
                  <span className="whitespace-pre-wrap">{datos.family || 'No referidos'}</span>
                </div>
              </>
            ) : esConsultaUnico ? (
              <>
                <div>
                  <span className="font-bold text-slate-700 dark:text-slate-300">Otros: </span>
                  <span className="whitespace-pre-wrap">{datos.others?.trim() || 'No referidos'}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-700 dark:text-slate-300">Hábitos Tóxicos: </span>
                  <span className="whitespace-pre-wrap">{datos.habits || 'No referidos'}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-700 dark:text-slate-300">Heredofamiliares: </span>
                  <span className="whitespace-pre-wrap">{datos.family || 'No referidos'}</span>
                </div>
              </>
            ) : (
              <>
                <div>
                  <span className="font-bold text-slate-700 dark:text-slate-300">Familiares: </span>
                  <span className="whitespace-pre-wrap">{datos.family || 'No referidos'}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-700 dark:text-slate-300">Hábitos: </span>
                  <span className="whitespace-pre-wrap">{datos.habits || 'No referidos'}</span>
                </div>
              </>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-400 italic py-1">
            Sin antecedentes registrados en el expediente.
          </p>
        )}
        </div>
      )}
    </div>
  )
}
