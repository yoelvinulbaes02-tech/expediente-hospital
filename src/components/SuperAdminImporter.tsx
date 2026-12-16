'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  CheckCircle2,
  ClipboardPaste,
  CloudDownload,
  Download,
  FileSpreadsheet,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react'
import type { ImportedClinicalRecord } from '@/lib/residency-importer'

export type ImporterResidencyOption = {
  id: string
  name: string
  slug: string
  specialty: string
  interfaceMode: string
  isDemoModel: boolean
}

type InputTab = 'onedrive' | 'file' | 'paste' | 'manual'

const ETIQUETA_MODO: Record<string, string> = {
  HOSPITALIZACION: 'Hospitalización / Nefrología',
  MEDICINA_INTERNA: 'Medicina Interna',
  CIRUGIA: 'Cirugía',
  ORTOPEDIA: 'Ortopedia y Traumatología',
  EMERGENCIA: 'Emergencia',
  HEMATOLOGIA: 'Hematología',
  HEMODIALISIS: 'Hemodiálisis Ambulatoria',
  CARDIOLOGIA: 'Cardiología',
  CONSULTAS: 'Consulta Externa',
  PSIQUIATRIA: 'Psiquiatría',
}

function nuevoRegistroBase(interfaceMode?: string): ImportedClinicalRecord {
  const defaultService =
    interfaceMode === 'HEMODIALISIS'
      ? 'hemodialisis'
      : interfaceMode === 'CONSULTAS' || interfaceMode === 'PSIQUIATRIA'
        ? 'consulta'
        : 'propio'

  return {
    expedienteNumber: '',
    firstName: '',
    lastName: '',
    age: null,
    sex: 'Femenino',
    phone: '',
    cedula: '',
    bloodType: '',
    serviceType: defaultService,
    consultingDepartment: '',
    room: '',
    bed: '',
    admissionDate: new Date().toISOString().slice(0, 10),
    admissionType: 'Sala / Guardia',
    attendingDoctor: '',
    chiefComplaint: '',
    primaryDiagnosis: '',
    secondaryDiagnoses: '',
    allergies: '',
    pathologicalHistory: '',
    surgicalHistory: '',
    familyHistory: '',
    habitsHistory: '',
    currentMedications: '',
    currentTreatment: '',
    pendingTasks: '',
    vitalsSummary: '',
    labsSummary: '',
    clinicalStatus: 'Estable',
    codeStatus: 'Full Code',
    isolationType: 'Sin aislamiento',
    oxygenSupport: 'Aire ambiente',
    procedureName: '',
    surgeryType: 'electiva',
    surgeryStatus: 'pendiente',
    affectedLimb: '',
    triageLevel: 'Urgencia',
    amc: '',
    dispositionPlan: '',
    bleedingWatch: '',
    pendingBloodProducts: '',
    clinicSite: interfaceMode === 'PSIQUIATRIA' ? 'Clínica Semeco' : 'Consulta general',
    visitType: 'Primera vez',
    consultationStatus: 'PROGRAMADA',
    vascularAccess: '',
    viralSerology: '',
    clinicalNotes: '',
  }
}

const EJEMPLO_GUARDIA = `Paciente: María Altagracia Pérez
Expediente: HOSP-2026-101
Edad: 58
Sexo: Femenino
Acápite: propio
Habitación: 304
Cama: 1
Diagnóstico: Lesión Renal Aguda KDIGO II · Deshidratación moderada
Diagnósticos secundarios: Hipertensión Arterial · DM2
Alergias: Penicilina
Antecedentes: HTA 10 años, DM2 en tratamiento con Metformina
Tratamiento: Hidratación IV SSN 0.9% 80 mL/h · Suspender AINES y IECA temporalmente
Pendientes: Creatinina y electrolitos 6 AM; Cuantificar diuresis horaria
Vitales: TA 136/82, FC 84, Temp 36.7, SpO2 97%
Laboratorios: Creatinina: 2.8 mg/dL; Potasio: 5.1 mEq/L

---

Paciente: José Luis Rodríguez
Expediente: HOSP-2026-102
Edad: 46
Sexo: Masculino
Acápite: interconsulta
Departamento: Medicina Interna
Habitación: 212
Cama: 2
Diagnóstico: Síndrome Nefrótico en estudio
Alergias: Niega
Tratamiento: Furosemida 40 mg IV c/12h · Enalapril 10 mg/día
Pendientes: Proteinuria 24 horas; Sonografía renal`

