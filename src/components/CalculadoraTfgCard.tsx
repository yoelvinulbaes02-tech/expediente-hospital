'use client'

import { useMemo, useState } from 'react'
import { Calculator, ChevronDown, RotateCcw } from 'lucide-react'
import { useSeccionRetraible } from '@/components/ConsultaRetraibleContext'
import {
  calcularTfgCkdEpi2021,
  extraerCreatininaDeLabs,
  normalizarSexoCkdEpi,
  type SexoCkdEpi,
} from '@/lib/ckd-epi'
import type { ConsultaLabsData } from '@/lib/consultas-auth'

export function CalculadoraTfgCard({
  labsInicial,
  edadInicial,
  sexoInicial,
  retraible = true,
  abiertoPorDefecto = true,
}: {
  labsInicial: ConsultaLabsData
  edadInicial: number | null
  sexoInicial: string | null
  retraible?: boolean
  abiertoPorDefecto?: boolean
}) {
  const { abierto, toggle } = useSeccionRetraible(abiertoPorDefecto)
  const mostrarContenido = retraible ? abierto : true

  const creaAuto = useMemo(() => {
    const encontrado = extraerCreatininaDeLabs(labsInicial)
    return encontrado?.value !== null && encontrado?.value !== undefined
      ? String(encontrado.value)
      : ''
  }, [labsInicial])

  const edadAuto =
    typeof edadInicial === 'number' && Number.isFinite(edadInicial) && edadInicial > 0
      ? String(edadInicial)
      : ''

  const sexoAuto: SexoCkdEpi = normalizarSexoCkdEpi(sexoInicial) ?? 'Femenino'

  const [creatinina, setCreatinina] = useState<string>(creaAuto)
  const [edad, setEdad] = useState<string>(edadAuto)
  const [sexo, setSexo] = useState<SexoCkdEpi>(sexoAuto)

  const calculo = useMemo(() => {
    const creaNum = parseFloat(creatinina.replace(',', '.'))
    const edadNum = parseInt(edad, 10)
    if (!creatinina.trim()) return { status: 'sin_creatinina' as const }
    if (!Number.isFinite(creaNum) || creaNum < 0.1 || creaNum > 30) {
      return { status: 'creatinina_invalida' as const }
    }
    if (!edad.trim() || !Number.isFinite(edadNum) || edadNum <= 0 || edadNum > 120) {
      return { status: 'falta_edad' as const }
    }
    if (edadNum < 18) {
      return { status: 'menor_edad' as const, age: edadNum }
    }
    const res = calcularTfgCkdEpi2021({
      creatinineMgDl: creaNum,
      age: edadNum,
      sex: sexo,
      creatinineSource: creaAuto && creatinina.trim() === creaAuto ? 'rapido' : 'reporte',
    })
    if (!res) return { status: 'creatinina_invalida' as const }
    return { status: 'ok' as const, resultado: res }
  }, [creatinina, edad, sexo, creaAuto])

  const tieneCambiosManuales =
    creatinina !== creaAuto || edad !== edadAuto || sexo !== sexoAuto

  const restaurarDatosPaciente = () => {
    setCreatinina(creaAuto)
    setEdad(edadAuto)
    setSexo(sexoAuto)
  }

  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5">
      {retraible ? (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={mostrarContenido}
          className={`w-full flex items-center justify-between gap-2 text-left cursor-pointer ${
            mostrarContenido ? 'border-b border-slate-200 dark:border-slate-700 pb-2' : ''
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            <ChevronDown
              className={`w-4 h-4 text-slate-500 transition-transform shrink-0 ${
                mostrarContenido ? 'rotate-0' : '-rotate-90'
              }`}
            />
            <Calculator className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              Calculadora TFG (CKD-EPI 2021)
            </h2>
          </span>
          {calculo.status === 'ok' && (
            <span
              className={`px-2 py-0.5 rounded border text-[10px] font-bold tabular-nums shrink-0 ${calculo.resultado.badgeClass}`}
            >
              {calculo.resultado.tfgDisplay} · {calculo.resultado.estadio}
            </span>
          )}
        </button>
      ) : (
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-2">
          <span className="flex items-center gap-2 min-w-0">
            <Calculator className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              Calculadora TFG (CKD-EPI 2021)
            </h2>
          </span>
          {calculo.status === 'ok' && (
            <span
              className={`px-2 py-0.5 rounded border text-[10px] font-bold tabular-nums shrink-0 ${calculo.resultado.badgeClass}`}
            >
              {calculo.resultado.tfgDisplay} · {calculo.resultado.estadio}
            </span>
          )}
        </div>
      )}

      {mostrarContenido && (
        <div className="space-y-3 pt-3">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label
                htmlFor="tfg-creatinina"
                className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
              >
                Cr (mg/dL)
              </label>
              <input
                id="tfg-creatinina"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.1"
                max="30"
                value={creatinina}
                onChange={(e) => setCreatinina(e.target.value)}
                placeholder="1.0"
                className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="tfg-edad"
                className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
              >
                Edad
              </label>
              <input
                id="tfg-edad"
                type="number"
                inputMode="numeric"
                min="1"
                max="120"
                value={edad}
                onChange={(e) => setEdad(e.target.value)}
                placeholder="45"
                className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="tfg-sexo"
                className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
              >
                Sexo
              </label>
              <select
                id="tfg-sexo"
                value={sexo}
                onChange={(e) =>
                  setSexo(e.target.value === 'Masculino' ? 'Masculino' : 'Femenino')
                }
                className="w-full px-1.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                <option value="Femenino">Femenino</option>
                <option value="Masculino">Masculino</option>
              </select>
            </div>
          </div>

          {calculo.status === 'ok' ? (
            <div className={`rounded-lg border p-3 space-y-1 ${calculo.resultado.panelClass}`}>
              <div className="flex items-baseline justify-between gap-2">
                <span className={`text-xl font-black tabular-nums ${calculo.resultado.textClass}`}>
                  {calculo.resultado.tfgDisplay}
                  <span className="text-[11px] font-semibold ml-1">mL/min/1.73m²</span>
                </span>
                <span
                  className={`px-2 py-0.5 rounded border text-[11px] font-bold ${calculo.resultado.badgeClass}`}
                >
                  Estadio {calculo.resultado.estadio}
                </span>
              </div>
              <p className={`text-[11px] font-medium ${calculo.resultado.textClass}`}>
                {calculo.resultado.descripcion}
              </p>
            </div>
          ) : calculo.status === 'sin_creatinina' ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2">
              Ingresa la creatinina sérica (mg/dL) para estimar la TFG con CKD-EPI 2021.
            </p>
          ) : calculo.status === 'creatinina_invalida' ? (
            <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
              Ingresa una creatinina válida entre 0.1 y 30 mg/dL.
            </p>
          ) : calculo.status === 'menor_edad' ? (
            <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
              La ecuación CKD-EPI 2021 aplica para adultos (≥ 18 años).
            </p>
          ) : (
            <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
              Ingresa una edad válida para calcular la TFG.
            </p>
          )}

          {tieneCambiosManuales && (
            <button
              type="button"
              onClick={restaurarDatosPaciente}
              className="w-full inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Usar datos actuales del paciente</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
