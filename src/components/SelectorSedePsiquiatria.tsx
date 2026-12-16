'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Building2 } from 'lucide-react'
import {
  PSIQUIATRIA_SEDE_KEYS,
  type PsiquiatriaSedeKey,
  type PsiquiatriaSedesNombres,
} from '@/lib/psiquiatria-sedes'
import { moverConsultaSedePsiquiatria } from '@/app/dashboard/consultas/actions'

export function SelectorSedePsiquiatria({
  consultationId,
  sedeActual,
  sedesNombres,
  cantidadExpedientesPaciente,
}: {
  consultationId: string
  sedeActual: PsiquiatriaSedeKey
  sedesNombres: PsiquiatriaSedesNombres
  cantidadExpedientesPaciente: number
}) {
  const router = useRouter()
  const [moviendo, setMoviendo] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)

  const handleChange = async (rawValue: string) => {
    if (!rawValue || rawValue === `single:${sedeActual}`) return
    const [modo, sedeStr] = rawValue.split(':')
    const targetSede = sedeStr as PsiquiatriaSedeKey
    if (!PSIQUIATRIA_SEDE_KEYS.includes(targetSede)) return
    const moverTodo = modo === 'all'

    setMoviendo(true)
    setAviso(null)
    try {
      const res = await moverConsultaSedePsiquiatria(consultationId, targetSede, moverTodo)
      if (!res.ok) {
        setAviso(res.error ?? 'No se pudo mover.')
        return
      }
      setAviso(`Movido a ${sedesNombres[targetSede]}`)
      router.refresh()
    } finally {
      setMoviendo(false)
    }
  }

  return (
    <div className="inline-flex items-center gap-1.5">
      <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-indigo-200 dark:border-indigo-700 bg-indigo-50/70 dark:bg-indigo-950/30">
        <Building2 className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-300 shrink-0" />
        <select
          aria-label="Clínica o sede del expediente en Psiquiatría"
          disabled={moviendo}
          value={`single:${sedeActual}`}
          onChange={(e) => void handleChange(e.target.value)}
          className="text-xs font-bold text-indigo-900 dark:text-indigo-200 bg-transparent outline-none cursor-pointer disabled:opacity-50 max-w-[190px]"
        >
          {cantidadExpedientesPaciente > 1 ? (
            <>
              <optgroup label="Mover solo este expediente">
                {PSIQUIATRIA_SEDE_KEYS.map((k) => (
                  <option key={`single-${k}`} value={`single:${k}`} className="text-slate-900">
                    {k === sedeActual
                      ? `Actual: ${sedesNombres[k]}`
                      : `Mover expediente → ${sedesNombres[k]}`}
                  </option>
                ))}
              </optgroup>
              <optgroup label={`Mover todo el paciente (${cantidadExpedientesPaciente})`}>
                {PSIQUIATRIA_SEDE_KEYS.filter((k) => k !== sedeActual).map((k) => (
                  <option key={`all-${k}`} value={`all:${k}`} className="text-slate-900">
                    Mover paciente completo → {sedesNombres[k]}
                  </option>
                ))}
              </optgroup>
            </>
          ) : (
            PSIQUIATRIA_SEDE_KEYS.map((k) => (
              <option key={`single-${k}`} value={`single:${k}`} className="text-slate-900">
                {k === sedeActual ? `Clínica: ${sedesNombres[k]}` : `Mover a: ${sedesNombres[k]}`}
              </option>
            ))
          )}
        </select>
      </div>
      {aviso && (
        <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
          {aviso}
        </span>
      )}
    </div>
  )
}
