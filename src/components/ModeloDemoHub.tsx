'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowRight,
  BedDouble,
  ChevronDown,
  Loader2,
  Stethoscope,
} from 'lucide-react'
import type { ModeloInterfaceResumen } from '@/lib/modelo-demo-bootstrap'

const CONSULTA_MODES = new Set(['CONSULTAS', 'PSIQUIATRIA', 'HEMODIALISIS'])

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

function etiquetaLimpia(item: ModeloInterfaceResumen): string {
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
  const [consultasAbierto, setConsultasAbierto] = useState(false)
  const [ingresadosAbierto, setIngresadosAbierto] = useState(false)
  const [switchingId, setSwitchingId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const consultasList = interfaces.filter((i) => CONSULTA_MODES.has(i.interfaceMode))
  const ingresadosList = interfaces.filter((i) => !CONSULTA_MODES.has(i.interfaceMode))
  const activaActual = activeResidencyId
    ? interfaces.find((i) => i.residencyId === activeResidencyId) ?? null
    : null

  async function abrirInterfaz(targetId: string) {
    if (!targetId || switchingId) return
    setSwitchingId(targetId)
    setErrorMsg(null)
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

  return (
    <div className="space-y-6 py-2">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
            Modelo de Presentación por Interfaz
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Abre cualquiera de los dos bloques para elegir la especialidad que deseas mostrar.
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

      {errorMsg && (
        <div className="px-4 py-3 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-800 dark:text-rose-200">
          {errorMsg}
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
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Consultas
                </h3>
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
              {consultasList.map((item) => {
                const cargando = switchingId === item.residencyId
                const esActiva = activaActual?.residencyId === item.residencyId
                return (
                  <button
                    key={item.residencyId}
                    type="button"
                    disabled={Boolean(switchingId)}
                    onClick={() => abrirInterfaz(item.residencyId)}
                    className={`w-full px-6 py-4 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer disabled:opacity-60 ${
                      esActiva
                        ? 'bg-teal-50/70 dark:bg-teal-950/30 hover:bg-teal-50 dark:hover:bg-teal-950/40'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-700/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {etiquetaLimpia(item)}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {item.description ?? DESCRIPCION_POR_SLUG[item.slug] ?? item.specialty}
                      </p>
                    </div>

                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold whitespace-nowrap shrink-0">
                      {cargando ? (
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
                    </span>
                  </button>
                )
              })}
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
              {ingresadosList.map((item) => {
                const cargando = switchingId === item.residencyId
                const esActiva = activaActual?.residencyId === item.residencyId
                return (
                  <button
                    key={item.residencyId}
                    type="button"
                    disabled={Boolean(switchingId)}
                    onClick={() => abrirInterfaz(item.residencyId)}
                    className={`w-full px-6 py-4 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer disabled:opacity-60 ${
                      esActiva
                        ? 'bg-blue-50/70 dark:bg-blue-950/30 hover:bg-blue-50 dark:hover:bg-blue-950/40'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-700/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {etiquetaLimpia(item)}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {item.description ?? DESCRIPCION_POR_SLUG[item.slug] ?? item.specialty}
                      </p>
                    </div>

                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold whitespace-nowrap shrink-0">
                      {cargando ? (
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
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
