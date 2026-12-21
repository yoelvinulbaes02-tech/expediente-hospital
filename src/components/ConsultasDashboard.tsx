'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  BellRing,
  Building2,
  CalendarClock,
  Check,
  ChevronDown,
  ClipboardCopy,
  Clock,
  FolderArchive,
  History,
  Loader2,
  Pencil,
  PlusCircle,
  Users,
  X,
} from 'lucide-react'
import {
  etiquetaRolClinico,
  normalizarTextoClinico,
} from '@/lib/consultas-auth'
import {
  type EspecialidadClinica,
  esPlantillaConsultaBase,
  obtenerEtiquetaConsultaEspecialidad,
  obtenerTipoConsultaPorDefecto,
  obtenerTiposConsultaPorEspecialidad,
} from '@/lib/especialidad-clinica'
import {
  DEFAULT_PSIQUIATRIA_SEDES,
  PSIQUIATRIA_SEDE_KEYS,
  formatearExpedienteClinica,
  obtenerTiposSedePorEspecialidad,
  resolverSedePsiquiatriaDeTipo,
  type PsiquiatriaSedeKey,
  type PsiquiatriaSedesNombres,
} from '@/lib/psiquiatria-sedes'
import {
  cambiarEstadoConsulta,
  cambiarTipoConsulta,
  crearConsulta,
  guardarNombreSedePsiquiatria,
  moverConsultaSedePsiquiatria,
} from '@/app/dashboard/consultas/actions'

type ConsultaItem = {
  id: string
  consultationDate: string
  createdAt?: string
  updatedAt: string
  status: string
  consultationType: string
  visitType: string
  chiefComplaint: string
  diagnosis: string | null
  treatmentPlan: string | null
  nextAppointment: string | null
  notes: string | null
  weight: number | null
  weightUnit: string | null
  heightCm: number | null
  doctorId: string | null
  doctorName: string | null
  doctorRole: string | null
  updatedByName?: string | null
  updatedByRole?: string | null
  patient: {
    id: string
    firstName: string
    lastName: string
    age: number | null
    sex: string
    expedienteNumber: string
    phone: string | null
    cedula: string | null
  }
}

type PacienteResumen = {
  id: string
  firstName: string
  lastName: string
  expedienteNumber: string
  age: number | null
  sex: string
  phone: string | null
}

type DoctorResumen = {
  id: string
  fullName: string
}

type CerradoNumerado = {
  consulta: ConsultaItem
  visitNumber: number
}

type GrupoCerradoPaciente = {
  patient: ConsultaItem['patient']
  consultas: CerradoNumerado[]
  masReciente: ConsultaItem | null
  textoBusqueda: string
}

const SD_OFFSET_MS = -4 * 60 * 60 * 1000 // America/Santo_Domingo UTC-4 sin horario de verano

const ESTADO_META: Record<string, { label: string; labelPsiquiatria?: string; clase: string }> = {
  PROGRAMADA: {
    label: 'Programada',
    clase:
      'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-700 dark:text-slate-200 dark:border-slate-600',
  },
  EN_SALA: {
    label: 'En sala de espera',
    clase:
      'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-700',
  },
  EN_CONSULTA: {
    label: 'En consulta',
    clase:
      'bg-blue-50 text-blue-800 border-blue-300 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-700',
  },
  COMPLETADA: {
    label: 'Firmada y cerrada',
    labelPsiquiatria: 'Archivado (editable)',
    clase:
      'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-700',
  },
  CANCELADA: {
    label: 'Cancelada',
    clase:
      'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800',
  },
}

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

function fmtSoloFecha(iso: string): string {
  return new Date(iso).toLocaleDateString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function fmtDiaFechaHora(iso: string): string {
  return new Date(iso).toLocaleString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function fmtSoloHora(iso: string): string {
  return new Date(iso).toLocaleTimeString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function obtenerRangoSemanaSD(ms: number) {
  const shifted = new Date(ms + SD_OFFSET_MS)
  const day = shifted.getUTCDay()
  const diffToMonday = day === 0 ? 6 : day - 1
  const startShifted = Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate() - diffToMonday,
    0,
    0,
    0,
    0
  )
  const weekStartMs = startShifted - SD_OFFSET_MS
  const weekEndMs = weekStartMs + 7 * 24 * 60 * 60 * 1000 - 1
  const label = `${new Date(weekStartMs).toLocaleDateString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
  })} – ${new Date(weekEndMs).toLocaleDateString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
  })}`
  return { weekStartMs, weekEndMs, label }
}

function formatearCuentaRegresiva(diffMs: number): string {
  const mins = Math.round(diffMs / 60_000)
  if (mins <= 0) {
    const abs = Math.abs(mins)
    return abs <= 1 ? '¡Es ahora!' : `Comenzó hace ${abs} min`
  }
  if (mins < 60) return `En ${mins} min`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m > 0 ? `En ${h} h ${m} min` : `En ${h} h`
}

function construirResumenSeguimiento(
  c: {
    treatmentPlan: string | null
    nextAppointment: string | null
    notes: string | null
  },
  esPsiquiatria: boolean
): string {
  const partes: string[] = []
  if (c.treatmentPlan?.trim()) {
    partes.push(c.treatmentPlan.trim())
  }
  if (c.nextAppointment) {
    partes.push(
      `Próxima cita: ${esPsiquiatria ? fmtFechaHora(c.nextAppointment) : fmtSoloFecha(c.nextAppointment)}`
    )
  }
  if (c.notes?.trim()) {
    partes.push(`Seguimiento: ${c.notes.trim()}`)
  }
  return partes.join(' · ')
}

function reproducirTonoSuave() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(660, ctx.currentTime)
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.14)
    gain.gain.setValueAtTime(0.06, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.46)
  } catch {
    // Audio bloqueado o no soportado
  }
}

