'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Microscope } from 'lucide-react'
import { BannerAlergias } from '@/components/BannerAlergias'
import { completarTareaDesdeDashboard, entregarLote } from '@/app/dashboard/actions-lote'
import {
  actualizarDptoBaseDashboard,
  agregarAreaMedicinaInterna,
  cambiarAreaPacienteMedicinaInterna,
  eliminarAreaMedicinaInterna,
  renombrarAreaMedicinaInterna,
} from '@/app/dashboard/actions-servicio'
import { TeamServicioCard } from '@/components/TeamServicioCard'
import { CirugiaResumenPanel, type ResumenCirugiaStats } from '@/components/CirugiaResumenPanel'
import { CurasPanel, type CuraPacienteItem } from '@/components/CurasPanel'
import { HemodialisisPanel, type HemodialisisItemData } from '@/components/HemodialisisPanel'
import { BiopsiasConsultaPanel } from '@/components/BiopsiasConsultaPanel'
import { EmergenciaGuardiaPanel } from '@/components/EmergenciaGuardiaPanel'
import { EmergenciaTablaPanel } from '@/components/EmergenciaTablaPanel'
import { HematologiaResumenPanel } from '@/components/HematologiaResumenPanel'
import { CardiologiaGuardiaPanel } from '@/components/CardiologiaGuardiaPanel'
import { CardiologiaPasePanel } from '@/components/CardiologiaPasePanel'
import type { EspecialidadClinica } from '@/lib/especialidad-clinica'
import { ESTADOS_CIRUGIA, type TeamServicioData } from '@/lib/cirugia-constants'
import { ESTADOS_ORTOPEDIA } from '@/lib/ortopedia-constants'
import type { EmergenciaGuardiaAutoStats, EmergenciaGuardiaData } from '@/lib/emergencia-constants'
import type {
  CardiologiaGuardiaAutoStats,
  CardiologiaGuardiaData,
  CardiologiaPaseMeta,
} from '@/lib/cardiologia-constants'
import {
  AREAS_MEDICINA_INTERNA_DEFAULT,
  DEPARTAMENTOS_BASE_COMUNES,
  normalizarTextoAreaMI,
  resolverAreaPacienteMI,
} from '@/lib/medicina-interna-constants'
import type { BiopsyRecordItem } from '@/lib/consultas-auth'
import { renderTextoClinico } from '@/lib/texto-clinico'

type TareaPendienteResumen = {
  id: string
  title: string
  category: string
  dueAt: Date | string | null
}

type Episodio = {
  id: string | number
  serviceType?: string | null
  consultingDepartment?: string | null
  consultingResident?: string | null
  hospitalAdmissionDate?: Date | string | null
  admissionDate: Date | string
  room: string | null
  bed: string | null
  chiefComplaint: string | null
  attendingDoctor: string | null
  admittingDoctor?: string | null
  primaryDiagnosis?: string | null
  secondaryDiagnoses?: string | null
  initialWeight?: number | null
  initialWeightUnit?: string | null
  responsibleId: string | null
  responsible: { fullName: string } | null
  tasks?: TareaPendienteResumen[]
  internalMedicineProfile?: {
    clinicalStatus: string
    codeStatus: string
    isolationType: string
    oxygenSupport: string
  } | null
  surgicalProfile?: {
    procedureName: string | null
    surgeryDate: Date | string | null
    surgeryType: string
    surgicalSpecialty: string | null
    surgeryStatus: string
    affectedLimb?: string | null
    neurovascularStatus?: string | null
    compartmentAlert?: boolean
    weightBearingPlan?: string | null
  } | null
  hematologyProfile?: {
    vitalSignsFrequency: string
    bleedingWatch: string | null
    painWatch: string | null
    temperatureWatch: string | null
    hemodynamicWatch: string | null
    pendingBloodProducts: string | null
    pendingStudies: string | null
    updatedBy?: string | null
    updatedByName?: string | null
    updatedByRole?: string | null
    updatedAt?: string | null
  } | null
  emergencyProfile?: {
    amc: string | null
    specialty: string | null
    relevantLabsStudies: string | null
    interestsPending: string | null
    triageLevel: string
    clinicalStatus: string
    updatedBy?: string | null
    updatedByName?: string | null
    updatedByRole?: string | null
    updatedAt?: string | null
  } | null
  currentTreatment?: string | null
  latestFevi?: {
    value: number
    recordedBy: string
    createdAt: string
  } | null
  latestVital?: {
    systolic: number | null
    diastolic: number | null
    heartRate: number | null
    respiratoryRate: number | null
    temperature: number | null
    oxygenSat: number | null
    createdAt: string
  } | null
  _count: { tasks: number }
  handoffs: { recibidoPor: string }[]
  patient: {
    firstName: string
    lastName: string
    age: number | string | null
    sex: string | null
    expedienteNumber: string
    cedula?: string | null
  }
  allergies: React.ComponentProps<typeof BannerAlergias>['alergias']
}

type Doctor = { id: string; fullName: string; email: string }
type Mensaje = { tipo: 'ok' | 'error'; texto: string; detalles: string[] }

