'use client'

import { useState } from 'react'
import { Check, ClipboardCopy, Pencil, Pill, Plus, Printer, Trash2 } from 'lucide-react'
import type { ConsultaRecetaItem } from '@/lib/consultas-auth'
import {
  SUGERENCIAS_MEDICAMENTOS_NEUROLOGIA,
  VIAS_ADMINISTRACION_RECETA,
} from '@/lib/especialidad-clinica'

type Props = {
  recetas: ConsultaRecetaItem[]
  puedeEditar: boolean
  editando?: boolean
  onChangeRecetas: (recetas: ConsultaRecetaItem[]) => void
  cabeceraImpresion?: {
    institucion?: string
    especialidad?: string
    medico?: string
    paciente?: string
    expediente?: string
    fecha?: string
    diagnostico?: string
  }
}

export function ConsultaRecetasPanel({
  recetas,
  puedeEditar,
  editando = false,
  onChangeRecetas,
  cabeceraImpresion,
}: Props) {
  const [formAbierto, setFormAbierto] = useState(false)
  const [medication, setMedication] = useState('')
  const [dose, setDose] = useState('')
  const [route, setRoute] = useState('Oral')
  const [frequency, setFrequency] = useState('')
  const [duration, setDuration] = useState('')
  const [quantity, setQuantity] = useState('')
  const [instructions, setInstructions] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const [editId, setEditId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState<ConsultaRecetaItem | null>(null)
  const [copiado, setCopiado] = useState(false)

  const limpiarNuevo = () => {
    setMedication('')
    setDose('')
    setRoute('Oral')
    setFrequency('')
    setDuration('')
    setQuantity('')
    setInstructions('')
    setFormError(null)
  }

  const handleAgregar = () => {
    if (!medication.trim()) {
      setFormError('Escribe el nombre del medicamento o principio activo.')
      return
    }
    const nueva: ConsultaRecetaItem = {
      id: `rx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      medication: medication.trim(),
      dose: dose.trim(),
      route: route.trim() || 'Oral',
      frequency: frequency.trim(),
      duration: duration.trim(),
      quantity: quantity.trim(),
      instructions: instructions.trim(),
      createdAt: new Date().toISOString(),
    }
    onChangeRecetas([...recetas, nueva])
    limpiarNuevo()
    setFormAbierto(false)
  }

  const iniciarEdicion = (item: ConsultaRecetaItem) => {
    setEditId(item.id)
    setEditDraft({ ...item })
  }

  const guardarEdicion = () => {
    if (!editId || !editDraft || !editDraft.medication.trim()) return
    const next = recetas.map((r) =>
      r.id === editId
        ? {
            ...editDraft,
            medication: editDraft.medication.trim(),
            dose: editDraft.dose.trim(),
            route: editDraft.route.trim() || 'Oral',
            frequency: editDraft.frequency.trim(),
            duration: editDraft.duration.trim(),
            quantity: editDraft.quantity.trim(),
            instructions: editDraft.instructions.trim(),
          }
        : r
    )
    onChangeRecetas(next)
    setEditId(null)
    setEditDraft(null)
  }

  const eliminarReceta = (id: string) => {
    onChangeRecetas(recetas.filter((r) => r.id !== id))
    if (editId === id) {
      setEditId(null)
      setEditDraft(null)
    }
  }

  const construirTextoReceta = () => {
    const lineas: string[] = []
    lineas.push('RECETA MÉDICA — NEUROLOGÍA')
    if (cabeceraImpresion?.institucion) lineas.push(cabeceraImpresion.institucion)
    if (cabeceraImpresion?.paciente) {
      lineas.push(
        `Paciente: ${cabeceraImpresion.paciente}${cabeceraImpresion.expediente ? ` (Exp: ${cabeceraImpresion.expediente})` : ''}`
      )
    }
    if (cabeceraImpresion?.fecha) lineas.push(`Fecha: ${cabeceraImpresion.fecha}`)
    if (cabeceraImpresion?.diagnostico) lineas.push(`Diagnóstico: ${cabeceraImpresion.diagnostico}`)
    lineas.push('')
    recetas.forEach((rx, idx) => {
      const partes = [rx.medication]
      if (rx.dose) partes.push(rx.dose)
      if (rx.route) partes.push(`(${rx.route})`)
      if (rx.quantity) partes.push(`— Cant: ${rx.quantity}`)
      lineas.push(`${idx + 1}. ${partes.join(' ')}`)
      const sig: string[] = []
      if (rx.frequency) sig.push(`Frecuencia: ${rx.frequency}`)
      if (rx.duration) sig.push(`Duración: ${rx.duration}`)
      if (sig.length > 0) lineas.push(`   ${sig.join(' · ')}`)
      if (rx.instructions) lineas.push(`   Indicaciones: ${rx.instructions}`)
    })
    if (cabeceraImpresion?.medico) {
      lineas.push('')
      lineas.push(`Dr(a). ${cabeceraImpresion.medico}`)
    }
    return lineas.join('\n')
  }

  const handleCopiarReceta = async () => {
    if (recetas.length === 0) return
    try {
      await navigator.clipboard.writeText(construirTextoReceta())
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      // Portapapeles no disponible
    }
  }

  const mostrarFormulario = puedeEditar && (formAbierto || (editando && recetas.length === 0))

  return (
    <div className="space-y-3.5">
      <datalist id="sugerencias-neurologia-rx">
        {SUGERENCIAS_MEDICAMENTOS_NEUROLOGIA.map((med) => (
          <option key={med} value={med} />
        ))}
      </datalist>

      {/* Cabecera de acciones */}
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <Pill className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <span>
            Prescripción estructurada de Neurología ({recetas.length}{' '}
            {recetas.length === 1 ? 'medicamento' : 'medicamentos'})
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {recetas.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => void handleCopiarReceta()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {copiado ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700 dark:text-emerald-300">Receta copiada</span>
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    <span>Copiar receta</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-xs font-bold text-indigo-700 dark:text-indigo-200 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimir</span>
              </button>
            </>
          )}
          {puedeEditar && !mostrarFormulario && (
            <button
              type="button"
              onClick={() => {
                setFormError(null)
                setFormAbierto(true)
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Agregar medicamento</span>
            </button>
          )}
        </div>
      </div>

      {/* Lista de medicamentos recetados */}
      {recetas.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-600 bg-white/70 dark:bg-slate-900/30 p-4 text-xs text-slate-500 dark:text-slate-400">
          Aún no hay medicamentos en la receta de esta consulta. Pulsa{' '}
          <strong className="text-indigo-700 dark:text-indigo-300">+ Agregar medicamento</strong> para emitir la prescripción neurológica.
        </div>
      ) : (
        <div className="space-y-2.5">
          {recetas.map((rx, index) => {
            const enEdicion = editId === rx.id && editDraft && puedeEditar
            return (
              <div
                key={rx.id}
                className="rounded-xl border border-indigo-200/80 dark:border-indigo-800/70 bg-white dark:bg-slate-800 p-3.5 shadow-2xs print:border-slate-400 print:shadow-none"
              >
                {enEdicion && editDraft ? (
                  <div className="space-y-3 print:hidden">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Medicamento *
                        </label>
                        <input
                          list="sugerencias-neurologia-rx"
                          value={editDraft.medication}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, medication: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Dosis / Concentración
                        </label>
                        <input
                          value={editDraft.dose}
                          onChange={(e) => setEditDraft({ ...editDraft, dose: e.target.value })}
                          placeholder="Ej. 1 tableta / 500 mg"
                          className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Vía
                        </label>
                        <select
                          value={editDraft.route}
                          onChange={(e) => setEditDraft({ ...editDraft, route: e.target.value })}
                          className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        >
                          {VIAS_ADMINISTRACION_RECETA.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Frecuencia
                        </label>
                        <input
                          value={editDraft.frequency}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, frequency: e.target.value })
                          }
                          placeholder="Ej. Cada 12 horas"
                          className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Duración
                        </label>
                        <input
                          value={editDraft.duration}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, duration: e.target.value })
                          }
                          placeholder="Ej. 30 días / Continuo"
                          className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Cantidad a dispensar
                        </label>
                        <input
                          value={editDraft.quantity}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, quantity: e.target.value })
                          }
                          placeholder="Ej. 1 caja / 60 tabs"
                          className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Indicaciones especiales / Titulación
                      </label>
                      <textarea
                        rows={2}
                        value={editDraft.instructions}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, instructions: e.target.value })
                        }
                        placeholder="Ej. Iniciar con media tableta en la noche por 7 días y luego subir..."
                        className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditId(null)
                          setEditDraft(null)
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={guardarEdicion}
                        className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Guardar cambios
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-indigo-100 dark:bg-indigo-900/50 text-indigo-800 dark:text-indigo-200 text-[11px] font-extrabold tabular-nums">
                          {index + 1}
                        </span>
                        <strong className="text-sm text-slate-900 dark:text-white">
                          {rx.medication}
                        </strong>
                        {rx.dose && (
                          <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                            {rx.dose}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-200">
                          {rx.route || 'Oral'}
                        </span>
                        {rx.quantity && (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold text-emerald-800 dark:text-emerald-300">
                            Cant: {rx.quantity}
                          </span>
                        )}
                      </div>
                      {(rx.frequency || rx.duration) && (
                        <p className="text-xs text-slate-700 dark:text-slate-200 pl-7">
                          {rx.frequency && (
                            <span>
                              <strong>Frecuencia:</strong> {rx.frequency}
                            </span>
                          )}
                          {rx.frequency && rx.duration && <span> · </span>}
                          {rx.duration && (
                            <span>
                              <strong>Duración:</strong> {rx.duration}
                            </span>
                          )}
                        </p>
                      )}
                      {rx.instructions && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 pl-7 whitespace-pre-line">
                          <strong>Indicaciones:</strong> {rx.instructions}
                        </p>
                      )}
                    </div>
                    {puedeEditar && (
                      <div className="flex items-center gap-1.5 shrink-0 print:hidden">
                        <button
                          type="button"
                          onClick={() => iniciarEdicion(rx)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-indigo-200 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-xs font-semibold cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => eliminarReceta(rx.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Quitar</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Firma para impresión */}
      {recetas.length > 0 && cabeceraImpresion?.medico && (
        <div className="hidden print:block pt-8 text-right text-xs text-slate-700">
          <div className="inline-block border-t border-slate-500 px-8 pt-1.5">
            <p className="font-bold text-slate-900">{cabeceraImpresion.medico}</p>
            <p>{cabeceraImpresion.especialidad || 'Neurología'}</p>
          </div>
        </div>
      )}

      {/* Formulario para añadir nuevo medicamento */}
      {mostrarFormulario && (
        <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/20 p-4 space-y-3 print:hidden">
          <div className="flex items-center justify-between border-b border-indigo-200/70 dark:border-indigo-800/70 pb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-200">
              Nuevo medicamento en receta
            </span>
            {formAbierto && (
              <button
                type="button"
                onClick={() => {
                  setFormAbierto(false)
                  limpiarNuevo()
                }}
                className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 font-semibold cursor-pointer"
              >
                ✕ Cerrar
              </button>
            )}
          </div>

          {formError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5 font-medium">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Medicamento / Principio activo *
              </label>
              <input
                list="sugerencias-neurologia-rx"
                value={medication}
                onChange={(e) => {
                  setMedication(e.target.value)
                  setFormError(null)
                }}
                placeholder="Ej. Levetiracetam 500 mg, Sumatriptán 50 mg..."
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Dosis / Toma
              </label>
              <input
                value={dose}
                onChange={(e) => setDose(e.target.value)}
                placeholder="Ej. 1 tableta / 20 gotas"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Vía
              </label>
              <select
                value={route}
                onChange={(e) => setRoute(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                {VIAS_ADMINISTRACION_RECETA.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Frecuencia
              </label>
              <input
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                placeholder="Ej. Cada 12 horas"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Duración
              </label>
              <input
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="Ej. 30 días / Continuo"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Cantidad
              </label>
              <input
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="Ej. 1 caja / 60 tabs"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Indicaciones especiales / Titulación (Opcional)
            </label>
            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Ej. Tomar con alimentos, evitar suspender bruscamente, signos de alarma..."
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2">
            {formAbierto && (
              <button
                type="button"
                onClick={() => {
                  setFormAbierto(false)
                  limpiarNuevo()
                }}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                Cancelar
              </button>
            )}
            <button
              type="button"
              onClick={handleAgregar}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Agregar a la receta</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