export function SuperAdminImporter({
  residencias,
}: {
  residencias: ImporterResidencyOption[]
}) {
  const router = useRouter()
  const [targetResidencyId, setTargetResidencyId] = useState<string>(
    residencias[0]?.id ?? ''
  )
  const [activeTab, setActiveTab] = useState<InputTab>('onedrive')
  const [oneDriveUrl, setOneDriveUrl] = useState('')
  const [pastedText, setPastedText] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [manualForm, setManualForm] = useState<ImportedClinicalRecord>(() =>
    nuevoRegistroBase(residencias[0]?.interfaceMode)
  )

  const [stagingRecords, setStagingRecords] = useState<ImportedClinicalRecord[]>([])
  const [sourceLabel, setSourceLabel] = useState<string>('Importación SuperAdmin')
  const [detectedFormat, setDetectedFormat] = useState<string>('')
  const [warnings, setWarnings] = useState<string[]>([])
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [isCommitting, setIsCommitting] = useState(false)

  const residenciasReales = useMemo(
    () => residencias.filter((r) => !r.isDemoModel),
    [residencias]
  )
  const residenciasModelo = useMemo(
    () => residencias.filter((r) => r.isDemoModel),
    [residencias]
  )
  const targetResidency = useMemo(
    () => residencias.find((r) => r.id === targetResidencyId) ?? null,
    [residencias, targetResidencyId]
  )

  function handleChangeTarget(newId: string) {
    setTargetResidencyId(newId)
    const found = residencias.find((r) => r.id === newId)
    setManualForm(nuevoRegistroBase(found?.interfaceMode))
    setSuccessMsg(null)
  }

  function descargarPlantillaCsv() {
    const headers = [
      'Expediente',
      'Nombre',
      'Apellido',
      'Edad',
      'Sexo',
      'Acapite',
      'Departamento',
      'Habitacion',
      'Cama',
      'Diagnostico',
      'Diagnosticos Secundarios',
      'Alergias',
      'Antecedentes',
      'Tratamiento',
      'Pendientes',
      'Vitales',
      'Laboratorios',
      'Clinica',
      'Procedimiento',
    ]
    const sample = [
      'EXP-001',
      'Ana',
      'Pérez',
      '54',
      'Femenino',
      'propio',
      '',
      '205',
      '1',
      'Neumonía adquirida en la comunidad',
      'HTA controlada',
      'Penicilina',
      'HTA de 8 años',
      'Ceftriaxona 2g IV c/24h',
      'Hemocultivos control; Rx Tórax',
      'TA 128/78, FC 82, Temp 37.2, SpO2 96',
      'Leucocitos: 14,200/mm3; Creatinina: 1.0 mg/dL',
      'Clínica Semeco',
      '',
    ]
    const csv = `${headers.join(',')}\n${sample.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')}\n`
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'plantilla_importacion_nexo.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function analizarOneDrive() {
    if (!oneDriveUrl.trim()) {
      setErrorMsg('Pega el enlace compartido de OneDrive o SharePoint.')
      return
    }
    setIsAnalyzing(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    setWarnings([])
    try {
      const resp = await fetch('/api/plataforma/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'parse-onedrive',
          oneDriveUrl: oneDriveUrl.trim(),
        }),
      })
      const data = (await resp.json().catch(() => null)) as {
        ok?: boolean
        error?: string
        records?: ImportedClinicalRecord[]
        detectedFormat?: string
        warnings?: string[]
      } | null
      if (!resp.ok || !data?.ok) {
        setErrorMsg(data?.error || 'No se pudo leer el archivo desde OneDrive.')
        return
      }
      setStagingRecords(data.records ?? [])
      setDetectedFormat(data.detectedFormat ?? 'OneDrive')
      setWarnings(data.warnings ?? [])
      setSourceLabel(`OneDrive · ${data.detectedFormat ?? 'archivo'}`)
    } catch {
      setErrorMsg('Error de conexión al analizar el enlace de OneDrive.')
    } finally {
      setIsAnalyzing(false)
    }
  }

  async function analizarArchivo() {
    if (!selectedFile) {
      setErrorMsg('Selecciona un archivo (.xlsx, .docx, .csv, .txt o .json).')
      return
    }
    setIsAnalyzing(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    setWarnings([])
    try {
      const fd = new FormData()
      fd.append('file', selectedFile)
      const resp = await fetch('/api/plataforma/import', {
        method: 'POST',
        body: fd,
      })
      const data = (await resp.json().catch(() => null)) as {
        ok?: boolean
        error?: string
        records?: ImportedClinicalRecord[]
        detectedFormat?: string
        warnings?: string[]
      } | null
      if (!resp.ok || !data?.ok) {
        setErrorMsg(data?.error || 'No se pudo analizar el archivo seleccionado.')
        return
      }
      setStagingRecords(data.records ?? [])
      setDetectedFormat(data.detectedFormat ?? selectedFile.name)
      setWarnings(data.warnings ?? [])
      setSourceLabel(`Archivo: ${selectedFile.name}`)
    } catch {
      setErrorMsg('Error de red al subir y analizar el archivo.')
    } finally {
      setIsAnalyzing(false)
    }
  }

  async function analizarTextoPegado() {
    if (!pastedText.trim()) {
      setErrorMsg('Pega la información de guardia o tabla de Excel antes de analizar.')
      return
    }
    setIsAnalyzing(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    setWarnings([])
    try {
      const resp = await fetch('/api/plataforma/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'parse-text',
          rawText: pastedText,
        }),
      })
      const data = (await resp.json().catch(() => null)) as {
        ok?: boolean
        error?: string
        records?: ImportedClinicalRecord[]
        detectedFormat?: string
        warnings?: string[]
      } | null
      if (!resp.ok || !data?.ok) {
        setErrorMsg(data?.error || 'No se pudo analizar el texto pegado.')
        return
      }
      setStagingRecords(data.records ?? [])
      setDetectedFormat(data.detectedFormat ?? 'Texto pegado')
      setWarnings(data.warnings ?? [])
      setSourceLabel('Texto / Excel pegado')
    } catch {
      setErrorMsg('Error de conexión al analizar el texto.')
    } finally {
      setIsAnalyzing(false)
    }
  }

  function agregarRegistroManual() {
    if (!manualForm.firstName.trim() && !manualForm.primaryDiagnosis.trim()) {
      setErrorMsg('Ingresa al menos el nombre del paciente o el diagnóstico principal.')
      return
    }
    setErrorMsg(null)
    setSuccessMsg(null)
    const copia: ImportedClinicalRecord = {
      ...manualForm,
      firstName: manualForm.firstName.trim() || 'Paciente',
      lastName: manualForm.lastName.trim() || 'Manual',
    }
    setStagingRecords((prev) => [...prev, copia])
    setDetectedFormat('Carga manual / mixta')
    setSourceLabel('Carga manual SuperAdmin')
    setManualForm(nuevoRegistroBase(targetResidency?.interfaceMode))
  }

  function actualizarCampoRegistro(
    idx: number,
    field: keyof ImportedClinicalRecord,
    value: string | number | null
  ) {
    setStagingRecords((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    )
  }

  function eliminarRegistro(idx: number) {
    setStagingRecords((prev) => prev.filter((_, i) => i !== idx))
  }

  async function ejecutarImportacion() {
    if (!targetResidencyId) {
      setErrorMsg('Selecciona una residencia o interfaz de destino.')
      return
    }
    if (stagingRecords.length === 0) {
      setErrorMsg('No hay registros en la vista previa para importar.')
      return
    }
    setIsCommitting(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      const resp = await fetch('/api/plataforma/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'commit',
          residencyId: targetResidencyId,
          records: stagingRecords,
          sourceLabel,
        }),
      })
      const data = (await resp.json().catch(() => null)) as {
        ok?: boolean
        error?: string
        importedCount?: number
        createdPatients?: number
        createdEpisodes?: number
        createdConsultations?: number
        createdOutpatientHd?: number
        createdBiopsies?: number
        residencyName?: string
      } | null
      if (!resp.ok || !data?.ok) {
        setErrorMsg(data?.error || 'No se pudo completar la importación.')
        return
      }
      const resumenPartes = [
        data.createdPatients ? `${data.createdPatients} paciente(s)` : null,
        data.createdEpisodes ? `${data.createdEpisodes} episodio(s)` : null,
        data.createdConsultations ? `${data.createdConsultations} consulta(s)` : null,
        data.createdOutpatientHd ? `${data.createdOutpatientHd} exp. HD` : null,
        data.createdBiopsies ? `${data.createdBiopsies} biopsia(s)` : null,
      ].filter(Boolean)

      setSuccessMsg(
        `Importación completada en "${data.residencyName}": ${resumenPartes.join(' · ')}. Cada dato quedó ubicado en su acápite correspondiente.`
      )
      setStagingRecords([])
      router.refresh()
    } catch {
      setErrorMsg('Error de conexión al guardar los registros en la base de datos.')
    } finally {
      setIsCommitting(false)
    }
  }

  return (
    <section
      id="importador-residencias"
      className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden"
    >
      <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            Importador Clínico Universal por Residencia e Interfaz
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Carga datos de guardia desde OneDrive, archivos Excel/Word/CSV, texto pegado o registro manual y ubícalos automáticamente en cada acápite de la interfaz seleccionada.
          </p>
        </div>

        <button
          type="button"
          onClick={descargarPlantillaCsv}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Descargar plantilla CSV</span>
        </button>
      </div>

      <div className="p-6 space-y-5">
        {/* Selector de residencia / interfaz destino */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              1. Residencia / Interfaz de destino
            </label>
            <select
              value={targetResidencyId}
              onChange={(e) => handleChangeTarget(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium"
            >
              {residenciasReales.length > 0 && (
                <optgroup label="Residencias de Hospital / Clínicas">
                  {residenciasReales.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({ETIQUETA_MODO[r.interfaceMode] ?? r.interfaceMode})
                    </option>
                  ))}
                </optgroup>
              )}
              {residenciasModelo.length > 0 && (
                <optgroup label="Modelo Único de Presentación (Compradores)">
                  {residenciasModelo.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({ETIQUETA_MODO[r.interfaceMode] ?? r.interfaceMode})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Interfaz activa de destino
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {targetResidency
                ? ETIQUETA_MODO[targetResidency.interfaceMode] ?? targetResidency.interfaceMode
                : 'Sin selección'}
            </p>
          </div>
        </div>

        {/* Pestañas de fuente de datos */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('onedrive')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'onedrive'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            <CloudDownload className="w-3.5 h-3.5" />
            <span>Desde OneDrive</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('file')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'file'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Subir Archivo (Excel / Word / CSV)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('paste')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'paste'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span>Pegar Texto o Tabla</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('manual')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'manual'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Agregar Manualmente</span>
          </button>
        </div>

        {/* Contenido de pestaña activa */}
        {activeTab === 'onedrive' && (
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-3">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Enlace compartido de OneDrive o SharePoint (.xlsx, .docx, .csv, .txt)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={oneDriveUrl}
                onChange={(e) => setOneDriveUrl(e.target.value)}
                placeholder="https://1drv.ms/x/s!... o https://...-my.sharepoint.com/..."
                className="flex-1 px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={analizarOneDrive}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-700 text-white text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CloudDownload className="w-4 h-4" />}
                <span>Leer desde OneDrive</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              El enlace en OneDrive debe estar configurado en modo &quot;Cualquier persona con el vínculo&quot;. Si la guardia tiene restricciones de red corporativa, descarga el Excel/Word o copia y pega las filas directamente en las otras pestañas.
            </p>
          </div>
        )}

        {activeTab === 'file' && (
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-3">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Selecciona archivo local (.xlsx, .docx, .csv, .tsv, .txt o .json · máx 10 MB)
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                type="file"
                accept=".xlsx,.docx,.csv,.tsv,.txt,.json"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="flex-1 text-xs text-slate-700 dark:text-slate-200 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-200 file:text-slate-800 dark:file:bg-slate-700 dark:file:text-slate-100 cursor-pointer"
              />
              <button
                type="button"
                disabled={isAnalyzing || !selectedFile}
                onClick={analizarArchivo}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-700 text-white text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                <span>Analizar archivo</span>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'paste' && (
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Pega filas copiadas de Excel / Google Sheets o notas de guardia (WhatsApp / Word)
              </label>
              <button
                type="button"
                onClick={() => setPastedText(EJEMPLO_GUARDIA)}
                className="text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
              >
                Cargar ejemplo de guardia
              </button>
            </div>
            <textarea
              rows={7}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Pega aquí las columnas de Excel o bloques como: Paciente: ... | Expediente: ... | Diagnóstico: ... | Alergias: ... | Pendientes: ..."
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
            <div className="flex justify-end">
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={analizarTextoPegado}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <ClipboardPaste className="w-4 h-4" />}
                <span>Analizar y asignar acápites</span>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'manual' && (
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nombre(s) *
                </label>
                <input
                  value={manualForm.firstName}
                  onChange={(e) => setManualForm({ ...manualForm, firstName: e.target.value })}
                  placeholder="Ej. Laura"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Apellido(s)
                </label>
                <input
                  value={manualForm.lastName}
                  onChange={(e) => setManualForm({ ...manualForm, lastName: e.target.value })}
                  placeholder="Ej. Méndez"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  No. Expediente
                </label>
                <input
                  value={manualForm.expedienteNumber}
                  onChange={(e) => setManualForm({ ...manualForm, expedienteNumber: e.target.value })}
                  placeholder="Auto si queda vacío"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Edad
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={125}
                    value={manualForm.age ?? ''}
                    onChange={(e) =>
                      setManualForm({
                        ...manualForm,
                        age: e.target.value ? parseInt(e.target.value, 10) : null,
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Sexo
                  </label>
                  <select
                    value={manualForm.sex}
                    onChange={(e) => setManualForm({ ...manualForm, sex: e.target.value })}
                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="Femenino">Femenino</option>
                    <option value="Masculino">Masculino</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Acápite / Sección
                </label>
                <select
                  value={manualForm.serviceType}
                  onChange={(e) =>
                    setManualForm({
                      ...manualForm,
                      serviceType: e.target.value as ImportedClinicalRecord['serviceType'],
                    })
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                >
                  <option value="propio">Propios</option>
                  <option value="interconsulta">Interconsultas</option>
                  <option value="consulta">Consulta Externa</option>
                  <option value="hemodialisis">Hemodiálisis</option>
                  <option value="biopsia">Biopsias</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Habitación / Sala
                </label>
                <input
                  value={manualForm.room}
                  onChange={(e) => setManualForm({ ...manualForm, room: e.target.value })}
                  placeholder="Ej. 302"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Cama / Cubículo
                </label>
                <input
                  value={manualForm.bed}
                  onChange={(e) => setManualForm({ ...manualForm, bed: e.target.value })}
                  placeholder="Ej. Cama 1"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Alergias
                </label>
                <input
                  value={manualForm.allergies}
                  onChange={(e) => setManualForm({ ...manualForm, allergies: e.target.value })}
                  placeholder="Ej. AINES, Penicilina o Niega"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Diagnóstico Principal *
                </label>
                <input
                  value={manualForm.primaryDiagnosis}
                  onChange={(e) => setManualForm({ ...manualForm, primaryDiagnosis: e.target.value })}
                  placeholder="Diagnóstico principal del ingreso o consulta"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Antecedentes (Patológicos / Psiquiátricos anteriores)
                </label>
                <input
                  value={manualForm.pathologicalHistory}
                  onChange={(e) => setManualForm({ ...manualForm, pathologicalHistory: e.target.value })}
                  placeholder="HTA, DM2, antecedentes previos..."
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Tratamiento Actual / Plan
                </label>
                <input
                  value={manualForm.currentTreatment}
                  onChange={(e) => setManualForm({ ...manualForm, currentTreatment: e.target.value })}
                  placeholder="Medicamentos y plan terapéutico"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Pendientes / Órdenes (separar con ;)
                </label>
                <input
                  value={manualForm.pendingTasks}
                  onChange={(e) => setManualForm({ ...manualForm, pendingTasks: e.target.value })}
                  placeholder="Ej. Electrolitos 6 AM; Sonografía renal"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Signos Vitales
                </label>
                <input
                  value={manualForm.vitalsSummary}
                  onChange={(e) => setManualForm({ ...manualForm, vitalsSummary: e.target.value })}
                  placeholder="TA 120/80, FC 78, Temp 36.6, SpO2 98"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Laboratorios (separar con ;)
                </label>
                <input
                  value={manualForm.labsSummary}
                  onChange={(e) => setManualForm({ ...manualForm, labsSummary: e.target.value })}
                  placeholder="Creatinina: 1.4 mg/dL; Hgb: 11.2 g/dL"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {targetResidency?.interfaceMode === 'PSIQUIATRIA'
                    ? 'Clínica / Sede Psiquiatría'
                    : targetResidency?.interfaceMode === 'CIRUGIA' ||
                        targetResidency?.interfaceMode === 'ORTOPEDIA'
                      ? 'Procedimiento Quirúrgico'
                      : 'Depto. Interconsultante / Notas'}
                </label>
                <input
                  value={
                    targetResidency?.interfaceMode === 'PSIQUIATRIA'
                      ? manualForm.clinicSite
                      : targetResidency?.interfaceMode === 'CIRUGIA' ||
                          targetResidency?.interfaceMode === 'ORTOPEDIA'
                        ? manualForm.procedureName
                        : manualForm.consultingDepartment
                  }
                  onChange={(e) => {
                    if (targetResidency?.interfaceMode === 'PSIQUIATRIA') {
                      setManualForm({ ...manualForm, clinicSite: e.target.value })
                    } else if (
                      targetResidency?.interfaceMode === 'CIRUGIA' ||
                      targetResidency?.interfaceMode === 'ORTOPEDIA'
                    ) {
                      setManualForm({ ...manualForm, procedureName: e.target.value })
                    } else {
                      setManualForm({ ...manualForm, consultingDepartment: e.target.value })
                    }
                  }}
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={agregarRegistroManual}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agregar a la lista</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Mensajes de estado */}
        {errorMsg && (
          <div className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        {warnings.length > 0 && (
          <div className="px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
            {warnings.map((w, i) => (
              <p key={i}>{w}</p>
            ))}
          </div>
        )}

        {successMsg && (
          <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Vista previa editable antes de guardar */}
        {stagingRecords.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-700">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                  Vista previa editable ({stagingRecords.length} registro/s)
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Origen: {detectedFormat} · Destino: {targetResidency?.name}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStagingRecords([])}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  Limpiar lista
                </button>
                <button
                  type="button"
                  disabled={isCommitting}
                  onClick={ejecutarImportacion}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {isCommitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>Importar {stagingRecords.length} registro(s) a sus acápites</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                  <tr>
                    <th className="px-3 py-2.5">Paciente</th>
                    <th className="px-3 py-2.5">Exp. / Edad</th>
                    <th className="px-3 py-2.5">Acápite</th>
                    <th className="px-3 py-2.5">Hab / Cama</th>
                    <th className="px-3 py-2.5">Diagnóstico</th>
                    <th className="px-3 py-2.5">Alergias / Antecedentes</th>
                    <th className="px-3 py-2.5">Tratamiento / Pendientes / Labs</th>
                    <th className="px-3 py-2.5 text-right">Quitar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {stagingRecords.map((rec, idx) => (
                    <tr key={idx} className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-700/20">
                      <td className="px-3 py-2.5 space-y-1 min-w-[160px]">
                        <input
                          value={rec.firstName}
                          onChange={(e) => actualizarCampoRegistro(idx, 'firstName', e.target.value)}
                          placeholder="Nombre"
                          className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900 font-semibold"
                        />
                        <input
                          value={rec.lastName}
                          onChange={(e) => actualizarCampoRegistro(idx, 'lastName', e.target.value)}
                          placeholder="Apellido"
                          className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                        />
                      </td>
                      <td className="px-3 py-2.5 space-y-1 min-w-[120px] tabular-nums">
                        <input
                          value={rec.expedienteNumber}
                          onChange={(e) => actualizarCampoRegistro(idx, 'expedienteNumber', e.target.value)}
                          placeholder="Auto Exp."
                          className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900 font-mono"
                        />
                        <div className="flex gap-1">
                          <input
                            type="number"
                            value={rec.age ?? ''}
                            onChange={(e) =>
                              actualizarCampoRegistro(
                                idx,
                                'age',
                                e.target.value ? parseInt(e.target.value, 10) : null
                              )
                            }
                            placeholder="Edad"
                            className="w-14 px-1.5 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                          />
                          <select
                            value={rec.sex}
                            onChange={(e) => actualizarCampoRegistro(idx, 'sex', e.target.value)}
                            className="flex-1 px-1 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                          >
                            <option value="Femenino">F</option>
                            <option value="Masculino">M</option>
                            <option value="No especificado">N/E</option>
                          </select>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 min-w-[125px]">
                        <select
                          value={rec.serviceType}
                          onChange={(e) => actualizarCampoRegistro(idx, 'serviceType', e.target.value)}
                          className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900 font-medium"
                        >
                          <option value="propio">Propios</option>
                          <option value="interconsulta">Interconsultas</option>
                          <option value="consulta">Consulta</option>
                          <option value="hemodialisis">Hemodiálisis</option>
                          <option value="biopsia">Biopsias</option>
                        </select>
                      </td>
                      <td className="px-3 py-2.5 space-y-1 min-w-[110px]">
                        <input
                          value={rec.room}
                          onChange={(e) => actualizarCampoRegistro(idx, 'room', e.target.value)}
                          placeholder="Hab/Sala"
                          className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                        />
                        <input
                          value={rec.bed}
                          onChange={(e) => actualizarCampoRegistro(idx, 'bed', e.target.value)}
                          placeholder="Cama"
                          className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                        />
                      </td>
                      <td className="px-3 py-2.5 min-w-[200px]">
                        <textarea
                          rows={2}
                          value={rec.primaryDiagnosis}
                          onChange={(e) => actualizarCampoRegistro(idx, 'primaryDiagnosis', e.target.value)}
                          placeholder="Diagnóstico principal"
                          className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                        />
                      </td>
                      <td className="px-3 py-2.5 space-y-1 min-w-[180px]">
                        <input
                          value={rec.allergies}
                          onChange={(e) => actualizarCampoRegistro(idx, 'allergies', e.target.value)}
                          placeholder="Alergias"
                          className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                        />
                        <input
                          value={rec.pathologicalHistory}
                          onChange={(e) =>
                            actualizarCampoRegistro(idx, 'pathologicalHistory', e.target.value)
                          }
                          placeholder="Antecedentes"
                          className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                        />
                      </td>
                      <td className="px-3 py-2.5 space-y-1 min-w-[220px]">
                        <input
                          value={rec.currentTreatment}
                          onChange={(e) => actualizarCampoRegistro(idx, 'currentTreatment', e.target.value)}
                          placeholder="Tratamiento"
                          className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                        />
                        <input
                          value={rec.pendingTasks}
                          onChange={(e) => actualizarCampoRegistro(idx, 'pendingTasks', e.target.value)}
                          placeholder="Pendientes"
                          className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                        />
                        <input
                          value={rec.labsSummary}
                          onChange={(e) => actualizarCampoRegistro(idx, 'labsSummary', e.target.value)}
                          placeholder="Labs / Vitales"
                          className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => eliminarRegistro(idx)}
                          title="Quitar fila"
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