const ETIQUETA_CATEGORIA: Record<string, { label: string; color: string }> = {
  analisis: { label: '🧪 Analítica', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300' },
  estudio: { label: '🩻 Estudio', color: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300' },
  indicacion: { label: '💊 Indicación', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' },
  otro: { label: '📌 General', color: 'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-200' },
}

function normalizar(texto?: string | null) {
  return (texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function compararUbicacion(a: Episodio, b: Episodio): number {
  const roomA = a.room?.trim() || ''
  const roomB = b.room?.trim() || ''
  if (!roomA && roomB) return 1
  if (roomA && !roomB) return -1
  const compRoom = roomA.localeCompare(roomB, undefined, { numeric: true, sensitivity: 'base' })
  if (compRoom !== 0) return compRoom

  const bedA = a.bed?.trim() || ''
  const bedB = b.bed?.trim() || ''
  return bedA.localeCompare(bedB, undefined, { numeric: true, sensitivity: 'base' })
}

const fmtFechaCorta = (d: Date | string) => {
  const f = new Date(d)
  return f.toLocaleDateString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
  })
}

const fmtFechaHora = (d: Date | string) => {
  const f = new Date(d)
  return f.toLocaleString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function ListaPacientes({
  episodes,
  userId,
  miEmail,
  doctores,
  vistaInicial = 'propio',
  puedeMarcarTareas = false,
  puedeEditarServicio = false,
  interfaceMode = 'HOSPITALIZACION',
  teamData,
  sugerenciaAutoTeam,
  resumenCirugiaAuto,
  resumenCirugiaGuardado = null,
  conteosDispositivosCirugia,
  emergenciaGuardia,
  emergenciaAutoStats,
  emergenciaResaltados = [],
  cardiologiaGuardia,
  cardiologiaAutoStats,
  cardiologiaPaseMap = {},
  curas = [],
  hemodialisisItems = [],
  biopsiasRecords = [],
  pacientesCatalogo = [],
  medicinaInternaAreas = [],
  medicinaInternaAreaMap = {},
  areaInicialMI,
  suscripcionBloqueada = false,
  ahoraIso = '',
  especialidad = 'NEFROLOGIA',
}: {
  episodes: Episodio[]
  userId: string
  miEmail: string
  doctores: Doctor[]
  vistaInicial?: 'propio' | 'interconsulta' | 'curas' | 'hemodialisis' | 'biopsias'
  puedeMarcarTareas?: boolean
  puedeEditarServicio?: boolean
  interfaceMode?:
    | 'HOSPITALIZACION'
    | 'MEDICINA_INTERNA'
    | 'CIRUGIA'
    | 'ORTOPEDIA'
    | 'EMERGENCIA'
    | 'HEMATOLOGIA'
    | 'CARDIOLOGIA'
  teamData?: TeamServicioData
  sugerenciaAutoTeam?: { ma: string; r4: string; r3: string; r2: string; r1: string }
  resumenCirugiaAuto?: Omit<ResumenCirugiaStats, 'mode'>
  resumenCirugiaGuardado?: ResumenCirugiaStats | null
  conteosDispositivosCirugia?: Record<string, number>
  emergenciaGuardia?: EmergenciaGuardiaData
  emergenciaAutoStats?: EmergenciaGuardiaAutoStats
  emergenciaResaltados?: string[]
  cardiologiaGuardia?: CardiologiaGuardiaData
  cardiologiaAutoStats?: CardiologiaGuardiaAutoStats
  cardiologiaPaseMap?: Record<string, CardiologiaPaseMeta>
  curas?: CuraPacienteItem[]
  hemodialisisItems?: HemodialisisItemData[]
  biopsiasRecords?: BiopsyRecordItem[]
  pacientesCatalogo?: Array<{
    id: string
    firstName: string
    lastName: string
    expedienteNumber: string
    age: number | null
    sex: string
    phone: string | null
  }>
  medicinaInternaAreas?: string[]
  medicinaInternaAreaMap?: Record<string, string>
  areaInicialMI?: string
  suscripcionBloqueada?: boolean
  ahoraIso?: string
  especialidad?: EspecialidadClinica
}) {
  const esMedicinaInterna = interfaceMode === 'MEDICINA_INTERNA'
  const esCirugia = interfaceMode === 'CIRUGIA'
  const esOrtopedia = interfaceMode === 'ORTOPEDIA'
  const esCirugiaBase = esCirugia || esOrtopedia
  const esEmergencia = interfaceMode === 'EMERGENCIA'
  const esHematologia = interfaceMode === 'HEMATOLOGIA'
  const esCardiologia = interfaceMode === 'CARDIOLOGIA'
  const esNefrologia = interfaceMode === 'HOSPITALIZACION' && especialidad === 'NEFROLOGIA'
  const router = useRouter()
  const [areaGuardia, setAreaGuardia] = useState<
    'propio' | 'interconsulta' | 'curas' | 'hemodialisis' | 'biopsias'
  >(
    vistaInicial === 'curas' && !esCirugiaBase
      ? 'propio'
      : (vistaInicial === 'hemodialisis' || vistaInicial === 'biopsias') && !esNefrologia
        ? 'propio'
        : vistaInicial
  )
  const [busqueda, setBusqueda] = useState('')
  const [soloPendientes, setSoloPendientes] = useState(false)
  const [pendientesExpandidos, setPendientesExpandidos] = useState<Record<string, boolean>>({})
  const [marcandoTareaId, setMarcandoTareaId] = useState<string | null>(null)
  const [tareasCompletadasIds, setTareasCompletadasIds] = useState<string[]>([])
  const [seleccionados, setSeleccionados] = useState<string[]>([])
  const [medicoRecibe, setMedicoRecibe] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [mensaje, setMensaje] = useState<Mensaje | null>(null)

  // ─── ÁREAS DE MEDICINA INTERNA (PROPIOS) ───
  const [areasMILista, setAreasMILista] = useState<string[]>(() =>
    medicinaInternaAreas.length > 0 ? medicinaInternaAreas : [...AREAS_MEDICINA_INTERNA_DEFAULT]
  )
  const [mapaAreasMI, setMapaAreasMI] = useState<Record<string, string>>(medicinaInternaAreaMap)
  const [areaMISeleccionada, setAreaMISeleccionada] = useState<string | null>(
    areaInicialMI ?? null
  )
  const [gestionarAreasAbierto, setGestionarAreasAbierto] = useState(false)
  const [nuevaAreaNombre, setNuevaAreaNombre] = useState('')
  const [areaEditando, setAreaEditando] = useState<{ anterior: string; nuevo: string } | null>(null)
  const [guardandoAreaMI, setGuardandoAreaMI] = useState(false)
  const [cambiarAreaAbiertoId, setCambiarAreaAbiertoId] = useState<string | null>(null)
  const [areaDestinoByEp, setAreaDestinoByEp] = useState<Record<string, string>>({})
  const [moviendoAreaEpId, setMoviendoAreaEpId] = useState<string | null>(null)

  // ─── DPTO. DE BASE DESDE VISTA PREVIA ───
  const [dptoOverrides, setDptoOverrides] = useState<Record<string, string | null>>({})
  const [dptoBaseEditandoId, setDptoBaseEditandoId] = useState<string | null>(null)
  const [dptoBaseSeleccionByEp, setDptoBaseSeleccionByEp] = useState<Record<string, string>>({})
  const [dptoBaseCustomByEp, setDptoBaseCustomByEp] = useState<Record<string, string>>({})
  const [guardandoDptoBaseId, setGuardandoDptoBaseId] = useState<string | null>(null)

  const [prevAreasProp, setPrevAreasProp] = useState(medicinaInternaAreas)
  if (prevAreasProp !== medicinaInternaAreas) {
    setPrevAreasProp(medicinaInternaAreas)
    if (medicinaInternaAreas.length > 0) {
      setAreasMILista(medicinaInternaAreas)
    }
  }

  const [prevMapaProp, setPrevMapaProp] = useState(medicinaInternaAreaMap)
  if (prevMapaProp !== medicinaInternaAreaMap) {
    setPrevMapaProp(medicinaInternaAreaMap)
    setMapaAreasMI(medicinaInternaAreaMap)
  }

  const activosHemodialisis = useMemo(
    () => hemodialisisItems.filter((i) => i.isActive).length,
    [hemodialisisItems]
  )
  const biopsiasAgendadasCount = useMemo(
    () => biopsiasRecords.filter((b) => b.status === 'agendada').length,
    [biopsiasRecords]
  )

  const propiosMI = useMemo(
    () =>
      esMedicinaInterna
        ? episodes.filter((e) => (e.serviceType ?? 'propio') === 'propio')
        : [],
    [episodes, esMedicinaInterna]
  )

  const conteosPorAreaMI = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const area of areasMILista) {
      counts[area] = 0
    }
    let sinArea = 0
    for (const ep of propiosMI) {
      const areaResuelta = resolverAreaPacienteMI(String(ep.id), mapaAreasMI, areasMILista)
      if (!areaResuelta) {
        sinArea += 1
      } else {
        counts[areaResuelta] = (counts[areaResuelta] ?? 0) + 1
      }
    }
    return { counts, sinArea }
  }, [propiosMI, mapaAreasMI, areasMILista])

  const areaMIActiva = useMemo(() => {
    if (!esMedicinaInterna) return ''
    if (areaMISeleccionada === '__sin_area__' && conteosPorAreaMI.sinArea > 0) {
      return '__sin_area__'
    }
    if (
      areaMISeleccionada &&
      areasMILista.some((a) => normalizarTextoAreaMI(a) === normalizarTextoAreaMI(areaMISeleccionada))
    ) {
      return (
        areasMILista.find(
          (a) => normalizarTextoAreaMI(a) === normalizarTextoAreaMI(areaMISeleccionada)
        ) ?? areasMILista[0] ?? ''
      )
    }
    const totalConArea = Object.values(conteosPorAreaMI.counts).reduce((acc, n) => acc + n, 0)
    if (totalConArea === 0 && conteosPorAreaMI.sinArea > 0) {
      return '__sin_area__'
    }
    const primeraConPacientes = areasMILista.find((a) => (conteosPorAreaMI.counts[a] ?? 0) > 0)
    return primeraConPacientes ?? areasMILista[0] ?? ''
  }, [esMedicinaInterna, areaMISeleccionada, areasMILista, conteosPorAreaMI])

  const seleccionarAreaMI = (nuevaArea: string) => {
    setAreaMISeleccionada(nuevaArea)
    setSeleccionados([])
    setCambiarAreaAbiertoId(null)
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      url.searchParams.delete('vista')
      url.searchParams.set('area', nuevaArea)
      window.history.replaceState(null, '', url.pathname + url.search)
    }
  }

  const cambiarArea = (
    nuevaArea: 'propio' | 'interconsulta' | 'curas' | 'hemodialisis' | 'biopsias'
  ) => {
    setAreaGuardia(nuevaArea)
    setSeleccionados([])
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      if (nuevaArea === 'interconsulta') {
        url.searchParams.set('vista', 'interconsulta')
        url.searchParams.delete('area')
      } else if (nuevaArea === 'curas') {
        url.searchParams.set('vista', 'curas')
        url.searchParams.delete('area')
      } else if (nuevaArea === 'hemodialisis') {
        url.searchParams.set('vista', 'hemodialisis')
        url.searchParams.delete('area')
      } else if (nuevaArea === 'biopsias') {
        url.searchParams.set('vista', 'biopsias')
        url.searchParams.delete('area')
      } else {
        url.searchParams.delete('vista')
        if (esMedicinaInterna && areaMIActiva) {
          url.searchParams.set('area', areaMIActiva)
        }
      }
      window.history.replaceState(null, '', url.pathname + url.search)
    }
  }

  const tareasVisiblesDe = (e: Episodio): TareaPendienteResumen[] => {
    return (e.tasks ?? []).filter((t) => !tareasCompletadasIds.includes(t.id))
  }

  const episodiosDelArea = useMemo(() => {
    if (esEmergencia) return episodes
    const delTipo = episodes.filter((e) => (e.serviceType ?? 'propio') === areaGuardia)
    if (esMedicinaInterna && areaGuardia === 'propio') {
      return delTipo.filter((e) => {
        const areaEp = resolverAreaPacienteMI(String(e.id), mapaAreasMI, areasMILista)
        if (areaMIActiva === '__sin_area__') return !areaEp
        if (!areaEp) return false
        return normalizarTextoAreaMI(areaEp) === normalizarTextoAreaMI(areaMIActiva)
      })
    }
    return delTipo
  }, [episodes, areaGuardia, esEmergencia, esMedicinaInterna, mapaAreasMI, areasMILista, areaMIActiva])

  const totalPropios = useMemo(
    () => episodes.filter((e) => (e.serviceType ?? 'propio') === 'propio').length,
    [episodes]
  )
  const totalInterconsultas = useMemo(
    () => episodes.filter((e) => e.serviceType === 'interconsulta').length,
    [episodes]
  )

  const totalConPendientesArea = useMemo(() => {
    return episodiosDelArea.filter((e) => {
      const lista = (e.tasks ?? []).filter((t) => !tareasCompletadasIds.includes(t.id))
      return lista.length > 0
    }).length
  }, [episodiosDelArea, tareasCompletadasIds])

  const ordenados = useMemo(() => {
    return [...episodiosDelArea].sort(compararUbicacion)
  }, [episodiosDelArea])

  const filtrados = useMemo(() => {
    const terminos = normalizar(busqueda).split(/\s+/).filter(Boolean)

    return ordenados.filter((e) => {
      if (!esEmergencia && soloPendientes) {
        const pendientesActivos = (e.tasks ?? []).filter((t) => !tareasCompletadasIds.includes(t.id))
        if (pendientesActivos.length === 0) return false
      }

      if (terminos.length === 0) return true

      const palabras = [
        ...normalizar(e.patient.firstName).split(/\s+/),
        ...normalizar(e.patient.lastName).split(/\s+/),
        normalizar(e.patient.expedienteNumber),
        normalizar(e.patient.cedula),
        normalizar(e.room),
        normalizar(e.bed),
        normalizar(e.primaryDiagnosis),
        normalizar(e.consultingDepartment),
        normalizar(e.consultingResident),
        normalizar(e.emergencyProfile?.amc),
        normalizar(e.emergencyProfile?.specialty),
      ]
      return terminos.every((t) => palabras.some((p) => p.startsWith(t)))
    })
  }, [busqueda, ordenados, soloPendientes, tareasCompletadasIds, esEmergencia])

  const seleccionable = (e: Episodio) =>
    !esEmergencia && e.responsibleId === userId && e.handoffs.length === 0
  const seleccionables = filtrados.filter(seleccionable)
  const todosMarcados =
    seleccionables.length > 0 && seleccionables.every((e) => seleccionados.includes(String(e.id)))
  const hayEntregables = episodiosDelArea.some(seleccionable)

  const toggleSeleccion = (id: string) => {
    setSeleccionados((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const toggleTodos = () => {
    const ids = seleccionables.map((e) => String(e.id))
    setSeleccionados((prev) =>
      todosMarcados ? prev.filter((x) => !ids.includes(x)) : Array.from(new Set([...prev, ...ids]))
    )
  }

  const toggleExpandirPendientes = (episodeId: string) => {
    setPendientesExpandidos((prev) => ({ ...prev, [episodeId]: !prev[episodeId] }))
  }

  const handleCompletarTarea = async (taskId: string, titulo: string) => {
    if (!puedeMarcarTareas || marcandoTareaId) return
    setMarcandoTareaId(taskId)
    try {
      const res = await completarTareaDesdeDashboard(taskId)
      if (!res.ok) {
        setMensaje({
          tipo: 'error',
          texto: res.error ?? 'No se pudo completar el pendiente.',
          detalles: [],
        })
      } else {
        setTareasCompletadasIds((prev) => [...prev, taskId])
        setMensaje({
          tipo: 'ok',
          texto: `Pendiente marcado como realizado: "${titulo}".`,
          detalles: [],
        })
        router.refresh()
      }
    } finally {
      setMarcandoTareaId(null)
    }
  }

  const handleAgregarAreaMI = async () => {
    const limpio = nuevaAreaNombre.replace(/\s+/g, ' ').trim()
    if (limpio.length < 2 || guardandoAreaMI) return
    setGuardandoAreaMI(true)
    try {
      const fd = new FormData()
      fd.set('nombre', limpio)
      const res = await agregarAreaMedicinaInterna(fd)
      if (!res.ok) {
        setMensaje({ tipo: 'error', texto: res.error ?? 'No se pudo agregar el área.', detalles: [] })
      } else {
        const agregada = res.area ?? limpio
        setAreasMILista((prev) =>
          prev.some((a) => normalizarTextoAreaMI(a) === normalizarTextoAreaMI(agregada))
            ? prev
            : [...prev, agregada]
        )
        setNuevaAreaNombre('')
        setMensaje({ tipo: 'ok', texto: `Área "${agregada}" agregada correctamente.`, detalles: [] })
        seleccionarAreaMI(agregada)
        router.refresh()
      }
    } finally {
      setGuardandoAreaMI(false)
    }
  }

  const handleRenombrarAreaMI = async () => {
    if (!areaEditando || guardandoAreaMI) return
    const nuevo = areaEditando.nuevo.replace(/\s+/g, ' ').trim()
    if (nuevo.length < 2) return
    setGuardandoAreaMI(true)
    try {
      const fd = new FormData()
      fd.set('nombreAnterior', areaEditando.anterior)
      fd.set('nuevoNombre', nuevo)
      const res = await renombrarAreaMedicinaInterna(fd)
      if (!res.ok) {
        setMensaje({ tipo: 'error', texto: res.error ?? 'No se pudo modificar el área.', detalles: [] })
      } else {
        const anterior = areaEditando.anterior
        const finalNombre = res.area ?? nuevo
        setAreasMILista((prev) =>
          prev.map((a) =>
            normalizarTextoAreaMI(a) === normalizarTextoAreaMI(anterior) ? finalNombre : a
          )
        )
        setMapaAreasMI((prev) => {
          const next: Record<string, string> = {}
          for (const [epId, areaVal] of Object.entries(prev)) {
            next[epId] =
              normalizarTextoAreaMI(areaVal) === normalizarTextoAreaMI(anterior)
                ? finalNombre
                : areaVal
          }
          return next
        })
        if (normalizarTextoAreaMI(areaMIActiva) === normalizarTextoAreaMI(anterior)) {
          seleccionarAreaMI(finalNombre)
        }
        setAreaEditando(null)
        setMensaje({
          tipo: 'ok',
          texto: `Área "${anterior}" actualizada a "${finalNombre}".`,
          detalles: [],
        })
        router.refresh()
      }
    } finally {
      setGuardandoAreaMI(false)
    }
  }

  const handleEliminarAreaMI = async (nombreArea: string) => {
    if (guardandoAreaMI) return
    setGuardandoAreaMI(true)
    try {
      const fd = new FormData()
      fd.set('nombre', nombreArea)
      const res = await eliminarAreaMedicinaInterna(fd)
      if (!res.ok) {
        setMensaje({ tipo: 'error', texto: res.error ?? 'No se pudo eliminar el área.', detalles: [] })
      } else {
        const restantes = areasMILista.filter(
          (a) => normalizarTextoAreaMI(a) !== normalizarTextoAreaMI(nombreArea)
        )
        setAreasMILista(restantes)
        if (
          normalizarTextoAreaMI(areaMIActiva) === normalizarTextoAreaMI(nombreArea) &&
          restantes[0]
        ) {
          seleccionarAreaMI(restantes[0])
        }
        setMensaje({ tipo: 'ok', texto: `Área "${nombreArea}" eliminada.`, detalles: [] })
        router.refresh()
      }
    } finally {
      setGuardandoAreaMI(false)
    }
  }

  const handleMoverPacienteArea = async (epId: string) => {
    const destino = areaDestinoByEp[epId] || areasMILista[0] || ''
    if (!destino || moviendoAreaEpId) return
    setMoviendoAreaEpId(epId)
    try {
      const fd = new FormData()
      fd.set('episodeId', epId)
      fd.set('nuevaArea', destino)
      const res = await cambiarAreaPacienteMedicinaInterna(fd)
      if (!res.ok) {
        setMensaje({ tipo: 'error', texto: res.error ?? 'No se pudo cambiar el área.', detalles: [] })
      } else {
        const areaFinal = res.area ?? destino
        setMapaAreasMI((prev) => ({ ...prev, [epId]: areaFinal }))
        setCambiarAreaAbiertoId(null)
        setMensaje({
          tipo: 'ok',
          texto: `Paciente movido al área "${areaFinal}".`,
          detalles: [],
        })
        router.refresh()
      }
    } finally {
      setMoviendoAreaEpId(null)
    }
  }

  const abrirEditorDptoBase = (epId: string, actual?: string | null) => {
    if (dptoBaseEditandoId === epId) {
      setDptoBaseEditandoId(null)
      return
    }
    const limpio = (actual ?? '').trim()
    const esComun = DEPARTAMENTOS_BASE_COMUNES.some((d) => d === limpio)
    setDptoBaseSeleccionByEp((prev) => ({
      ...prev,
      [epId]: limpio ? (esComun ? limpio : 'OTRO') : '',
    }))
    setDptoBaseCustomByEp((prev) => ({
      ...prev,
      [epId]: limpio && !esComun ? limpio : '',
    }))
    setDptoBaseEditandoId(epId)
  }

  const handleGuardarDptoBase = async (epId: string) => {
    if (guardandoDptoBaseId) return
    setGuardandoDptoBaseId(epId)
    try {
      const sel = dptoBaseSeleccionByEp[epId] ?? ''
      const custom = dptoBaseCustomByEp[epId] ?? ''
      const fd = new FormData()
      fd.set('episodeId', epId)
      fd.set('consultingDepartment', sel)
      fd.set('customConsultingDepartment', custom)
      const res = await actualizarDptoBaseDashboard(fd)
      if (!res.ok) {
        setMensaje({
          tipo: 'error',
          texto: res.error ?? 'No se pudo actualizar el departamento de base.',
          detalles: [],
        })
      } else {
        setDptoOverrides((prev) => ({ ...prev, [epId]: res.consultingDepartment ?? null }))
        setDptoBaseEditandoId(null)
        setMensaje({
          tipo: 'ok',
          texto: res.consultingDepartment
            ? `Dpto. de base actualizado a "${res.consultingDepartment}".`
            : 'Dpto. de base limpiado.',
          detalles: [],
        })
        router.refresh()
      }
    } finally {
      setGuardandoDptoBaseId(null)
    }
  }

  return (
    <>
      {/* TEAM DE SERVICIO ARRIBA ANTES QUE RESUMEN DEL SERVICIO (MEDICINA INTERNA, CIRUGÍA Y ORTOPEDIA) */}
      {(esMedicinaInterna || esCirugiaBase) && teamData && sugerenciaAutoTeam && (
        <TeamServicioCard
          team={teamData}
          sugerenciaAuto={sugerenciaAutoTeam}
          puedeEditar={puedeEditarServicio}
          ocultarR4={esMedicinaInterna}
          servicioLabel={
            esOrtopedia
              ? 'Ortopedia y Traumatología'
              : esCirugia
                ? 'Cirugía'
                : 'Medicina Interna'
          }
        />
      )}

      {/* PANEL DE ENTREGA DE GUARDIA DE CARDIOLOGÍA */}
      {esCardiologia && cardiologiaGuardia && (
        <CardiologiaGuardiaPanel
          data={cardiologiaGuardia}
          autoStats={cardiologiaAutoStats}
          puedeEditar={puedeEditarServicio}
          propiosActivosCount={totalPropios}
        />
      )}

      {/* PANELES INICIALES DE CIRUGÍA / ORTOPEDIA: RESUMEN + DISPOSITIVOS (RETRAÍBLES) */}
      {esCirugiaBase && resumenCirugiaAuto && conteosDispositivosCirugia && (
        <CirugiaResumenPanel
          resumenAuto={resumenCirugiaAuto}
          resumenGuardado={resumenCirugiaGuardado}
          conteosDispositivos={conteosDispositivosCirugia}
          puedeEditar={puedeEditarServicio}
          interfaceMode={esOrtopedia ? 'ORTOPEDIA' : 'CIRUGIA'}
        />
      )}

      {/* SELECTOR DE GUARDIA */}
      <div
        id="lista-pacientes"
        className="scroll-mt-20 flex flex-wrap items-center justify-between gap-3 mb-6 bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm"
      >
        <div
          className={`grid gap-2 w-full sm:w-auto ${
            esNefrologia ? 'grid-cols-2 sm:grid-cols-4' : esCirugiaBase ? 'grid-cols-3' : 'grid-cols-2'
          }`}
        >
          <button
            type="button"
            onClick={() => cambiarArea('propio')}
            className={`py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
              areaGuardia === 'propio'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            <span>🏥</span>{' '}
            {esEmergencia ? 'Entrega de guardia / Servicio de emergencia' : 'Propios'}
            <span className={`px-2 py-0.2 rounded-full text-xs font-bold ${areaGuardia === 'propio' ? 'bg-blue-800 text-white' : 'bg-slate-200 text-slate-700'}`}>
              {esEmergencia ? (emergenciaAutoStats?.totalVistos ?? episodes.length) : totalPropios}
            </span>
          </button>

          <button
            type="button"
            onClick={() => cambiarArea('interconsulta')}
            className={`py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
              areaGuardia === 'interconsulta'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            <span>📋</span>{' '}
            {esEmergencia ? 'Sala de emergencia polivalente' : 'Interconsultas'}
            <span className={`px-2 py-0.2 rounded-full text-xs font-bold ${areaGuardia === 'interconsulta' ? 'bg-purple-800 text-white' : 'bg-slate-200 text-slate-700'}`}>
              {esEmergencia ? episodes.length : totalInterconsultas}
            </span>
          </button>

          {esCirugiaBase && (
            <button
              type="button"
              onClick={() => cambiarArea('curas')}
              className={`py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
                areaGuardia === 'curas'
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <span>{esOrtopedia ? '🦴' : '🩹'}</span> Curas
              <span className={`px-2 py-0.2 rounded-full text-xs font-bold ${areaGuardia === 'curas' ? 'bg-teal-800 text-white' : 'bg-slate-200 text-slate-700'}`}>
                {curas.length}
              </span>
            </button>
          )}

          {esNefrologia && (
            <button
              type="button"
              onClick={() => cambiarArea('hemodialisis')}
              className={`py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
                areaGuardia === 'hemodialisis'
                  ? 'bg-cyan-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <span>🩸</span> Hemodiálisis
              <span className={`px-2 py-0.2 rounded-full text-xs font-bold ${areaGuardia === 'hemodialisis' ? 'bg-cyan-900 text-white' : 'bg-slate-200 text-slate-700'}`}>
                {activosHemodialisis}
              </span>
            </button>
          )}

          {esNefrologia && (
            <button
              type="button"
              onClick={() => cambiarArea('biopsias')}
              className={`py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
                areaGuardia === 'biopsias'
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Microscope className="w-4 h-4 shrink-0" />
              <span>Biopsias</span>
              <span
                className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums ${
                  areaGuardia === 'biopsias'
                    ? 'bg-teal-900 text-white'
                    : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                }`}
              >
                {biopsiasAgendadasCount}
              </span>
            </button>
          )}
        </div>

        {esEmergencia || !puedeMarcarTareas ? null : areaGuardia !== 'biopsias' ? (
          <Link
            href={
              areaGuardia === 'interconsulta'
                ? '/dashboard/nuevo-paciente?tipo=interconsulta'
                : esMedicinaInterna && areaMIActiva && areaMIActiva !== '__sin_area__'
                  ? `/dashboard/nuevo-paciente?area=${encodeURIComponent(areaMIActiva)}`
                  : '/dashboard/nuevo-paciente'
            }
            className={`w-full sm:w-auto px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-center text-white transition-colors shadow-sm ${
              areaGuardia === 'interconsulta'
                ? 'bg-purple-600 hover:bg-purple-700'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            +{' '}
            {esHematologia
              ? areaGuardia === 'interconsulta'
                ? 'Ingresar Interconsulta a Hematología'
                : 'Ingresar Paciente en Hematología'
              : esCardiologia
                ? areaGuardia === 'interconsulta'
                  ? 'Ingresar Interconsulta a Cardiología'
                  : 'Ingresar Paciente en Cardiología'
                : areaGuardia === 'interconsulta'
                  ? 'Ingresar Interconsulta'
                  : 'Ingresar Paciente de Sala'}
          </Link>
        ) : null}
      </div>

      {/* SELECTOR Y GESTIÓN DE ÁREAS DE MEDICINA INTERNA (SOLO PROPIOS) */}
      {esMedicinaInterna && areaGuardia === 'propio' && (
        <div className="mb-6 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                Áreas de ingreso · Medicina Interna (Propios)
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Selecciona un área para ver exclusivamente a los pacientes ingresados en esa área.
              </p>
            </div>
            {(puedeEditarServicio || puedeMarcarTareas) && (
              <button
                type="button"
                onClick={() => setGestionarAreasAbierto((v) => !v)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
              >
                {gestionarAreasAbierto ? '▲ Cerrar gestión de áreas' : '⚙️ Agregar o modificar áreas'}
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {areasMILista.map((areaItem) => {
              const activa = normalizarTextoAreaMI(areaMIActiva) === normalizarTextoAreaMI(areaItem)
              const count = conteosPorAreaMI.counts[areaItem] ?? 0
              return (
                <button
                  key={areaItem}
                  type="button"
                  onClick={() => seleccionarAreaMI(areaItem)}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-all flex items-center gap-2 cursor-pointer ${
                    activa
                      ? 'bg-sky-600 text-white border-sky-700 shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-900/50 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-slate-700'
                  }`}
                >
                  <span>📍 {areaItem}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums ${
                      activa
                        ? 'bg-sky-800 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              )
            })}

            {conteosPorAreaMI.sinArea > 0 && (
              <button
                type="button"
                onClick={() => seleccionarAreaMI('__sin_area__')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-all flex items-center gap-2 cursor-pointer ${
                  areaMIActiva === '__sin_area__'
                    ? 'bg-amber-600 text-white border-amber-700 shadow-sm'
                    : 'bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-800 hover:bg-amber-100'
                }`}
              >
                <span>⚠️ Sin área asignada</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums ${
                    areaMIActiva === '__sin_area__'
                      ? 'bg-amber-800 text-white'
                      : 'bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-100'
                  }`}
                >
                  {conteosPorAreaMI.sinArea}
                </span>
              </button>
            )}
          </div>

          {gestionarAreasAbierto && (puedeEditarServicio || puedeMarcarTareas) && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-3 bg-slate-50/70 dark:bg-slate-900/40 p-3 rounded-xl">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={nuevaAreaNombre}
                  onChange={(e) => setNuevaAreaNombre(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleAgregarAreaMI()
                    }
                  }}
                  placeholder="Nombre de la nueva área (ej. UCI, Aislamiento, Piso 3)..."
                  className="flex-1 px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs sm:text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="button"
                  disabled={guardandoAreaMI || nuevaAreaNombre.trim().length < 2}
                  onClick={handleAgregarAreaMI}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  + Agregar área
                </button>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Áreas configuradas ({areasMILista.length}) — Modificar o renombrar
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {areasMILista.map((areaItem) => {
                    const count = conteosPorAreaMI.counts[areaItem] ?? 0
                    const estaEditando =
                      areaEditando &&
                      normalizarTextoAreaMI(areaEditando.anterior) === normalizarTextoAreaMI(areaItem)

                    return (
                      <div
                        key={areaItem}
                        className="flex items-center justify-between gap-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
                      >
                        {estaEditando ? (
                          <div className="flex items-center gap-1.5 flex-1">
                            <input
                              type="text"
                              value={areaEditando.nuevo}
                              onChange={(e) =>
                                setAreaEditando({ ...areaEditando, nuevo: e.target.value })
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault()
                                  handleRenombrarAreaMI()
                                }
                              }}
                              className="flex-1 px-2 py-1 border border-sky-400 rounded text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 outline-none"
                            />
                            <button
                              type="button"
                              disabled={guardandoAreaMI || areaEditando.nuevo.trim().length < 2}
                              onClick={handleRenombrarAreaMI}
                              className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Guardar
                            </button>
                            <button
                              type="button"
                              onClick={() => setAreaEditando(null)}
                              className="px-2 py-1 rounded border border-slate-300 text-slate-600 text-[11px] font-semibold cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="min-w-0 flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                {areaItem}
                              </span>
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                ({count} pac.)
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setAreaEditando({ anterior: areaItem, nuevo: areaItem })
                                }
                                className="px-2 py-1 rounded border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer"
                              >
                                ✏️ Modificar
                              </button>
                              {areasMILista.length > 1 && count === 0 && (
                                <button
                                  type="button"
                                  disabled={guardandoAreaMI}
                                  onClick={() => handleEliminarAreaMI(areaItem)}
                                  title="Eliminar área vacía"
                                  className="px-2 py-1 rounded border border-red-200 text-red-600 hover:bg-red-50 text-[11px] font-semibold cursor-pointer"
                                >
                                  🗑️
                                </button>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PASE DE VISITA CARDIOLOGÍA */}
      {esCardiologia && (
        <CardiologiaPasePanel
          episodes={episodes.map((ep) => ({
            id: String(ep.id),
            serviceType: ep.serviceType ?? null,
            room: ep.room,
            bed: ep.bed,
            primaryDiagnosis: ep.primaryDiagnosis ?? null,
            secondaryDiagnoses: ep.secondaryDiagnoses ?? null,
            chiefComplaint: ep.chiefComplaint,
            currentTreatment: ep.currentTreatment ?? null,
            patient: ep.patient,
            latestFevi: ep.latestFevi ?? null,
            latestVital: ep.latestVital ?? null,
          }))}
          paseMap={cardiologiaPaseMap}
          puedeEditar={puedeMarcarTareas}
          ahoraIso={ahoraIso}
        />
      )}

      {/* PASE DE VISITA HEMATOLOGÍA */}
      {esHematologia && (
        <HematologiaResumenPanel
          episodes={episodiosDelArea.map((ep) => ({
            id: String(ep.id),
            room: ep.room,
            bed: ep.bed,
            primaryDiagnosis: ep.primaryDiagnosis ?? null,
            secondaryDiagnoses: ep.secondaryDiagnoses ?? null,
            chiefComplaint: ep.chiefComplaint,
            patient: ep.patient,
            hematologyProfile: ep.hematologyProfile ?? null,
          }))}
          puedeEditar={puedeMarcarTareas}
          ahoraIso={ahoraIso}
        />
      )}

      {/* TABLA GENERAL DE EMERGENCIA (SOLO EN SALA DE EMERGENCIA POLIVALENTE) */}
      {esEmergencia && areaGuardia === 'interconsulta' && (
        <EmergenciaTablaPanel
          episodes={episodiosDelArea.map((ep) => ({
            id: String(ep.id),
            room: ep.room,
            bed: ep.bed,
            admissionDate: ep.admissionDate,
            primaryDiagnosis: ep.primaryDiagnosis ?? null,
            chiefComplaint: ep.chiefComplaint,
            patient: ep.patient,
            emergencyProfile: ep.emergencyProfile ?? null,
          }))}
          puedeEditar={puedeMarcarTareas}
          ahoraIso={ahoraIso}
          resaltadosIds={emergenciaResaltados}
          serviceType="propio"
        />
      )}

      {esEmergencia && areaGuardia === 'propio' ? (
        emergenciaGuardia ? (
          <EmergenciaGuardiaPanel
            data={emergenciaGuardia}
            autoStats={emergenciaAutoStats}
            puedeEditar={puedeEditarServicio}
            ingresosActivosCount={episodes.length}
            defaultOpen
          />
        ) : null
      ) : esCirugiaBase && areaGuardia === 'curas' ? (
        <CurasPanel
          curas={curas}
          puedeRegistrar={puedeMarcarTareas}
          interfaceMode={esOrtopedia ? 'ORTOPEDIA' : 'CIRUGIA'}
        />
      ) : esNefrologia && areaGuardia === 'hemodialisis' ? (
        <HemodialisisPanel
          items={hemodialisisItems}
          puedeRegistrar={puedeMarcarTareas}
          ahoraIso={ahoraIso}
        />
      ) : esNefrologia && areaGuardia === 'biopsias' ? (
        <BiopsiasConsultaPanel
          records={biopsiasRecords}
          pacientes={pacientesCatalogo}
          puedeRegistrar={puedeMarcarTareas}
          suscripcionBloqueada={suscripcionBloqueada}
        />
      ) : (
        <>
      <div className="flex flex-col md:flex-row md:justify-between md:items-center mb-4 gap-3">
        <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
          {esEmergencia
            ? areaGuardia === 'propio'
              ? 'Servicio de Emergencia'
              : 'Sala de Emergencia Polivalente'
            : esHematologia
              ? areaGuardia === 'propio'
                ? 'Sala de Hematología'
                : 'Interconsultas a Hematología'
              : esCardiologia
                ? areaGuardia === 'propio'
                  ? 'Sala de Cardiología'
                  : 'Interconsultas a Cardiología'
                : esOrtopedia
                  ? areaGuardia === 'propio'
                    ? '🦴 Sala de Ortopedia y Traumatología'
                    : '📋 Interconsultas a Ortopedia'
                  : esCirugia
                    ? areaGuardia === 'propio'
                      ? '🔪 Sala de Cirugía'
                      : '📋 Interconsultas a Cirugía'
                    : esMedicinaInterna
                      ? areaGuardia === 'propio'
                        ? `🩺 Medicina Interna · ${
                            areaMIActiva === '__sin_area__'
                              ? 'Sin área asignada'
                              : areaMIActiva
                          }`
                        : '📋 Interconsultas a Medicina Interna'
                      : areaGuardia === 'propio'
                        ? '🏥 Sala de Hospitalización'
                        : '📋 Pacientes de Interconsulta'}
        </h2>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {!esEmergencia && (
            <button
              type="button"
              onClick={() => setSoloPendientes((prev) => !prev)}
              className={`px-3 py-2 rounded-lg font-bold text-xs sm:text-sm border transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                soloPendientes
                  ? 'bg-amber-600 text-white border-amber-700 shadow-sm'
                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800 hover:bg-amber-100'
              }`}
            >
              <span>☑</span>
              <span>{soloPendientes ? 'Viendo solo pendientes' : 'Solo pendientes'}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums ${
                  soloPendientes
                    ? 'bg-amber-800 text-white'
                    : 'bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-100'
                }`}
              >
                {totalConPendientesArea}
              </span>
            </button>
          )}

          <div className="relative flex-1 min-w-44 md:w-64">
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="🔍 Buscar nombre, cama, depto..."
              className="w-full px-3 py-2 pr-10 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs px-2 cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>
          <Link
            href="/dashboard/archivo"
            className="bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 px-3 py-2 rounded-lg font-medium text-xs sm:text-sm whitespace-nowrap"
          >
            📂 Archivo
          </Link>
        </div>
      </div>

      {mensaje && (
        <div className={`mb-4 px-4 py-3 rounded-lg border text-sm ${mensaje.tipo === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
          <div className="flex justify-between gap-3">
            <p className="font-medium">{mensaje.texto}</p>
            <button type="button" onClick={() => setMensaje(null)} className="text-xs opacity-60 hover:opacity-100 cursor-pointer">✕</button>
          </div>
        </div>
      )}

      {hayEntregables && (
        <div className="flex items-center gap-3 mb-6 bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <input
            id="seleccionar-todos"
            type="checkbox"
            checked={todosMarcados}
            onChange={toggleTodos}
            className="w-5 h-5 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <label htmlFor="seleccionar-todos" className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer flex-1">
            Seleccionar mis pacientes ({seleccionados.length})
          </label>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtrados.map((episode) => {
          const epId = String(episode.id)
          const entregable = seleccionable(episode)
          const entregaPendiente = episode.handoffs[0]
          const meLoEntregaron = !!entregaPendiente && entregaPendiente.recibidoPor.toLowerCase() === miEmail.toLowerCase()
          const esInterconsulta = episode.serviceType === 'interconsulta'
          const pendientes = tareasVisiblesDe(episode)
          const pendientesExpandido = soloPendientes || !!pendientesExpandidos[epId]

          const ahoraMs = ahoraIso ? new Date(ahoraIso).getTime() : null
          const diffInterconsulta =
            ahoraMs !== null ? ahoraMs - new Date(episode.admissionDate).getTime() : 0
          const diaInterconsulta = Math.max(1, Math.floor(diffInterconsulta / (1000 * 60 * 60 * 24)) + 1)

          let diaHospital: number | null = null
          if (episode.hospitalAdmissionDate && ahoraMs !== null) {
            const diffHosp = ahoraMs - new Date(episode.hospitalAdmissionDate).getTime()
            diaHospital = Math.max(1, Math.floor(diffHosp / (1000 * 60 * 60 * 24)) + 1)
          }

          const hrefExpediente =
            esInterconsulta || esEmergencia
              ? `/dashboard/paciente/${episode.id}?vista=interconsulta`
              : `/dashboard/paciente/${episode.id}`

          const areaPacienteMI =
            esMedicinaInterna && !esInterconsulta
              ? resolverAreaPacienteMI(epId, mapaAreasMI, areasMILista)
              : null
          const dptoBaseActual =
            epId in dptoOverrides
              ? dptoOverrides[epId]
              : episode.consultingDepartment ?? null

          return (
            <div
              key={episode.id}
              className={`p-4 md:p-5 rounded-xl shadow-sm border hover:shadow-md transition-all relative ${
                esEmergencia && emergenciaResaltados.includes(epId)
                  ? 'bg-amber-50/75 dark:bg-amber-950/25 border-amber-400 dark:border-amber-600'
                  : esInterconsulta
                    ? 'bg-white dark:bg-slate-800 border-purple-200 dark:border-purple-800'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
              }`}
            >
              {entregable && (
                <div className="absolute top-4 left-4">
                  <input
                    type="checkbox"
                    checked={seleccionados.includes(epId)}
                    onChange={() => toggleSeleccion(epId)}
                    className="w-5 h-5 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                </div>
              )}

              <div className={entregable ? 'pl-8' : ''}>
                <div className="flex justify-between items-start gap-2 mb-2">
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100">
                      {episode.patient.firstName} {episode.patient.lastName}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      {episode.patient.age} años • {episode.patient.sex} • Exp: {episode.patient.expedienteNumber}
                    </p>
                  </div>

                  <div className="shrink-0 text-right flex flex-col items-end gap-1">
                    {esInterconsulta ? (
                      <span className="bg-purple-100 text-purple-900 border border-purple-200 px-2 py-0.5 rounded-lg text-[11px] font-bold">
                        {esEmergencia ? 'Sala Polivalente' : 'Interconsulta'}
                      </span>
                    ) : null}
                    <span className="bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2.5 py-0.5 rounded-md text-xs font-bold tabular-nums">
                      {esEmergencia
                        ? `Área ${episode.room} - Cama ${episode.bed}`
                        : `Hab. ${episode.room} - Cama ${episode.bed}`}
                    </span>

                    {/* OPCIÓN DPTO DE BASE DEBAJO DE HABITACIÓN Y CAMA EN VISTA PREVIA */}
                    {puedeMarcarTareas ? (
                      <button
                        type="button"
                        onClick={() => abrirEditorDptoBase(epId, dptoBaseActual)}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                          dptoBaseActual
                            ? 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:bg-slate-200'
                            : 'bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 border-dashed border-slate-300 dark:border-slate-600 hover:bg-slate-100'
                        }`}
                        title="Cambiar departamento de base"
                      >
                        Dpto de base: {dptoBaseActual || 'Sin asignar'} ✏️
                      </button>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600">
                        Dpto de base: {dptoBaseActual || 'Sin asignar'}
                      </span>
                    )}
                  </div>
                </div>

                {dptoBaseEditandoId === epId && puedeMarcarTareas && (
                  <div className="mb-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-300 dark:border-slate-600 space-y-2">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      Seleccionar Dpto de base
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        value={dptoBaseSeleccionByEp[epId] ?? ''}
                        onChange={(e) =>
                          setDptoBaseSeleccionByEp((prev) => ({ ...prev, [epId]: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      >
                        <option value="">Sin asignar</option>
                        {DEPARTAMENTOS_BASE_COMUNES.map((dpto) => (
                          <option key={dpto} value={dpto}>
                            {dpto}
                          </option>
                        ))}
                        <option value="OTRO">Otro departamento...</option>
                      </select>
                      {dptoBaseSeleccionByEp[epId] === 'OTRO' && (
                        <input
                          type="text"
                          value={dptoBaseCustomByEp[epId] ?? ''}
                          onChange={(e) =>
                            setDptoBaseCustomByEp((prev) => ({ ...prev, [epId]: e.target.value }))
                          }
                          placeholder="Escriba el departamento..."
                          className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                        />
                      )}
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setDptoBaseEditandoId(null)}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={guardandoDptoBaseId === epId}
                        onClick={() => handleGuardarDptoBase(epId)}
                        className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                      >
                        {guardandoDptoBaseId === epId ? 'Guardando...' : 'Guardar Dpto'}
                      </button>
                    </div>
                  </div>
                )}

                {/* DATOS DE INGRESO Y DÍAS DE INTERCONSULTA */}
                {!soloPendientes && (
                  <div className="bg-slate-50 dark:bg-slate-900/50 p-2.5 rounded-lg border border-slate-200/70 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 mb-2 space-y-1">
                    {esInterconsulta ? (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span>
                            📅 <strong>{esEmergencia ? 'Sala Polivalente:' : 'Interconsulta:'}</strong>{' '}
                            {fmtFechaCorta(episode.admissionDate)}
                          </span>
                          <span className="font-bold text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-900/40 px-2 py-0.5 rounded-full tabular-nums">
                            Día {diaInterconsulta} {esEmergencia ? 'en Sala Polivalente' : 'de interconsulta'}
                          </span>
                        </div>
                        {episode.hospitalAdmissionDate && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            🏥 <strong>Ingreso al Hospital:</strong> {fmtFechaCorta(episode.hospitalAdmissionDate)} (Día {diaHospital} de estancia hospitalaria)
                          </p>
                        )}
                      </>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span>
                          📅 <strong>{esEmergencia ? 'Ingreso a Emergencia:' : 'Ingreso a Sala:'}</strong>{' '}
                          {fmtFechaCorta(episode.admissionDate)}
                        </span>
                        <span className="font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 rounded-full tabular-nums">
                          Día {diaInterconsulta} {esEmergencia ? 'en Emergencia' : 'de internamiento'}
                        </span>
                      </div>
                    )}

                    {episode.initialWeight && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 font-semibold">
                        ⚖️ Peso inicial: {episode.initialWeight} {episode.initialWeightUnit ?? 'kg'}
                      </p>
                    )}
                  </div>
                )}

                <div className="mb-3 space-y-1 text-xs sm:text-sm">
                  {!soloPendientes && (
                    esInterconsulta ? (
                      <>
                        <p className="font-semibold text-purple-800 dark:text-purple-300">
                          {esEmergencia ? 'Diagnóstico:' : 'Motivo:'}{' '}
                          <span
                            className={
                              esEmergencia
                                ? 'font-bold text-[#1D4ED8] dark:text-[#60A5FA] whitespace-pre-wrap'
                                : 'font-normal text-slate-700 dark:text-slate-200'
                            }
                          >
                            {esEmergencia
                              ? renderTextoClinico(episode.primaryDiagnosis || episode.chiefComplaint)
                              : episode.chiefComplaint}
                          </span>
                        </p>
                        {!esEmergencia && (
                          <p className="font-semibold text-slate-600 dark:text-slate-300">
                            Residente a cargo:{' '}
                            <span className="font-bold text-slate-800 dark:text-slate-100">
                              {episode.attendingDoctor || episode.consultingResident || 'No especificado'}
                            </span>
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <p className="font-semibold text-slate-600 dark:text-slate-300">
                          Diagnóstico:{' '}
                          <span
                            className={
                              esEmergencia
                                ? 'font-bold text-[#1D4ED8] dark:text-[#60A5FA] whitespace-pre-wrap'
                                : 'font-bold text-slate-800 dark:text-slate-100'
                            }
                          >
                            {esEmergencia
                              ? renderTextoClinico(episode.primaryDiagnosis || episode.chiefComplaint)
                              : episode.primaryDiagnosis || episode.chiefComplaint}
                          </span>
                        </p>
                        {!esEmergencia && (
                          <p className="font-semibold text-slate-600 dark:text-slate-300">
                            A cargo:{' '}
                            <span className="font-normal">
                              {episode.responsible?.fullName ?? 'Sin asignar'}
                            </span>
                          </p>
                        )}
                      </>
                    )
                  )}

                  {!soloPendientes && esEmergencia && episode.emergencyProfile && (
                    <p className="font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                      Triaje:{' '}
                      <span
                        className={
                          episode.emergencyProfile.triageLevel === 'Trauma Shock'
                            ? 'font-bold text-red-600 dark:text-red-400'
                            : 'font-bold text-slate-800 dark:text-slate-100'
                        }
                      >
                        {episode.emergencyProfile.triageLevel}
                      </span>
                      {' · '}
                      Especialidad:{' '}
                      <span className="font-bold text-slate-800 dark:text-slate-100">
                        {episode.emergencyProfile.specialty || 'Emergenciología'}
                      </span>
                      {episode.emergencyProfile.amc ? (
                        <>
                          {' · '}
                          AMC:{' '}
                          <span className="font-bold text-slate-800 dark:text-slate-100">
                            {episode.emergencyProfile.amc}
                          </span>
                        </>
                      ) : null}
                    </p>
                  )}

                  {!soloPendientes && esHematologia && episode.hematologyProfile && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                      <strong>Signos vitales:</strong> {episode.hematologyProfile.vitalSignsFrequency}
                      {episode.hematologyProfile.pendingBloodProducts
                        ? ` · ${episode.hematologyProfile.pendingBloodProducts}`
                        : ''}
                    </p>
                  )}

                  {!soloPendientes && esCardiologia && (
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-xs tabular-nums">
                      <span className="bg-amber-100/90 text-amber-950 border border-amber-200 px-2 py-0.5 rounded font-bold">
                        FEVI: {episode.latestFevi ? `${episode.latestFevi.value}%` : 'Pendiente'}
                      </span>
                      {cardiologiaPaseMap[epId]?.consentimiento && (
                        <span className="bg-slate-100 text-slate-800 border border-slate-200 px-2 py-0.5 rounded font-semibold">
                          {cardiologiaPaseMap[epId].consentimiento}
                        </span>
                      )}
                      {cardiologiaPaseMap[epId]?.pendientesDestacados && (
                        <span className="bg-rose-50 text-rose-900 border border-rose-200 px-2 py-0.5 rounded font-semibold">
                          {cardiologiaPaseMap[epId].pendientesDestacados}
                        </span>
                      )}
                    </div>
                  )}

                  {!soloPendientes &&
                    esMedicinaInterna &&
                    episode.internalMedicineProfile &&
                    episode.internalMedicineProfile.oxygenSupport !== 'Aire ambiente' && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-sky-50 text-sky-800 border-sky-200">
                          🫁 {episode.internalMedicineProfile.oxygenSupport}
                        </span>
                      </div>
                    )}

                  {!soloPendientes && esCirugiaBase && episode.surgicalProfile && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {(() => {
                        const listaEstados = esOrtopedia ? ESTADOS_ORTOPEDIA : ESTADOS_CIRUGIA
                        const st =
                          listaEstados.find((s) => s.value === episode.surgicalProfile?.surgeryStatus) ??
                          listaEstados[0]
                        return (
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${st.badge}`}>
                            {st.label}
                          </span>
                        )
                      })()}
                      {esOrtopedia &&
                        (episode.surgicalProfile.compartmentAlert ||
                          episode.surgicalProfile.neurovascularStatus === 'alerta_alterado') && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-red-100 text-red-900 border-red-300">
                            ⚠ Alerta Neurovascular / Compartimental
                          </span>
                        )}
                      {esOrtopedia && episode.surgicalProfile.affectedLimb && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-teal-50 text-teal-900 border-teal-200">
                          {episode.surgicalProfile.affectedLimb}
                        </span>
                      )}
                      {episode.surgicalProfile.procedureName && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-blue-50 text-blue-900 border-blue-200">
                          {episode.surgicalProfile.procedureName}
                        </span>
                      )}
                      {esOrtopedia && episode.surgicalProfile.weightBearingPlan && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded border bg-amber-50 text-amber-900 border-amber-200">
                          {episode.surgicalProfile.weightBearingPlan}
                        </span>
                      )}
                      {episode.surgicalProfile.surgicalSpecialty && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded border bg-slate-100 text-slate-700 border-slate-200">
                          {episode.surgicalProfile.surgicalSpecialty}
                        </span>
                      )}
                    </div>
                  )}

                  {/* PENDIENTES CLICABLES SIN ABRIR EL EXPEDIENTE */}
                  {!esEmergencia && pendientes.length > 0 && (
                    <div className="mt-2">
                      {!soloPendientes && (
                        <button
                          type="button"
                          onClick={() => toggleExpandirPendientes(epId)}
                          className="inline-flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-xs font-bold px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                        >
                          <span>☑ {pendientes.length} pendiente{pendientes.length === 1 ? '' : 's'}</span>
                          <span className="text-[10px] opacity-80">
                            {pendientesExpandido ? '▲ Ocultar' : '▼ Ver / marcar'}
                          </span>
                        </button>
                      )}

                      {pendientesExpandido && (
                        <div className="mt-2 space-y-1.5 bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-xl p-2.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                            Pendientes por realizar ({pendientes.length})
                          </p>
                          <div className="space-y-1.5">
                            {pendientes.map((t) => {
                              const cat = ETIQUETA_CATEGORIA[t.category] ?? ETIQUETA_CATEGORIA.otro
                              const procesando = marcandoTareaId === t.id
                              return (
                                <div
                                  key={t.id}
                                  className="flex items-start justify-between gap-2 bg-white dark:bg-slate-800 border border-amber-200/80 dark:border-slate-700 rounded-lg px-2.5 py-2"
                                >
                                  <div className="min-w-0 flex-1 space-y-0.5">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${cat.color}`}>
                                        {cat.label}
                                      </span>
                                      {t.dueAt && (
                                        <span className="text-[10px] font-bold text-indigo-700 dark:text-indigo-400">
                                          📅 {fmtFechaHora(t.dueAt)}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 wrap-break-word">
                                      {t.title}
                                    </p>
                                  </div>

                                  {puedeMarcarTareas && (
                                    <button
                                      type="button"
                                      disabled={procesando}
                                      onClick={() => handleCompletarTarea(t.id, t.title)}
                                      title="Marcar pendiente como realizado"
                                      className="shrink-0 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                                    >
                                      {procesando ? '...' : '✓ Listo'}
                                    </button>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {!esEmergencia && entregaPendiente && (
                    meLoEntregaron ? (
                      <Link href={`/dashboard/paciente/${episode.id}/turno`} className="mt-2 block bg-indigo-600 text-white text-xs font-bold px-3 py-2 rounded-lg text-center">
                        📥 Te entregaron este paciente · Revisar y aceptar
                      </Link>
                    ) : (
                      <p className="mt-2 text-xs font-semibold text-indigo-700">⏳ Entrega pendiente de aceptación</p>
                    )
                  )}
                </div>

                {!soloPendientes && <BannerAlergias alergias={episode.allergies} />}

                {esMedicinaInterna && !esInterconsulta && (
                  <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-700 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-800">
                        📍 {areaPacienteMI ?? 'Sin área asignada'}
                      </span>
                      {puedeMarcarTareas && (
                        <button
                          type="button"
                          onClick={() => {
                            if (cambiarAreaAbiertoId === epId) {
                              setCambiarAreaAbiertoId(null)
                            } else {
                              const alternativa =
                                areasMILista.find(
                                  (a) =>
                                    normalizarTextoAreaMI(a) !==
                                    normalizarTextoAreaMI(areaPacienteMI)
                                ) ??
                                areasMILista[0] ??
                                ''
                              setAreaDestinoByEp((prev) => ({
                                ...prev,
                                [epId]: prev[epId] || alternativa,
                              }))
                              setCambiarAreaAbiertoId(epId)
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/50 dark:hover:bg-sky-900/50 text-sky-800 dark:text-sky-200 border border-sky-300 dark:border-sky-700 text-xs font-bold transition-colors cursor-pointer"
                        >
                          ⇄ Cambiar área
                        </button>
                      )}
                    </div>

                    {cambiarAreaAbiertoId === epId && puedeMarcarTareas && (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-sky-50/70 dark:bg-sky-950/30 p-2.5 rounded-xl border border-sky-200 dark:border-sky-800">
                        <select
                          value={areaDestinoByEp[epId] ?? areasMILista[0] ?? ''}
                          onChange={(e) =>
                            setAreaDestinoByEp((prev) => ({ ...prev, [epId]: e.target.value }))
                          }
                          className="flex-1 px-2.5 py-1.5 border border-sky-300 dark:border-sky-700 rounded-lg text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold"
                        >
                          {areasMILista.map((areaOpt) => (
                            <option key={areaOpt} value={areaOpt}>
                              {areaOpt}
                            </option>
                          ))}
                        </select>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={moviendoAreaEpId === epId}
                            onClick={() => handleMoverPacienteArea(epId)}
                            className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                          >
                            {moviendoAreaEpId === epId ? 'Moviendo...' : 'Mover'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setCambiarAreaAbiertoId(null)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-600 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="text-right mt-2">
                  <Link
                    href={hrefExpediente}
                    className={`inline-block py-1 text-xs sm:text-sm font-bold ${
                      esInterconsulta ? 'text-purple-600 hover:text-purple-800' : 'text-blue-600 hover:text-blue-800'
                    }`}
                  >
                    Ver Expediente {esInterconsulta && !esEmergencia ? 'de Interconsulta' : ''} →
                  </Link>
                </div>
              </div>
            </div>
          )
        })}

        {filtrados.length === 0 && (
          <div className="col-span-full text-center py-12 text-slate-400 bg-white dark:bg-slate-800 rounded-xl border">
            {soloPendientes
              ? `No hay pacientes con pendientes activos en ${
                  areaGuardia === 'interconsulta'
                    ? esEmergencia
                      ? 'Sala de emergencia polivalente'
                      : 'Interconsultas'
                    : esEmergencia
                      ? 'Servicio de emergencia'
                      : esMedicinaInterna && areaMIActiva && areaMIActiva !== '__sin_area__'
                        ? areaMIActiva
                        : 'Sala'
                }.`
              : `No hay ${
                  areaGuardia === 'interconsulta'
                    ? esEmergencia
                      ? 'pacientes en sala de emergencia polivalente'
                      : 'interconsultas registradas'
                    : esEmergencia
                      ? 'pacientes en servicio de emergencia'
                      : esMedicinaInterna && areaMIActiva && areaMIActiva !== '__sin_area__'
                        ? `pacientes registrados en ${areaMIActiva}`
                        : 'pacientes de sala'
                } en este momento.`}
          </div>
        )}
      </div>

      {seleccionados.length > 0 && <div className="h-40 md:h-28" aria-hidden />}

      {seleccionados.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-20 bg-white dark:bg-slate-800 border-t shadow-lg px-4 pt-3 pb-4">
          <form
            action={async (formData) => {
              formData.set('episodeIds', JSON.stringify(seleccionados))
              setEnviando(true)
              try {
                const r = await entregarLote(formData)
                if (r.error) {
                  setMensaje({ tipo: 'error', texto: r.error, detalles: [] })
                } else {
                  setMensaje({
                    tipo: r.entregados > 0 ? 'ok' : 'error',
                    texto: `${r.entregados} paciente(s) entregado(s).`,
                    detalles: r.omitidos,
                  })
                  setSeleccionados([])
                  setMedicoRecibe('')
                }
              } finally {
                setEnviando(false)
              }
            }}
            className="max-w-5xl mx-auto flex flex-col md:flex-row md:items-center gap-2 md:gap-3"
          >
            <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 md:mr-auto">
              {seleccionados.length} paciente(s) de guardia seleccionado(s)
            </p>
            <select
              name="recibidoPor"
              value={medicoRecibe}
              onChange={(e) => setMedicoRecibe(e.target.value)}
              required
              className="w-full md:w-64 px-3 py-2 border rounded-lg text-xs bg-white text-slate-900"
            >
              <option value="">Médico que recibe guardia…</option>
              {doctores.map((d) => (
                <option key={d.id} value={d.email}>{d.fullName}</option>
              ))}
            </select>
            <button
              type="submit"
              disabled={enviando}
              className="w-full md:w-auto bg-indigo-600 text-white px-4 py-2 rounded-lg font-bold text-xs hover:bg-indigo-700 transition-colors"
            >
              {enviando ? 'Entregando…' : `Entregar (${seleccionados.length})`}
            </button>
          </form>
        </div>
      )}
        </>
      )}
    </>
  )
}