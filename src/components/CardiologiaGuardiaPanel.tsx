'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  ChevronDown,
  ClipboardCheck,
  HeartPulse,
  Pencil,
  RotateCcw,
  X,
} from 'lucide-react'
import { guardarCardiologiaGuardia } from '@/app/dashboard/actions-servicio'
import { etiquetaRolClinico } from '@/lib/consultas-auth'
import type {
  CardiologiaGuardiaAutoStats,
  CardiologiaGuardiaData,
} from '@/lib/cardiologia-constants'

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

const CAMPOS_CONTEO: Array<{
  key: keyof CardiologiaGuardiaAutoStats
  label: string
  tone: string
}> = [
  { key: 'vistos', label: 'Vistos', tone: 'text-slate-900 dark:text-white' },
  { key: 'ingreso', label: 'Ingreso', tone: 'text-emerald-700 dark:text-emerald-400' },
  { key: 'ekg', label: 'EKG', tone: 'text-sky-700 dark:text-sky-400' },
  { key: 'interconsulta', label: 'Interconsulta', tone: 'text-purple-700 dark:text-purple-300' },
  { key: 'ambulatorio', label: 'Ambulatorio', tone: 'text-slate-800 dark:text-slate-200' },
  { key: 'glucotest', label: 'Glucotest', tone: 'text-indigo-700 dark:text-indigo-300' },
  { key: 'traslado', label: 'Traslado', tone: 'text-amber-700 dark:text-amber-300' },
  { key: 'nota', label: 'Nota', tone: 'text-slate-800 dark:text-slate-200' },
  { key: 'egresos', label: 'Egresos', tone: 'text-rose-700 dark:text-rose-400' },
  { key: 'prequirurgica', label: 'Prequirúrgica', tone: 'text-blue-700 dark:text-blue-300' },
  { key: 'altaPeticion', label: 'Alta petición', tone: 'text-amber-700 dark:text-amber-300' },
  { key: 'defuncion', label: 'Defunción', tone: 'text-red-700 dark:text-red-400' },
  { key: 'descargo', label: 'Descargo', tone: 'text-rose-700 dark:text-rose-400' },
]

