'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  CalendarClock,
  Check,
  ChevronDown,
  ClipboardCopy,
  Lock,
  Pencil,
  PlusCircle,
} from 'lucide-react'
import {
  type ConsultaImagingData,
  type ConsultaLabReportItem,
  type ConsultaLabsData,
  type ConsultaNeurologiaData,
  type ConsultaRecetaItem,
  type ConsultaStudyReportItem,
  type HistorialVisitaResumen,
  type MapaMetaSecciones,
  type SeccionAutorMeta,
  type SeccionConsultaKey,
  NEUROLOGIA_TEMPLATE_DEFAULTS,
  construirTextoPlantillaNeurologia,
  etiquetaRolClinico,
  imagenesVacias,
  labsVacios,
  neurologiaVacia,
  tieneImagenesConsulta,
  tieneLaboratoriosConsulta,
  tieneRecetasConsulta,
} from '@/lib/consultas-auth'
import {
  type EspecialidadClinica,
  obtenerTipoConsultaPorDefecto,
  obtenerTiposConsultaPorEspecialidad,
} from '@/lib/especialidad-clinica'
import {
  cambiarTipoConsulta,
  guardarConsultaClinica,
  iniciarNuevaAtencionConsulta,
} from '@/app/dashboard/consultas/actions'
import { ConsultaLaboratoriosPanel } from '@/components/ConsultaLaboratoriosPanel'
import { ConsultaEstudiosPanel } from '@/components/ConsultaEstudiosPanel'
import { ConsultaRecetasPanel } from '@/components/ConsultaRecetasPanel'
import { useSeccionRetraible } from '@/components/ConsultaRetraibleContext'
import {
  resolverSedePsiquiatriaDeTipo,
  resolverTipoConsultaPsiquiatria,
} from '@/lib/psiquiatria-sedes'
import { evaluarTfgConsulta } from '@/lib/ckd-epi'

type ConsultaEditable = {
  id: string
  status: string
  consultationType: string
  visitType: string
  chiefComplaint: string
  bloodPressure: string | null
  heartRate: number | null
  temperature: number | null
  oxygenSat: number | null
  weight: number | null
  weightUnit: string | null
  heightCm: number | null
  historyIllness: string | null
  historiaPsiquiatricaAnterior?: string
  physicalExam: string | null
  diagnosis: string | null
  treatmentPlan: string | null
  labs: ConsultaLabsData
  imaging: ConsultaImagingData
  recetas?: ConsultaRecetaItem[]
  neurologia?: ConsultaNeurologiaData
  nextAppointment: string | null
  notes: string | null
}

type FormState = {
  consultationType: string
  visitType: string
  nextAppointment: string
  chiefComplaint: string
  bloodPressure: string
  heartRate: string
  temperature: string
  oxygenSat: string
  weight: string
  weightUnit: string
  heightCm: string
  historyIllness: string
  historiaPsiquiatricaAnterior: string
  neurologia: ConsultaNeurologiaData
  physicalExam: string
  diagnosis: string
  treatmentPlan: string
  labs: ConsultaLabsData
  imaging: ConsultaImagingData
  recetas: ConsultaRecetaItem[]
  notes: string
}

