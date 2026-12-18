'use client'

import { useActionState, useMemo, useState } from 'react'
import { crearPaciente, type CrearPacienteState } from '@/app/dashboard/nuevo-paciente/actions'
import Link from 'next/link'
import { ESPECIALIDADES_EMERGENCIA, NIVELES_TRIAJE_EMERGENCIA } from '@/lib/emergencia-constants'
import { FRECUENCIAS_SIGNOS_HEMA } from '@/lib/hematologia-constants'
import { DEPARTAMENTOS_BASE_COMUNES } from '@/lib/medicina-interna-constants'
import { normalizar } from '@/lib/normalizar'

export type PacientePrevioReingreso = {
  id: string
  expedienteNumber: string
  firstName: string
  lastName: string
  age: number | null
  sex: string
  cedula: string | null
  ultimoIngresoId: string | null
  ultimoIngresoFecha: string | null
  ultimoEgresoFecha: string | null
  ultimoDiagnostico: string | null
  alergiasConocidas: string[]
}

const ESPECIALIDADES = [
  'Unidad de Cuidados Intensivos (UCI)',
  'Cirugía General',
  'Medicina Interna',
  'Emergencia / Triaje',
  'Ginecología y Obstetricia',
  'Ortopedia y Traumatología',
  'Cardiología',
  'Neurología',
  'Neurocirugía',
  'Gastroenterología',
  'Neumología',
  'Infectología',
  'Oncología',
  'Urología',
  'Pediatría',
  'OTRO',
]

function formatFechaHoraLocalRD(iso?: string): string {
  if (!iso) return ''
  const d = new Date(iso)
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
}