export function CardiologiaGuardiaPanel({
  data,
  autoStats,
  puedeEditar,
  propiosActivosCount = 0,
}: {
  data: CardiologiaGuardiaData
  autoStats?: CardiologiaGuardiaAutoStats
  puedeEditar: boolean
  propiosActivosCount?: number
}) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [abierto, setAbierto] = useState(false)
  const [editando, setEditando] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [feedback, setFeedback] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)

  const esModoAuto = data.mode !== 'manual' && Boolean(autoStats)

  const valores: CardiologiaGuardiaAutoStats = {
    vistos: esModoAuto && autoStats ? autoStats.vistos : data.vistos,
    ingreso: esModoAuto && autoStats ? autoStats.ingreso : data.ingreso,
    ekg: esModoAuto && autoStats ? autoStats.ekg : data.ekg,
    interconsulta: esModoAuto && autoStats ? autoStats.interconsulta : data.interconsulta,
    ambulatorio: esModoAuto && autoStats ? autoStats.ambulatorio : data.ambulatorio,
    glucotest: esModoAuto && autoStats ? autoStats.glucotest : data.glucotest,
    traslado: esModoAuto && autoStats ? autoStats.traslado : data.traslado,
    nota: esModoAuto && autoStats ? autoStats.nota : data.nota,
    egresos: esModoAuto && autoStats ? autoStats.egresos : data.egresos,
    prequirurgica: esModoAuto && autoStats ? autoStats.prequirurgica : data.prequirurgica,
    altaPeticion: esModoAuto && autoStats ? autoStats.altaPeticion : data.altaPeticion,
    defuncion: esModoAuto && autoStats ? autoStats.defuncion : data.defuncion,
    descargo: esModoAuto && autoStats ? autoStats.descargo : data.descargo,
  }

  const enviar = (mode: 'auto' | 'manual') => {
    setFeedback(null)
    const fd =
      mode === 'auto'
        ? (() => {
            const d = new FormData()
            d.set('mode', 'auto')
            d.set('fecha', data.fecha)
            return d
          })()
        : formRef.current
          ? new FormData(formRef.current)
          : new FormData()
    fd.set('mode', mode)

    startTransition(async () => {
      const res = await guardarCardiologiaGuardia(fd)
      if (!res.ok) {
        setFeedback({ tipo: 'error', texto: res.error ?? 'No se pudo guardar la entrega de guardia.' })
        return
      }
      setEditando(false)
      setFeedback({
        tipo: 'ok',
        texto:
          mode === 'auto'
            ? 'Conteo automático en vivo restablecido.'
            : 'Entrega de guardia de Cardiología actualizada manualmente.',
      })
      router.refresh()
    })
  }

  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl mb-5 overflow-hidden">
      <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-700/30">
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
          <HeartPulse className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm md:text-base font-bold text-slate-900 dark:text-white">
              Entrega de Guardia · Cardiología
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {data.fecha ? `Fecha: ${data.fecha}` : 'Fecha sin definir'}
              {' · '}
              <span
                className={
                  esModoAuto
                    ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                    : 'text-amber-700 dark:text-amber-300 font-semibold'
                }
              >
                {esModoAuto ? 'Cálculo automático en vivo' : 'Ajuste manual activo'}
              </span>
              {' · '}
              <span>Propios activos: {propiosActivosCount}</span>
              {data.updatedBy && (
                <>
                  {' · '}
                  <span>
                    Modif.: {data.updatedBy}
                    {data.updatedByRole ? ` (${etiquetaRolClinico(data.updatedByRole)})` : ''}
                    {data.updatedAt ? ` · ${fmtFechaHora(data.updatedAt)}` : ''}
                  </span>
                </>
              )}
            </p>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {puedeEditar && !esModoAuto && autoStats && !editando && (
            <button
              type="button"
              disabled={isPending}
              onClick={() => enviar('auto')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Usar automático</span>
            </button>
          )}
          {puedeEditar && !editando && (
            <button
              type="button"
              onClick={() => {
                setAbierto(true)
                setEditando(true)
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Editar entrega</span>
            </button>
          )}
          {!abierto && (
            <button
              type="button"
              onClick={() => setAbierto(true)}
              className="text-xs font-medium text-slate-500 dark:text-slate-400 cursor-pointer"
            >
              Expandir
            </button>
          )}
        </div>
      </div>

      {abierto && (
      <div className="px-4 pb-4 pt-3 border-t border-slate-200 dark:border-slate-700 space-y-4">
        {feedback && (
          <div
            className={`px-3 py-2 rounded-lg text-xs border flex items-center justify-between gap-2 ${
              feedback.tipo === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
                : 'bg-red-50 border-red-200 text-red-700 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200'
            }`}
          >
            <span>{feedback.texto}</span>
            <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {editando ? (
          <form
            ref={formRef}
            onSubmit={(e) => {
              e.preventDefault()
              enviar('manual')
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Fecha</label>
                <input
                  name="fecha"
                  defaultValue={data.fecha}
                  placeholder="DD-MM-YYYY"
                  className="w-full px-2 py-1.5 border rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              {CAMPOS_CONTEO.map((c) => (
                <div key={c.key}>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">{c.label}</label>
                  <input
                    name={c.key}
                    type="number"
                    min={0}
                    defaultValue={valores[c.key]}
                    className="w-full px-2 py-1.5 border rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditando(false)}
                className="px-3 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700 text-white rounded-lg text-xs font-bold cursor-pointer"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>{isPending ? 'Guardando...' : 'Guardar ajuste manual'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5 tabular-nums">
            {CAMPOS_CONTEO.map((c) => (
              <div
                key={c.key}
                className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
              >
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  {c.label}
                </p>
                <p className={`text-lg font-extrabold mt-0.5 ${c.tone}`}>{valores[c.key]}</p>
              </div>
            ))}
          </div>
        )}
      </div>
      )}
    </div>
  )
}