function fmtFechaHora(iso: string) {
  return new Date(iso).toLocaleString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function fmtHora(iso: string) {
  return new Date(iso).toLocaleTimeString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function fmtProximaCitaDisplay(val: string): string {
  const s = val.trim()
  if (!s) return ''
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) {
    const d = new Date(`${s}:00-04:00`)
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString('es-DO', {
        timeZone: 'America/Santo_Domingo',
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    }
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split('-')
    return `${d}/${m}/${y}`
  }
  return s
}

function AcapiteClinico({
  titulo,
  meta,
  abiertoPorDefecto = false,
  puedeEditar,
  editando,
  onToggleEditar,
  bloqueadoPorAutoria,
  autorNotas,
  ocultarAutoria = false,
  ocultarBotonEditar = false,
  badgeExtra,
  children,
}: {
  titulo: string
  meta?: SeccionAutorMeta | null
  abiertoPorDefecto?: boolean
  puedeEditar: boolean
  editando: boolean
  onToggleEditar?: () => void
  bloqueadoPorAutoria: boolean
  autorNotas?: string | null
  ocultarAutoria?: boolean
  ocultarBotonEditar?: boolean
  badgeExtra?: React.ReactNode
  children: React.ReactNode
}) {
  const { abierto, toggle, abrir } = useSeccionRetraible(Boolean(abiertoPorDefecto))
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-900/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={toggle}
          aria-expanded={abierto}
          className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
        >
          <ChevronDown
            className={`w-4 h-4 text-slate-500 transition-transform shrink-0 ${
              abierto ? 'rotate-0' : '-rotate-90'
            }`}
          />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            {titulo}
          </h3>
          {badgeExtra}
        </button>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          {!ocultarAutoria && meta && (
            <span className="inline-flex flex-wrap items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span>✍️ Modificado por:</span>
              <strong className="text-slate-700 dark:text-slate-200">{meta.byName}</strong>
              {meta.byRole && (
                <span className="bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 px-1.5 py-0.5 rounded text-[10px] font-bold">
                  {etiquetaRolClinico(meta.byRole)}
                </span>
              )}
              <span className="text-[10px] text-slate-400 tabular-nums">
                · {fmtFechaHora(meta.atIso)}
              </span>
            </span>
          )}

          {bloqueadoPorAutoria ? (
            <span
              title={
                ocultarAutoria
                  ? 'Solo lectura'
                  : `Solo lectura: pertenece a ${autorNotas || 'otro médico'}`
              }
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[10px] font-bold text-amber-800 dark:text-amber-300 print:hidden"
            >
              <Lock className="w-3 h-3" />
              <span>Solo lectura</span>
            </span>
          ) : (
            puedeEditar &&
            !ocultarBotonEditar &&
            onToggleEditar && (
              <button
                type="button"
                onClick={() => {
                  if (!editando) {
                    abrir()
                  }
                  onToggleEditar()
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap print:hidden ${
                  editando
                    ? 'bg-teal-600 hover:bg-teal-700 text-white border-teal-600'
                    : 'bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-blue-700 dark:text-blue-300 border-slate-300 dark:border-slate-600'
                }`}
              >
                {editando ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Listo</span>
                  </>
                ) : (
                  <>
                    <Pencil className="w-3 h-3" />
                    <span>Editar</span>
                  </>
                )}
              </button>
            )
          )}
        </div>
      </div>

      {abierto && (
        <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/70">
          {children}
        </div>
      )}
    </div>
  )
}

export function FormularioConsultaClinica({
  consulta,
  puedeEditar,
  puedeCambiarTipo = false,
  puedeCrearNuevaAtencion = false,
  autorNotas,
  bloqueadoPorAutoria = false,
  historialVisitas = [],
  actualParaRetorno,
  metaSeccionesInicial = {},
  usuarioActual,
  esPsiquiatria = false,
  especialidad,
  retraerTodoPorDefecto = false,
  paciente,
  cabeceraReceta,
}: {
  consulta: ConsultaEditable
  puedeEditar: boolean
  puedeCambiarTipo?: boolean
  puedeCrearNuevaAtencion?: boolean
  autorNotas?: string | null
  bloqueadoPorAutoria?: boolean
  historialVisitas?: HistorialVisitaResumen[]
  actualParaRetorno?: string
  metaSeccionesInicial?: MapaMetaSecciones
  usuarioActual: { fullName: string; role: string }
  esPsiquiatria?: boolean
  especialidad?: EspecialidadClinica
  retraerTodoPorDefecto?: boolean
  paciente?: {
    age: number | null
    sex: string | null
    fullName?: string
    cedula?: string | null
    fechaLabel?: string
  }
  cabeceraReceta?: {
    institucion?: string
    especialidad?: string
    medico?: string
    paciente?: string
    expediente?: string
    fecha?: string
  }
}) {
  const router = useRouter()
  const esp: EspecialidadClinica =
    especialidad ?? (esPsiquiatria ? 'PSIQUIATRIA' : 'NEFROLOGIA')
  const esNefrologia = esp === 'NEFROLOGIA'
  const esNeurologia = esp === 'NEUROLOGIA'
  const esCosmiatria = esp === 'COSMIATRIA'
  const tiposConsulta = obtenerTiposConsultaPorEspecialidad(esp)
  const tipoConsultaPorDefecto = obtenerTipoConsultaPorDefecto(esp)

  const [form, setForm] = useState<FormState>({
    consultationType: esPsiquiatria
      ? resolverTipoConsultaPsiquiatria(consulta.consultationType)
      : consulta.consultationType || tipoConsultaPorDefecto,
    visitType: consulta.visitType,
    nextAppointment: consulta.nextAppointment ?? '',
    chiefComplaint: consulta.chiefComplaint,
    bloodPressure: consulta.bloodPressure ?? '',
    heartRate: consulta.heartRate !== null ? String(consulta.heartRate) : '',
    temperature: consulta.temperature !== null ? String(consulta.temperature) : '',
    oxygenSat: consulta.oxygenSat !== null ? String(consulta.oxygenSat) : '',
    weight: consulta.weight !== null ? String(consulta.weight) : '',
    weightUnit: consulta.weightUnit ?? 'kg',
    heightCm: consulta.heightCm !== null ? String(consulta.heightCm) : '',
    historyIllness: consulta.historyIllness ?? '',
    historiaPsiquiatricaAnterior: consulta.historiaPsiquiatricaAnterior ?? '',
    neurologia: consulta.neurologia ?? neurologiaVacia(),
    physicalExam: consulta.physicalExam ?? '',
    diagnosis: consulta.diagnosis ?? '',
    treatmentPlan: consulta.treatmentPlan ?? '',
    labs: consulta.labs ?? labsVacios(),
    imaging: consulta.imaging ?? imagenesVacias(),
    recetas: consulta.recetas ?? [],
    notes: consulta.notes ?? '',
  })

  const esConsultaCerradaBloqueante =
    consulta.status === 'CANCELADA' || (consulta.status === 'COMPLETADA' && !esPsiquiatria)
  const camposActualesEditables =
    puedeEditar && !esConsultaCerradaBloqueante && !bloqueadoPorAutoria

  const [metaSecciones, setMetaSecciones] = useState<MapaMetaSecciones>(metaSeccionesInicial)
  const [editandoSeccion, setEditandoSeccion] = useState<
    Record<SeccionConsultaKey | 'proximaCita', boolean>
  >({
    antropometria: false,
    signos: false,
    motivo: false,
    enfermedad: false,
    historiaPsiquiatrica: false,
    neurologia: false,
    examen: false,
    diagnostico: false,
    receta: false,
    recetas: false,
    laboratorio: esNefrologia && camposActualesEditables,
    imagenes: false,
    notas: false,
    proximaCita: false,
  })
  const [copiadoPlantillaNeuro, setCopiadoPlantillaNeuro] = useState(false)

  const [estadoGuardado, setEstadoGuardado] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [ultimaHoraGuardado, setUltimaHoraGuardado] = useState<string | null>(null)
  const [finalizando, setFinalizando] = useState(false)
  const [guardandoCambios, setGuardandoCambios] = useState(false)
  const [creandoNueva, setCreandoNueva] = useState(false)
  const [cambiandoTipo, setCambiandoTipo] = useState(false)
  const [feedback, setFeedback] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)

  // Orden cronológico ascendente para que #1 sea la primera visita / ingreso más antiguo
  const visitasPrevias = [...historialVisitas]
    .filter((v) => v.id !== consulta.id)
    .sort((a, b) => new Date(a.consultationDate).getTime() - new Date(b.consultationDate).getTime())

  const [visitaSeleccionadaId, setVisitaSeleccionadaId] = useState<string>(
    visitasPrevias[visitasPrevias.length - 1]?.id ?? ''
  )

  const formRef = useRef(form)
  const dirtyRef = useRef(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mountedRef = useRef(true)

  const calcularIMC = () => {
    const pNum = parseFloat(form.weight)
    const tNum = parseFloat(form.heightCm)
    if (!pNum || !tNum || tNum <= 0) return null
    const pesoKg = form.weightUnit === 'lb' ? pNum * 0.453592 : pNum
    const alturaM = tNum / 100
    const imc = pesoKg / (alturaM * alturaM)
    if (!isFinite(imc)) return null
    return imc.toFixed(1)
  }

  const imc = calcularIMC()

  const evaluacionTfg = useMemo(
    () =>
      !esNefrologia
        ? ({ status: 'sin_creatinina' } as const)
        : evaluarTfgConsulta({
            labs: form.labs,
            age: paciente?.age,
            sex: paciente?.sex,
          }),
    [esNefrologia, form.labs, paciente?.age, paciente?.sex]
  )

  const ejecutarAutosave = useCallback(
    async (keepalive = false) => {
      if (!camposActualesEditables || !dirtyRef.current) return
      const payload = formRef.current
      if (payload.chiefComplaint.trim().length < 2) return

      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }

      dirtyRef.current = false
      if (mountedRef.current) setEstadoGuardado('saving')

      try {
        const res = await fetch('/api/consultas/autosave', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive,
          body: JSON.stringify({
            consultationId: consulta.id,
            ...payload,
          }),
        })
        const json = (await res.json()) as {
          ok?: boolean
          error?: string
          savedAtIso?: string
          changedSections?: SeccionConsultaKey[]
          authorName?: string
          authorRole?: string
        }

        if (!res.ok || !json.ok) {
          dirtyRef.current = true
          if (mountedRef.current) {
            setEstadoGuardado('idle')
            setFeedback({
              tipo: 'error',
              texto: json.error ?? 'No se pudo guardar automáticamente.',
            })
          }
          return
        }

        if (!mountedRef.current) return

        const ahoraIso = json.savedAtIso ?? new Date().toISOString()
        setEstadoGuardado('saved')
        setUltimaHoraGuardado(ahoraIso)
        if (!esPsiquiatria && json.changedSections && json.changedSections.length > 0) {
          const nuevaMeta: SeccionAutorMeta = {
            byName: json.authorName ?? usuarioActual.fullName,
            byRole: json.authorRole ?? usuarioActual.role,
            atIso: ahoraIso,
          }
          setMetaSecciones((prev) => {
            const next = { ...prev }
            for (const sec of json.changedSections!) {
              next[sec] = nuevaMeta
            }
            return next
          })
        }
      } catch {
        dirtyRef.current = true
        if (mountedRef.current) setEstadoGuardado('idle')
      }
    },
    [camposActualesEditables, consulta.id, esPsiquiatria, usuarioActual.fullName, usuarioActual.role]
  )

  useEffect(() => {
    mountedRef.current = true
    const flush = () => {
      if (dirtyRef.current && camposActualesEditables) {
        void ejecutarAutosave(true)
      }
    }
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    window.addEventListener('pagehide', flush)
    window.addEventListener('beforeunload', flush)
    document.addEventListener('visibilitychange', onVisChange)
    return () => {
      mountedRef.current = false
      window.removeEventListener('pagehide', flush)
      window.removeEventListener('beforeunload', flush)
      document.removeEventListener('visibilitychange', onVisChange)
      if (timerRef.current) clearTimeout(timerRef.current)
      flush()
    }
  }, [camposActualesEditables, ejecutarAutosave])

  const programarAutosave = (delayMs = 700) => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      void ejecutarAutosave(false)
    }, delayMs)
  }

  const actualizarCampo = <K extends keyof FormState>(campo: K, valor: FormState[K]) => {
    if (!camposActualesEditables) return
    dirtyRef.current = true
    setFeedback(null)
    setForm((prev) => {
      const next = { ...prev, [campo]: valor }
      formRef.current = next
      return next
    })
    programarAutosave(700)
  }

  const actualizarLab = <K extends Exclude<keyof ConsultaLabsData, 'reports'>>(
    campo: K,
    valor: string
  ) => {
    if (!camposActualesEditables) return
    dirtyRef.current = true
    setFeedback(null)
    setForm((prev) => {
      const next = { ...prev, labs: { ...prev.labs, [campo]: valor } }
      formRef.current = next
      return next
    })
    programarAutosave(700)
  }

  const actualizarLabReports = (reports: ConsultaLabReportItem[]) => {
    if (!camposActualesEditables) return
    dirtyRef.current = true
    setFeedback(null)
    setForm((prev) => {
      const next = { ...prev, labs: { ...prev.labs, reports } }
      formRef.current = next
      return next
    })
    programarAutosave(120)
  }

  const actualizarEstudiosImagen = (studies: ConsultaStudyReportItem[]) => {
    if (!camposActualesEditables) return
    dirtyRef.current = true
    setFeedback(null)
    setForm((prev) => {
      const next = { ...prev, imaging: { ...prev.imaging, studies } }
      formRef.current = next
      return next
    })
    programarAutosave(120)
  }

  const actualizarRecetas = (recetas: ConsultaRecetaItem[]) => {
    if (!camposActualesEditables) return
    dirtyRef.current = true
    setFeedback(null)
    setForm((prev) => {
      const next = { ...prev, recetas }
      formRef.current = next
      return next
    })
    programarAutosave(120)
  }

  const actualizarNeurologia = <K extends keyof ConsultaNeurologiaData>(
    campo: K,
    valor: string
  ) => {
    if (!camposActualesEditables) return
    dirtyRef.current = true
    setFeedback(null)
    setForm((prev) => {
      const next = {
        ...prev,
        neurologia: { ...prev.neurologia, [campo]: valor },
      }
      formRef.current = next
      return next
    })
    programarAutosave(700)
  }

  const rellenarDefaultsNeurologia = () => {
    if (!camposActualesEditables) return
    dirtyRef.current = true
    setFeedback({
      tipo: 'ok',
      texto: 'Se rellenaron los valores por defecto de la plantilla neurológica.',
    })
    setForm((prev) => {
      const next = {
        ...prev,
        neurologia: {
          ...NEUROLOGIA_TEMPLATE_DEFAULTS,
          numeroAutorizacion: prev.neurologia.numeroAutorizacion,
          ocupacion: prev.neurologia.ocupacion,
        },
        physicalExam: prev.physicalExam.trim() ? prev.physicalExam : 'fisiologico.',
      }
      formRef.current = next
      return next
    })
    programarAutosave(120)
  }

  const copiarPlantillaNeurologia = async () => {
    const texto = construirTextoPlantillaNeurologia({
      nombre: paciente?.fullName || cabeceraReceta?.paciente || '',
      edad: paciente?.age ?? null,
      cedula: paciente?.cedula ?? null,
      fecha: paciente?.fechaLabel || cabeceraReceta?.fecha || '',
      neurologia: formRef.current.neurologia,
      hea: formRef.current.historyIllness,
      examenNeurologico: formRef.current.physicalExam,
      dx: formRef.current.diagnosis,
      plan: formRef.current.treatmentPlan,
    })
    try {
      await navigator.clipboard.writeText(texto)
      setCopiadoPlantillaNeuro(true)
      setFeedback({ tipo: 'ok', texto: 'Plantilla neurológica copiada al portapapeles.' })
      setTimeout(() => setCopiadoPlantillaNeuro(false), 2500)
    } catch {
      setFeedback({
        tipo: 'error',
        texto: 'No se pudo copiar automáticamente; verifica los permisos del navegador.',
      })
    }
  }

  const toggleSeccion = async (sec: SeccionConsultaKey | 'proximaCita') => {
    if (!camposActualesEditables) return
    const estabaEditando = editandoSeccion[sec]
    if (estabaEditando && dirtyRef.current) {
      await ejecutarAutosave(false)
    }
    setEditandoSeccion((prev) => ({ ...prev, [sec]: !estabaEditando }))
  }

  const handlePegarVisitaAnterior = () => {
    if (!camposActualesEditables || !visitaSeleccionadaId) return
    const origen = visitasPrevias.find((v) => v.id === visitaSeleccionadaId)
    if (!origen) return

    if (origen.weight === null && origen.heightCm === null) {
      setFeedback({
        tipo: 'error',
        texto: `La visita seleccionada no tiene peso ni talla registrados.`,
      })
      return
    }

    dirtyRef.current = true
    setForm((prev) => {
      const next: FormState = {
        ...prev,
        weight: origen.weight !== null ? String(origen.weight) : prev.weight,
        weightUnit: origen.weightUnit ?? prev.weightUnit ?? 'kg',
        heightCm: origen.heightCm !== null ? String(origen.heightCm) : prev.heightCm,
      }
      formRef.current = next
      return next
    })
    setEditandoSeccion((prev) => ({ ...prev, antropometria: true }))
    setFeedback({
      tipo: 'ok',
      texto: `Datos antropométricos copiados de la visita seleccionada. Puedes modificarlos si es necesario.`,
    })
    programarAutosave(80)
  }

  const handleFinalizarConsulta = async () => {
    if (!camposActualesEditables) return
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    setFinalizando(true)
    setFeedback(null)

    try {
      const actual = formRef.current
      const fd = new FormData()
      fd.set('consultationId', consulta.id)
      fd.set('accion', 'finalizar')
      fd.set(
        'consultationType',
        esPsiquiatria
          ? resolverTipoConsultaPsiquiatria(consulta.consultationType)
          : actual.consultationType
      )
      fd.set('visitType', actual.visitType)
      fd.set('nextAppointment', actual.nextAppointment)
      fd.set('chiefComplaint', actual.chiefComplaint)
      fd.set('bloodPressure', actual.bloodPressure)
      fd.set('heartRate', actual.heartRate)
      fd.set('temperature', actual.temperature)
      fd.set('oxygenSat', actual.oxygenSat)
      fd.set('weight', actual.weight)
      fd.set('weightUnit', actual.weightUnit)
      fd.set('heightCm', actual.heightCm)
      fd.set('historyIllness', actual.historyIllness)
      fd.set('historiaPsiquiatricaAnterior', actual.historiaPsiquiatricaAnterior)
      fd.set('physicalExam', actual.physicalExam)
      fd.set('diagnosis', actual.diagnosis)
      fd.set('treatmentPlan', actual.treatmentPlan)
      fd.set('labsJson', JSON.stringify(actual.labs))
      fd.set('imagingJson', JSON.stringify(actual.imaging))
      fd.set('recetasJson', JSON.stringify(actual.recetas))
      if (esNeurologia) {
        fd.set('neurologiaJson', JSON.stringify(actual.neurologia))
      }
      fd.set('notes', actual.notes)

      const res = await guardarConsultaClinica(fd)
      if (!res.ok) {
        setFeedback({ tipo: 'error', texto: res.error ?? 'No se pudo finalizar la consulta.' })
        return
      }
      dirtyRef.current = false
      const sede = esPsiquiatria ? resolverSedePsiquiatriaDeTipo(consulta.consultationType) : 'sede1'
      router.push(
        esPsiquiatria && sede !== 'sede1' ? `/dashboard?sede=${sede}&cerrada=1` : '/dashboard?cerrada=1'
      )
      router.refresh()
    } finally {
      setFinalizando(false)
    }
  }

  const handleGuardarEdicionAbierta = async () => {
    if (!camposActualesEditables) return
    setGuardandoCambios(true)
    setFeedback(null)
    try {
      dirtyRef.current = true
      await ejecutarAutosave(false)
      setFeedback({
        tipo: 'ok',
        texto: 'Cambios guardados. Este expediente permanece editable cuando lo necesites.',
      })
      router.refresh()
    } finally {
      setGuardandoCambios(false)
    }
  }

  const handleIniciarNuevaAtencion = async () => {
    setCreandoNueva(true)
    setFeedback(null)
    try {
      const res = await iniciarNuevaAtencionConsulta(consulta.id, true)
      if (!res.ok || !res.consultationId) {
        setFeedback({ tipo: 'error', texto: res.error ?? 'No se pudo crear la nueva atención.' })
        return
      }
      router.push(`/dashboard/consultas/${res.consultationId}`)
      router.refresh()
    } finally {
      setCreandoNueva(false)
    }
  }

  const handleCambiarTipoRapido = async (nuevoTipo: string) => {
    if (esPsiquiatria) return
    if (camposActualesEditables) {
      actualizarCampo('consultationType', nuevoTipo)
      return
    }
    if (!puedeCambiarTipo) return
    setCambiandoTipo(true)
    setFeedback(null)
    try {
      const res = await cambiarTipoConsulta(consulta.id, nuevoTipo)
      if (!res.ok) {
        setFeedback({ tipo: 'error', texto: res.error ?? 'No se pudo cambiar el tipo de consulta.' })
        return
      }
      setForm((prev) => {
        const next = { ...prev, consultationType: nuevoTipo }
        formRef.current = next
        return next
      })
      setMetaSecciones((prev) => ({
        ...prev,
        motivo: {
          byName: usuarioActual.fullName,
          byRole: usuarioActual.role,
          atIso: new Date().toISOString(),
        },
      }))
      setFeedback({
        tipo: 'ok',
        texto: `Tipo de consulta / estatus actualizado a "${nuevoTipo}".`,
      })
      router.refresh()
    } finally {
      setCambiandoTipo(false)
    }
  }

  const renderTextoLectura = (texto: string, vacio: string, bold = false) =>
    texto.trim() ? (
      <p
        className={`text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed ${
          bold ? 'font-semibold' : ''
        }`}
      >
        {texto}
      </p>
    ) : (
      <p className="text-xs text-slate-400 italic">{vacio}</p>
    )

  const reportesLabCount = form.labs.reports?.length ?? 0
  const estudiosImagenCount = form.imaging.studies?.length ?? 0

  return (
    <div className="space-y-4">
      {/* BANNER SUPERIOR PARA ABRIR UNA NUEVA VISITA HEREDANDO DATOS BASE */}
      {puedeCrearNuevaAtencion && (esConsultaCerradaBloqueante || bloqueadoPorAutoria) && (
        <div className="bg-white dark:bg-slate-800 border border-teal-200 dark:border-teal-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-teal-800 dark:text-teal-300">
              {bloqueadoPorAutoria && !esPsiquiatria
                ? `Consulta de ${autorNotas || 'otro médico'} · Protegida (solo lectura)`
                : 'Expediente cerrado y archivado · Registro histórico intacto'}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300">
              Si el paciente regresó, abre una nueva visita heredando solo sus datos, antecedentes y antropometría (todos modificables).
            </p>
          </div>
          <button
            type="button"
            disabled={creandoNueva}
            onClick={handleIniciarNuevaAtencion}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer shrink-0 disabled:opacity-50"
          >
            <PlusCircle className="w-4 h-4" />
            <span>
              {creandoNueva ? 'Creando...' : '+ Nueva visita (datos base y antropometría)'}
            </span>
          </button>
        </div>
      )}

      {/* EN PSIQUIATRÍA, EXPEDIENTE ARCHIVADO SIGUE EDITABLE Y PERMITE ABRIR NUEVA VISITA SI REGRESA */}
      {esPsiquiatria &&
        puedeCrearNuevaAtencion &&
        consulta.status === 'COMPLETADA' &&
        !bloqueadoPorAutoria && (
          <div className="bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
                Expediente archivado · Editable en cualquier momento
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Puedes editar este mismo expediente o crear una nueva visita si deseas abrir otra sesión separada.
              </p>
            </div>
            <button
              type="button"
              disabled={creandoNueva}
              onClick={handleIniciarNuevaAtencion}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer shrink-0 disabled:opacity-50"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{creandoNueva ? 'Creando...' : '+ Nueva visita'}</span>
            </button>
          </div>
        )}

      {/* BARRA PARA TRAER ÚNICAMENTE ANTROPOMETRÍA (PESO / TALLA) DE UNA VISITA ANTERIOR */}
      {camposActualesEditables && visitasPrevias.length > 0 && (
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 flex flex-wrap items-center gap-2.5 print:hidden">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200 shrink-0">
            Copiar antropometría previa:
          </span>
          <select
            value={visitaSeleccionadaId}
            onChange={(e) => setVisitaSeleccionadaId(e.target.value)}
            className="flex-1 min-w-52 px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
          >
            {visitasPrevias.map((v, idx) => (
              <option key={v.id} value={v.id}>
                #{idx + 1} · {fmtFechaHora(v.consultationDate)} ·{' '}
                {v.weight !== null ? `${v.weight} ${v.weightUnit ?? 'kg'}` : 'Sin peso'} /{' '}
                {v.heightCm !== null ? `${v.heightCm} cm` : 'Sin talla'}
                {!esPsiquiatria ? ` · ${v.doctorName || 'Sin médico'}` : ''}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handlePegarVisitaAnterior}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer shrink-0"
          >
            <ClipboardCopy className="w-3.5 h-3.5" />
            <span>Copiar peso y talla</span>
          </button>
          {!esPsiquiatria && visitaSeleccionadaId && (
            <Link
              href={`/dashboard/consultas/${visitaSeleccionadaId}?desde=${encodeURIComponent(actualParaRetorno || consulta.id)}`}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0"
            >
              📂 Ver ingreso anterior (solo lectura)
            </Link>
          )}
        </div>
      )}

      <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5 md:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {esPsiquiatria
                ? 'Historia Clínica Psiquiátrica'
                : esNeurologia
                  ? 'Ficha Clínica de Neurología'
                  : esCosmiatria
                    ? 'Ficha Clínica de Medicina Estética'
                    : 'Ficha Clínica de Consulta'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {camposActualesEditables
                ? 'Pulsa ✏️ Editar en cualquier acápite; todo se guarda automáticamente.'
                : 'Vista clínica en modo lectura.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {camposActualesEditables && (
              <span
                className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border tabular-nums ${
                  estadoGuardado === 'saving'
                    ? 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/30 dark:border-amber-800 dark:text-amber-300'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-300'
                }`}
              >
                {estadoGuardado === 'saving'
                  ? 'Guardando...'
                  : !esPsiquiatria && ultimaHoraGuardado
                    ? `✓ Guardado automático · ${fmtHora(ultimaHoraGuardado)}`
                    : '✓ Guardado automático activo'}
              </span>
            )}
          </div>
        </div>

        {/* CAMBIO RÁPIDO DE TIPO DE CONSULTA / ESTATUS */}
        {!esPsiquiatria && (
          <div
            className={`rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 print:hidden ${
              esNeurologia
                ? 'border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/20'
                : esCosmiatria
                  ? 'border-rose-200 dark:border-rose-800 bg-rose-50/50 dark:bg-rose-950/20'
                  : 'border-teal-200 dark:border-teal-800 bg-teal-50/50 dark:bg-teal-950/20'
            }`}
          >
            <div>
              <p
                className={`text-xs font-bold ${
                  esNeurologia
                    ? 'text-indigo-900 dark:text-indigo-200'
                    : esCosmiatria
                      ? 'text-rose-900 dark:text-rose-200'
                      : 'text-teal-900 dark:text-teal-200'
                }`}
              >
                {esCosmiatria
                  ? 'Motivo / Protocolo estético'
                  : esNeurologia
                    ? 'Subespecialidad / Tipo de consulta neurológica'
                    : 'Tipo de consulta / Estatus del paciente'}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                {esCosmiatria
                  ? 'Modificable según la evolución o el tratamiento aplicado en cabina.'
                  : esNeurologia
                    ? 'Modificable en cualquier momento según la línea de seguimiento neurológico.'
                    : 'Modificable en cualquier momento de la evolución (ej. de Pre-diálisis a Hemodiálisis).'}
              </p>
            </div>
            {camposActualesEditables || puedeCambiarTipo ? (
              <select
                aria-label="Tipo de consulta o protocolo"
                disabled={cambiandoTipo}
                value={form.consultationType}
                onChange={(e) => void handleCambiarTipoRapido(e.target.value)}
                className={`px-3 py-1.5 border rounded-lg text-xs font-bold bg-white dark:bg-slate-900 cursor-pointer disabled:opacity-50 ${
                  esNeurologia
                    ? 'border-indigo-300 dark:border-indigo-700 text-indigo-900 dark:text-indigo-200'
                    : esCosmiatria
                      ? 'border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200'
                      : 'border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200'
                }`}
              >
                {!tiposConsulta.includes(form.consultationType) && (
                  <option value={form.consultationType}>{form.consultationType}</option>
                )}
                {tiposConsulta.map((tipo) => (
                  <option key={tipo} value={tipo}>
                    {tipo}
                  </option>
                ))}
              </select>
            ) : (
              <span
                className={`px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border text-xs font-bold ${
                  esNeurologia
                    ? 'border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-300'
                    : esCosmiatria
                      ? 'border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
                      : 'border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300'
                }`}
              >
                {form.consultationType || tipoConsultaPorDefecto}
              </span>
            )}
          </div>
        )}

        {bloqueadoPorAutoria && !esPsiquiatria && (
          <div className="px-4 py-3 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs font-medium print:hidden">
            Las notas de esta consulta pertenecen a <strong>{autorNotas || 'su médico autor'}</strong>. No es posible modificar lo que otro doctor registró en consulta.
          </div>
        )}

        {feedback && (
          <div
            className={`px-4 py-3 rounded-lg border text-xs font-medium print:hidden ${
              feedback.tipo === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200'
                : 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/30 dark:border-red-800 dark:text-red-200'
            }`}
          >
            {feedback.texto}
          </div>
        )}

        {/* 1. TIPO DE CONSULTA, VISITA Y MOTIVO (SIEMPRE DE PRIMERO) */}
        <AcapiteClinico
          titulo={esPsiquiatria ? 'Visita y Motivo de Consulta' : 'Tipo de Consulta, Visita y Motivo'}
          meta={esPsiquiatria ? null : metaSecciones.motivo}
          abiertoPorDefecto={!retraerTodoPorDefecto}
          puedeEditar={camposActualesEditables}
          editando={editandoSeccion.motivo}
          onToggleEditar={() => void toggleSeccion('motivo')}
          bloqueadoPorAutoria={bloqueadoPorAutoria}
          autorNotas={autorNotas}
          ocultarAutoria={esPsiquiatria}
        >
          {editandoSeccion.motivo && camposActualesEditables ? (
            <div className="space-y-3">
              {esPsiquiatria ? (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Tipo de Visita
                  </label>
                  <select
                    value={form.visitType}
                    onChange={(e) => actualizarCampo('visitType', e.target.value)}
                    onBlur={() => void ejecutarAutosave(false)}
                    className="w-full sm:w-72 px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="Primera vez">Primera vez</option>
                    <option value="Seguimiento">Seguimiento</option>
                    <option value="Control de resultados">Control de resultados</option>
                    <option value="Interconsulta / Crisis">Interconsulta / Crisis</option>
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Tipo de Consulta
                    </label>
                    <select
                      value={form.consultationType}
                      onChange={(e) => actualizarCampo('consultationType', e.target.value)}
                      onBlur={() => void ejecutarAutosave(false)}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    >
                      {!tiposConsulta.includes(form.consultationType) && (
                        <option value={form.consultationType}>{form.consultationType}</option>
                      )}
                      {tiposConsulta.map((tipo) => (
                        <option key={tipo} value={tipo}>
                          {tipo}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Tipo de Visita
                    </label>
                    <select
                      value={form.visitType}
                      onChange={(e) => actualizarCampo('visitType', e.target.value)}
                      onBlur={() => void ejecutarAutosave(false)}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    >
                      <option value="Primera vez">Primera vez</option>
                      <option value="Seguimiento">Seguimiento</option>
                      <option value="Control de resultados">Control de resultados</option>
                      <option value="Urgencia ambulatoria">Urgencia ambulatoria</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Próxima Cita (Opcional)
                    </label>
                    <input
                      type="date"
                      value={form.nextAppointment}
                      onChange={(e) => actualizarCampo('nextAppointment', e.target.value)}
                      onBlur={() => void ejecutarAutosave(false)}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Motivo de Consulta *
                </label>
                <input
                  value={form.chiefComplaint}
                  onChange={(e) => actualizarCampo('chiefComplaint', e.target.value)}
                  onBlur={() => void ejecutarAutosave(false)}
                  required
                  placeholder={
                    esPsiquiatria
                      ? 'Ej. Insomnio persistente, ansiedad, seguimiento de tratamiento...'
                      : esNeurologia
                        ? 'Ej. Cefalea pulsátil, crisis convulsivas, temblor, mareo, pérdida de memoria...'
                        : esCosmiatria
                          ? 'Ej. Evaluación facial, acné activo, manchas solares, rejuvenecimiento, hidratación...'
                          : 'Motivo principal de la consulta...'
                  }
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-1.5 text-sm text-slate-800 dark:text-slate-100">
              <div className="flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400">
                {!esPsiquiatria && (
                  <span>
                    {esCosmiatria ? 'Protocolo:' : 'Tipo de consulta:'}{' '}
                    <strong
                      className={
                        esNeurologia
                          ? 'text-indigo-700 dark:text-indigo-300'
                          : esCosmiatria
                            ? 'text-rose-700 dark:text-rose-300'
                            : 'text-teal-700 dark:text-teal-300'
                      }
                    >
                      {form.consultationType || tipoConsultaPorDefecto}
                    </strong>
                  </span>
                )}
                <span>
                  Visita: <strong className="text-slate-800 dark:text-slate-200">{form.visitType}</strong>
                </span>
                {!esPsiquiatria && form.nextAppointment && (
                  <span>
                    Próxima cita:{' '}
                    <strong className="text-slate-800 dark:text-slate-200 tabular-nums">
                      {fmtProximaCitaDisplay(form.nextAppointment)}
                    </strong>
                  </span>
                )}
              </div>
              <p className="font-medium">{form.chiefComplaint || 'Sin motivo registrado'}</p>
            </div>
          )}
        </AcapiteClinico>

        {/* PLANTILLA NEUROLÓGICA COMPLETA (EXCLUSIVO NEUROLOGÍA) */}
        {esNeurologia && (
          <AcapiteClinico
            titulo="Ficha Neurológica (Identificación, Dominancia, Antecedentes y Revisión por Sistemas)"
            meta={metaSecciones.neurologia}
            abiertoPorDefecto={!retraerTodoPorDefecto}
            puedeEditar={camposActualesEditables}
            editando={editandoSeccion.neurologia}
            onToggleEditar={() => void toggleSeccion('neurologia')}
            bloqueadoPorAutoria={bloqueadoPorAutoria}
            autorNotas={autorNotas}
            badgeExtra={
              form.neurologia.numeroAutorizacion ? (
                <span className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-900/40 border border-indigo-200 dark:border-indigo-700 text-[10px] font-bold text-indigo-800 dark:text-indigo-200 tabular-nums">
                  Aut. {form.neurologia.numeroAutorizacion}
                </span>
              ) : null
            }
          >
            <div className="space-y-4">
              {/* Acciones rápidas de la plantilla */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/70 dark:border-slate-700/70 print:hidden">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Incluye identificación, dominancia, ocupación, nacionalidad, 8 antecedentes y revisión por sistemas.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {camposActualesEditables && (
                    <button
                      type="button"
                      onClick={rellenarDefaultsNeurologia}
                      className="px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-[11px] font-bold cursor-pointer"
                    >
                      Rellenar negados / defaults
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void copiarPlantillaNeurologia()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    <span>{copiadoPlantillaNeuro ? '✓ Plantilla copiada' : 'Copiar plantilla completa'}</span>
                  </button>
                </div>
              </div>

              {/* Bloque de Identificación (Sincronizado con el expediente) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2">
                  <span className="block text-[10px] font-semibold text-slate-500 uppercase">Nombre</span>
                  <strong className="text-slate-900 dark:text-white">
                    {paciente?.fullName || cabeceraReceta?.paciente || '—'}
                  </strong>
                </div>
                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2">
                  <span className="block text-[10px] font-semibold text-slate-500 uppercase">Edad</span>
                  <strong className="text-slate-900 dark:text-white tabular-nums">
                    {paciente?.age !== null && paciente?.age !== undefined ? `${paciente.age} A.` : '—'}
                  </strong>
                </div>
                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2">
                  <span className="block text-[10px] font-semibold text-slate-500 uppercase">Cedula</span>
                  <strong className="text-slate-900 dark:text-white tabular-nums">
                    {paciente?.cedula || '—'}
                  </strong>
                </div>
                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2">
                  <span className="block text-[10px] font-semibold text-slate-500 uppercase">Fecha</span>
                  <strong className="text-slate-900 dark:text-white tabular-nums">
                    {paciente?.fechaLabel || cabeceraReceta?.fecha || '—'}
                  </strong>
                </div>
              </div>

              {editandoSeccion.neurologia && camposActualesEditables ? (
                <div className="space-y-4">
                  {/* Datos complementarios */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                        No. Autorización
                      </label>
                      <input
                        value={form.neurologia.numeroAutorizacion}
                        onChange={(e) => actualizarNeurologia('numeroAutorizacion', e.target.value)}
                        onBlur={() => void ejecutarAutosave(false)}
                        placeholder="Ej. 000000000"
                        className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Dominancia
                      </label>
                      <input
                        list="neuro-dominancia-opts"
                        value={form.neurologia.dominancia}
                        onChange={(e) => actualizarNeurologia('dominancia', e.target.value)}
                        onBlur={() => void ejecutarAutosave(false)}
                        placeholder="diestra."
                        className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                      <datalist id="neuro-dominancia-opts">
                        <option value="diestra." />
                        <option value="zurda." />
                        <option value="ambidiestra." />
                      </datalist>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Ocupación
                      </label>
                      <input
                        value={form.neurologia.ocupacion}
                        onChange={(e) => actualizarNeurologia('ocupacion', e.target.value)}
                        onBlur={() => void ejecutarAutosave(false)}
                        placeholder="Ocupación del paciente..."
                        className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Nacionalidad
                      </label>
                      <input
                        value={form.neurologia.nacionalidad}
                        onChange={(e) => actualizarNeurologia('nacionalidad', e.target.value)}
                        onBlur={() => void ejecutarAutosave(false)}
                        placeholder="dominicana."
                        className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Antecedentes (8 campos de la plantilla) */}
                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-300 mb-2">
                      Antecedentes Neurológicos y Generales
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {(
                        [
                          ['antecedentesPP', 'Antecedentes PP'],
                          ['antecedentesMedicamentosos', 'Antecedentes Medicamentosos'],
                          ['antecedentesFamiliares', 'Antecedentes Familiares'],
                          ['antecedentesQx', 'Antecedentes Qx'],
                          ['alergias', 'Alergias'],
                          ['transfusiones', 'Transfusiones'],
                          ['antecedentesTraumaticos', 'Antecedentes Traumaticos'],
                          ['toxicos', 'Toxicos'],
                        ] as const
                      ).map(([key, label]) => (
                        <div key={key}>
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                            {label}
                          </label>
                          <input
                            value={form.neurologia[key]}
                            onChange={(e) => actualizarNeurologia(key, e.target.value)}
                            onBlur={() => void ejecutarAutosave(false)}
                            placeholder="negados."
                            className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Revisión por sistemas */}
                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-300 mb-1">
                      Revisión por sistemas
                    </label>
                    <textarea
                      rows={2}
                      value={form.neurologia.revisionPorSistemas}
                      onChange={(e) => actualizarNeurologia('revisionPorSistemas', e.target.value)}
                      onBlur={() => void ejecutarAutosave(false)}
                      placeholder="Negados."
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5">
                      <span className="block text-[10px] text-slate-500">No. Autorización</span>
                      <strong className="text-slate-900 dark:text-white tabular-nums">
                        {form.neurologia.numeroAutorizacion || '—'}
                      </strong>
                    </div>
                    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5">
                      <span className="block text-[10px] text-slate-500">Dominancia</span>
                      <strong className="text-slate-900 dark:text-white">
                        {form.neurologia.dominancia || '—'}
                      </strong>
                    </div>
                    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5">
                      <span className="block text-[10px] text-slate-500">Ocupación</span>
                      <strong className="text-slate-900 dark:text-white">
                        {form.neurologia.ocupacion || '—'}
                      </strong>
                    </div>
                    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5">
                      <span className="block text-[10px] text-slate-500">Nacionalidad</span>
                      <strong className="text-slate-900 dark:text-white">
                        {form.neurologia.nacionalidad || '—'}
                      </strong>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-3">
                    {(
                      [
                        ['Antecedentes PP', form.neurologia.antecedentesPP],
                        ['Antecedentes Medicamentosos', form.neurologia.antecedentesMedicamentosos],
                        ['Antecedentes Familiares', form.neurologia.antecedentesFamiliares],
                        ['Antecedentes Qx', form.neurologia.antecedentesQx],
                        ['Alergias', form.neurologia.alergias],
                        ['Transfusiones', form.neurologia.transfusiones],
                        ['Antecedentes Traumaticos', form.neurologia.antecedentesTraumaticos],
                        ['Toxicos', form.neurologia.toxicos],
                      ] as const
                    ).map(([label, value]) => (
                      <p key={label} className="text-slate-700 dark:text-slate-200">
                        <strong className="text-slate-900 dark:text-white">{label}:</strong>{' '}
                        <span>{value || '—'}</span>
                      </p>
                    ))}
                  </div>

                  <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2">
                    <span className="block text-[10px] font-bold uppercase text-indigo-800 dark:text-indigo-300">
                      Revisión por sistemas
                    </span>
                    <p className="text-slate-800 dark:text-slate-100 whitespace-pre-wrap mt-0.5">
                      {form.neurologia.revisionPorSistemas || 'Negados.'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </AcapiteClinico>
        )}

        {/* 2. DATOS ANTROPOMÉTRICOS / MEDIDAS Y BIOMETRÍA */}
        <AcapiteClinico
          titulo={esCosmiatria ? 'Medidas y Biometría' : 'Datos Antropométricos'}
          meta={esPsiquiatria ? null : metaSecciones.antropometria}
          puedeEditar={camposActualesEditables}
          editando={editandoSeccion.antropometria}
          onToggleEditar={() => void toggleSeccion('antropometria')}
          bloqueadoPorAutoria={bloqueadoPorAutoria}
          autorNotas={autorNotas}
          ocultarAutoria={esPsiquiatria}
          badgeExtra={
            imc ? (
              <span className="px-2 py-0.5 rounded bg-teal-50 dark:bg-teal-900/30 border border-teal-200 dark:border-teal-800 text-[10px] font-bold text-teal-800 dark:text-teal-300 tabular-nums">
                IMC: {imc} kg/m²
              </span>
            ) : null
          }
        >
          {editandoSeccion.antropometria && camposActualesEditables ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Peso
                </label>
                <div className="flex gap-1">
                  <input
                    type="number"
                    step="0.1"
                    value={form.weight}
                    onChange={(e) => actualizarCampo('weight', e.target.value)}
                    onBlur={() => void ejecutarAutosave(false)}
                    placeholder="70"
                    className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                  />
                  <select
                    value={form.weightUnit}
                    onChange={(e) => actualizarCampo('weightUnit', e.target.value)}
                    onBlur={() => void ejecutarAutosave(false)}
                    className="px-2 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="kg">kg</option>
                    <option value="lb">lb</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Talla (cm)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={form.heightCm}
                  onChange={(e) => actualizarCampo('heightCm', e.target.value)}
                  onBlur={() => void ejecutarAutosave(false)}
                  placeholder="170"
                  className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                />
              </div>
              <div className="flex flex-col justify-end">
                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2">
                  <span className="block text-[10px] text-slate-500">IMC calculado</span>
                  <strong className="text-sm text-teal-700 dark:text-teal-300 tabular-nums">
                    {imc ? `${imc} kg/m²` : '—'}
                  </strong>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2">
                <span className="block text-[10px] text-slate-500">Peso</span>
                <strong className="text-sm text-slate-900 dark:text-white tabular-nums">
                  {form.weight ? `${form.weight} ${form.weightUnit}` : '—'}
                </strong>
              </div>
              <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2">
                <span className="block text-[10px] text-slate-500">Talla</span>
                <strong className="text-sm text-slate-900 dark:text-white tabular-nums">
                  {form.heightCm ? `${form.heightCm} cm` : '—'}
                </strong>
              </div>
              <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2">
                <span className="block text-[10px] text-slate-500">IMC</span>
                <strong className="text-sm text-teal-700 dark:text-teal-300 tabular-nums">
                  {imc ? `${imc} kg/m²` : '—'}
                </strong>
              </div>
            </div>
          )}
        </AcapiteClinico>

        {/* 3. ENFERMEDAD ACTUAL / ANAMNESIS */}
        <AcapiteClinico
          titulo={
            esPsiquiatria
              ? 'Historia de la Enfermedad Actual / Anamnesis'
              : 'Enfermedad Actual / Anamnesis'
          }
          meta={esPsiquiatria ? null : metaSecciones.enfermedad}
          puedeEditar={camposActualesEditables}
          editando={editandoSeccion.enfermedad}
          onToggleEditar={() => void toggleSeccion('enfermedad')}
          bloqueadoPorAutoria={bloqueadoPorAutoria}
          autorNotas={autorNotas}
          ocultarAutoria={esPsiquiatria}
        >
          {editandoSeccion.enfermedad && camposActualesEditables ? (
            <textarea
              rows={4}
              autoFocus
              value={form.historyIllness}
              onChange={(e) => actualizarCampo('historyIllness', e.target.value)}
              onBlur={() => void ejecutarAutosave(false)}
              placeholder={
                esPsiquiatria
                  ? 'Evolución del cuadro clínico, desencadenantes, patrón del sueño, apetito, adherencia y respuesta a psicofármacos...'
                  : esNeurologia
                    ? 'Inicio, frecuencia, duración, aura o pródromos, desencadenantes, focalidad, adherencia a anticonvulsivantes/medicación neurológica...'
                    : esCosmiatria
                      ? 'Antecedentes cutáneos, exposición solar, rutina domiciliaria actual, tratamientos estéticos previos, alergias a activos cosméticos...'
                      : 'Inicio, duración, síntomas asociados...'
              }
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          ) : (
            renderTextoLectura(form.historyIllness, 'Sin anamnesis registrada.')
          )}
        </AcapiteClinico>

        {/* HISTORIA PSIQUIÁTRICA ANTERIOR (EXCLUSIVO PSIQUIATRÍA) */}
        {esPsiquiatria && (
          <AcapiteClinico
            titulo="Historia Psiquiátrica Anterior"
            abiertoPorDefecto={!retraerTodoPorDefecto}
            puedeEditar={camposActualesEditables}
            editando={editandoSeccion.historiaPsiquiatrica}
            onToggleEditar={() => void toggleSeccion('historiaPsiquiatrica')}
            bloqueadoPorAutoria={bloqueadoPorAutoria}
            autorNotas={autorNotas}
            ocultarAutoria
          >
            {editandoSeccion.historiaPsiquiatrica && camposActualesEditables ? (
              <textarea
                rows={4}
                autoFocus
                value={form.historiaPsiquiatricaAnterior}
                onChange={(e) => actualizarCampo('historiaPsiquiatricaAnterior', e.target.value)}
                onBlur={() => void ejecutarAutosave(false)}
                placeholder="Episodios psiquiátricos previos, diagnósticos anteriores, hospitalizaciones, tratamientos psicofarmacológicos o psicoterapéuticos previos, adherencia e intentos previos..."
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            ) : (
              renderTextoLectura(
                form.historiaPsiquiatricaAnterior,
                'Sin historia psiquiátrica anterior registrada.'
              )
            )}
          </AcapiteClinico>
        )}

        {/* 4. EXAMEN FÍSICO / EXAMEN MENTAL */}
        <AcapiteClinico
          titulo={
            esPsiquiatria
              ? 'Examen Mental'
              : esNeurologia
                ? 'Examen Neurológico'
                : esCosmiatria
                  ? 'Evaluación Dermatocosmética / Análisis de Piel'
                  : 'Examen Físico'
          }
          meta={esPsiquiatria ? null : metaSecciones.examen}
          puedeEditar={camposActualesEditables}
          editando={editandoSeccion.examen}
          onToggleEditar={() => void toggleSeccion('examen')}
          bloqueadoPorAutoria={bloqueadoPorAutoria}
          autorNotas={autorNotas}
          ocultarAutoria={esPsiquiatria}
        >
          {editandoSeccion.examen && camposActualesEditables ? (
            <div className="space-y-2">
              {esNeurologia && (
                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <button
                    type="button"
                    onClick={() => {
                      actualizarCampo('physicalExam', 'fisiologico.')
                      programarAutosave(120)
                    }}
                    className="px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100 text-[11px] font-bold cursor-pointer"
                  >
                    Rellenar: fisiologico.
                  </button>
                </div>
              )}
              <textarea
                rows={esPsiquiatria || esNeurologia || esCosmiatria ? 5 : 4}
                autoFocus
                value={form.physicalExam}
                onChange={(e) => actualizarCampo('physicalExam', e.target.value)}
                onBlur={() => void ejecutarAutosave(false)}
                placeholder={
                  esPsiquiatria
                    ? 'Aspecto y actitud, conciencia y orientación, atención y memoria, lenguaje, afecto/ánimo, curso y contenido del pensamiento, sensopercepción, juicio e insight, evaluación de riesgo...'
                    : esNeurologia
                      ? 'fisiologico. (o detallar Glasgow, orientación, lenguaje, pares craneales, fuerza MRC, tono, reflejos, sensibilidad, coordinación, marcha, signos meníngeos...)'
                      : esCosmiatria
                        ? 'Fototipo Fitzpatrick (I–VI), biotipo cutáneo (seca, grasa, mixta, sensible), textura, poros, discromías/melasma, lesiones de acné, líneas de expresión, flacidez, hidratación...'
                        : 'Hallazgos cardiovasculares, respiratorios, abdomen, extremidades...'
                }
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>
          ) : (
            renderTextoLectura(
              form.physicalExam,
              esPsiquiatria
                ? 'Sin examen mental registrado.'
                : esNeurologia
                  ? 'Sin examen neurológico registrado.'
                  : esCosmiatria
                    ? 'Sin evaluación dermatocosmética registrada.'
                    : 'Sin examen físico registrado.'
            )
          )}
        </AcapiteClinico>

        {/* 5. SIGNOS VITALES (DESPUÉS DE EXAMEN FÍSICO / MENTAL · NO APLICA EN MEDICINA ESTÉTICA) */}
        {!esCosmiatria && (
        <AcapiteClinico
          titulo="Signos Vitales"
          meta={esPsiquiatria ? null : metaSecciones.signos}
          puedeEditar={camposActualesEditables}
          editando={editandoSeccion.signos}
          onToggleEditar={() => void toggleSeccion('signos')}
          bloqueadoPorAutoria={bloqueadoPorAutoria}
          autorNotas={autorNotas}
          ocultarAutoria={esPsiquiatria}
        >
          {editandoSeccion.signos && camposActualesEditables ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Presión Arterial
                </label>
                <input
                  value={form.bloodPressure}
                  onChange={(e) => actualizarCampo('bloodPressure', e.target.value)}
                  onBlur={() => void ejecutarAutosave(false)}
                  placeholder="120/80"
                  className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  FC (lpm)
                </label>
                <input
                  type="number"
                  value={form.heartRate}
                  onChange={(e) => actualizarCampo('heartRate', e.target.value)}
                  onBlur={() => void ejecutarAutosave(false)}
                  placeholder="76"
                  className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Temp (°C)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={form.temperature}
                  onChange={(e) => actualizarCampo('temperature', e.target.value)}
                  onBlur={() => void ejecutarAutosave(false)}
                  placeholder="36.5"
                  className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  SpO2 (%)
                </label>
                <input
                  type="number"
                  value={form.oxygenSat}
                  onChange={(e) => actualizarCampo('oxygenSat', e.target.value)}
                  onBlur={() => void ejecutarAutosave(false)}
                  placeholder="98"
                  className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2">
                <span className="block text-[10px] text-slate-500">TA</span>
                <strong className="text-sm text-slate-900 dark:text-white tabular-nums">
                  {form.bloodPressure || '—'}
                </strong>
              </div>
              <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2">
                <span className="block text-[10px] text-slate-500">FC</span>
                <strong className="text-sm text-slate-900 dark:text-white tabular-nums">
                  {form.heartRate ? `${form.heartRate} lpm` : '—'}
                </strong>
              </div>
              <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2">
                <span className="block text-[10px] text-slate-500">Temp</span>
                <strong className="text-sm text-slate-900 dark:text-white tabular-nums">
                  {form.temperature ? `${form.temperature} °C` : '—'}
                </strong>
              </div>
              <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2">
                <span className="block text-[10px] text-slate-500">SpO2</span>
                <strong className="text-sm text-slate-900 dark:text-white tabular-nums">
                  {form.oxygenSat ? `${form.oxygenSat}%` : '—'}
                </strong>
              </div>
            </div>
          )}
        </AcapiteClinico>
        )}

        {/* 6. DIAGNÓSTICO */}
        <AcapiteClinico
          titulo={
            esPsiquiatria
              ? 'Diagnóstico Psiquiátrico (DSM-5 / CIE-10)'
              : esNeurologia
                ? 'Diagnóstico Neurológico / Síndrome (CIE-10)'
                : esCosmiatria
                  ? 'Diagnóstico Estético / Plan de Protocolo'
                  : 'Diagnóstico / Impresión Clínica'
          }
          meta={esPsiquiatria ? null : metaSecciones.diagnostico}
          puedeEditar={camposActualesEditables}
          editando={editandoSeccion.diagnostico}
          onToggleEditar={() => void toggleSeccion('diagnostico')}
          bloqueadoPorAutoria={bloqueadoPorAutoria}
          autorNotas={autorNotas}
          ocultarAutoria={esPsiquiatria}
        >
          {editandoSeccion.diagnostico && camposActualesEditables ? (
            <input
              autoFocus
              value={form.diagnosis}
              onChange={(e) => actualizarCampo('diagnosis', e.target.value)}
              onBlur={() => void ejecutarAutosave(false)}
              placeholder={
                esPsiquiatria
                  ? 'Ej. Trastorno depresivo mayor episodio moderado (F32.1) / Trastorno de ansiedad generalizada'
                  : esNeurologia
                    ? 'Ej. Migraña sin aura (G43.0) / Epilepsia focal (G40.1) / Secuela de ACV isquémico'
                    : esCosmiatria
                      ? 'Ej. Melasma centrofacial / Fotoenvejecimiento Glogau II / Acné inflamatorio leve-moderado'
                      : 'Ej. Hipertensión arterial esencial compensada / Diabetes Mellitus tipo 2'
              }
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-semibold bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          ) : (
            renderTextoLectura(form.diagnosis, 'Sin diagnóstico registrado.', true)
          )}
        </AcapiteClinico>

        {/* 7. PLAN TERAPÉUTICO / INDICACIONES */}
        <AcapiteClinico
          titulo={
            esPsiquiatria
              ? 'Plan Psicofarmacológico y Psicoterapéutico'
              : esNeurologia
                ? 'Plan Terapéutico / Indicaciones Generales'
                : esCosmiatria
                  ? 'Protocolo Aplicado / Rutina Domiciliaria e Indicaciones'
                  : 'Plan Terapéutico / Indicaciones'
          }
          meta={esPsiquiatria ? null : metaSecciones.receta}
          puedeEditar={camposActualesEditables}
          editando={editandoSeccion.receta}
          onToggleEditar={() => void toggleSeccion('receta')}
          bloqueadoPorAutoria={bloqueadoPorAutoria}
          autorNotas={autorNotas}
          ocultarAutoria={esPsiquiatria}
        >
          {editandoSeccion.receta && camposActualesEditables ? (
            <textarea
              rows={5}
              autoFocus
              value={form.treatmentPlan}
              onChange={(e) => actualizarCampo('treatmentPlan', e.target.value)}
              onBlur={() => void ejecutarAutosave(false)}
              placeholder={
                esPsiquiatria
                  ? '1. Sertralina 50 mg VO cada mañana\n2. Higiene del sueño y psicoterapia de apoyo\n3. Pautas de alarma y control evolutivo'
                  : esNeurologia
                    ? '1. Medidas preventivas y diario de crisis/cefaleas\n2. Signos de alarma para acudir a emergencia\n3. Solicitud de neuroimagen o EEG de control'
                    : esCosmiatria
                      ? '1. Procedimiento realizado hoy (productos, concentraciones, tiempos, zonas y número de sesión)\n2. Rutina AM/PM (limpiador, sérum, hidratante, protector solar FPS 50+)\n3. Cuidados post-procedimiento y fecha sugerida de próxima sesión'
                      : '1. Losartán 50 mg VO cada 24 horas\n2. Medidas higiénico-dietéticas y control de presión arterial'
              }
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          ) : (
            renderTextoLectura(
              form.treatmentPlan,
              esCosmiatria
                ? 'Sin protocolo ni indicaciones registradas.'
                : 'Sin plan terapéutico ni indicaciones registradas.'
            )
          )}
        </AcapiteClinico>

        {/* ACÁPITE DEDICADO DE RECETAS / PRESCRIPCIÓN NEUROLÓGICA */}
        {esNeurologia && (
          <AcapiteClinico
            titulo="Recetas / Prescripción Neurológica"
            meta={metaSecciones.recetas}
            abiertoPorDefecto={tieneRecetasConsulta(form.recetas) || !retraerTodoPorDefecto}
            puedeEditar={camposActualesEditables}
            editando={editandoSeccion.recetas}
            onToggleEditar={() => void toggleSeccion('recetas')}
            bloqueadoPorAutoria={bloqueadoPorAutoria}
            autorNotas={autorNotas}
            badgeExtra={
              form.recetas.length > 0 ? (
                <span className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-900/40 border border-indigo-200 dark:border-indigo-700 text-[10px] font-bold text-indigo-800 dark:text-indigo-200 tabular-nums">
                  {form.recetas.length} {form.recetas.length === 1 ? 'medicamento' : 'medicamentos'}
                </span>
              ) : null
            }
          >
            <ConsultaRecetasPanel
              recetas={form.recetas}
              puedeEditar={camposActualesEditables}
              editando={editandoSeccion.recetas}
              onChangeRecetas={actualizarRecetas}
              cabeceraImpresion={{
                ...cabeceraReceta,
                diagnostico: form.diagnosis || undefined,
              }}
            />
          </AcapiteClinico>
        )}

        {/* 8. LABORATORIOS */}
        <AcapiteClinico
          titulo="Laboratorios"
          meta={esPsiquiatria ? null : metaSecciones.laboratorio}
          abiertoPorDefecto={!retraerTodoPorDefecto}
          puedeEditar={camposActualesEditables}
          editando={editandoSeccion.laboratorio}
          onToggleEditar={() => void toggleSeccion('laboratorio')}
          bloqueadoPorAutoria={bloqueadoPorAutoria}
          autorNotas={autorNotas}
          ocultarAutoria={esPsiquiatria}
          badgeExtra={
            <div className="flex flex-wrap items-center gap-1.5">
              {esNefrologia && evaluacionTfg.status === 'ok' && (
                <span
                  className={`px-2 py-0.5 rounded border text-[10px] font-bold tabular-nums ${evaluacionTfg.resultado.badgeClass}`}
                  title={`CKD-EPI 2021 · ${evaluacionTfg.resultado.descripcion}`}
                >
                  TFG (CKD-EPI): {evaluacionTfg.resultado.tfgDisplay} mL/min ·{' '}
                  {evaluacionTfg.resultado.estadio}
                </span>
              )}
              {tieneLaboratoriosConsulta(form.labs) && (
                <span className="px-2 py-0.5 rounded bg-teal-50 dark:bg-teal-900/30 border border-teal-200 dark:border-teal-800 text-[10px] font-bold text-teal-800 dark:text-teal-300 tabular-nums">
                  {reportesLabCount > 0
                    ? `${reportesLabCount} análisis`
                    : form.labs.date || 'Registrado'}
                </span>
              )}
            </div>
          }
        >
          <ConsultaLaboratoriosPanel
            labs={form.labs}
            esPsiquiatria={esPsiquiatria}
            especialidad={esp}
            puedeEditar={camposActualesEditables}
            editandoResumen={editandoSeccion.laboratorio}
            pacienteAge={paciente?.age ?? null}
            pacienteSex={paciente?.sex ?? null}
            onChangeField={actualizarLab}
            onChangeReports={actualizarLabReports}
            onBlurField={() => void ejecutarAutosave(false)}
          />
        </AcapiteClinico>

        {/* 9. ESTUDIOS DE IMÁGENES / COMPLEMENTARIOS */}
        <AcapiteClinico
          titulo={
            esPsiquiatria
              ? 'Estudios Complementarios / Neuroimagen'
              : esNeurologia
                ? 'Neuroimagen y Estudios Neurofisiológicos'
                : esCosmiatria
                  ? 'Registro Fotográfico y Estudios Cutáneos'
                  : 'Estudios de Imágenes'
          }
          meta={esPsiquiatria ? null : metaSecciones.imagenes}
          abiertoPorDefecto={!retraerTodoPorDefecto}
          puedeEditar={camposActualesEditables}
          editando={editandoSeccion.imagenes}
          ocultarBotonEditar
          bloqueadoPorAutoria={bloqueadoPorAutoria}
          autorNotas={autorNotas}
          ocultarAutoria={esPsiquiatria}
          badgeExtra={
            tieneImagenesConsulta(form.imaging) ? (
              <span className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-200 dark:border-indigo-800 text-[10px] font-bold text-indigo-800 dark:text-indigo-300 tabular-nums">
                {estudiosImagenCount > 0
                  ? `${estudiosImagenCount} estudio${estudiosImagenCount === 1 ? '' : 's'}`
                  : form.imaging.date || 'Registrado'}
              </span>
            ) : null
          }
        >
          <ConsultaEstudiosPanel
            imaging={form.imaging}
            esPsiquiatria={esPsiquiatria}
            especialidad={esp}
            puedeEditar={camposActualesEditables}
            onChangeStudies={actualizarEstudiosImagen}
          />
        </AcapiteClinico>

        {/* 10. NOTAS INTERNAS / OBSERVACIONES */}
        <AcapiteClinico
          titulo={esPsiquiatria ? 'Notas Clínicas / Observaciones' : 'Notas Internas / Seguimiento'}
          meta={esPsiquiatria ? null : metaSecciones.notas}
          puedeEditar={camposActualesEditables}
          editando={editandoSeccion.notas}
          onToggleEditar={() => void toggleSeccion('notas')}
          bloqueadoPorAutoria={bloqueadoPorAutoria}
          autorNotas={autorNotas}
          ocultarAutoria={esPsiquiatria}
        >
          {editandoSeccion.notas && camposActualesEditables ? (
            <textarea
              rows={3}
              autoFocus
              value={form.notes}
              onChange={(e) => actualizarCampo('notes', e.target.value)}
              onBlur={() => void ejecutarAutosave(false)}
              placeholder="Observaciones adicionales para la próxima visita..."
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          ) : (
            renderTextoLectura(form.notes, 'Sin notas internas adicionales.')
          )}
        </AcapiteClinico>

        {/* 11. PRÓXIMA CONSULTA SOLA AL FINAL DEL EXPEDIENTE (EXCLUSIVO PSIQUIATRÍA) */}
        {esPsiquiatria && (
          <AcapiteClinico
            titulo="Próxima Consulta"
            abiertoPorDefecto={!retraerTodoPorDefecto}
            puedeEditar={camposActualesEditables}
            editando={editandoSeccion.proximaCita}
            onToggleEditar={() => void toggleSeccion('proximaCita')}
            bloqueadoPorAutoria={bloqueadoPorAutoria}
            ocultarAutoria
            badgeExtra={
              form.nextAppointment ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-900/40 border border-indigo-200 dark:border-indigo-700 text-[10px] font-bold text-indigo-800 dark:text-indigo-200 tabular-nums">
                  <CalendarClock className="w-3 h-3" />
                  <span>{fmtProximaCitaDisplay(form.nextAppointment)}</span>
                </span>
              ) : null
            }
          >
            {editandoSeccion.proximaCita && camposActualesEditables ? (
              <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                <div className="flex-1 max-w-sm">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Fecha y hora programada de la próxima consulta
                  </label>
                  <input
                    type="datetime-local"
                    value={form.nextAppointment}
                    onChange={(e) => actualizarCampo('nextAppointment', e.target.value)}
                    onBlur={() => void ejecutarAutosave(false)}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
                {form.nextAppointment && (
                  <button
                    type="button"
                    onClick={() => {
                      actualizarCampo('nextAppointment', '')
                      programarAutosave(100)
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    Quitar fecha
                  </button>
                )}
              </div>
            ) : form.nextAppointment ? (
              <p className="text-sm font-bold text-indigo-800 dark:text-indigo-200 tabular-nums">
                {fmtProximaCitaDisplay(form.nextAppointment)}
              </p>
            ) : (
              <p className="text-xs text-slate-400 italic">
                Sin próxima consulta programada. Pulsa ✏️ Editar para agendar fecha y hora (aparecerá automáticamente en Pacientes de seguimiento).
              </p>
            )}
          </AcapiteClinico>
        )}

        {camposActualesEditables && (
          <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-700 print:hidden">
            {esPsiquiatria && consulta.status === 'COMPLETADA' ? (
              <button
                type="button"
                disabled={guardandoCambios}
                onClick={() => void handleGuardarEdicionAbierta()}
                className="px-5 py-2.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer disabled:opacity-50"
              >
                {guardandoCambios ? 'Guardando cambios...' : '✓ Guardar cambios'}
              </button>
            ) : (
              <button
                type="button"
                disabled={finalizando}
                onClick={() => void handleFinalizarConsulta()}
                className="px-5 py-2.5 rounded-lg text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white cursor-pointer disabled:opacity-50"
              >
                {finalizando
                  ? esPsiquiatria
                    ? 'Guardando y archivando...'
                    : 'Firmando y cerrando...'
                  : esPsiquiatria
                    ? '✓ Guardar y Archivar Expediente'
                    : '✓ Finalizar y Firmar Consulta'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
