'use client'

import { useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import type { ConsultaImagingData, ConsultaStudyReportItem } from '@/lib/consultas-auth'
import { formatFechaIsoDisplay } from '@/lib/consultas-auth'
import { TextareaConDeshacer } from '@/components/TextareaConDeshacer'
import { FotoClinicaUploader, GaleriaFotosClinicas } from '@/components/FotoClinicaUploader'
import type { FotoClinicaItem } from '@/lib/fotos-clinicas'
import type { EspecialidadClinica } from '@/lib/especialidad-clinica'

const TIPOS_ESTUDIO_NEFROLOGIA = [
  { value: 'Sonografía', label: 'Sonografía / Ultrasonido' },
  { value: 'Tomografía (TAC)', label: 'Tomografía (TAC)' },
  { value: 'Radiografía (RX)', label: 'Radiografía (RX)' },
  { value: 'Ecocardiograma', label: 'Ecocardiograma' },
  { value: 'Doppler', label: 'Doppler vascular' },
  { value: 'Resonancia Magnética (RMN)', label: 'Resonancia Magnética (RMN)' },
  { value: 'Biopsia', label: 'Biopsia' },
  { value: 'Laboratorio', label: 'Laboratorio especial' },
  { value: 'Otro', label: 'Otro estudio' },
]

const TIPOS_ESTUDIO_NEUROLOGIA = [
  { value: 'Resonancia Magnética Cerebral (RMN)', label: 'Resonancia Magnética Cerebral (RMN)' },
  { value: 'Resonancia Magnética de Columna / Médula', label: 'RMN de Columna / Médula' },
  { value: 'Angio-RMN / Angio-TAC', label: 'Angio-RMN / Angio-TAC Cerebral y Cuello' },
  { value: 'Tomografía Craneal (TAC)', label: 'Tomografía Craneal (TAC)' },
  { value: 'Electroencefalograma (EEG)', label: 'Electroencefalograma (EEG / Video-EEG)' },
  { value: 'Electromiografía (EMG/VCN)', label: 'Electromiografía y Conducción Nerviosa (EMG/VCN)' },
  { value: 'Doppler Transcraneal / Carotídeo', label: 'Doppler Transcraneal / Carotídeo' },
  { value: 'Potenciales Evocados', label: 'Potenciales Evocados (PEV / PEA / PESS)' },
  { value: 'Polisomnografía', label: 'Polisomnografía / Estudio del Sueño' },
  { value: 'Evaluación Neuropsicológica', label: 'Evaluación Neuropsicológica / Cognitiva' },
  { value: 'Punción Lumbar / LCR', label: 'Punción Lumbar / Estudio de LCR' },
  { value: 'Otro', label: 'Otro estudio neurológico' },
]

const TIPOS_ESTUDIO_COSMIATRIA = [
  { value: 'Fotografía Clínica', label: 'Fotografía Clínica (Antes / Después)' },
  { value: 'Dermatoscopía', label: 'Evaluación Dermatoscópica' },
  { value: 'Lámpara de Wood', label: 'Lámpara de Wood' },
  { value: 'Análisis Facial Digital', label: 'Análisis Facial Digital / Analizador de Piel' },
  { value: 'Tricoscopía', label: 'Tricoscopía / Estudio Capilar' },
  { value: 'Ecografía Cutánea', label: 'Ecografía Cutánea / Partes Blandas' },
  { value: 'Prueba de Parche', label: 'Prueba de Parche / Tolerancia Cutánea' },
  { value: 'Histopatología de Piel', label: 'Histopatología / Estudio de Piel' },
  { value: 'Otro', label: 'Otro estudio dermatocosmético' },
]

const TIPOS_ESTUDIO_PSIQUIATRIA = [
  { value: 'Resonancia Magnética (RMN)', label: 'Resonancia Magnética Cerebral (RMN)' },
  { value: 'Tomografía (TAC)', label: 'Tomografía Craneal (TAC)' },
  { value: 'Electroencefalograma (EEG)', label: 'Electroencefalograma (EEG)' },
  { value: 'Electrocardiograma (EKG)', label: 'Electrocardiograma (EKG / QTc)' },
  { value: 'Polisomnografía', label: 'Polisomnografía' },
  { value: 'Evaluación Neuropsicológica', label: 'Evaluación Neuropsicológica' },
  { value: 'Otro', label: 'Otro estudio' },
]

export function ConsultaEstudiosPanel({
  imaging,
  esPsiquiatria = false,
  especialidad,
  puedeEditar,
  onChangeStudies,
}: {
  imaging: ConsultaImagingData
  esPsiquiatria?: boolean
  especialidad?: EspecialidadClinica
  puedeEditar: boolean
  onChangeStudies: (studies: ConsultaStudyReportItem[]) => void
}) {
  const esp: EspecialidadClinica =
    especialidad ?? (esPsiquiatria ? 'PSIQUIATRIA' : 'NEFROLOGIA')
  const tiposEstudio =
    esp === 'NEUROLOGIA'
      ? TIPOS_ESTUDIO_NEUROLOGIA
      : esp === 'COSMIATRIA'
        ? TIPOS_ESTUDIO_COSMIATRIA
        : esp === 'PSIQUIATRIA'
          ? TIPOS_ESTUDIO_PSIQUIATRIA
          : TIPOS_ESTUDIO_NEFROLOGIA
  const esMedicinaEstetica = esp === 'COSMIATRIA'
  const studies = imaging.studies ?? []

  const [abiertos, setAbiertos] = useState<Record<string, boolean>>({})
  const [formAbierto, setFormAbierto] = useState(false)
  const [studyType, setStudyType] = useState(tiposEstudio[0].value)
  const [studyDate, setStudyDate] = useState('')
  const [title, setTitle] = useState('')
  const [result, setResult] = useState('')
  const [photos, setPhotos] = useState<FotoClinicaItem[]>([])
  const [formError, setFormError] = useState<string | null>(null)

  const [editId, setEditId] = useState<string | null>(null)
  const [editStudyType, setEditStudyType] = useState(tiposEstudio[0].value)
  const [editStudyDate, setEditStudyDate] = useState('')
  const [editTitle, setEditTitle] = useState('')
  const [editResult, setEditResult] = useState('')
  const [editPhotos, setEditPhotos] = useState<FotoClinicaItem[]>([])

  const toggleEstudio = (id: string) => {
    setAbiertos((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const handleGuardarNuevo = () => {
    if (!title.trim()) {
      setFormError(
        esMedicinaEstetica
          ? 'Escribe el título o zona del registro fotográfico.'
          : 'Escribe el nombre o título del estudio.'
      )
      return
    }
    if (!result.trim() && (!esMedicinaEstetica || photos.length === 0)) {
      setFormError(
        esMedicinaEstetica
          ? 'Adjunta al menos una fotografía o escribe los hallazgos.'
          : 'Escribe la conclusión o hallazgos del estudio.'
      )
      return
    }
    const nuevo: ConsultaStudyReportItem = {
      id: `est-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      studyType: studyType || tiposEstudio[0].value,
      title: title.trim(),
      studyDate: studyDate.trim(),
      result: result.trim() || 'Registro fotográfico adjunto.',
      ...(photos.length > 0 ? { photos } : {}),
    }
    onChangeStudies([nuevo, ...studies])
    setAbiertos((prev) => ({ ...prev, [nuevo.id]: true }))
    setFormAbierto(false)
    setStudyType(tiposEstudio[0].value)
    setStudyDate('')
    setTitle('')
    setResult('')
    setPhotos([])
    setFormError(null)
  }

  const iniciarEdicion = (est: ConsultaStudyReportItem) => {
    setEditId(est.id)
    setEditStudyType(est.studyType)
    setEditStudyDate(est.studyDate)
    setEditTitle(est.title)
    setEditResult(est.result)
    setEditPhotos(est.photos ?? [])
    setAbiertos((prev) => ({ ...prev, [est.id]: true }))
  }

  const handleGuardarEdicion = () => {
    if (!editId || !editTitle.trim() || (!editResult.trim() && editPhotos.length === 0)) return
    const next = studies.map((s) =>
      s.id === editId
        ? {
            ...s,
            studyType: editStudyType,
            studyDate: editStudyDate.trim(),
            title: editTitle.trim(),
            result: editResult.trim() || 'Registro fotográfico adjunto.',
            photos: editPhotos.length > 0 ? editPhotos : undefined,
          }
        : s
    )
    onChangeStudies(next)
    setEditId(null)
  }

  const handleEliminar = (id: string) => {
    onChangeStudies(studies.filter((s) => s.id !== id))
  }

  const tieneLegacy = Boolean(
    imaging.date || imaging.sonography || imaging.xray || imaging.ctMri || imaging.other
  )

  return (
    <div className="bg-white dark:bg-slate-800 p-4 md:p-5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3.5">
      <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-700 pb-2">
        <h4 className="text-sm font-bold text-slate-800 dark:text-white">
          {esMedicinaEstetica
            ? '📸 Registro Fotográfico y Estudios Cutáneos'
            : '📑 Reportes de Estudios'}
        </h4>
        <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold tabular-nums">
          {studies.length} registrados
        </span>
      </div>

      {/* Compatibilidad con consultas heredadas que usaron los campos estáticos previos */}
      {tieneLegacy && (
        <div className="space-y-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 p-3 text-xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Registro previo de estudios {imaging.date ? `· ${formatFechaIsoDisplay(imaging.date)}` : ''}
          </p>
          {imaging.sonography && (
            <p className="text-slate-700 dark:text-slate-200">
              <strong>Sonografía:</strong> {imaging.sonography}
            </p>
          )}
          {imaging.xray && (
            <p className="text-slate-700 dark:text-slate-200">
              <strong>Radiografía:</strong> {imaging.xray}
            </p>
          )}
          {imaging.ctMri && (
            <p className="text-slate-700 dark:text-slate-200">
              <strong>TAC / RMN:</strong> {imaging.ctMri}
            </p>
          )}
          {imaging.other && (
            <p className="text-slate-700 dark:text-slate-200">
              <strong>Otros:</strong> {imaging.other}
            </p>
          )}
        </div>
      )}

      {studies.length === 0 ? (
        <p className="text-sm text-slate-400 py-1">No hay reportes de estudios registrados.</p>
      ) : (
        <div className="space-y-2.5">
          {studies.map((est) => {
            const estaAbierto = !!abiertos[est.id]
            const editando = editId === est.id && puedeEditar
            return (
              <div
                key={est.id}
                className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden bg-slate-50/40 dark:bg-slate-900/30"
              >
                <button
                  type="button"
                  onClick={() => toggleEstudio(est.id)}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-700/40 flex flex-wrap items-center justify-between gap-2 text-left transition-colors cursor-pointer select-none"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 text-xs font-bold px-2 py-0.5 rounded shrink-0">
                      {est.studyType}
                    </span>
                    <strong className="text-sm text-slate-800 dark:text-white truncate">
                      {est.title}
                    </strong>
                    {est.studyDate && (
                      <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        · {formatFechaIsoDisplay(est.studyDate)}
                      </span>
                    )}
                    {est.photos && est.photos.length > 0 && (
                      <span className="bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 text-[11px] font-bold px-2 py-0.5 rounded shrink-0 tabular-nums">
                        📷 {est.photos.length}
                      </span>
                    )}
                  </div>

                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0">
                    {estaAbierto ? '▲ Colapsar' : '▼ Ver resultado'}
                  </span>
                </button>

                {estaAbierto && (
                  <div className="p-4 bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 space-y-2.5">
                    {editando ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                              Tipo de Estudio
                            </label>
                            <select
                              value={editStudyType}
                              onChange={(e) => setEditStudyType(e.target.value)}
                              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            >
                              {!tiposEstudio.some((t) => t.value === editStudyType) && (
                                <option value={editStudyType}>{editStudyType}</option>
                              )}
                              {tiposEstudio.map((t) => (
                                <option key={t.value} value={t.value}>
                                  {t.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                              Fecha de realización
                            </label>
                            <input
                              type="date"
                              value={editStudyDate}
                              onChange={(e) => setEditStudyDate(e.target.value)}
                              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                            Nombre / Título del estudio
                          </label>
                          <input
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                            Conclusión / Hallazgos
                          </label>
                          <TextareaConDeshacer
                            rows={3}
                            value={editResult}
                            onValueChange={(val) => setEditResult(val)}
                            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-1 focus:ring-blue-500"
                          />
                        </div>
                        {esMedicinaEstetica && (
                          <FotoClinicaUploader
                            fotos={editPhotos}
                            onChange={setEditPhotos}
                          />
                        )}
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditId(null)}
                            className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={handleGuardarEdicion}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                          >
                            Guardar Cambios
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line bg-slate-50 dark:bg-slate-900/50 p-3 rounded border border-slate-100 dark:border-slate-700">
                          {est.result}
                        </p>
                        {est.photos && est.photos.length > 0 && (
                          <GaleriaFotosClinicas fotos={est.photos} />
                        )}
                        {puedeEditar && (
                          <div className="flex justify-end gap-1.5 print:hidden">
                            <button
                              type="button"
                              onClick={() => iniciarEdicion(est)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-blue-200 text-blue-600 hover:bg-blue-50 text-xs font-semibold cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Editar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEliminar(est.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Eliminar</span>
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {puedeEditar && (
        <div className="pt-2 border-t border-slate-200 dark:border-slate-700 print:hidden">
          {!formAbierto ? (
            <button
              type="button"
              onClick={() => {
                setFormError(null)
                setFormAbierto(true)
              }}
              className="text-sm font-bold text-blue-600 dark:text-blue-400 hover:text-blue-800 cursor-pointer py-1"
            >
              + Agregar reporte de estudio
            </button>
          ) : (
            <div className="space-y-3 mt-1 bg-slate-50 dark:bg-slate-900/60 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
              <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-700 pb-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                  Nuevo Reporte de Estudio
                </span>
                <button
                  type="button"
                  onClick={() => setFormAbierto(false)}
                  className="text-xs text-slate-400 hover:text-slate-600 font-semibold cursor-pointer"
                >
                  ✕ Cerrar
                </button>
              </div>

              {formError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5 font-medium">
                  {formError}
                </p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Tipo de Estudio
                  </label>
                  <select
                    value={studyType}
                    onChange={(e) => setStudyType(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    {tiposEstudio.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Fecha de realización
                  </label>
                  <input
                    type="date"
                    value={studyDate}
                    onChange={(e) => setStudyDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nombre / Título del estudio
                </label>
                <input
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value)
                    setFormError(null)
                  }}
                  placeholder={
                    esp === 'NEUROLOGIA'
                      ? 'Ej. RMN cerebral con contraste / EEG basal / EMG de 4 extremidades...'
                      : esp === 'COSMIATRIA'
                        ? 'Ej. Control fotográfico sesión 3 / Tricoscopía frontal / Lámpara de Wood...'
                        : esp === 'PSIQUIATRIA'
                          ? 'Ej. Electroencefalograma basal / RMN cerebral...'
                          : 'Ej. Sonografía renal y vías urinarias...'
                  }
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Conclusión / Hallazgos
                </label>
                <TextareaConDeshacer
                  rows={3}
                  value={result}
                  onValueChange={(val) => {
                    setResult(val)
                    setFormError(null)
                  }}
                  placeholder="Escribe los hallazgos principales y la conclusión..."
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {esMedicinaEstetica && (
                <FotoClinicaUploader
                  fotos={photos}
                  onChange={setPhotos}
                />
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleGuardarNuevo}
                  className="flex-1 bg-blue-600 text-white py-2.5 rounded-lg text-sm font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
                >
                  {esMedicinaEstetica ? 'Guardar Registro Fotográfico' : 'Guardar Reporte de Estudio'}
                </button>
                <button
                  type="button"
                  onClick={() => setFormAbierto(false)}
                  className="px-4 py-2.5 border border-slate-300 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