export function ConsultasDashboard({
  consultas,
  pacientes,
  doctores,
  residencyId,
  residencyName,
  specialty,
  puedeRenombrar = false,
  puedeRegistrar,
  suscripcionBloqueada,
  consultaRecienCerrada = false,
  historialActividad = [],
  ahoraIso = '',
  esPsiquiatria = false,
  esPersonalUnico = false,
  especialidad,
  sedesPsiquiatria,
  sedeInicial = 'sede1',
}: {
  consultas: ConsultaItem[]
  pacientes: PacienteResumen[]
  doctores: DoctorResumen[]
  residencyId?: string
  residencyName: string
  specialty: string
  puedeRenombrar?: boolean
  puedeRegistrar: boolean
  suscripcionBloqueada: boolean
  consultaRecienCerrada?: boolean
  historialActividad?: Array<{
    id: string
    actorName: string
    actorRole: string
    atIso: string
    que: string
    detalle: string
  }>
  ahoraIso?: string
  esPsiquiatria?: boolean
  esPersonalUnico?: boolean
  especialidad?: EspecialidadClinica
  nombreMedico?: string
  sedesPsiquiatria?: PsiquiatriaSedesNombres
  sedeInicial?: PsiquiatriaSedeKey
}) {
  const router = useRouter()
  const esp: EspecialidadClinica =
    especialidad ?? (esPsiquiatria ? 'PSIQUIATRIA' : 'NEFROLOGIA')
  const esNefrologia = esp === 'NEFROLOGIA'
  const esNeurologia = esp === 'NEUROLOGIA'
  const esCosmiatria = esp === 'COSMIATRIA'
  const esConsultaMedicinaInterna = esp === 'CONSULTA_MEDICINA_INTERNA'
  const esConsultaUnico = esPlantillaConsultaBase(esp)
  const esEstiloUnico = esPsiquiatria || esConsultaUnico
  const usaSedesMultiples = esEstiloUnico || esNeurologia
  const puedeEditarArchivado = esPersonalUnico || esEstiloUnico
  const ocultarMedico = esPersonalUnico || esEstiloUnico || esNeurologia || esCosmiatria
  const muestraAgendaSeguimiento = esEstiloUnico || esNeurologia || esCosmiatria
  const tiposSede = obtenerTiposSedePorEspecialidad(esp)
  const tiposConsulta = obtenerTiposConsultaPorEspecialidad(esp)
  const tipoConsultaPorDefecto = obtenerTipoConsultaPorDefecto(esp)
  const etiquetaConsulta = obtenerEtiquetaConsultaEspecialidad(esp)

  const [renamedOverride, setRenamedOverride] = useState<{
    residencyId: string
    name: string
    specialty: string
  } | null>(null)
  const [editandoNombreResidencia, setEditandoNombreResidencia] = useState(false)
  const [nombreResidenciaDraft, setNombreResidenciaDraft] = useState('')
  const [especialidadDraft, setEspecialidadDraft] = useState('')
  const [guardandoNombreResidencia, setGuardandoNombreResidencia] = useState(false)
  const [errorNombreResidencia, setErrorNombreResidencia] = useState<string | null>(null)
  const [okNombreResidencia, setOkNombreResidencia] = useState<string | null>(null)

  const nombreResidenciaActual =
    residencyId && renamedOverride?.residencyId === residencyId
      ? renamedOverride.name
      : residencyName
  const especialidadActual =
    residencyId && renamedOverride?.residencyId === residencyId
      ? renamedOverride.specialty
      : specialty

  async function guardarNombreResidencia() {
    if (!residencyId || guardandoNombreResidencia) return
    const nextName = nombreResidenciaDraft.trim()
    const nextSpecialty = especialidadDraft.trim()
    if (nextName.length < 2) {
      setErrorNombreResidencia('El nombre debe tener al menos 2 caracteres.')
      return
    }
    if (nextSpecialty.length < 2) {
      setErrorNombreResidencia('La especialidad debe tener al menos 2 caracteres.')
      return
    }
    setGuardandoNombreResidencia(true)
    setErrorNombreResidencia(null)
    setOkNombreResidencia(null)
    try {
      const resp = await fetch('/api/residencia/rename', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          residencyId,
          name: nextName,
          specialty: nextSpecialty,
        }),
      })
      const data = (await resp.json().catch(() => null)) as {
        ok?: boolean
        error?: string
        name?: string
        specialty?: string
      } | null
      if (!resp.ok || !data?.ok || !data.name || !data.specialty) {
        setErrorNombreResidencia(data?.error || 'No se pudo cambiar el nombre.')
        return
      }
      setRenamedOverride({
        residencyId,
        name: data.name,
        specialty: data.specialty,
      })
      setEditandoNombreResidencia(false)
      setOkNombreResidencia(`Nombre actualizado a "${data.name}".`)
      router.refresh()
    } catch {
      setErrorNombreResidencia('Error de conexión al guardar el nombre.')
    } finally {
      setGuardandoNombreResidencia(false)
    }
  }

  const [sedeActiva, setSedeActiva] = useState<PsiquiatriaSedeKey>(sedeInicial)
  const [sedesNombres, setSedesNombres] = useState<PsiquiatriaSedesNombres>(
    () => sedesPsiquiatria ?? DEFAULT_PSIQUIATRIA_SEDES
  )
  const [editandoSedeKey, setEditandoSedeKey] = useState<PsiquiatriaSedeKey | null>(null)
  const [nombreSedeDraft, setNombreSedeDraft] = useState('')
  const [guardandoSede, setGuardandoSede] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [cerradosPacAbiertos, setCerradosPacAbiertos] = useState<Record<string, boolean>>({})
  const [patientMode, setPatientMode] = useState<'new' | 'existing'>('new')
  const [selectedExistingId, setSelectedExistingId] = useState('')
  const [nombreNuevo, setNombreNuevo] = useState('')
  const [apellidoNuevo, setApellidoNuevo] = useState('')
  const [consultationTypeInput, setConsultationTypeInput] = useState<string>(
    esEstiloUnico ? tiposSede[sedeInicial] : tipoConsultaPorDefecto
  )
  const [motivoInput, setMotivoInput] = useState('')
  const [visitTypeInput, setVisitTypeInput] = useState('Primera vez')
  const [sourceConsultationId, setSourceConsultationId] = useState('')
  const [abrirAlCrear, setAbrirAlCrear] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [actualizandoId, setActualizandoId] = useState<string | null>(null)
  const [mensaje, setMensaje] = useState<{
    tipo: 'ok' | 'error'
    texto: string
    irASede?: PsiquiatriaSedeKey
  } | null>(
    consultaRecienCerrada
      ? {
          tipo: 'ok',
          texto: puedeEditarArchivado
            ? 'Expediente guardado y archivado correctamente. Puedes volver a abrirlo y editarlo en cualquier momento.'
            : 'Consulta firmada y cerrada correctamente. Quedó archivada en la carpeta "Expedientes cerrados".',
        }
      : null
  )

  // Reloj en vivo para la agenda semanal de Psiquiatría y alerta de 2 horas
  const [nowMs, setNowMs] = useState<number>(() =>
    ahoraIso ? new Date(ahoraIso).getTime() : Date.now()
  )
  const [dismissedAlerts, setDismissedAlerts] = useState<Record<string, boolean>>({})
  const [notifPermission, setNotifPermission] = useState<string>('default')
  const notifiedKeysRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (!muestraAgendaSeguimiento) return
    const syncTimer = setTimeout(() => {
      setNowMs(Date.now())
      if (typeof window !== 'undefined' && 'Notification' in window) {
        setNotifPermission(Notification.permission)
      }
    }, 0)
    const interval = setInterval(() => {
      setNowMs(Date.now())
    }, 30_000)
    return () => {
      clearTimeout(syncTimer)
      clearInterval(interval)
    }
  }, [muestraAgendaSeguimiento])

  const consultasPorSedeCount = useMemo(() => {
    const counts: Record<PsiquiatriaSedeKey, number> = { sede1: 0, sede2: 0, sede3: 0 }
    if (!usaSedesMultiples) return counts
    for (const c of consultas) {
      if (c.status === 'COMPLETADA' || c.status === 'CANCELADA') continue
      const sede = resolverSedePsiquiatriaDeTipo(c.consultationType)
      counts[sede] += 1
    }
    return counts
  }, [consultas, usaSedesMultiples])

  const consultasScope = useMemo(() => {
    if (!usaSedesMultiples) return consultas
    return consultas.filter((c) => resolverSedePsiquiatriaDeTipo(c.consultationType) === sedeActiva)
  }, [consultas, usaSedesMultiples, sedeActiva])

  const catalogoPacientes = useMemo(() => {
    const mapa = new Map<string, PacienteResumen>()
    if (!usaSedesMultiples) {
      for (const p of pacientes) {
        mapa.set(p.id, p)
      }
    } else if (sedeActiva === 'sede1') {
      const conAlgunaConsulta = new Set(consultas.map((c) => c.patient.id))
      for (const p of pacientes) {
        if (!conAlgunaConsulta.has(p.id)) {
          mapa.set(p.id, p)
        }
      }
    }
    for (const c of consultasScope) {
      if (!mapa.has(c.patient.id)) {
        mapa.set(c.patient.id, {
          id: c.patient.id,
          firstName: c.patient.firstName,
          lastName: c.patient.lastName,
          expedienteNumber: c.patient.expedienteNumber,
          age: c.patient.age,
          sex: c.patient.sex,
          phone: c.patient.phone,
        })
      }
    }
    return Array.from(mapa.values())
  }, [usaSedesMultiples, sedeActiva, pacientes, consultas, consultasScope])

  const coincidenciasNombre = useMemo(() => {
    const clave = normalizarTextoClinico(`${nombreNuevo} ${apellidoNuevo}`)
    if (!clave || clave.length < 3) {
      return { exacto: null as PacienteResumen | null, sugerencias: [] as PacienteResumen[] }
    }

    const tokens = clave.split(' ').filter(Boolean)
    const exacto =
      nombreNuevo.trim().length > 0 && apellidoNuevo.trim().length > 0
        ? catalogoPacientes.find(
            (p) => normalizarTextoClinico(`${p.firstName} ${p.lastName}`) === clave
          ) ?? null
        : null

    if (exacto) {
      return { exacto, sugerencias: [] }
    }

    const sugerencias = catalogoPacientes
      .filter((p) => {
        const completo = normalizarTextoClinico(`${p.firstName} ${p.lastName}`)
        return tokens.every((t) => completo.includes(t))
      })
      .slice(0, 4)

    return { exacto: null, sugerencias }
  }, [nombreNuevo, apellidoNuevo, catalogoPacientes])

  const pacienteIdParaHistorial =
    patientMode === 'existing' ? selectedExistingId : coincidenciasNombre.exacto?.id ?? ''

  // Visitas previas ordenadas cronológicamente ascendente (#1 = primera vez / más antigua)
  const expedientesPreviosDelPaciente = useMemo(() => {
    if (!pacienteIdParaHistorial) return []
    return consultasScope
      .filter((c) => c.patient.id === pacienteIdParaHistorial)
      .sort(
        (a, b) => new Date(a.consultationDate).getTime() - new Date(b.consultationDate).getTime()
      )
  }, [consultasScope, pacienteIdParaHistorial])

  // PACIENTES DE SEGUIMIENTO (SEMANA ACTUAL Y ALERTAS 2 HORAS ANTES) - PSIQUIATRÍA Y NEUROLOGÍA
  const agendaSeguimiento = useMemo(() => {
    if (!muestraAgendaSeguimiento) {
      return {
        weekLabel: '',
        deEstaSemana: [] as Array<{ consulta: ConsultaItem; apptMs: number }>,
        siguientesSemanas: [] as Array<{ consulta: ConsultaItem; apptMs: number }>,
        alertasProximas: [] as Array<{
          key: string
          consulta: ConsultaItem
          apptMs: number
          diffMs: number
        }>,
      }
    }

    const { weekStartMs, weekEndMs, label } = obtenerRangoSemanaSD(nowMs)
    const unicos = new Map<string, { consulta: ConsultaItem; apptMs: number }>()

    for (const c of consultasScope) {
      if (c.status === 'CANCELADA' || !c.nextAppointment) continue
      const apptMs = new Date(c.nextAppointment).getTime()
      if (Number.isNaN(apptMs)) continue
      const dedupeKey = `${c.patient.id}|${Math.floor(apptMs / 60_000)}`
      const existente = unicos.get(dedupeKey)
      if (!existente || new Date(c.updatedAt).getTime() > new Date(existente.consulta.updatedAt).getTime()) {
        unicos.set(dedupeKey, { consulta: c, apptMs })
      }
    }

    const todas = Array.from(unicos.values()).sort((a, b) => a.apptMs - b.apptMs)
    const deEstaSemana = todas.filter(
      (item) => item.apptMs >= weekStartMs && item.apptMs <= weekEndMs
    )
    const siguientesSemanas = todas.filter((item) => item.apptMs > weekEndMs)

    const alertasProximas = todas
      .map((item) => ({
        key: `${item.consulta.id}:${item.consulta.nextAppointment}`,
        consulta: item.consulta,
        apptMs: item.apptMs,
        diffMs: item.apptMs - nowMs,
      }))
      .filter((a) => a.diffMs >= -15 * 60_000 && a.diffMs <= 120 * 60_000)

    return {
      weekLabel: label,
      deEstaSemana,
      siguientesSemanas,
      alertasProximas,
    }
  }, [muestraAgendaSeguimiento, consultasScope, nowMs])

  // Disparar aviso de escritorio / sonido discreto cuando entra una cita en la ventana de 2 horas
  useEffect(() => {
    if (!muestraAgendaSeguimiento) return
    for (const alerta of agendaSeguimiento.alertasProximas) {
      if (notifiedKeysRef.current.has(alerta.key)) continue
      notifiedKeysRef.current.add(alerta.key)
      reproducirTonoSuave()
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(
            `Cita próxima: ${alerta.consulta.patient.firstName} ${alerta.consulta.patient.lastName}`,
            {
              body: `${fmtSoloHora(alerta.consulta.nextAppointment!)} (${formatearCuentaRegresiva(alerta.diffMs)}) · Exp: ${alerta.consulta.patient.expedienteNumber}`,
            }
          )
        } catch {
          // Ignorar errores de notificación en entornos restringidos
        }
      }
    }
  }, [muestraAgendaSeguimiento, agendaSeguimiento.alertasProximas])

  const activarNotificaciones = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return
    try {
      const perm = await Notification.requestPermission()
      setNotifPermission(perm)
    } catch {
      // Ignorar
    }
  }

  // 1. CONSULTAS ACTIVAS (Programada, En sala, En consulta)
  const consultasActivas = useMemo(() => {
    const terminos = normalizarTextoClinico(busqueda).split(/\s+/).filter(Boolean)
    return consultasScope
      .filter((c) => c.status !== 'COMPLETADA' && c.status !== 'CANCELADA')
      .sort(
        (a, b) => new Date(b.consultationDate).getTime() - new Date(a.consultationDate).getTime()
      )
      .filter((c) => {
        if (terminos.length === 0) return true
        const texto = normalizarTextoClinico(
          [
            c.patient.firstName,
            c.patient.lastName,
            c.patient.expedienteNumber,
            c.patient.cedula,
            c.patient.phone,
            esPsiquiatria ? '' : c.consultationType,
            c.chiefComplaint,
            c.diagnosis,
            ocultarMedico ? '' : c.doctorName,
          ].join(' ')
        )
        return terminos.every((t) => texto.includes(t))
      })
  }, [consultasScope, busqueda, esPsiquiatria, ocultarMedico])

  // 2. CARPETA "EXPEDIENTES CERRADOS": numeración cronológica (#1 = primera vez), mostrando el último arriba
  const cerradosAgrupadosPorPaciente = useMemo(() => {
    const mapa = new Map<string, GrupoCerradoPaciente>()
    const cerradasOrdenadas = consultasScope
      .filter((c) => c.status === 'COMPLETADA' || c.status === 'CANCELADA')
      .sort((a, b) => {
        const diffFecha =
          new Date(a.consultationDate).getTime() - new Date(b.consultationDate).getTime()
        if (diffFecha !== 0) return diffFecha
        return (
          new Date(a.createdAt ?? a.consultationDate).getTime() -
          new Date(b.createdAt ?? b.consultationDate).getTime()
        )
      })

    for (const c of cerradasOrdenadas) {
      const textoExtra = normalizarTextoClinico(
        [
          esPsiquiatria ? '' : c.consultationType,
          c.chiefComplaint,
          c.diagnosis,
          c.treatmentPlan,
          c.notes,
          ocultarMedico ? '' : c.doctorName,
        ]
          .filter(Boolean)
          .join(' ')
      )
      const existente = mapa.get(c.patient.id)
      if (!existente) {
        const base = normalizarTextoClinico(
          [
            c.patient.firstName,
            c.patient.lastName,
            c.patient.expedienteNumber,
            c.patient.cedula,
            c.patient.phone,
            textoExtra,
          ]
            .filter(Boolean)
            .join(' ')
        )
        mapa.set(c.patient.id, {
          patient: c.patient,
          consultas: [{ consulta: c, visitNumber: 1 }],
          masReciente: c,
          textoBusqueda: base,
        })
      } else {
        const visitNumber = existente.consultas.length + 1
        existente.consultas.push({ consulta: c, visitNumber })
        existente.masReciente = c
        if (textoExtra) {
          existente.textoBusqueda = `${existente.textoBusqueda} ${textoExtra}`
        }
      }
    }

    // Invertir la lista de cada paciente para mostrar el último expediente arriba manteniendo #1..#N
    for (const grupo of mapa.values()) {
      grupo.consultas.reverse()
    }

    // Ordenar los grupos de pacientes por su visita más reciente primero
    const grupos = Array.from(mapa.values()).sort((a, b) => {
      const lastA = a.masReciente
      const lastB = b.masReciente
      const diffFecha =
        new Date(lastB?.consultationDate ?? 0).getTime() -
        new Date(lastA?.consultationDate ?? 0).getTime()
      if (diffFecha !== 0) return diffFecha
      return (
        new Date(lastB?.createdAt ?? lastB?.consultationDate ?? 0).getTime() -
        new Date(lastA?.createdAt ?? lastA?.consultationDate ?? 0).getTime()
      )
    })

    const terminos = normalizarTextoClinico(busqueda).split(/\s+/).filter(Boolean)
    if (terminos.length === 0) return grupos
    return grupos.filter((g) => terminos.every((t) => g.textoBusqueda.includes(t)))
  }, [consultasScope, busqueda, esPsiquiatria, ocultarMedico])

  const totalCerradosFiltrados = useMemo(
    () => cerradosAgrupadosPorPaciente.reduce((acc, g) => acc + g.consultas.length, 0),
    [cerradosAgrupadosPorPaciente]
  )

  const defaultFechaHora = useMemo(() => {
    if (!ahoraIso) return ''
    const d = new Date(ahoraIso)
    if (Number.isNaN(d.getTime())) return ''
    return d
      .toLocaleString('sv-SE', {
        timeZone: 'America/Santo_Domingo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
      .replace(' ', 'T')
      .slice(0, 16)
  }, [ahoraIso])

  const cambiarSedePsiquiatria = (nuevaSede: PsiquiatriaSedeKey) => {
    setSedeActiva(nuevaSede)
    setSourceConsultationId('')
    setSelectedExistingId('')
    setConsultationTypeInput(tiposSede[nuevaSede])
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      if (nuevaSede === 'sede1') {
        url.searchParams.delete('sede')
      } else {
        url.searchParams.set('sede', nuevaSede)
      }
      window.history.replaceState(null, '', `${url.pathname}${url.search}`)
    }
  }

  const iniciarEdicionNombreSede = (key: PsiquiatriaSedeKey) => {
    setEditandoSedeKey(key)
    setNombreSedeDraft(sedesNombres[key])
    setMensaje(null)
  }

  const guardarNombreSede = async (key: PsiquiatriaSedeKey) => {
    const limpio = nombreSedeDraft.trim()
    if (!limpio) {
      setMensaje({ tipo: 'error', texto: 'Escribe un nombre para la clínica o sede.' })
      return
    }
    setGuardandoSede(true)
    setMensaje(null)
    try {
      const res = await guardarNombreSedePsiquiatria(key, limpio)
      if (!res.ok) {
        setMensaje({ tipo: 'error', texto: res.error ?? 'No se pudo guardar el nombre.' })
        return
      }
      setSedesNombres((prev) => res.sedes ?? { ...prev, [key]: limpio })
      setEditandoSedeKey(null)
      router.refresh()
    } finally {
      setGuardandoSede(false)
    }
  }

  const abrirNuevaVisitaConCopia = (patientId: string, consultaOrigen: ConsultaItem) => {
    setPatientMode('existing')
    setSelectedExistingId(patientId)
    setSourceConsultationId(consultaOrigen.id)
    setConsultationTypeInput(
      usaSedesMultiples
        ? tiposSede[sedeActiva]
        : consultaOrigen.consultationType || 'Consulta general'
    )
    setMotivoInput('Control de seguimiento')
    setVisitTypeInput('Seguimiento')
    setMostrarFormulario(true)
    setMensaje(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleCambiarEstado = async (id: string, estado: string) => {
    setActualizandoId(id)
    try {
      const res = await cambiarEstadoConsulta(id, estado)
      if (!res.ok) {
        setMensaje({ tipo: 'error', texto: res.error ?? 'No se pudo cambiar el estado.' })
      } else {
        router.refresh()
      }
    } finally {
      setActualizandoId(null)
    }
  }

  const handleCambiarTipo = async (id: string, nuevoTipo: string) => {
    if (esEstiloUnico) return
    setActualizandoId(id)
    setMensaje(null)
    try {
      const res = await cambiarTipoConsulta(id, nuevoTipo)
      if (!res.ok) {
        setMensaje({ tipo: 'error', texto: res.error ?? 'No se pudo cambiar el tipo de consulta.' })
      } else {
        setMensaje({
          tipo: 'ok',
          texto: `Tipo de consulta / estatus actualizado a "${nuevoTipo}".`,
        })
        router.refresh()
      }
    } finally {
      setActualizandoId(null)
    }
  }

  const handleMoverSede = async (
    consultationId: string,
    targetSede: PsiquiatriaSedeKey,
    moverTodas: boolean
  ) => {
    if (!usaSedesMultiples || targetSede === sedeActiva) return
    setActualizandoId(consultationId)
    setMensaje(null)
    try {
      const res = await moverConsultaSedePsiquiatria(consultationId, targetSede, moverTodas)
      if (!res.ok) {
        setMensaje({ tipo: 'error', texto: res.error ?? 'No se pudo mover de clínica.' })
        return
      }
      setMensaje({
        tipo: 'ok',
        texto: moverTodas
          ? `Paciente movido completo (${res.movedCount ?? 1} expediente${(res.movedCount ?? 1) === 1 ? '' : 's'}) a ${sedesNombres[targetSede]}.`
          : `Expediente movido a ${sedesNombres[targetSede]}.`,
        irASede: targetSede,
      })
      router.refresh()
    } finally {
      setActualizandoId(null)
    }
  }

  const handleCrearConsulta = async (formData: FormData) => {
    setEnviando(true)
    setMensaje(null)
    try {
      const res = await crearConsulta(formData)
      if (!res.ok) {
        setMensaje({ tipo: 'error', texto: res.error ?? 'No se pudo registrar la consulta.' })
        return
      }
      setMostrarFormulario(false)
      setNombreNuevo('')
      setApellidoNuevo('')
      setSelectedExistingId('')
      setConsultationTypeInput(
        usaSedesMultiples ? tiposSede[sedeActiva] : 'Consulta general'
      )
      setMotivoInput('')
      setVisitTypeInput('Primera vez')
      setSourceConsultationId('')
      if (abrirAlCrear && res.consultationId) {
        router.push(`/dashboard/consultas/${res.consultationId}`)
      } else {
        setMensaje({ tipo: 'ok', texto: 'Consulta registrada correctamente.' })
        router.refresh()
      }
    } finally {
      setEnviando(false)
    }
  }

  const plantillaSeleccionada = expedientesPreviosDelPaciente.find(
    (c) => c.id === sourceConsultationId
  )

  const alertasVisibles = agendaSeguimiento.alertasProximas.filter(
    (a) => !dismissedAlerts[a.key]
  )

  const estilosSedeTab: Record<
    PsiquiatriaSedeKey,
    { active: string; badgeActive: string; accentText: string }
  > = {
    sede1: {
      active: 'bg-teal-600 text-white shadow-sm',
      badgeActive: 'bg-white/20 text-white',
      accentText: 'text-teal-700 dark:text-teal-300',
    },
    sede2: {
      active: 'bg-indigo-600 text-white shadow-sm',
      badgeActive: 'bg-white/20 text-white',
      accentText: 'text-indigo-700 dark:text-indigo-300',
    },
    sede3: {
      active: 'bg-purple-600 text-white shadow-sm',
      badgeActive: 'bg-white/20 text-white',
      accentText: 'text-purple-700 dark:text-purple-300',
    },
  }

  return (
    <div className="space-y-6">
      {/* ENCABEZADO DE SERVICIO */}
      {usaSedesMultiples ? (
        <div className="space-y-4">
          {!esPsiquiatria && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
              <div className="min-w-0 flex-1">
                {editandoNombreResidencia ? (
                  <div className="space-y-2 max-w-xl">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Cambiar nombre de la interfaz y especialidad
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label
                          htmlFor="rename-residency-name-sede"
                          className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5"
                        >
                          Nombre
                        </label>
                        <input
                          id="rename-residency-name-sede"
                          type="text"
                          value={nombreResidenciaDraft}
                          maxLength={100}
                          onChange={(e) => setNombreResidenciaDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              void guardarNombreResidencia()
                            } else if (e.key === 'Escape') {
                              setEditandoNombreResidencia(false)
                              setErrorNombreResidencia(null)
                            }
                          }}
                          placeholder="Ej. Consulta Única Dr. Pérez"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="rename-residency-specialty-sede"
                          className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5"
                        >
                          Especialidad / Área
                        </label>
                        <input
                          id="rename-residency-specialty-sede"
                          type="text"
                          value={especialidadDraft}
                          maxLength={80}
                          onChange={(e) => setEspecialidadDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              void guardarNombreResidencia()
                            } else if (e.key === 'Escape') {
                              setEditandoNombreResidencia(false)
                              setErrorNombreResidencia(null)
                            }
                          }}
                          placeholder="Ej. Medicina General, Pediatría..."
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                    {errorNombreResidencia && (
                      <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                        {errorNombreResidencia}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={guardandoNombreResidencia}
                        onClick={() => void guardarNombreResidencia()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                      >
                        {guardandoNombreResidencia ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        Guardar
                      </button>
                      <button
                        type="button"
                        disabled={guardandoNombreResidencia}
                        onClick={() => {
                          setEditandoNombreResidencia(false)
                          setErrorNombreResidencia(null)
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-60"
                      >
                        <X className="w-3.5 h-3.5" />
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p
                      className={`text-xs font-semibold ${
                        esNeurologia
                          ? 'text-indigo-700 dark:text-indigo-400'
                          : 'text-teal-700 dark:text-teal-400'
                      }`}
                    >
                      {etiquetaConsulta} · {especialidadActual}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                        {nombreResidenciaActual}
                      </h2>
                      {puedeRenombrar && residencyId && (
                        <button
                          type="button"
                          onClick={() => {
                            setNombreResidenciaDraft(nombreResidenciaActual)
                            setEspecialidadDraft(especialidadActual)
                            setErrorNombreResidencia(null)
                            setOkNombreResidencia(null)
                            setEditandoNombreResidencia(true)
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/60 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          Cambiar nombre
                        </button>
                      )}
                    </div>
                    {okNombreResidencia && (
                      <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mt-1">
                        {okNombreResidencia}
                      </p>
                    )}
                  </>
                )}
              </div>

              {puedeRegistrar && !suscripcionBloqueada && (
                <button
                  type="button"
                  onClick={() => {
                    setMostrarFormulario((v) => !v)
                    if (mostrarFormulario) {
                      setSourceConsultationId('')
                    }
                  }}
                  className={`text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    esNeurologia
                      ? 'bg-indigo-600 hover:bg-indigo-700'
                      : 'bg-teal-600 hover:bg-teal-700'
                  }`}
                >
                  {mostrarFormulario ? 'Cerrar formulario' : '+ Nueva Consulta / Cita'}
                </button>
              )}
            </div>
          )}

          {/* 3 ACÁPITES / CLÍNICAS CON EDICIÓN DE NOMBRE ARRIBA DE CADA UNO */}
          <div className="bg-white dark:bg-slate-800 p-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {PSIQUIATRIA_SEDE_KEYS.map((key, idx) => {
                const activo = sedeActiva === key
                const editando = editandoSedeKey === key
                const estilos = estilosSedeTab[key]
                return (
                  <div key={key} className="flex flex-col gap-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-1.5 px-1 min-h-7">
                      {editando ? (
                        <div className="flex items-center gap-1 w-full">
                          <input
                            type="text"
                            maxLength={40}
                            autoFocus
                            value={nombreSedeDraft}
                            onChange={(e) => setNombreSedeDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                void guardarNombreSede(key)
                              } else if (e.key === 'Escape') {
                                setEditandoSedeKey(null)
                              }
                            }}
                            placeholder={`Nombre clínica ${idx + 1}...`}
                            className="flex-1 min-w-0 px-2 py-1 text-xs font-semibold border border-teal-400 dark:border-teal-600 rounded-md bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none"
                          />
                          <button
                            type="button"
                            disabled={guardandoSede}
                            onClick={() => void guardarNombreSede(key)}
                            title="Guardar nombre"
                            className="p-1 rounded-md bg-teal-600 hover:bg-teal-700 text-white cursor-pointer disabled:opacity-50 shrink-0"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={guardandoSede}
                            onClick={() => setEditandoSedeKey(null)}
                            title="Cancelar"
                            className="p-1 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                            Sede {idx + 1}
                          </span>
                          {puedeRegistrar && !suscripcionBloqueada && (
                            <button
                              type="button"
                              onClick={() => iniciarEdicionNombreSede(key)}
                              className={`inline-flex items-center gap-1 text-[11px] font-semibold hover:underline cursor-pointer shrink-0 ${estilos.accentText}`}
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Editar nombre</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => cambiarSedePsiquiatria(key)}
                      className={`w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                        activo
                          ? estilos.active
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60 bg-slate-50/70 dark:bg-slate-900/40'
                      }`}
                    >
                      <Building2 className="w-4 h-4 shrink-0" />
                      <span className="truncate">{sedesNombres[key]}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[11px] tabular-nums shrink-0 ${
                          activo
                            ? estilos.badgeActive
                            : 'bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {consultasPorSedeCount[key]}
                      </span>
                    </button>
                  </div>
                )
              })}
            </div>
          </div>

          {esPsiquiatria && puedeRegistrar && !suscripcionBloqueada && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setMostrarFormulario((v) => !v)
                  if (mostrarFormulario) {
                    setSourceConsultationId('')
                  }
                }}
                className="bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {mostrarFormulario ? 'Cerrar formulario' : '+ Nueva Consulta / Cita'}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
          <div className="min-w-0 flex-1">
            {editandoNombreResidencia ? (
              <div className="space-y-2 max-w-xl">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Cambiar nombre de la interfaz y especialidad
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="rename-residency-name"
                      className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5"
                    >
                      Nombre
                    </label>
                    <input
                      id="rename-residency-name"
                      type="text"
                      value={nombreResidenciaDraft}
                      maxLength={100}
                      onChange={(e) => setNombreResidenciaDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          void guardarNombreResidencia()
                        } else if (e.key === 'Escape') {
                          setEditandoNombreResidencia(false)
                          setErrorNombreResidencia(null)
                        }
                      }}
                      placeholder="Ej. Medicina Estética"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="rename-residency-specialty"
                      className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5"
                    >
                      Especialidad
                    </label>
                    <input
                      id="rename-residency-specialty"
                      type="text"
                      value={especialidadDraft}
                      maxLength={80}
                      onChange={(e) => setEspecialidadDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          void guardarNombreResidencia()
                        } else if (e.key === 'Escape') {
                          setEditandoNombreResidencia(false)
                          setErrorNombreResidencia(null)
                        }
                      }}
                      placeholder="Ej. Medicina Estética"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                {errorNombreResidencia && (
                  <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {errorNombreResidencia}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={guardandoNombreResidencia}
                    onClick={() => void guardarNombreResidencia()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {guardandoNombreResidencia ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    Guardar
                  </button>
                  <button
                    type="button"
                    disabled={guardandoNombreResidencia}
                    onClick={() => {
                      setEditandoNombreResidencia(false)
                      setErrorNombreResidencia(null)
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-60"
                  >
                    <X className="w-3.5 h-3.5" />
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p
                  className={`text-xs font-semibold ${
                    esNeurologia
                      ? 'text-indigo-700 dark:text-indigo-400'
                      : esCosmiatria
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-teal-700 dark:text-teal-400'
                  }`}
                >
                  {etiquetaConsulta} · {especialidadActual}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                    {nombreResidenciaActual}
                  </h2>
                  {puedeRenombrar && residencyId && (
                    <button
                      type="button"
                      onClick={() => {
                        setNombreResidenciaDraft(nombreResidenciaActual)
                        setEspecialidadDraft(especialidadActual)
                        setErrorNombreResidencia(null)
                        setOkNombreResidencia(null)
                        setEditandoNombreResidencia(true)
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/60 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      Cambiar nombre
                    </button>
                  )}
                </div>
                {okNombreResidencia && (
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mt-1">
                    {okNombreResidencia}
                  </p>
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {puedeRegistrar && !suscripcionBloqueada && (
              <button
                type="button"
                onClick={() => {
                  setMostrarFormulario((v) => !v)
                  if (mostrarFormulario) {
                    setSourceConsultationId('')
                  }
                }}
                className={`text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  esNeurologia
                    ? 'bg-indigo-600 hover:bg-indigo-700'
                    : esCosmiatria
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-teal-600 hover:bg-teal-700'
                }`}
              >
                {mostrarFormulario ? 'Cerrar formulario' : '+ Nueva Consulta / Cita'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* ALERTA DE CITA PRÓXIMA (HASTA 2 HORAS ANTES) - PSIQUIATRÍA Y NEUROLOGÍA */}
      {muestraAgendaSeguimiento && alertasVisibles.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-400 dark:border-amber-700 rounded-xl p-4 space-y-2.5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BellRing className="w-5 h-5 text-amber-600 dark:text-amber-400 animate-pulse shrink-0" />
              <h3 className="text-sm font-extrabold text-amber-950 dark:text-amber-100">
                Recordatorio de Cita Próxima ({alertasVisibles.length})
              </h3>
            </div>
            {notifPermission === 'default' && (
              <button
                type="button"
                onClick={activarNotificaciones}
                className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 hover:bg-amber-100 cursor-pointer"
              >
                🔔 Activar avisos en pantalla
              </button>
            )}
          </div>
          <div className="space-y-2">
            {alertasVisibles.map((alerta) => (
              <div
                key={alerta.key}
                className="bg-white dark:bg-slate-900/70 border border-amber-200 dark:border-amber-800 rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[11px] font-extrabold tabular-nums">
                      {formatearCuentaRegresiva(alerta.diffMs)}
                    </span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                      {fmtSoloHora(alerta.consulta.nextAppointment!)}
                    </span>
                    <strong className="text-sm text-slate-900 dark:text-white">
                      {alerta.consulta.patient.firstName} {alerta.consulta.patient.lastName}
                    </strong>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      Exp: {formatearExpedienteClinica(alerta.consulta.patient.expedienteNumber)}
                      {alerta.consulta.patient.phone
                        ? ` · Tel: ${alerta.consulta.patient.phone}`
                        : ''}
                    </span>
                  </div>
                  {(alerta.consulta.diagnosis || alerta.consulta.chiefComplaint) && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                      {alerta.consulta.diagnosis || alerta.consulta.chiefComplaint}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href={`/dashboard/consultas/${alerta.consulta.id}`}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold whitespace-nowrap"
                  >
                    Abrir expediente →
                  </Link>
                  <button
                    type="button"
                    onClick={() =>
                      setDismissedAlerts((prev) => ({ ...prev, [alerta.key]: true }))
                    }
                    title="Ocultar aviso"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {mensaje && (
        <div
          className={`px-4 py-3 rounded-lg border text-sm flex flex-wrap justify-between items-center gap-3 ${
            mensaje.tipo === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-300'
              : 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/30 dark:border-red-800 dark:text-red-300'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="font-medium">{mensaje.texto}</p>
            {mensaje.irASede && (
              <button
                type="button"
                onClick={() => {
                  const dest = mensaje.irASede!
                  cambiarSedePsiquiatria(dest)
                  setMensaje(null)
                }}
                className="px-2.5 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Ir a {sedesNombres[mensaje.irASede]} →
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setMensaje(null)}
            className="text-xs opacity-70 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* FORMULARIO NUEVA CONSULTA */}
      {mostrarFormulario && (
        <form
          action={handleCrearConsulta}
          className="bg-white dark:bg-slate-800 border border-teal-200 dark:border-teal-800 rounded-xl p-5 space-y-5"
        >
          <input type="hidden" name="sede" value={sedeActiva} />
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {esEstiloUnico ? 'Registrar Consulta / Cita' : `Registrar ${etiquetaConsulta} / Cita`}
            </h3>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-700 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setPatientMode('new')
                  setSourceConsultationId('')
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  patientMode === 'new'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Paciente nuevo
              </button>
              <button
                type="button"
                onClick={() => {
                  setPatientMode('existing')
                  setSourceConsultationId('')
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  patientMode === 'existing'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Paciente existente ({catalogoPacientes.length})
              </button>
            </div>
          </div>

          <input type="hidden" name="patientMode" value={patientMode} />
          <input type="hidden" name="sourceConsultationId" value={sourceConsultationId} />
          <input
            type="hidden"
            name="consultationType"
            value={usaSedesMultiples ? tiposSede[sedeActiva] : consultationTypeInput}
          />
          <input type="hidden" name="initialStatus" value="EN_SALA" />

          {/* RENGLÓN INICIAL: TIPO DE CONSULTA / PROTOCOLO */}
          {!usaSedesMultiples && (
            <div
              className={`rounded-xl border p-3.5 space-y-2 ${
                esNeurologia
                  ? 'border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/20'
                  : esCosmiatria
                    ? 'border-rose-200 dark:border-rose-800 bg-rose-50/50 dark:bg-rose-950/20'
                    : 'border-teal-200 dark:border-teal-800 bg-teal-50/50 dark:bg-teal-950/20'
              }`}
            >
              <label
                className={`block text-xs font-bold ${
                  esNeurologia
                    ? 'text-indigo-900 dark:text-indigo-200'
                    : esCosmiatria
                      ? 'text-rose-900 dark:text-rose-200'
                      : 'text-teal-900 dark:text-teal-200'
                }`}
              >
                {esCosmiatria ? 'Motivo / Protocolo estético *' : 'Tipo de consulta *'}
              </label>
              <div className="flex flex-wrap gap-2">
                {tiposConsulta.map((tipo) => (
                  <button
                    key={tipo}
                    type="button"
                    onClick={() => setConsultationTypeInput(tipo)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                      consultationTypeInput === tipo
                        ? esNeurologia
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : esCosmiatria
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-teal-600 text-white border-teal-600'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {tipo}
                  </button>
                ))}
              </div>
            </div>
          )}

          {patientMode === 'existing' ? (
            <div className={esNeurologia ? 'grid grid-cols-1 md:grid-cols-3 gap-3' : undefined}>
              <div className={esNeurologia ? 'md:col-span-2' : undefined}>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Seleccionar Paciente *
                </label>
                <select
                  name="patientId"
                  required
                  value={selectedExistingId}
                  onChange={(e) => {
                    setSelectedExistingId(e.target.value)
                    setSourceConsultationId('')
                  }}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                >
                  <option value="">Elige un paciente de la clínica...</option>
                  {catalogoPacientes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.firstName} {p.lastName} · Exp: {formatearExpedienteClinica(p.expedienteNumber)}
                      {p.phone ? ` · Tel: ${p.phone}` : ''}
                    </option>
                  ))}
                </select>
              </div>
              {esNeurologia && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    No. Autorización
                  </label>
                  <input
                    name="numeroAutorizacion"
                    placeholder="Ej. AUT-12345"
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombres *
                </label>
                <input
                  name="firstName"
                  required
                  value={nombreNuevo}
                  onChange={(e) => {
                    setNombreNuevo(e.target.value)
                    setSourceConsultationId('')
                  }}
                  placeholder="Ej. María"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Apellidos *
                </label>
                <input
                  name="lastName"
                  required
                  value={apellidoNuevo}
                  onChange={(e) => {
                    setApellidoNuevo(e.target.value)
                    setSourceConsultationId('')
                  }}
                  placeholder="Ej. González"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>

              {coincidenciasNombre.exacto && (
                <div className="sm:col-span-2 md:col-span-3 px-3.5 py-2.5 rounded-lg border border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/40 text-xs text-teal-950 dark:text-teal-100">
                  <strong>Coincidencia encontrada:</strong>{' '}
                  {coincidenciasNombre.exacto.firstName} {coincidenciasNombre.exacto.lastName} (Exp:{' '}
                  {formatearExpedienteClinica(coincidenciasNombre.exacto.expedienteNumber)}). Se conservarán sus antecedentes y alergias previas.
                </div>
              )}

              {!coincidenciasNombre.exacto && coincidenciasNombre.sugerencias.length > 0 && (
                <div className="sm:col-span-2 md:col-span-3 px-3.5 py-2.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-950 dark:text-amber-100 space-y-2">
                  <p className="font-bold">
                    Posibles pacientes registrados (sin distinguir mayúsculas ni acentos):
                  </p>
                  <div className="space-y-1.5">
                    {coincidenciasNombre.sugerencias.map((pac) => (
                      <div
                        key={pac.id}
                        className="flex flex-wrap items-center justify-between gap-2 bg-white/80 dark:bg-slate-900/60 border border-amber-200 dark:border-amber-800 rounded-md px-2.5 py-1.5"
                      >
                        <span className="font-medium">
                          <strong>
                            {pac.firstName} {pac.lastName}
                          </strong>{' '}
                          · Exp: {formatearExpedienteClinica(pac.expedienteNumber)}
                          {pac.age !== null ? ` · ${pac.age} años` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setNombreNuevo(pac.firstName)
                            setApellidoNuevo(pac.lastName)
                          }}
                          className="px-2.5 py-1 rounded bg-teal-600 hover:bg-teal-700 text-white font-bold text-[11px] cursor-pointer"
                        >
                          Usar este paciente
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Edad
                </label>
                <input
                  name="age"
                  type="number"
                  min={0}
                  max={120}
                  placeholder="Ej. 38"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Sexo *
                </label>
                <select
                  name="sex"
                  required
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                >
                  <option value="Femenino">Femenino</option>
                  <option value="Masculino">Masculino</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Teléfono
                </label>
                <input
                  name="phone"
                  placeholder="Ej. 809-555-0102"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Cédula / ID (Opcional)
                </label>
                <input
                  name="cedula"
                  placeholder="001-0000000-0"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              {esNeurologia ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      No. Expediente
                    </label>
                    <input
                      type="text"
                      readOnly
                      value="Automático (al registrar)"
                      aria-label="Número de expediente automático"
                      className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      No. Autorización
                    </label>
                    <input
                      name="numeroAutorizacion"
                      placeholder="Ej. AUT-12345"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                    />
                  </div>
                </>
              ) : esConsultaUnico ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    No. Expediente
                  </label>
                  <input
                    type="text"
                    readOnly
                    value="Automático (desde 1)"
                    aria-label="Número de expediente automático desde 1"
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    No. Expediente (Opcional)
                  </label>
                  <input
                    name="expedienteNumber"
                    placeholder="Automático si se deja vacío"
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
              )}
              <div className={esNeurologia ? 'sm:col-span-1' : 'sm:col-span-2'}>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Alergias iniciales
                </label>
                <select
                  name="alergiasEstado"
                  defaultValue="no_evaluada"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                >
                  <option value="no_evaluada">No evaluadas aún</option>
                  <option value="sin_alergias">Niega alergias conocidas</option>
                </select>
              </div>
            </div>
          )}

          {/* COPIA DE DATOS BASE DEL EXPEDIENTE ANTERIOR (#1 = PRIMERA VEZ) */}
          {expedientesPreviosDelPaciente.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Visitas anteriores ({expedientesPreviosDelPaciente.length}) · Ordenadas cronológicamente
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Solo se copiarán: datos del paciente y registro, antecedentes y antropometría (peso/talla), todos modificables.
                  </p>
                </div>
                {plantillaSeleccionada && (
                  <button
                    type="button"
                    onClick={() => setSourceConsultationId('')}
                    className="text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                  >
                    ✕ Quitar selección
                  </button>
                )}
              </div>

              <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                {expedientesPreviosDelPaciente.map((prev, idx) => {
                  const seleccionado = sourceConsultationId === prev.id
                  const pesoStr =
                    prev.weight !== null ? `${prev.weight} ${prev.weightUnit ?? 'kg'}` : 'Sin peso'
                  const tallaStr = prev.heightCm !== null ? `${prev.heightCm} cm` : 'Sin talla'
                  return (
                    <div
                      key={prev.id}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                        seleccionado
                          ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40 dark:border-teal-600'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white tabular-nums">
                          #{idx + 1} · {fmtFechaHora(prev.consultationDate)}
                          {!ocultarMedico && (
                            <span className="font-normal text-slate-600 dark:text-slate-300">
                              {' '}
                              · {prev.doctorName || 'Sin médico'}
                              {prev.doctorRole ? ` (${etiquetaRolClinico(prev.doctorRole)})` : ''}
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate tabular-nums">
                          Antropometría: {pesoStr} · {tallaStr}
                          {prev.diagnosis ? ` · Dx: ${prev.diagnosis}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSourceConsultationId(prev.id)
                          setVisitTypeInput('Seguimiento')
                          if (!motivoInput.trim()) {
                            setMotivoInput('Control de seguimiento')
                          }
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer shrink-0 ${
                          seleccionado
                            ? 'bg-teal-700 text-white'
                            : 'bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-300'
                        }`}
                      >
                        <ClipboardCopy className="w-3 h-3" />
                        <span>{seleccionado ? '✓ Datos base copiados' : 'Copiar datos base'}</span>
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          <div
            className={`grid grid-cols-1 sm:grid-cols-2 ${
              ocultarMedico ? 'md:grid-cols-2' : 'md:grid-cols-3'
            } gap-3 pt-2 border-t border-slate-200 dark:border-slate-700`}
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Fecha y Hora *
              </label>
              <input
                name="consultationDate"
                type="datetime-local"
                defaultValue={defaultFechaHora}
                required
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tipo de Visita
              </label>
              <select
                name="visitType"
                value={visitTypeInput}
                onChange={(e) => setVisitTypeInput(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                <option value="Primera vez">Primera vez</option>
                <option value="Seguimiento">Seguimiento</option>
                <option value="Control de resultados">Control de resultados</option>
                <option value={esEstiloUnico ? 'Interconsulta / Crisis' : 'Urgencia ambulatoria'}>
                  {esEstiloUnico ? 'Interconsulta / Crisis' : 'Urgencia ambulatoria'}
                </option>
              </select>
            </div>
            {!ocultarMedico && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Médico que atiende
                </label>
                <select
                  name="doctorId"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                >
                  <option value="">Asignación automática / Por definir</option>
                  {doctores.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className={ocultarMedico ? 'sm:col-span-2' : 'sm:col-span-2 md:col-span-3'}>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Motivo de Consulta *
              </label>
              <input
                name="chiefComplaint"
                required
                value={motivoInput}
                onChange={(e) => setMotivoInput(e.target.value)}
                placeholder={
                  esPsiquiatria
                    ? 'Ej. Insomnio, ansiedad, seguimiento terapéutico...'
                    : esNefrologia
                      ? 'Ej. Control de hipertensión arterial, enfermedad renal crónica, hematuria...'
                      : esConsultaMedicinaInterna
                        ? 'Ej. Control de hipertensión arterial, diabetes mellitus, evaluación integral...'
                        : esConsultaUnico
                          ? 'Ej. Motivo principal de consulta o seguimiento...'
                          : esNeurologia
                            ? 'Ej. Migraña, epilepsia, vértigo, temblor, neuropatía, control de ACV...'
                            : esCosmiatria
                              ? 'Ej. Evaluación facial, limpieza profunda, melasma, acné, rejuvenecimiento...'
                              : 'Ej. Control de hipertensión arterial, enfermedad renal crónica, hematuria...'
                }
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={abrirAlCrear}
                onChange={(e) => setAbrirAlCrear(e.target.checked)}
                className="w-4 h-4 rounded"
              />
              Abrir ficha de consulta inmediatamente al guardar
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMostrarFormulario(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={enviando}
                className="px-5 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                {enviando
                  ? 'Creando...'
                  : plantillaSeleccionada
                    ? 'Crear consulta con datos copiados'
                    : 'Registrar Consulta'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* APARTADO SEMANAL AUTOMÁTICO: PACIENTES DE SEGUIMIENTO (PSIQUIATRÍA Y NEUROLOGÍA) */}
      {muestraAgendaSeguimiento && (
        <div className="bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-800 rounded-xl overflow-hidden shadow-xs">
          <div className="px-4 py-3.5 bg-indigo-50/70 dark:bg-indigo-950/30 border-b border-indigo-200 dark:border-indigo-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <CalendarClock className="w-5 h-5 text-indigo-700 dark:text-indigo-400 shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Pacientes de seguimiento
                </h3>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                  Citas programadas de esta semana ({agendaSeguimiento.weekLabel}) · Ordenadas por fecha y hora
                </p>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/50 border border-indigo-200 dark:border-indigo-700 text-indigo-800 dark:text-indigo-200 text-xs font-bold tabular-nums">
              {agendaSeguimiento.deEstaSemana.length} cita
              {agendaSeguimiento.deEstaSemana.length === 1 ? '' : 's'}
            </span>
          </div>

          {agendaSeguimiento.deEstaSemana.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No hay citas de seguimiento agendadas para esta semana. Cuando programes &ldquo;Próxima Consulta&rdquo; al final de un expediente, aparecerá aquí automáticamente.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-700">
              {agendaSeguimiento.deEstaSemana.map(({ consulta: c, apptMs }) => {
                const diffMs = apptMs - nowMs
                const esInminente = diffMs >= -15 * 60_000 && diffMs <= 120 * 60_000
                const yaPaso = diffMs < -15 * 60_000
                return (
                  <div
                    key={`${c.id}-${c.nextAppointment}`}
                    className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      esInminente
                        ? 'bg-amber-50/70 dark:bg-amber-950/20'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-700/30'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold tabular-nums border ${
                            esInminente
                              ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-700'
                              : yaPaso
                                ? 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                                : 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-200 dark:border-indigo-800'
                          }`}
                        >
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>{fmtDiaFechaHora(c.nextAppointment!)}</span>
                        </span>
                        {esInminente && (
                          <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-extrabold tabular-nums">
                            {formatearCuentaRegresiva(diffMs)}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-baseline gap-2">
                        <strong className="text-sm font-bold text-slate-900 dark:text-white">
                          {c.patient.firstName} {c.patient.lastName}
                        </strong>
                        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          Exp: {formatearExpedienteClinica(c.patient.expedienteNumber)}
                          {c.patient.phone ? ` · Tel: ${c.patient.phone}` : ''}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                        {c.diagnosis?.trim() || c.chiefComplaint}
                      </p>
                    </div>

                    <div className="shrink-0">
                      <Link
                        href={`/dashboard/consultas/${c.id}`}
                        className="inline-flex items-center px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold whitespace-nowrap"
                      >
                        Abrir expediente →
                      </Link>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {agendaSeguimiento.siguientesSemanas.length > 0 && (
            <details className="border-t border-indigo-100 dark:border-indigo-900 bg-slate-50/70 dark:bg-slate-900/40">
              <summary className="list-none cursor-pointer px-4 py-2 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 hover:underline [&::-webkit-details-marker]:hidden">
                Ver citas programadas para próximas semanas ({agendaSeguimiento.siguientesSemanas.length}) ▾
              </summary>
              <div className="border-t border-slate-200 dark:border-slate-700 divide-y divide-slate-200/70 dark:divide-slate-700/70">
                {agendaSeguimiento.siguientesSemanas.map(({ consulta: c }) => (
                  <div
                    key={`next-${c.id}-${c.nextAppointment}`}
                    className="px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-indigo-800 dark:text-indigo-200 tabular-nums mr-2">
                        {fmtFechaHora(c.nextAppointment!)}
                      </span>
                      <strong className="text-slate-800 dark:text-slate-100">
                        {c.patient.firstName} {c.patient.lastName}
                      </strong>
                      <span className="text-slate-500 dark:text-slate-400 ml-2 tabular-nums">
                        Exp: {formatearExpedienteClinica(c.patient.expedienteNumber)}
                      </span>
                    </div>
                    <Link
                      href={`/dashboard/consultas/${c.id}`}
                      className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 hover:underline shrink-0"
                    >
                      Ver expediente →
                    </Link>
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
      )}

      {/* BARRA DE BÚSQUEDA */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="inline-flex items-center gap-2 px-3.5 py-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 self-start">
          <Users className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          <span className="text-xs font-bold text-slate-900 dark:text-white">
            Consultas activas ({consultasActivas.length})
          </span>
        </div>

        <div className="relative w-full md:w-80">
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder={
              esEstiloUnico
                ? '🔍 Buscar paciente, expediente, diagnóstico...'
                : '🔍 Buscar paciente, expediente, médico...'
            }
            className="w-full px-3 py-2 pr-8 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-500"
          />
          {busqueda && (
            <button
              type="button"
              onClick={() => setBusqueda('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs px-1.5 cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* 1. LISTA EXCLUSIVA DE CONSULTAS ACTIVAS */}
      <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-200 dark:divide-slate-700">
        {consultasActivas.map((c) => {
          const meta = ESTADO_META[c.status] ?? ESTADO_META.PROGRAMADA
          const procesando = actualizandoId === c.id
          return (
            <div
              key={c.id}
              className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-700/30 transition-colors"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                    {fmtFechaHora(c.consultationDate)}
                  </span>
                  {!esEstiloUnico && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-teal-700 dark:text-teal-300">
                        {c.consultationType || 'Consulta general'}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="font-medium">{c.visitType}</span>
                  {!esNeurologia && !esConsultaUnico && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className={`px-2 py-0.5 rounded border text-[11px] font-bold ${meta.clase}`}>
                        {meta.label}
                      </span>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-baseline gap-2">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {c.patient.firstName} {c.patient.lastName}
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Exp: {formatearExpedienteClinica(c.patient.expedienteNumber)}
                    {c.patient.age !== null ? ` · ${c.patient.age} años` : ''}
                    {c.patient.phone ? ` · Tel: ${c.patient.phone}` : ''}
                  </span>
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-200">
                  <span className="font-semibold">Motivo:</span> {c.chiefComplaint}
                </p>

                {esNeurologia && (
                  <>
                    <p className="text-xs text-slate-800 dark:text-slate-100">
                      <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                        Diagnóstico:
                      </span>{' '}
                      {c.diagnosis?.trim() || 'Sin diagnóstico registrado'}
                    </p>
                    <p className="text-xs text-slate-700 dark:text-slate-200 line-clamp-2 whitespace-pre-line">
                      <span className="font-semibold text-teal-700 dark:text-teal-300">
                        Plan terapéutico:
                      </span>{' '}
                      {c.treatmentPlan?.trim() || 'Sin plan terapéutico registrado'}
                    </p>
                  </>
                )}

                {!ocultarMedico && c.doctorName && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Médico: <strong>{c.doctorName}</strong>
                    {c.doctorRole ? ` (${etiquetaRolClinico(c.doctorRole)})` : ''}
                  </p>
                )}
                {!ocultarMedico && c.updatedByName && (
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                    Última modif.: {c.updatedByName}
                    {c.updatedByRole ? ` (${etiquetaRolClinico(c.updatedByRole)})` : ''} ·{' '}
                    {fmtFechaHora(c.updatedAt)}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {usaSedesMultiples &&
                  puedeRegistrar &&
                  !suscripcionBloqueada &&
                  c.status !== 'CANCELADA' && (
                    <select
                      aria-label="Mover expediente a otra clínica"
                      disabled={procesando}
                      value={sedeActiva}
                      onChange={(e) => {
                        const target = e.target.value as PsiquiatriaSedeKey
                        if (target !== sedeActiva) {
                          void handleMoverSede(c.id, target, false)
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-indigo-200 dark:border-indigo-700 bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-200 cursor-pointer disabled:opacity-50"
                    >
                      {PSIQUIATRIA_SEDE_KEYS.map((sKey) => (
                        <option key={sKey} value={sKey}>
                          {sKey === sedeActiva
                            ? `Clínica: ${sedesNombres[sKey]}`
                            : `Mover a: ${sedesNombres[sKey]}`}
                        </option>
                      ))}
                    </select>
                  )}

                {!usaSedesMultiples &&
                  puedeRegistrar &&
                  !suscripcionBloqueada &&
                  c.status !== 'CANCELADA' && (
                    <select
                      aria-label="Cambiar tipo de consulta o estatus"
                      disabled={procesando}
                      value={c.consultationType || tipoConsultaPorDefecto}
                      onChange={(e) => void handleCambiarTipo(c.id, e.target.value)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-50 ${
                        esNeurologia
                          ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-200'
                          : esCosmiatria
                            ? 'border-rose-300 dark:border-rose-700 bg-rose-50/70 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                            : 'border-teal-300 dark:border-teal-700 bg-teal-50/70 dark:bg-teal-950/30 text-teal-900 dark:text-teal-200'
                      }`}
                    >
                      {!tiposConsulta.includes(c.consultationType) && (
                        <option value={c.consultationType}>{c.consultationType}</option>
                      )}
                      {tiposConsulta.map((tipo) => (
                        <option key={tipo} value={tipo}>
                          {tipo}
                        </option>
                      ))}
                    </select>
                  )}

                {puedeRegistrar && !suscripcionBloqueada && c.status === 'PROGRAMADA' && (
                  <button
                    type="button"
                    disabled={procesando}
                    onClick={() => handleCambiarEstado(c.id, 'EN_SALA')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 cursor-pointer whitespace-nowrap"
                  >
                    Pasar a sala
                  </button>
                )}

                <Link
                  href={`/dashboard/consultas/${c.id}`}
                  className="px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap bg-teal-600 hover:bg-teal-700 text-white"
                >
                  Atender consulta →
                </Link>

                {puedeRegistrar &&
                  !suscripcionBloqueada &&
                  ['PROGRAMADA', 'EN_SALA'].includes(c.status) && (
                    <button
                      type="button"
                      disabled={procesando}
                      onClick={() => handleCambiarEstado(c.id, 'CANCELADA')}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 cursor-pointer"
                    >
                      Cancelar
                    </button>
                  )}
              </div>
            </div>
          )
        })}

        {consultasActivas.length === 0 && (
          <div className="py-10 px-4 text-center space-y-1.5">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              No hay consultas activas en este momento.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {puedeEditarArchivado
                ? 'Los expedientes archivados aparecen debajo en "Expedientes cerrados" y siguen siendo editables cuando lo necesites.'
                : 'Las consultas firmadas y cerradas se archivan automáticamente debajo en "Expedientes cerrados".'}
            </p>
          </div>
        )}
      </div>

      {/* 2. CARPETA SEPARADA: EXPEDIENTES CERRADOS AGRUPADOS EN UN RETRAÍBLE POR PACIENTE */}
      <details className="group bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl">
        <summary className="list-none cursor-pointer px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <ChevronDown className="w-4 h-4 text-slate-500 transition-transform group-open:rotate-0 -rotate-90 shrink-0" />
            <FolderArchive className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Expedientes cerrados ({cerradosAgrupadosPorPaciente.length} paciente
                {cerradosAgrupadosPorPaciente.length === 1 ? '' : 's'} · {totalCerradosFiltrados}{' '}
                registro{totalCerradosFiltrados === 1 ? '' : 's'})
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {puedeEditarArchivado
                  ? 'Agrupados por paciente con el último expediente arriba (#1 primera visita). Puedes abrir y editar cualquier expediente archivado.'
                  : 'Cada paciente agrupa sus expedientes cerrados con el último expediente arriba (#1 primera visita).'}
              </p>
            </div>
          </div>
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 group-open:hidden">
            Abrir carpeta
          </span>
        </summary>

        <div className="border-t border-slate-200 dark:border-slate-700 p-3 md:p-4 space-y-3 bg-slate-50/50 dark:bg-slate-900/30">
          {cerradosAgrupadosPorPaciente.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">
              Aún no hay expedientes cerrados que coincidan con la búsqueda.
            </p>
          ) : (
            cerradosAgrupadosPorPaciente.map(({ patient, consultas: listaPaciente, masReciente }) => {
              const planUltimaVisita = masReciente
                ? construirResumenSeguimiento(masReciente, muestraAgendaSeguimiento)
                : ''
              const estaAbierto = Boolean(cerradosPacAbiertos[patient.id])
              return (
                <div
                  key={patient.id}
                  className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden"
                >
                  <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-700/40">
                    <button
                      type="button"
                      onClick={() =>
                        setCerradosPacAbiertos((prev) => ({
                          ...prev,
                          [patient.id]: !prev[patient.id],
                        }))
                      }
                      aria-expanded={estaAbierto}
                      className="flex items-start gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <ChevronDown
                        className={`w-4 h-4 text-slate-500 transition-transform shrink-0 mt-1 ${
                          estaAbierto ? 'rotate-0' : '-rotate-90'
                        }`}
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900 dark:text-white">
                            {patient.firstName} {patient.lastName}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold tabular-nums">
                            {listaPaciente.length} expediente
                            {listaPaciente.length === 1 ? '' : 's'}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            Exp: {formatearExpedienteClinica(patient.expedienteNumber)}
                            {patient.age !== null ? ` · ${patient.age} años` : ''}
                          </span>
                        </div>

                        {masReciente && (
                          <div className="rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-700/80 px-3 py-2 text-xs space-y-1">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                              <span className="tabular-nums">
                                <strong>Última visita:</strong>{' '}
                                {fmtFechaHora(masReciente.consultationDate)}
                              </span>
                              {!ocultarMedico && (
                                <span>
                                  <strong>Médico que lo vio:</strong>{' '}
                                  {masReciente.doctorName || 'Sin asignar'}
                                  {masReciente.doctorRole
                                    ? ` (${etiquetaRolClinico(masReciente.doctorRole)})`
                                    : ''}
                                </span>
                              )}
                            </div>

                            <p className="text-xs text-slate-700 dark:text-slate-200">
                              <strong className="text-indigo-700 dark:text-indigo-300">
                                Motivo de consulta:
                              </strong>{' '}
                              {masReciente.chiefComplaint?.trim() || 'Sin motivo registrado'}
                            </p>

                            <p className="text-xs text-slate-800 dark:text-slate-100">
                              <strong className="text-emerald-700 dark:text-emerald-400">DX:</strong>{' '}
                              {masReciente.diagnosis?.trim() || 'Sin diagnóstico registrado'}
                            </p>

                            <p className="text-xs text-slate-700 dark:text-slate-200 line-clamp-2 whitespace-pre-line">
                              <strong className="text-teal-700 dark:text-teal-400">
                                Plan de seguimiento:
                              </strong>{' '}
                              {planUltimaVisita || 'Sin plan de seguimiento registrado'}
                            </p>
                          </div>
                        )}
                      </div>
                    </button>

                    {puedeRegistrar && !suscripcionBloqueada && masReciente && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
                        {usaSedesMultiples && (
                          <select
                            aria-label={`Mover paciente ${patient.firstName} ${patient.lastName} a otra clínica`}
                            disabled={actualizandoId === masReciente.id}
                            value={sedeActiva}
                            onChange={(e) => {
                              const target = e.target.value as PsiquiatriaSedeKey
                              if (target !== sedeActiva) {
                                void handleMoverSede(masReciente.id, target, true)
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-indigo-200 dark:border-indigo-700 bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-200 cursor-pointer disabled:opacity-50"
                          >
                            {PSIQUIATRIA_SEDE_KEYS.map((sKey) => (
                              <option key={sKey} value={sKey}>
                                {sKey === sedeActiva
                                  ? `Clínica: ${sedesNombres[sKey]}`
                                  : `Mover paciente → ${sedesNombres[sKey]}`}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() => abrirNuevaVisitaConCopia(patient.id, masReciente)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-300 text-[11px] font-bold cursor-pointer shrink-0"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          <span>+ Nueva visita</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {estaAbierto && (
                    <div className="border-t border-slate-200 dark:border-slate-700 divide-y divide-slate-200/80 dark:divide-slate-700/80 bg-slate-50/50 dark:bg-slate-900/40">
                      {listaPaciente.map(({ consulta: c, visitNumber }) => {
                        const meta = ESTADO_META[c.status] ?? ESTADO_META.COMPLETADA
                        const planItem = construirResumenSeguimiento(c, muestraAgendaSeguimiento)
                        const estadoTexto = puedeEditarArchivado && meta.labelPsiquiatria ? meta.labelPsiquiatria : meta.label
                        return (
                          <div
                            key={c.id}
                            className="px-4 py-3 flex flex-col md:flex-row md:items-start justify-between gap-3"
                          >
                            <div className="min-w-0 space-y-1 flex-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                <span className="font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                                  #{visitNumber} · {fmtFechaHora(c.consultationDate)}
                                </span>
                                {!esEstiloUnico && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-semibold text-teal-700 dark:text-teal-300">
                                      {c.consultationType || 'Consulta general'}
                                    </span>
                                  </>
                                )}
                                <span aria-hidden="true">·</span>
                                <span>{c.visitType}</span>
                                <span
                                  className={`px-2 py-0.5 rounded border text-[10px] font-bold ${meta.clase}`}
                                >
                                  {estadoTexto}
                                </span>
                              </div>

                              {!ocultarMedico && (
                                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                                  <strong>Médico que lo vio:</strong>{' '}
                                  {c.doctorName || 'Sin asignar'}
                                  {c.doctorRole ? ` (${etiquetaRolClinico(c.doctorRole)})` : ''}
                                </p>
                              )}

                              <p className="text-xs text-slate-700 dark:text-slate-200">
                                <strong className="text-indigo-700 dark:text-indigo-300">
                                  Motivo de consulta:
                                </strong>{' '}
                                {c.chiefComplaint?.trim() || 'Sin motivo registrado'}
                              </p>

                              <p className="text-xs text-slate-800 dark:text-slate-100">
                                <strong className="text-emerald-700 dark:text-emerald-400">DX:</strong>{' '}
                                {c.diagnosis?.trim() || 'Sin diagnóstico registrado'}
                              </p>

                              <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                                <strong className="text-teal-700 dark:text-teal-400">
                                  Plan de seguimiento:
                                </strong>{' '}
                                {planItem || 'Sin plan de seguimiento registrado'}
                              </p>
                              {!ocultarMedico && c.updatedByName && (
                                <p className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
                                  Última modif.: {c.updatedByName}
                                  {c.updatedByRole
                                    ? ` (${etiquetaRolClinico(c.updatedByRole)})`
                                    : ''}{' '}
                                  · {fmtFechaHora(c.updatedAt)}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {usaSedesMultiples &&
                                puedeRegistrar &&
                                !suscripcionBloqueada &&
                                c.status !== 'CANCELADA' && (
                                  <select
                                    aria-label="Mover este expediente a otra clínica"
                                    disabled={actualizandoId === c.id}
                                    value={sedeActiva}
                                    onChange={(e) => {
                                      const target = e.target.value as PsiquiatriaSedeKey
                                      if (target !== sedeActiva) {
                                        void handleMoverSede(c.id, target, false)
                                      }
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-indigo-200 dark:border-indigo-700 bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-200 cursor-pointer disabled:opacity-50"
                                  >
                                    {PSIQUIATRIA_SEDE_KEYS.map((sKey) => (
                                      <option key={sKey} value={sKey}>
                                        {sKey === sedeActiva
                                          ? `En: ${sedesNombres[sKey]}`
                                          : `Mover expediente → ${sedesNombres[sKey]}`}
                                      </option>
                                    ))}
                                  </select>
                                )}
                              {!usaSedesMultiples &&
                                puedeRegistrar &&
                                !suscripcionBloqueada &&
                                c.status !== 'CANCELADA' && (
                                  <select
                                    aria-label="Cambiar tipo de consulta o estatus"
                                    disabled={actualizandoId === c.id}
                                    value={c.consultationType || tipoConsultaPorDefecto}
                                    onChange={(e) => void handleCambiarTipo(c.id, e.target.value)}
                                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-50 ${
                                      esNeurologia
                                        ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-200'
                                        : esCosmiatria
                                          ? 'border-rose-300 dark:border-rose-700 bg-rose-50/70 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                                          : 'border-teal-300 dark:border-teal-700 bg-teal-50/70 dark:bg-teal-950/30 text-teal-900 dark:text-teal-200'
                                    }`}
                                  >
                                    {!tiposConsulta.includes(c.consultationType) && (
                                      <option value={c.consultationType}>{c.consultationType}</option>
                                    )}
                                    {tiposConsulta.map((tipo) => (
                                      <option key={tipo} value={tipo}>
                                        {tipo}
                                      </option>
                                    ))}
                                  </select>
                                )}
                              <Link
                                href={`/dashboard/consultas/${c.id}`}
                                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white whitespace-nowrap"
                              >
                                {puedeEditarArchivado ? 'Ver / Editar expediente →' : 'Ver expediente →'}
                              </Link>
                              {puedeRegistrar && !suscripcionBloqueada && (
                                <button
                                  type="button"
                                  onClick={() => abrirNuevaVisitaConCopia(patient.id, c)}
                                  title="Abre nueva visita copiando únicamente datos del paciente, antecedentes y antropometría"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-300 cursor-pointer whitespace-nowrap"
                                >
                                  <ClipboardCopy className="w-3 h-3" />
                                  <span>+ Nueva visita</span>
                                </button>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      </details>

      {!esEstiloUnico && historialActividad.length > 0 && (
        <details className="group bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
          <summary className="list-none cursor-pointer px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50/70 dark:hover:bg-slate-700/30 [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
              <ChevronDown className="w-4 h-4 text-slate-500 transition-transform group-open:rotate-0 -rotate-90 shrink-0" />
              <History className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
              <span>
                Historial reciente de modificaciones · {etiquetaConsulta} ({historialActividad.length})
              </span>
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 group-open:hidden">
              Ver registro
            </span>
          </summary>
          <div className="border-t border-slate-200 dark:border-slate-700 max-h-72 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-700 bg-slate-50/50 dark:bg-slate-900/30">
            {historialActividad.map((item) => (
              <div key={item.id} className="px-4 py-2.5 text-xs space-y-0.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600 dark:text-slate-300 tabular-nums">
                  <span>
                    <strong className="text-slate-900 dark:text-white">{item.actorName}</strong> (
                    {etiquetaRolClinico(item.actorRole)})
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {fmtFechaHora(item.atIso)}
                  </span>
                </div>
                <p className="font-semibold text-slate-800 dark:text-slate-100">{item.que}</p>
                {item.detalle && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">{item.detalle}</p>
                )}
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  )
}