export function NuevoPacienteForm({
  interfaceMode,
  residencyName,
  tipoInicial = 'propio',
  ahoraIso = '',
  pacientesPrevios = [],
  areasMedicinaInterna = [],
  areaInicial = '',
  esAutoExpediente = false,
  siguienteExpediente = '',
}: {
  interfaceMode: string
  residencyName: string
  tipoInicial?: 'propio' | 'interconsulta'
  ahoraIso?: string
  pacientesPrevios?: PacientePrevioReingreso[]
  areasMedicinaInterna?: string[]
  areaInicial?: string
  esAutoExpediente?: boolean
  siguienteExpediente?: string
}) {
  const esEmergencia = interfaceMode === 'EMERGENCIA'
  const esHematologia = interfaceMode === 'HEMATOLOGIA'
  const esCardiologia = interfaceMode === 'CARDIOLOGIA'
  const esMedicinaInterna = interfaceMode === 'MEDICINA_INTERNA'

  const [state, formAction, isPending] = useActionState<CrearPacienteState, FormData>(
    crearPaciente,
    null
  )

  const [tipoGuardia, setTipoGuardia] = useState<'propio' | 'interconsulta'>(tipoInicial)
  const [deptoSeleccionado, setDeptoSeleccionado] = useState('')
  const [deptoBasePropio, setDeptoBasePropio] = useState('')
  const [areaSeleccionadaMI, setAreaSeleccionadaMI] = useState(
    areaInicial || areasMedicinaInterna[0] || ''
  )
  const [unidadPeso, setUnidadPeso] = useState<'kg' | 'lb'>('kg')

  // Campos de identificación (controlados para permitir autocompletar al reingresar)
  const [selectedPatientId, setSelectedPatientId] = useState('')
  const [expedienteNumber, setExpedienteNumber] = useState(
    esAutoExpediente ? siguienteExpediente : ''
  )
  const [age, setAge] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [sex, setSex] = useState('Masculino')
  const [cedula, setCedula] = useState('')
  const [alergiasEstado, setAlergiasEstado] = useState('sin_alergias')

  // Buscador de pacientes dados de alta para reingreso
  const [busquedaReingreso, setBusquedaReingreso] = useState('')
  const [mostrarReingreso, setMostrarReingreso] = useState(false)

  const hoyLocal = formatFechaHoraLocalRD(ahoraIso)

  const pacienteDetectado = useMemo(() => {
    if (selectedPatientId) {
      return pacientesPrevios.find((p) => p.id === selectedPatientId) ?? null
    }
    const expTrim = expedienteNumber.trim().toLowerCase()
    if (!expTrim) return null
    return (
      pacientesPrevios.find((p) => p.expedienteNumber.trim().toLowerCase() === expTrim) ??
      null
    )
  }, [selectedPatientId, expedienteNumber, pacientesPrevios])

  const sugerenciasReingreso = useMemo(() => {
    const q = normalizar(busquedaReingreso).trim()
    if (!q) return pacientesPrevios.slice(0, 8)
    const tokens = q.split(/\s+/).filter(Boolean)
    return pacientesPrevios
      .filter((p) => {
        const texto = normalizar(
          `${p.firstName} ${p.lastName} ${p.expedienteNumber} ${p.cedula ?? ''}`
        )
        return tokens.every((t) => texto.includes(t))
      })
      .slice(0, 12)
  }, [busquedaReingreso, pacientesPrevios])

  const seleccionarPacienteParaReingreso = (p: PacientePrevioReingreso) => {
    setSelectedPatientId(p.id)
    setExpedienteNumber(esAutoExpediente ? siguienteExpediente : p.expedienteNumber)
    setFirstName(p.firstName)
    setLastName(p.lastName)
    setAge(p.age !== null && p.age !== undefined ? String(p.age) : '')
    setSex(p.sex === 'Femenino' ? 'Femenino' : 'Masculino')
    setCedula(p.cedula ?? '')
    setAlergiasEstado(p.alergiasConocidas.length > 0 ? 'mantener_previas' : 'sin_alergias')
    setMostrarReingreso(false)
    setBusquedaReingreso('')
  }

  const limpiarReingreso = () => {
    setSelectedPatientId('')
    setExpedienteNumber(esAutoExpediente ? siguienteExpediente : '')
    setFirstName('')
    setLastName('')
    setAge('')
    setSex('Masculino')
    setCedula('')
    setAlergiasEstado('sin_alergias')
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-3xl mx-auto">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              {esEmergencia
                ? `Ingreso a Emergencia · ${residencyName}`
                : esHematologia
                  ? `Ingreso a Hematología · ${residencyName}`
                  : esCardiologia
                    ? `Ingreso a Cardiología · ${residencyName}`
                    : 'Ingreso a NEXO'}
            </h1>
            <p className="text-sm text-slate-500">
              {esEmergencia
                ? 'Registra un paciente atendido en Emergencia o una interconsulta solicitada.'
                : esHematologia
                  ? 'Registra un paciente en Sala de Hematología o una interconsulta hematológica.'
                  : esCardiologia
                    ? 'Registra un paciente en Cardiología (UCI, Planta, Observación) o una interconsulta cardiológica.'
                    : 'Seleccione el tipo de paciente para abrir el registro en la guardia.'}
            </p>
          </div>
          <Link
            href={
              esEmergencia
                ? '/dashboard?vista=interconsulta'
                : esMedicinaInterna && tipoGuardia === 'propio' && areaSeleccionadaMI
                  ? `/dashboard?area=${encodeURIComponent(areaSeleccionadaMI)}`
                  : '/dashboard'
            }
            className="text-sm text-blue-600 hover:underline font-medium shrink-0"
          >
            ← Volver a la lista
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-6 bg-white p-2 rounded-xl border border-slate-200 shadow-sm">
          <button
            type="button"
            onClick={() => setTipoGuardia('propio')}
            className={`py-3 px-4 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
              tipoGuardia === 'propio'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {esEmergencia
              ? 'Entrega de guardia / Servicio de emergencia'
              : esHematologia
                ? 'Paciente en Hematología'
                : esCardiologia
                  ? 'Paciente en Cardiología'
                  : 'Paciente Propio (Sala)'}
          </button>
          <button
            type="button"
            onClick={() => setTipoGuardia('interconsulta')}
            className={`py-3 px-4 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
              tipoGuardia === 'interconsulta'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {esEmergencia ? 'Sala de emergencia polivalente' : 'Interconsulta'}
          </button>
        </div>

        {/* PANEL RÁPIDO PARA REINGRESAR PACIENTE DADO DE ALTA */}
        {pacientesPrevios.length > 0 && (
          <div className="mb-5 bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-slate-800">
                  ¿El paciente ya estuvo ingresado y fue dado de alta?
                </p>
                <p className="text-xs text-slate-500">
                  Puedes buscarlo aquí para reingresarlo o escribir su mismo número de expediente abajo.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {pacienteDetectado && (
                  <button
                    type="button"
                    onClick={limpiarReingreso}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    Limpiar / Nuevo paciente
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMostrarReingreso((v) => !v)}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer"
                >
                  {mostrarReingreso ? 'Ocultar buscador' : `Buscar paciente previo (${pacientesPrevios.length})`}
                </button>
              </div>
            </div>

            {mostrarReingreso && (
              <div className="mt-3 pt-3 border-t border-slate-200 space-y-2.5">
                <input
                  type="text"
                  value={busquedaReingreso}
                  onChange={(e) => setBusquedaReingreso(e.target.value)}
                  placeholder="Buscar por nombre, apellido, número de expediente o cédula..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500"
                />
                {sugerenciasReingreso.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    No se encontraron pacientes dados de alta con ese criterio.
                  </p>
                ) : (
                  <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
                    {sugerenciasReingreso.map((p) => (
                      <div
                        key={p.id}
                        className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {p.firstName} {p.lastName}
                          </p>
                          <p className="text-xs text-slate-500">
                            Exp: <strong>{p.expedienteNumber}</strong>
                            {p.age !== null ? ` · ${p.age} años` : ''}
                            {` · ${p.sex}`}
                            {p.ultimoEgresoFecha ? ` · Último egreso: ${p.ultimoEgresoFecha}` : ''}
                          </p>
                          {p.ultimoDiagnostico && (
                            <p className="text-[11px] text-slate-500 truncate max-w-md">
                              Dx previo: {p.ultimoDiagnostico}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => seleccionarPacienteParaReingreso(p)}
                          className="shrink-0 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Seleccionar para reingreso
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <form action={formAction} className="bg-white p-6 md:p-8 rounded-xl shadow-sm border border-slate-200 space-y-6">
          <input type="hidden" name="serviceType" value={tipoGuardia} />
          <input type="hidden" name="selectedPatientId" value={selectedPatientId} />

          {state?.ok === false && state.error && (
            <div className="bg-red-50 border border-red-300 text-red-900 px-4 py-3 rounded-xl text-sm space-y-2">
              <p className="font-bold">⚠️ {state.error}</p>
              {state.activeEpisodeId && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Link
                    href={`/dashboard/paciente/${state.activeEpisodeId}`}
                    className="inline-flex items-center px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-bold"
                  >
                    Abrir expediente activo de {state.patientName || 'este paciente'} →
                  </Link>
                </div>
              )}
            </div>
          )}

          {pacienteDetectado && (
            <div className="bg-blue-50 border border-blue-200 text-blue-950 px-4 py-3 rounded-xl text-xs space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-sm">
                  Reingreso detectado: {pacienteDetectado.firstName} {pacienteDetectado.lastName} (Exp: {pacienteDetectado.expedienteNumber})
                </p>
                {pacienteDetectado.ultimoIngresoId && (
                  <Link
                    href={`/dashboard/paciente/${pacienteDetectado.ultimoIngresoId}`}
                    className="font-bold text-blue-700 hover:underline"
                  >
                    Ver ingreso anterior en solo lectura →
                  </Link>
                )}
              </div>
              <p>
                Se abrirá un nuevo ingreso para este paciente manteniendo sus antecedentes e historial previo accesible en modo solo lectura.
                {pacienteDetectado.alergiasConocidas.length > 0 && (
                  <> Alergias previas registradas: <strong>{pacienteDetectado.alergiasConocidas.join(', ')}</strong>.</>
                )}
              </p>
            </div>
          )}

          {/* SECCIÓN 1: Identificación y Peso Inicial */}
          <div>
            <h2 className="text-lg font-semibold text-slate-700 mb-4 border-b pb-2">
              1. Identificación del Paciente
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-sm font-medium text-slate-700">
                    Número de Expediente / Registro *
                  </label>
                  {esAutoExpediente && (
                    <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 text-[11px] font-bold">
                      Automático (#{siguienteExpediente || '1'})
                    </span>
                  )}
                </div>
                <input
                  name="expedienteNumber"
                  required
                  readOnly={esAutoExpediente}
                  value={expedienteNumber}
                  onChange={(e) => {
                    if (esAutoExpediente) return
                    setExpedienteNumber(e.target.value)
                    if (selectedPatientId) setSelectedPatientId('')
                  }}
                  className={`w-full px-3 py-2 border rounded-lg outline-none text-slate-900 placeholder:text-slate-400 tabular-nums ${
                    esAutoExpediente
                      ? 'bg-sky-50/70 border-sky-300 font-bold cursor-not-allowed'
                      : 'focus:ring-2 focus:ring-blue-500'
                  }`}
                  placeholder={esAutoExpediente ? siguienteExpediente || '1' : 'Ej. EXP-2026-0003'}
                />
                {esAutoExpediente && (
                  <p className="text-[11px] text-slate-500 mt-1">
                    Se asigna automáticamente según el orden activo y se actualiza al cerrar expedientes.
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Edad *</label>
                <input
                  name="age"
                  type="number"
                  required
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-slate-900 placeholder:text-slate-400"
                  placeholder="Ej. 45"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nombres *</label>
                <input
                  name="firstName"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-slate-900 placeholder:text-slate-400"
                  placeholder="Ej. Juan"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Apellidos *</label>
                <input
                  name="lastName"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-slate-900 placeholder:text-slate-400"
                  placeholder="Ej. Rodríguez"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Sexo *</label>
                <select
                  name="sex"
                  required
                  value={sex}
                  onChange={(e) => setSex(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white text-slate-900"
                >
                  <option value="Masculino">Masculino</option>
                  <option value="Femenino">Femenino</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Cédula / ID (Opcional)</label>
                <input
                  name="cedula"
                  value={cedula}
                  onChange={(e) => setCedula(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-slate-900 placeholder:text-slate-400"
                  placeholder="Ej. 001-1234567-8"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Peso Inicial de Ingreso (Opcional)
                </label>
                <div className="flex gap-2">
                  <input
                    name="initialWeight"
                    type="number"
                    step="0.1"
                    placeholder="Ej. 70 o 154"
                    className="flex-1 px-3 py-2 border rounded-lg text-slate-900 outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <select
                    name="initialWeightUnit"
                    value={unidadPeso}
                    onChange={(e) => setUnidadPeso(e.target.value as 'kg' | 'lb')}
                    className="w-20 px-2 py-2 border rounded-lg bg-slate-100 font-bold text-slate-700 outline-none"
                  >
                    <option value="kg">kg</option>
                    <option value="lb">lb</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* SECCIÓN 2: Datos de Ingreso / Interconsulta */}
          <div>
            <h2 className="text-lg font-semibold text-slate-700 mb-4 border-b pb-2 mt-6">
              {tipoGuardia === 'propio'
                ? esEmergencia
                  ? '2. Datos del Ingreso a Emergencia'
                  : esHematologia
                    ? '2. Datos del Ingreso a Hematología'
                    : esCardiologia
                      ? '2. Datos del Ingreso a Cardiología'
                      : '2. Datos del Ingreso a Sala'
                : esEmergencia
                  ? '2. Datos de Sala de Emergencia Polivalente'
                  : '2. Datos de la Interconsulta'}
            </h2>

            <div className="mb-4">
              <label className="block text-sm font-bold text-slate-800 mb-1">
                {tipoGuardia === 'interconsulta'
                  ? 'Fecha y Hora de la Interconsulta *'
                  : esEmergencia
                    ? 'Fecha y Hora de Ingreso / Triage *'
                    : 'Fecha y Hora Real de Ingreso *'}
              </label>
              <input
                name="admissionDate"
                type="datetime-local"
                required
                defaultValue={hoyLocal}
                className="w-full md:w-72 px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none font-semibold"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Puede seleccionar una fecha y hora previa si el paciente ingresó antes.
              </p>
            </div>

            {tipoGuardia === 'interconsulta' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-purple-50/50 p-4 rounded-xl border border-purple-200">
                <div>
                  <label className="block text-sm font-bold text-purple-900 mb-1">
                    Departamento / Servicio Interconsultante *
                  </label>
                  <select
                    name="consultingDepartment"
                    required
                    value={deptoSeleccionado}
                    onChange={(e) => setDeptoSeleccionado(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg bg-white text-slate-900 focus:ring-2 focus:ring-purple-500 outline-none text-sm"
                  >
                    <option value="">Seleccione especialidad...</option>
                    {ESPECIALIDADES.map((esp) => (
                      <option key={esp} value={esp}>
                        {esp === 'OTRO' ? 'Otra especialidad (Escribir cuál)...' : esp}
                      </option>
                    ))}
                  </select>
                </div>

                {deptoSeleccionado === 'OTRO' && (
                  <div>
                    <label className="block text-sm font-bold text-purple-900 mb-1">
                      Escriba el nombre del departamento *
                    </label>
                    <input
                      name="customConsultingDepartment"
                      required
                      placeholder="Ej. Quemados, Trasplante..."
                      className="w-full px-3 py-2 border rounded-lg bg-white text-slate-900 text-sm"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-bold text-purple-900 mb-1">
                    Residente a Cargo de la Interconsulta *
                  </label>
                  <input
                    name="consultingResident"
                    required
                    placeholder="Ej. Dr. Martínez (R2)"
                    className="w-full px-3 py-2 border rounded-lg bg-white text-slate-900 focus:ring-2 focus:ring-purple-500 outline-none text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-purple-950 mb-1">
                    Fecha en que ingresó al Hospital (Opcional):
                  </label>
                  <input
                    name="hospitalAdmissionDate"
                    type="date"
                    className="w-full px-3 py-2 border rounded-lg bg-white text-slate-900 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    {esHematologia ? 'Ubicación / Sala (ej. EMI-TRIAJE, 202) *' : 'Ubicación / Sala en el Servicio *'}
                  </label>
                  <input
                    name="room"
                    required
                    className="w-full px-3 py-2 border rounded-lg text-slate-900 text-sm"
                    placeholder={esHematologia ? 'Ej. EMI-TRIAJE o 202' : 'Ej. UCI Cama 4, o Sala 302'}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Cama *</label>
                  <input
                    name="bed"
                    required
                    className="w-full px-3 py-2 border rounded-lg text-slate-900 text-sm"
                    placeholder="Ej. C1 o 1"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-bold text-purple-900 mb-1">Motivo de Interconsulta *</label>
                  <input
                    name="chiefComplaint"
                    required
                    placeholder="Motivo clínico de la interconsulta..."
                    className="w-full px-3 py-2 border rounded-lg text-slate-900 text-sm"
                  />
                </div>

                <input type="hidden" name="admissionType" value="Interconsulta" />
                <input type="hidden" name="admittingDoctor" value="Interconsulta Solicitada" />
                <input type="hidden" name="attendingDoctor" value="Residente Interconsultas" />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {esMedicinaInterna && areasMedicinaInterna.length > 0 && (
                  <div className="md:col-span-2 bg-sky-50/70 border border-sky-200 rounded-xl p-3.5">
                    <label className="block text-sm font-bold text-sky-950 mb-1">
                      Área de Ingreso en Medicina Interna *
                    </label>
                    <select
                      name="inpatientArea"
                      required
                      value={areaSeleccionadaMI}
                      onChange={(e) => setAreaSeleccionadaMI(e.target.value)}
                      className="w-full px-3 py-2 border border-sky-300 rounded-lg bg-white text-slate-900 font-semibold focus:ring-2 focus:ring-sky-500 outline-none"
                    >
                      {areasMedicinaInterna.map((areaItem) => (
                        <option key={areaItem} value={areaItem}>
                          {areaItem}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-sky-800 mt-1">
                      El paciente quedará registrado exclusivamente dentro de esta área.
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Forma de Ingreso *</label>
                  <select
                    name="admissionType"
                    required
                    defaultValue={esEmergencia ? 'Emergencia' : 'Consulta'}
                    className="w-full px-3 py-2 border rounded-lg bg-white text-slate-900"
                  >
                    <option value="Emergencia">Emergencia</option>
                    <option value="Consulta">Consulta</option>
                    <option value="Electiva">Electiva</option>
                    <option value="Referido">Referido</option>
                    <option value="Propios medios">Por sus propios medios</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    {esEmergencia ? 'MA que recibió *' : 'MA que lo ingresó *'}
                  </label>
                  <input
                    name="admittingDoctor"
                    required
                    className="w-full px-3 py-2 border rounded-lg text-slate-900 placeholder:text-slate-400"
                    placeholder="Ej. Dr. Ramírez (MA)"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    {esEmergencia
                      ? 'Residente *'
                      : 'Médico tratante (residente que ingresó) *'}
                  </label>
                  <input
                    name="attendingDoctor"
                    required
                    className="w-full px-3 py-2 border rounded-lg text-slate-900 placeholder:text-slate-400"
                    placeholder="Ej. Dra. Gómez (R3)"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    {esEmergencia
                      ? 'Área / Cubículo (ej. TS, Obs, Triage) *'
                      : esHematologia
                        ? 'Sala / Ubicación (ej. EMI, 202) *'
                        : 'Habitación *'}
                  </label>
                  <input
                    name="room"
                    required
                    className="w-full px-3 py-2 border rounded-lg text-slate-900 placeholder:text-slate-400"
                    placeholder={esEmergencia ? 'Ej. TS' : esHematologia ? 'Ej. 207' : 'Ej. 103'}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Cama *</label>
                  <input
                    name="bed"
                    required
                    className="w-full px-3 py-2 border rounded-lg text-slate-900 placeholder:text-slate-400"
                    placeholder={esEmergencia ? 'Ej. 1' : esHematologia ? 'Ej. C2' : 'Ej. A'}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Dpto. de base (Opcional)
                  </label>
                  <select
                    name="consultingDepartment"
                    value={deptoBasePropio}
                    onChange={(e) => setDeptoBasePropio(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg bg-white text-slate-900"
                  >
                    <option value="">Sin especificar</option>
                    {DEPARTAMENTOS_BASE_COMUNES.map((dpto) => (
                      <option key={dpto} value={dpto}>
                        {dpto}
                      </option>
                    ))}
                    <option value="OTRO">Otro departamento (Escribir cuál)...</option>
                  </select>
                </div>
                {deptoBasePropio === 'OTRO' && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Especifique Dpto. de base *
                    </label>
                    <input
                      name="customConsultingDepartment"
                      required
                      placeholder="Ej. Neumología, UCI..."
                      className="w-full px-3 py-2 border rounded-lg text-slate-900"
                    />
                  </div>
                )}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Motivo de Consulta / Ingreso *</label>
                  <input
                    name="chiefComplaint"
                    required
                    className="w-full px-3 py-2 border rounded-lg text-slate-900 placeholder:text-slate-400"
                    placeholder="Motivo principal de consulta o ingreso..."
                  />
                </div>
              </div>
            )}
          </div>

          {/* CAMPOS ESPECÍFICOS INICIALES PARA EMERGENCIA */}
          {esEmergencia && (
            <div className="bg-rose-50/50 border border-rose-200 rounded-xl p-4 space-y-4">
              <h2 className="text-base font-bold text-rose-950 border-b border-rose-200 pb-2">
                Datos Iniciales de Emergencia (Opcional)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">AMC</label>
                  <input
                    name="emergencyAmc"
                    placeholder="Ej. AMC / Código..."
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Especialidad</label>
                  <select
                    name="emergencySpecialty"
                    defaultValue="Medicina Interna"
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-slate-900"
                  >
                    {ESPECIALIDADES_EMERGENCIA.map((esp) => (
                      <option key={esp} value={esp}>
                        {esp}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nivel de Triaje</label>
                  <select
                    name="emergencyTriageLevel"
                    defaultValue="Emergencia"
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-slate-900"
                  >
                    {NIVELES_TRIAJE_EMERGENCIA.map((nv) => (
                      <option key={nv} value={nv}>
                        {nv}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Analíticas y estudios relevantes
                  </label>
                  <textarea
                    name="emergencyRelevantLabs"
                    rows={2}
                    placeholder="Ej. Hemograma, Rx tórax, EKG..."
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Pendientes / Interés
                  </label>
                  <textarea
                    name="emergencyInterestsPending"
                    rows={2}
                    placeholder="Ej. Interconsulta cirugía, esperar cama en sala..."
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-slate-900"
                  />
                </div>
              </div>
            </div>
          )}

          {/* CAMPOS ESPECÍFICOS INICIALES PARA HEMATOLOGÍA */}
          {esHematologia && (
            <div className="bg-indigo-50/50 border border-indigo-200 rounded-xl p-4 space-y-4">
              <h2 className="text-base font-bold text-indigo-950 border-b border-indigo-200 pb-2">
                Plan y Vigilancia Inicial de Hematología (Opcional)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Frecuencia de Signos Vitales
                  </label>
                  <select
                    name="hemaVitalFreq"
                    defaultValue="c/8 horas"
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-slate-900"
                  >
                    {FRECUENCIAS_SIGNOS_HEMA.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Vigilancia de Sangrado / Hemodinamia
                  </label>
                  <input
                    name="hemaBleedingWatch"
                    placeholder="Ej. Vigilar datos de sangrado y estado hemodinámico"
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Hemocomponentes Pendientes
                  </label>
                  <input
                    name="hemaPendingBlood"
                    placeholder="Ej. Pendiente 2 paquetes globulares por familiares, plaquetas"
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Estudios e Imágenes Pendientes
                  </label>
                  <input
                    name="hemaPendingStudies"
                    placeholder="Ej. Rx de tórax PA, aspirado de médula ósea"
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-slate-900"
                  />
                </div>
              </div>
            </div>
          )}

          {/* SECCIÓN 3: Diagnósticos */}
          <div>
            <h2 className="text-lg font-semibold text-slate-700 mb-4 border-b pb-2 mt-6">3. Diagnósticos</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Diagnóstico Principal *
                  {esEmergencia && (
                    <span className="text-xs font-normal text-slate-400 ml-1">(Enter baja de línea)</span>
                  )}
                </label>
                {esEmergencia ? (
                  <textarea
                    name="primaryDiagnosis"
                    required
                    rows={2}
                    className="w-full px-3 py-2 border rounded-lg text-[#1D4ED8] font-bold placeholder:text-slate-400"
                    placeholder="Diagnóstico principal de ingreso..."
                  />
                ) : (
                  <input
                    name="primaryDiagnosis"
                    required
                    className="w-full px-3 py-2 border rounded-lg text-slate-900 font-medium placeholder:text-slate-400"
                    placeholder={
                      esHematologia
                        ? 'Ej. Anemia de células falciformes en crisis vasooclusiva'
                        : 'Diagnóstico principal de ingreso...'
                    }
                  />
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Diagnósticos Secundarios (Opcional)</label>
                <input
                  name="secondaryDiagnoses"
                  className="w-full px-3 py-2 border rounded-lg text-slate-900 placeholder:text-slate-400"
                  placeholder="Diagnósticos secundarios o comorbilidades..."
                />
              </div>
            </div>
          </div>

          {/* SECCIÓN 4: Alergias */}
          <div>
            <h2 className="text-lg font-semibold text-slate-700 mb-4 border-b pb-2 mt-6">4. Evaluación de Alergias</h2>
            <select
              name="alergiasEstado"
              required
              value={alergiasEstado}
              onChange={(e) => setAlergiasEstado(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg bg-white text-slate-900"
            >
              {pacienteDetectado && pacienteDetectado.alergiasConocidas.length > 0 && (
                <option value="mantener_previas">
                  Conservar alergias previas ({pacienteDetectado.alergiasConocidas.join(', ')})
                </option>
              )}
              <option value="sin_alergias">Niega alergias (Sin alergias conocidas)</option>
              <option value="no_evaluada">No evaluadas (Pendiente de evaluación)</option>
            </select>
          </div>

          <div className="pt-4 flex justify-end gap-3">
            <Link
              href={esEmergencia ? '/dashboard?vista=interconsulta' : '/dashboard'}
              className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancelar
            </Link>
            <button
              type="submit"
              disabled={isPending}
              className={`px-6 py-2.5 rounded-lg font-bold text-white transition-colors shadow-sm cursor-pointer disabled:opacity-60 ${
                tipoGuardia === 'interconsulta'
                  ? 'bg-purple-600 hover:bg-purple-700'
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {isPending
                ? 'Guardando ingreso...'
                : pacienteDetectado
                  ? 'Registrar Reingreso'
                  : tipoGuardia === 'interconsulta'
                    ? esEmergencia
                      ? 'Guardar en Sala Polivalente'
                      : 'Guardar Interconsulta'
                    : esEmergencia
                      ? 'Guardar en Servicio de Emergencia'
                      : esHematologia
                        ? 'Guardar Paciente en Hematología'
                        : esCardiologia
                          ? 'Guardar Paciente en Cardiología'
                          : 'Guardar Paciente de Sala'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
