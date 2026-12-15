'use client'

import { ChevronDown } from 'lucide-react'
import { useSeccionRetraible } from '@/components/ConsultaRetraibleContext'
import {
  agregarAlergiaConsulta,
  marcarSinAlergiasConsulta,
} from '@/app/dashboard/consultas/actions'

export function AlergiasConsultaCard({
  consultationId,
  retraible = false,
  abiertoPorDefecto = true,
}: {
  consultationId: string
  retraible?: boolean
  abiertoPorDefecto?: boolean
}) {
  const { abierto, toggle } = useSeccionRetraible(abiertoPorDefecto)
  const mostrarContenido = retraible ? abierto : true

  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5">
      {retraible ? (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={mostrarContenido}
          className={`w-full flex items-center gap-2 text-left cursor-pointer ${
            mostrarContenido ? 'border-b border-slate-200 dark:border-slate-700 pb-2' : ''
          }`}
        >
          <ChevronDown
            className={`w-4 h-4 text-slate-500 transition-transform shrink-0 ${
              mostrarContenido ? 'rotate-0' : '-rotate-90'
            }`}
          />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Alergias
          </h2>
        </button>
      ) : (
        <h2 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-700 pb-2">
          Alergias
        </h2>
      )}

      {mostrarContenido && (
        <div className="space-y-3 pt-3">
          <form action={marcarSinAlergiasConsulta}>
            <input type="hidden" name="consultationId" value={consultationId} />
            <button
              type="submit"
              className="w-full bg-emerald-50 text-emerald-800 border border-emerald-300 px-3 py-2 rounded-lg text-xs font-bold hover:bg-emerald-100 cursor-pointer"
            >
              ✅ Marcar: Niega Alergias
            </button>
          </form>
          <form
            action={agregarAlergiaConsulta}
            className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700"
          >
            <input type="hidden" name="consultationId" value={consultationId} />
            <input
              name="allergen"
              required
              placeholder="Alérgeno (Ej. Penicilina)"
              className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
            <input
              name="reaction"
              placeholder="Reacción (opcional)"
              className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="w-full bg-red-600 text-white py-2 rounded-lg text-xs font-bold hover:bg-red-700 cursor-pointer"
            >
              Agregar Alergia
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
