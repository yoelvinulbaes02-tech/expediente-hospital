'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Loader2, Pencil, X } from 'lucide-react'
import { actualizarExpedienteRapidoConsulta } from '@/app/dashboard/consultas/actions'

export function ExpedienteRapidoHeader({
  consultationId,
  expedienteInicial,
  puedeEditar,
}: {
  consultationId: string
  expedienteInicial: string
  puedeEditar: boolean
}) {
  const router = useRouter()
  const [editando, setEditando] = useState(false)
  const [valor, setValor] = useState(expedienteInicial)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function guardar() {
    const limpio = valor.trim()
    if (!limpio) {
      setError('Ingresa un expediente')
      return
    }
    setGuardando(true)
    setError(null)
    try {
      const res = await actualizarExpedienteRapidoConsulta(consultationId, limpio)
      if (!res.ok) {
        setError(res.error ?? 'Error al guardar')
        return
      }
      setValor(res.expedienteNumber ?? limpio)
      setEditando(false)
      router.refresh()
    } finally {
      setGuardando(false)
    }
  }

  if (!puedeEditar) {
    return (
      <span>
        Exp: <strong>{valor}</strong>
      </span>
    )
  }

  if (editando) {
    return (
      <span className="inline-flex items-center gap-1 align-middle">
        <span className="text-[11px] font-semibold">Exp:</span>
        <input
          type="text"
          maxLength={50}
          autoFocus
          value={valor}
          onChange={(e) => {
            setValor(e.target.value)
            setError(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              void guardar()
            } else if (e.key === 'Escape') {
              setValor(expedienteInicial)
              setError(null)
              setEditando(false)
            }
          }}
          aria-label="Editar número de expediente"
          className="w-28 px-1.5 py-0.5 text-[11px] font-bold rounded border border-rose-400 dark:border-rose-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none tabular-nums"
        />
        <button
          type="button"
          disabled={guardando}
          onClick={() => void guardar()}
          title="Guardar expediente"
          className="p-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-50"
        >
          {guardando ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
        </button>
        <button
          type="button"
          disabled={guardando}
          onClick={() => {
            setValor(expedienteInicial)
            setError(null)
            setEditando(false)
          }}
          title="Cancelar"
          className="p-0.5 rounded bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          <X className="w-3 h-3" />
        </button>
        {error && <span className="text-[10px] font-semibold text-red-600">{error}</span>}
      </span>
    )
  }

  return (
    <button
      type="button"
      onClick={() => {
        setValor(expedienteInicial)
        setError(null)
        setEditando(true)
      }}
      title="Haz clic para escribir o editar el número de expediente directamente"
      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 -mx-1 bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/70 text-rose-900 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors cursor-pointer"
    >
      <span>
        Exp: <strong>{valor}</strong>
      </span>
      <Pencil className="w-2.5 h-2.5 opacity-80" />
    </button>
  )
}
