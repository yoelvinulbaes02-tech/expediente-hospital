'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronDown, ChevronUp, History } from 'lucide-react'
import {
  type HistorialVisitaResumen,
  etiquetaRolClinico,
  parsearLabsEImagenesConsulta,
  tieneImagenesConsulta,
  tieneLaboratoriosConsulta,
  tieneRecetasConsulta,
} from '@/lib/consultas-auth'
import { type EspecialidadClinica } from '@/lib/especialidad-clinica'

function fmtFechaHora(iso: string): string {
  return new Date(iso).toLocaleString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function ResumenVisitaAnterior({
  visitasAnteriores,
  actualParaRetorno,
  especialidad,
  ocultarAutoria = false,
}: {
  visitasAnteriores: HistorialVisitaResumen[]
  actualParaRetorno: string
  especialidad: EspecialidadClinica
  ocultarAutoria?: boolean
}) {
  const [abierto, setAbierto] = useState(true)
  const [selectedId, setSelectedId] = useState(visitasAnteriores[0]?.id ?? '')

  if (visitasAnteriores.length === 0) return null

  const visita =
    visitasAnteriores.find((v) => v.id === selectedId) ?? visitasAnteriores[0]
  const parsed = parsearLabsEImagenesConsulta(visita.labOrders)
  const esCosmiatria = especialidad === 'COSMIATRIA'
  const esNeurologia = especialidad === 'NEUROLOGIA'
  const esPsiquiatria = especialidad === 'PSIQUIATRIA'

  const labsResumen: string[] = []
  if (parsed.labs.hgb) labsResumen.push(`Hb: ${parsed.labs.hgb}`)
  if (parsed.labs.hct) labsResumen.push(`Hto: ${parsed.labs.hct}`)
  if (parsed.labs.creatinine) labsResumen.push(`Cr: ${parsed.labs.creatinine}`)
  if (parsed.labs.urea) labsResumen.push(`Urea: ${parsed.labs.urea}`)
  if (parsed.labs.glucose) labsResumen.push(`Gluc: ${parsed.labs.glucose}`)
  if (parsed.labs.potassium) labsResumen.push(`K+: ${parsed.labs.potassium}`)
  if (parsed.labs.ego) labsResumen.push(`EGO: ${parsed.labs.ego}`)
  for (const r of parsed.labs.reports ?? []) {
    if (r.testName && r.result) {
      labsResumen.push(`${r.testName}: ${r.result}`)
    }
  }
  if (parsed.labs.detail?.trim()) labsResumen.push(parsed.labs.detail.trim())

  const estudiosResumen: string[] = []
  if (parsed.imaging.sonography) estudiosResumen.push(`Sonografía: ${parsed.imaging.sonography}`)
  if (parsed.imaging.xray) estudiosResumen.push(`RX: ${parsed.imaging.xray}`)
  if (parsed.imaging.ctMri) estudiosResumen.push(`TAC/RM: ${parsed.imaging.ctMri}`)
  if (parsed.imaging.other) estudiosResumen.push(`Otros: ${parsed.imaging.other}`)
  for (const st of parsed.imaging.studies ?? []) {
    if (st.title || st.result) {
      estudiosResumen.push(
        `${st.title || st.studyType}${st.result ? `: ${st.result}` : ''}`
      )
    }
  }

  const hayLabs = tieneLaboratoriosConsulta(parsed.labs)
  const hayEstudios = tieneImagenesConsulta(parsed.imaging)
  const hayRecetas = tieneRecetasConsulta(parsed.recetas)
  const haySignos = Boolean(
    visita.bloodPressure ||
      visita.heartRate !== null ||
      visita.temperature !== null ||
      visita.oxygenSat !== null ||
      visita.weight !== null ||
      visita.heightCm !== null
  )

  return (
    <section className="rounded-xl border border-indigo-200 dark:border-indigo-800/80 bg-indigo-50/40 dark:bg-indigo-950/25 overflow-hidden print:hidden">
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-indigo-100/70 dark:bg-indigo-950/50 border-b border-indigo-200/80 dark:border-indigo-800/60">
        <button
          type="button"
          onClick={() => setAbierto((prev) => !prev)}
          aria-expanded={abierto}
          className="inline-flex items-center gap-2 text-left cursor-pointer min-w-0"
        >
          <History className="w-4 h-4 text-indigo-700 dark:text-indigo-300 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-extrabold uppercase tracking-wide text-indigo-950 dark:text-indigo-100">
              Expediente anterior (abierto para consulta rápida)
            </p>
            <p className="text-[11px] text-indigo-800/85 dark:text-indigo-200/85 tabular-nums">
              {fmtFechaHora(visita.consultationDate)} · {visita.visitType}
              {!ocultarAutoria && visita.doctorName
                ? ` · ${visita.doctorName}${visita.doctorRole ? ` (${etiquetaRolClinico(visita.doctorRole)})` : ''}`
                : ''}
            </p>
          </div>
          {abierto ? (
            <ChevronUp className="w-4 h-4 text-indigo-700 dark:text-indigo-300 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-indigo-700 dark:text-indigo-300 shrink-0" />
          )}
        </button>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {visitasAnteriores.length > 1 && (
            <select
              aria-label="Seleccionar visita anterior"
              value={visita.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="px-2 py-1 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-slate-800 dark:text-slate-100"
            >
              {visitasAnteriores.map((v, idx) => (
                <option key={v.id} value={v.id}>
                  {idx === 0 ? 'Última · ' : ''}
                  {fmtFechaHora(v.consultationDate)}
                </option>
              ))}
            </select>
          )}
          <Link
            href={`/dashboard/consultas/${visita.id}?desde=${encodeURIComponent(actualParaRetorno)}`}
            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-700 hover:bg-indigo-50 text-indigo-800 dark:text-indigo-200 text-[11px] font-bold whitespace-nowrap"
          >
            Abrir completo →
          </Link>
        </div>
      </div>

      {abierto && (
        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-800 dark:text-slate-100">
          <div className="space-y-1.5 md:col-span-2">
            <p>
              <strong className="text-indigo-900 dark:text-indigo-200">
                Motivo de consulta:
              </strong>{' '}
              <span className="whitespace-pre-wrap">
                {visita.chiefComplaint?.trim() || 'Sin motivo registrado'}
              </span>
            </p>
            {haySignos && (
              <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                <strong>Signos / Antropometría:</strong>{' '}
                {[
                  visita.bloodPressure ? `TA ${visita.bloodPressure}` : null,
                  visita.heartRate !== null ? `FC ${visita.heartRate} lpm` : null,
                  visita.temperature !== null ? `T° ${visita.temperature} °C` : null,
                  visita.oxygenSat !== null ? `SpO2 ${visita.oxygenSat}%` : null,
                  visita.weight !== null
                    ? `Peso ${visita.weight} ${visita.weightUnit ?? 'kg'}`
                    : null,
                  visita.heightCm !== null ? `Talla ${visita.heightCm} cm` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
          </div>

          <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 p-2.5 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {esPsiquiatria ? 'Enfermedad Actual / Evolución' : 'Enfermedad Actual'}
            </p>
            <p className="whitespace-pre-wrap leading-relaxed">
              {visita.historyIllness?.trim() || 'Sin registro.'}
            </p>
          </div>

          <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 p-2.5 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {esNeurologia
                ? 'Examen Neurológico'
                : esCosmiatria
                  ? 'Evaluación Física / Cutánea'
                  : esPsiquiatria
                    ? 'Examen Mental'
                    : 'Examen Físico'}
            </p>
            <p className="whitespace-pre-wrap leading-relaxed">
              {visita.physicalExam?.trim() || 'Sin registro.'}
            </p>
          </div>

          {esNeurologia && parsed.neurologia.revisionPorSistemas?.trim() && (
            <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 p-2.5 space-y-1 md:col-span-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Revisión por Sistemas
              </p>
              <p className="whitespace-pre-wrap leading-relaxed">
                {parsed.neurologia.revisionPorSistemas}
              </p>
            </div>
          )}

          <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 border border-emerald-200 dark:border-emerald-800/70 p-2.5 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
              {esCosmiatria ? 'Diagnóstico Estético / Plan' : 'Diagnóstico'}
            </p>
            <p className="whitespace-pre-wrap leading-relaxed font-medium">
              {visita.diagnosis?.trim() || 'Sin diagnóstico registrado.'}
            </p>
          </div>

          <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 border border-teal-200 dark:border-teal-800/70 p-2.5 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wide text-teal-700 dark:text-teal-300">
              {esCosmiatria ? 'Protocolo / Rutina e Indicaciones' : 'Plan Terapéutico / Indicaciones'}
            </p>
            <p className="whitespace-pre-wrap leading-relaxed">
              {visita.treatmentPlan?.trim() || 'Sin plan registrado.'}
            </p>
          </div>

          {(hayLabs || hayEstudios) && (
            <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 p-2.5 space-y-1.5 md:col-span-2">
              {hayLabs && (
                <p className="leading-relaxed">
                  <strong className="text-slate-600 dark:text-slate-300">Laboratorios:</strong>{' '}
                  {labsResumen.join(' · ') || 'Registrados'}
                </p>
              )}
              {hayEstudios && (
                <p className="leading-relaxed">
                  <strong className="text-slate-600 dark:text-slate-300">
                    {esCosmiatria ? 'Estudios / Fotos:' : 'Imágenes / Estudios:'}
                  </strong>{' '}
                  {estudiosResumen.join(' · ') || 'Registrados'}
                </p>
              )}
            </div>
          )}

          {hayRecetas && (
            <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 p-2.5 space-y-1 md:col-span-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Recetas / Medicamentos indicados ({parsed.recetas.length})
              </p>
              <ul className="list-disc pl-4 space-y-0.5">
                {parsed.recetas.map((rx) => (
                  <li key={rx.id}>
                    <strong>{rx.medication}</strong>
                    {rx.dose ? ` ${rx.dose}` : ''}
                    {rx.frequency ? ` · ${rx.frequency}` : ''}
                    {rx.duration ? ` · ${rx.duration}` : ''}
                    {rx.instructions ? ` — ${rx.instructions}` : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {visita.notes?.trim() && (
            <div className="rounded-lg bg-white/85 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 p-2.5 space-y-1 md:col-span-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Notas Internas
              </p>
              <p className="whitespace-pre-wrap leading-relaxed">{visita.notes}</p>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
