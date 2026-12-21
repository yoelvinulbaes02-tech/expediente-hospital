'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { cancelarMembresiaAction } from '@/app/dashboard/suscripcion/actions'

export function BotonCancelarMembresia({
  canceladaAlFinPeriodo,
  fechaFinLabel,
}: {
  canceladaAlFinPeriodo: boolean
  fechaFinLabel: string | null
}) {
  const router = useRouter()
  const [confirmando, setConfirmando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [okMsg, setOkMsg] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  if (canceladaAlFinPeriodo) {
    return (
      <div className="bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-700 rounded-xl p-5 text-xs text-amber-950 dark:text-amber-100 space-y-1">
        <p className="font-bold text-sm">Cancelación de membresía programada</p>
        <p>
          Mantendrás acceso completo a tus expedientes{' '}
          {fechaFinLabel ? (
            <>
              hasta el <strong>{fechaFinLabel}</strong>
            </>
          ) : (
            'hasta finalizar tu período actual'
          )}
          . Al llegar esa fecha tu cuenta pasará automáticamente a modo solo lectura. Si deseas continuar, simplemente realiza una nueva renovación arriba.
        </p>
      </div>
    )
  }

  const handleConfirmar = () => {
    setError(null)
    startTransition(async () => {
      const fd = new FormData()
      fd.set('motivo', motivo.trim())
      const res = await cancelarMembresiaAction(fd)
      if (!res.ok) {
        setError(res.error ?? 'No se pudo cancelar la membresía.')
        return
      }
      setConfirmando(false)
      setOkMsg(
        res.accessUntilLabel
          ? `Membresía cancelada. Seguirás teniendo acceso completo hasta el ${res.accessUntilLabel}.`
          : 'Membresía cancelada correctamente.'
      )
      router.refresh()
    })
  }

  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Cancelar membresía
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Puedes cancelar cuando quieras. Si tienes días pagados vigentes, conservarás el acceso completo hasta finalizar el período.
          </p>
        </div>

        {!confirmando && !okMsg && (
          <button
            type="button"
            onClick={() => setConfirmando(true)}
            className="px-3.5 py-2 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 text-red-700 dark:text-red-300 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            Cancelar membresía
          </button>
        )}
      </div>

      {okMsg && (
        <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          {okMsg}
        </div>
      )}

      {error && (
        <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs font-semibold">
          {error}
        </div>
      )}

      {confirmando && (
        <div className="p-4 rounded-xl bg-red-50/70 dark:bg-red-950/25 border border-red-200 dark:border-red-800 space-y-3">
          <p className="text-xs text-red-900 dark:text-red-200 font-semibold">
            ¿Confirmas que deseas cancelar tu membresía?
            {fechaFinLabel
              ? ` Tu acceso seguirá activo hasta el ${fechaFinLabel} y luego pasará a solo lectura.`
              : ' Al finalizar el período actual tu cuenta pasará a solo lectura.'}
          </p>
          <div>
            <label className="block text-[11px] font-semibold text-red-900 dark:text-red-200 mb-1">
              Motivo (opcional)
            </label>
            <input
              type="text"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              maxLength={280}
              placeholder="Ej. Pausa temporal de consulta..."
              className="w-full px-3 py-2 rounded-lg border border-red-200 dark:border-red-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={handleConfirmar}
              className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {isPending ? 'Cancelando...' : 'Sí, confirmar cancelación'}
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                setConfirmando(false)
                setError(null)
              }}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
            >
              No, conservar mi plan
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
