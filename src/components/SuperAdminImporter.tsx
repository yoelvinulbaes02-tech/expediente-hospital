'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ClipboardPaste,
  CloudDownload,
  Download,
  FileSpreadsheet,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import type { ImportedClinicalRecord } from '@/lib/residency-importer'

export type ImporterResidencyOption = {
  id: string
  name: string
  slug: string
  specialty: string
  interfaceMode: string
  isDemoModel: boolean
  medicinaInternaAreas?: string[]
}

type InputTab = 'images' | 'file' | 'onedrive' | 'paste' | 'manual'

type ImageDraft = {
  id: string
  file: File
  previewUrl: string
}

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
    inpatientArea: '',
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
    otherHistory: '',
    habitsHistory: '',
    currentMedications: '',
    currentTreatment: '',
    pendingTasks: '',
    vitalsSummary: '',
    labsSummary: '',
    studiesSummary: '',
    gfrValue: null,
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
Tipificación: O+
Diagnóstico: Lesión Renal Aguda KDIGO II · Deshidratación moderada
Diagnósticos secundarios: Hipertensión Arterial · DM2
Alergias: Penicilina
AMC: HTA 10 años, DM2
MED: Metformina 850 mg VO c/12h
Tratamiento: Hidratación IV SSN 0.9% 80 mL/h · Suspender AINES y IECA temporalmente
Pendientes: Creatinina y electrolitos 6 AM; Cuantificar diuresis horaria
Vitales: TA 136/82, FC 84, Temp 36.7, SpO2 97%
Laboratorios: Creatinina: 2.8 mg/dL; Potasio: 5.1 mEq/L`

export function SuperAdminImporter({
  residencias,
  aiConfigured = false,
  lockedToResidency = false,
}: {
  residencias: ImporterResidencyOption[]
  aiConfigured?: boolean
  lockedToResidency?: boolean
}) {
  const router = useRouter()
  const [targetResidencyId, setTargetResidencyId] = useState<string>(
    residencias[0]?.id ?? ''
  )
  const [activeTab, setActiveTab] = useState<InputTab>('file')
  const [oneDriveUrl, setOneDriveUrl] = useState('')
  const [pastedText, setPastedText] = useState('')
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [imageDrafts, setImageDrafts] = useState<ImageDraft[]>([])
  const [forceAiOnDocs, setForceAiOnDocs] = useState(false)
  const [defaultAreaMI, setDefaultAreaMI] = useState('')
  const [isDraggingImages, setIsDraggingImages] = useState(false)

  const [manualForm, setManualForm] = useState<ImportedClinicalRecord>(() =>
    nuevoRegistroBase(residencias[0]?.interfaceMode)
  )

  const [stagingRecords, setStagingRecords] = useState<ImportedClinicalRecord[]>([])
  const [sourceLabel, setSourceLabel] = useState<string>(
    lockedToResidency ? 'Importación desde interfaz' : 'Importación SuperAdmin'
  )
  const [detectedFormat, setDetectedFormat] = useState<string>('')
  const [warnings, setWarnings] = useState<string[]>([])
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analyzeStatusText, setAnalyzeStatusText] = useState<string | null>(null)
  const [isCommitting, setIsCommitting] = useState(false)

  const imageDraftsRef = useRef<ImageDraft[]>([])

  useEffect(() => {
    imageDraftsRef.current = imageDrafts
  }, [imageDrafts])

  useEffect(() => {
    return () => {
      for (const d of imageDraftsRef.current) {
        URL.revokeObjectURL(d.previewUrl)
      }
    }
  }, [])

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
  const esMedicinaInterna = targetResidency?.interfaceMode === 'MEDICINA_INTERNA'
  const areasMI = targetResidency?.medicinaInternaAreas ?? []

  function handleChangeTarget(newId: string) {
    setTargetResidencyId(newId)
    const found = residencias.find((r) => r.id === newId)
    setManualForm(nuevoRegistroBase(found?.interfaceMode))
    setDefaultAreaMI('')
    setSuccessMsg(null)
  }

  function agregarImagenesALaCola(files: FileList | File[]) {
    const valid: ImageDraft[] = []
    for (const f of Array.from(files)) {
      if (!f.type.startsWith('image/') && !/\.(png|jpe?g|webp|gif|heic|heif)$/i.test(f.name)) {
        continue
      }
      valid.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file: f,
        previewUrl: URL.createObjectURL(f),
      })
    }
    if (valid.length === 0) {
      setErrorMsg('Selecciona imágenes válidas (JPG, PNG, WebP o captura de pantalla).')
      return
    }
    setErrorMsg(null)
    setImageDrafts((prev) => [...prev, ...valid].slice(0, 10))
  }

  function quitarImagen(id: string) {
    setImageDrafts((prev) => {
      const target = prev.find((x) => x.id === id)
      if (target) URL.revokeObjectURL(target.previewUrl)
      return prev.filter((x) => x.id !== id)
    })
  }

  function limpiarImagenes() {
    for (const d of imageDrafts) {
      URL.revokeObjectURL(d.previewUrl)
    }
    setImageDrafts([])
  }

  // Soporte de Ctrl+V (pegar captura directamente cuando está en pestaña Imágenes)
  useEffect(() => {
    if (activeTab !== 'images') return
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      const pastedFiles: File[] = []
      for (const item of Array.from(items)) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const f = item.getAsFile()
          if (f) pastedFiles.push(f)
        }
      }
      if (pastedFiles.length > 0) {
        e.preventDefault()
        agregarImagenesALaCola(pastedFiles)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [activeTab])

  function descargarPlantillaCsv() {
    const headers = [
      'Expediente',
      'Nombre',
      'Apellido',
      'Edad',
      'Sexo',
      'Tipificacion',
      'Acapite',
      'Area',
      'Departamento',
      'Habitacion',
      'Cama',
      'Fecha Ingreso',
      'Diagnostico',
      'Diagnosticos Secundarios',
      'Alergias',
      'AMC',
      'MED',
      'QX',
      'Otros',
      'Habitos',
      'Tratamiento',
      'Pendientes',
      'Vitales',
      'Laboratorios',
      'Estudios',
      'TFG',
    ]
    const sample = [
      'EXP-001',
      'Ana',
      'Pérez',
      '54',
      'Femenino',
      'O+',
      'propio',
      'Planta baja',
      'Medicina Interna',
      '205',
      'Cama 1',
      '2026-12-16',
      'Neumonía adquirida en la comunidad',
      'HTA controlada',
      'Penicilina',
      'HTA de 8 años',
      'Losartán 50mg',
      'Apendicectomía 2010',
      'Hosp: Negadas',
      'Tabaquismo negado',
      'Ceftriaxona 2g IV c/24h',
      'Hemocultivos control; Rx Tórax',
      'TA 128/78, FC 82, Temp 37.2, SpO2 96',
      '[16/12/2026] WBC: 14.2; [16/12/2026] Creat: 1.0',
      'RX Tórax: Infiltrado basal derecho',
      '72.5',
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

  function aplicarAreaPorDefecto(records: ImportedClinicalRecord[]): ImportedClinicalRecord[] {
    if (!esMedicinaInterna || !defaultAreaMI) return records
    return records.map((r) =>
      r.serviceType === 'propio' && !r.inpatientArea
        ? { ...r, inpatientArea: defaultAreaMI }
        : r
    )
  }

  async function parseImportApiResponse(
    resp: Response,
    fallbackMsg: string,
    onStage?: (stage: string) => void
  ): Promise<{
    ok: boolean
    error?: string
    records?: ImportedClinicalRecord[]
    detectedFormat?: string
    warnings?: string[]
  }> {
    const contentType = (resp.headers.get('content-type') ?? '').toLowerCase()

    if (resp.ok && contentType.includes('application/x-ndjson') && resp.body) {
      type StreamLinePayload = {
        type?: string
        stage?: string
        ok?: boolean
        error?: string
        records?: ImportedClinicalRecord[]
        detectedFormat?: string
        warnings?: string[]
      }

      const startedAt = performance.now()
      const reader = resp.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let pingCount = 0
      let lastStage = 'Conectando con el servidor...'
      const resultHolder: { value: StreamLinePayload | null } = { value: null }

      const parseStreamLine = (clean: string): StreamLinePayload | null => {
        if (!clean) return null
        try {
          const msg = JSON.parse(clean) as StreamLinePayload
          if (msg.type === 'ping') {
            pingCount++
          } else if (msg.type === 'status' && msg.stage) {
            lastStage = msg.stage
            onStage?.(msg.stage)
          } else if (msg.type === 'result') {
            return msg
          }
        } catch {
          // Ignorar fragmentos parciales
        }
        return null
      }

      while (true) {
        const { done, value } = await reader.read()
        if (done) {
          buffer += decoder.decode()
          break
        }
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          const resMsg = parseStreamLine(line.trim())
          if (resMsg) resultHolder.value = resMsg
        }
      }

      if (buffer.trim()) {
        for (const line of buffer.split('\n')) {
          const resMsg = parseStreamLine(line.trim())
          if (resMsg) resultHolder.value = resMsg
        }
      }

      const finalResult = resultHolder.value
      if (finalResult?.ok) {
        return {
          ok: true,
          records: finalResult.records ?? [],
          detectedFormat: finalResult.detectedFormat,
          warnings: finalResult.warnings ?? [],
        }
      }
      if (finalResult?.error) {
        return {
          ok: false,
          error: finalResult.error,
        }
      }
      const secs = ((performance.now() - startedAt) / 1000).toFixed(1)
      return {
        ok: false,
        error: `La conexión se cerró antes de completar el análisis (${secs}s · etapa: "${lastStage}" · pings: ${pingCount}). Reintenta o revisa GEMINI_API_KEY en Vercel.`,
      }
    }

    const rawText = await resp.text().catch(() => '')
    let parsed: {
      ok?: boolean
      error?: string
      records?: ImportedClinicalRecord[]
      detectedFormat?: string
      warnings?: string[]
    } | null = null

    if (rawText.trim()) {
      try {
        parsed = JSON.parse(rawText) as {
          ok?: boolean
          error?: string
          records?: ImportedClinicalRecord[]
          detectedFormat?: string
          warnings?: string[]
        }
      } catch {
        parsed = null
      }
    }

    if (resp.ok && parsed?.ok) {
      return {
        ok: true,
        records: parsed.records ?? [],
        detectedFormat: parsed.detectedFormat,
        warnings: parsed.warnings ?? [],
      }
    }

    if (parsed?.error) {
      return { ok: false, error: parsed.error }
    }
    if (resp.status === 413) {
      return {
        ok: false,
        error:
          'Las imágenes o archivos superan el límite de tamaño del servidor (4.5 MB). Intenta subir menos imágenes a la vez.',
      }
    }
    if (resp.status === 504 || resp.status === 502) {
      return {
        ok: false,
        error:
          'El servidor tardó demasiado en responder (timeout). Prueba analizar de 1 a 2 imágenes por vez.',
      }
    }
    if (resp.status === 401 || resp.status === 403) {
      return {
        ok: false,
        error: 'Sesión expirada o sin permisos para importar. Recarga la página e intenta de nuevo.',
      }
    }

    const snippet = rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140)
    return {
      ok: false,
      error: snippet ? `${fallbackMsg} (HTTP ${resp.status}: ${snippet})` : `${fallbackMsg} (HTTP ${resp.status})`,
    }
  }

  async function optimizarImagenParaIA(file: File): Promise<File> {
    if (typeof window === 'undefined' || typeof document === 'undefined') return file
    const isStandardFast =
      (file.type === 'image/jpeg' || file.type === 'image/png') && file.size <= 350 * 1024

    try {
      const objectUrl = URL.createObjectURL(file)
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image()
          el.onload = () => resolve(el)
          el.onerror = () => reject(new Error('No se pudo leer la imagen'))
          el.src = objectUrl
        })

        const maxDim = 1280
        const w = img.naturalWidth || img.width
        const h = img.naturalHeight || img.height
        if (isStandardFast && w <= maxDim && h <= maxDim) {
          return file
        }

        const scale = Math.min(1, maxDim / Math.max(w || 1, h || 1))
        const targetW = Math.max(1, Math.round(w * scale))
        const targetH = Math.max(1, Math.round(h * scale))

        const canvas = document.createElement('canvas')
        canvas.width = targetW
        canvas.height = targetH
        const ctx = canvas.getContext('2d')
        if (!ctx) return file

        // Fondo blanco por si la captura PNG tiene transparencia
        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(0, 0, targetW, targetH)
        ctx.drawImage(img, 0, 0, targetW, targetH)

        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.8)
        )
        if (!blob) return file

        const baseName = file.name.replace(/\.[^.]+$/, '') || 'captura'
        return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' })
      } finally {
        URL.revokeObjectURL(objectUrl)
      }
    } catch {
      return file
    }
  }

  async function analizarImagenesIA() {
    if (imageDrafts.length === 0) {
      setErrorMsg('Sube o pega al menos una imagen o captura de pantalla de pacientes.')
      return
    }
    setIsAnalyzing(true)
    setAnalyzeStatusText(null)
    setErrorMsg(null)
    setSuccessMsg(null)
    setWarnings([])

    const allRecords: ImportedClinicalRecord[] = []
    const allWarnings: string[] = []

    try {
      for (let i = 0; i < imageDrafts.length; i++) {
        const draft = imageDrafts[i]
        setAnalyzeStatusText(
          imageDrafts.length > 1
            ? `Analizando imagen ${i + 1} de ${imageDrafts.length} con IA...`
            : 'Analizando imagen con IA...'
        )
        const optimizedFile = await optimizarImagenParaIA(draft.file)

        const fd = new FormData()
        fd.append('residencyId', targetResidencyId)
        fd.append('forceAi', '1')
        fd.append('stream', '1')
        fd.append('files', optimizedFile)

        const resp = await fetch('/api/plataforma/import', {
          method: 'POST',
          body: fd,
        })
        const parsed = await parseImportApiResponse(
          resp,
          `No se pudo reconocer la imagen "${draft.file.name}".`,
          (stage) =>
            setAnalyzeStatusText(
              imageDrafts.length > 1
                ? `Imagen ${i + 1}/${imageDrafts.length}: ${stage}`
                : stage
            )
        )
        if (!parsed.ok) {
          if (allRecords.length > 0) {
            setStagingRecords(aplicarAreaPorDefecto(allRecords))
            setDetectedFormat(`Imágenes IA (${i}/${imageDrafts.length})`)
          }
          setErrorMsg(parsed.error || 'No se pudieron reconocer las imágenes.')
          return
        }

        if (parsed.records && parsed.records.length > 0) {
          allRecords.push(...parsed.records)
        } else {
          allWarnings.push(`No se detectaron pacientes en "${draft.file.name}".`)
        }
        if (parsed.warnings?.length) {
          allWarnings.push(...parsed.warnings)
        }
      }

      setStagingRecords(aplicarAreaPorDefecto(allRecords))
      setDetectedFormat(
        `Reconocimiento IA (${imageDrafts.length} ${imageDrafts.length === 1 ? 'imagen' : 'imágenes'})`
      )
      setWarnings(allWarnings)
      setSourceLabel(`Imágenes IA (${imageDrafts.length})`)
    } catch {
      setErrorMsg('Error de conexión al analizar las imágenes con IA.')
    } finally {
      setIsAnalyzing(false)
      setAnalyzeStatusText(null)
    }
  }

  async function analizarOneDrive() {
    if (!oneDriveUrl.trim()) {
      setErrorMsg('Pega el enlace compartido de OneDrive o SharePoint.')
      return
    }
    setIsAnalyzing(true)
    setAnalyzeStatusText('Descargando y analizando archivo desde OneDrive...')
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
          residencyId: targetResidencyId,
          useAi: forceAiOnDocs,
        }),
      })
      const parsed = await parseImportApiResponse(resp, 'No se pudo leer el archivo desde OneDrive.')
      if (!parsed.ok) {
        setErrorMsg(parsed.error || 'No se pudo leer el archivo desde OneDrive.')
        return
      }
      setStagingRecords(aplicarAreaPorDefecto(parsed.records ?? []))
      setDetectedFormat(parsed.detectedFormat ?? 'OneDrive')
      setWarnings(parsed.warnings ?? [])
      setSourceLabel(`OneDrive · ${parsed.detectedFormat ?? 'archivo'}`)
    } catch {
      setErrorMsg('Error de conexión al analizar el enlace de OneDrive.')
    } finally {
      setIsAnalyzing(false)
      setAnalyzeStatusText(null)
    }
  }

  async function analizarArchivo() {
    if (selectedFiles.length === 0) {
      setErrorMsg('Selecciona uno o más archivos (.xlsx, .docx, .pdf, .csv, .txt, .json o imágenes).')
      return
    }
    setIsAnalyzing(true)
    setAnalyzeStatusText('Analizando archivo(s)...')
    setErrorMsg(null)
    setSuccessMsg(null)
    setWarnings([])
    try {
      const fd = new FormData()
      fd.append('residencyId', targetResidencyId)
      fd.append('stream', '1')
      if (forceAiOnDocs) fd.append('forceAi', '1')
      for (const f of selectedFiles) {
        const esImagen =
          f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|heic|heif)$/i.test(f.name)
        fd.append('files', esImagen ? await optimizarImagenParaIA(f) : f)
      }
      const resp = await fetch('/api/plataforma/import', {
        method: 'POST',
        body: fd,
      })
      const parsed = await parseImportApiResponse(
        resp,
        'No se pudo analizar el archivo seleccionado.',
        (stage) => setAnalyzeStatusText(stage)
      )
      if (!parsed.ok) {
        setErrorMsg(parsed.error || 'No se pudo analizar el archivo seleccionado.')
        return
      }
      setStagingRecords(aplicarAreaPorDefecto(parsed.records ?? []))
      setDetectedFormat(parsed.detectedFormat ?? selectedFiles.map((f) => f.name).join(', '))
      setWarnings(parsed.warnings ?? [])
      setSourceLabel(`Archivo: ${selectedFiles.map((f) => f.name).join(', ')}`)
    } catch {
      setErrorMsg('Error de red al subir y analizar el archivo.')
    } finally {
      setIsAnalyzing(false)
      setAnalyzeStatusText(null)
    }
  }

  async function analizarTextoPegado(usarIaExplicita = false) {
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
          action: usarIaExplicita ? 'parse-ai-text' : 'parse-text',
          rawText: pastedText,
          residencyId: targetResidencyId,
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
      setStagingRecords(aplicarAreaPorDefecto(data.records ?? []))
      setDetectedFormat(data.detectedFormat ?? 'Texto pegado')
      setWarnings(data.warnings ?? [])
      setSourceLabel(
        usarIaExplicita
          ? lockedToResidency
            ? 'Texto IA'
            : 'Texto IA SuperAdmin'
          : 'Texto / Excel pegado'
      )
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
      inpatientArea: manualForm.inpatientArea || defaultAreaMI,
    }
    setStagingRecords((prev) => [...prev, copia])
    setDetectedFormat('Carga manual / mixta')
    setSourceLabel(lockedToResidency ? 'Carga manual' : 'Carga manual SuperAdmin')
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

  function aplicarAreaATodos(area: string) {
    setDefaultAreaMI(area)
    if (!area) return
    setStagingRecords((prev) =>
      prev.map((r) => (r.serviceType === 'propio' ? { ...r, inpatientArea: area } : r))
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
          defaultAreaMI: esMedicinaInterna ? defaultAreaMI : undefined,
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
      limpiarImagenes()
      router.refresh()
    } catch {
      setErrorMsg('Error de conexión al guardar los registros en la base de datos.')
    } finally {
      setIsCommitting(false)
    }
  }

  return (
    <details
      id="importador-residencias"
      open={Boolean(lockedToResidency)}
      className="group bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden"
    >
      <summary className="list-none cursor-pointer px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-700/30 transition-colors">
        <div className="flex items-start gap-2.5">
          <FileSpreadsheet className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
              Importador Clínico Universal por Residencia e Interfaz
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Automatiza la carga desde imágenes/capturas (IA), archivos Word/Excel/PDF/CSV, OneDrive, texto de guardia o captura manual y ubica cada dato en su acápite exacto.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {stagingRecords.length > 0 && (
            <span className="px-2.5 py-1 rounded-lg border border-sky-200 bg-sky-50 text-sky-800 text-xs font-bold tabular-nums">
              {stagingRecords.length} registro(s) en cola
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <ChevronDown className="w-4 h-4 transition-transform -rotate-90 group-open:rotate-0" />
            <span className="group-open:hidden">Expandir</span>
            <span className="hidden group-open:inline">Contraer</span>
          </span>
        </div>
      </summary>

      <div className="border-t border-slate-200 dark:border-slate-700 p-6 space-y-5">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={descargarPlantillaCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Descargar plantilla CSV</span>
          </button>
        </div>

        {/* Selector de residencia / interfaz destino + Área Medicina Interna */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className={esMedicinaInterna ? 'md:col-span-1' : 'md:col-span-2'}>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              1. Residencia / Interfaz de destino
            </label>
            {lockedToResidency ? (
              <div className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-semibold truncate">
                {targetResidency?.name ?? 'Tu residencia'}
              </div>
            ) : (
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
            )}
          </div>

          {esMedicinaInterna && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                2. Área de ingreso por defecto (Med. Interna)
              </label>
              <select
                value={defaultAreaMI}
                onChange={(e) => aplicarAreaATodos(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium"
              >
                <option value="">Sin área fija (usar detectada o asignar luego)</option>
                {areasMI.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>
          )}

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
            onClick={() => setActiveTab('images')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'images'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Imágenes / Capturas (IA)</span>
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
            <span>Subir Archivo (Word / Excel / PDF)</span>
          </button>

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

        {/* Pestaña 1: IMÁGENES / CAPTURAS (IA) */}
        {activeTab === 'images' && (
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Reconocimiento automático desde fotos, capturas de WhatsApp o tablas en imagen
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Sube hasta 10 imágenes (JPG, PNG, WebP), arrástralas aquí o pega una captura directa con Ctrl+V.
                </p>
              </div>
              {!aiConfigured && (
                <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md">
                  Requiere variable GEMINI_API_KEY en el servidor
                </span>
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault()
                setIsDraggingImages(true)
              }}
              onDragLeave={() => setIsDraggingImages(false)}
              onDrop={(e) => {
                e.preventDefault()
                setIsDraggingImages(false)
                if (e.dataTransfer.files?.length) {
                  agregarImagenesALaCola(e.dataTransfer.files)
                }
              }}
              className={`border-2 border-dashed rounded-xl p-5 text-center transition-colors ${
                isDraggingImages
                  ? 'border-sky-500 bg-sky-50/60 dark:bg-sky-900/20'
                  : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
              }`}
            >
              <ImagePlus className="w-7 h-7 text-slate-400 mx-auto mb-2" />
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Seleccionar imágenes o fotos de guardia</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    if (e.target.files?.length) agregarImagenesALaCola(e.target.files)
                    e.target.value = ''
                  }}
                  className="hidden"
                />
              </label>
              <p className="text-[11px] text-slate-400 mt-2">
                También puedes presionar Ctrl+V para pegar una captura de pantalla al instante.
              </p>
            </div>

            {imageDrafts.length > 0 && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                  {imageDrafts.map((img) => (
                    <div
                      key={img.id}
                      className="relative group rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.previewUrl}
                        alt={img.file.name}
                        className="w-full h-28 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => quitarImagen(img.id)}
                        title="Quitar imagen"
                        className="absolute top-1.5 right-1.5 p-1 rounded-full bg-slate-900/75 text-white hover:bg-rose-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                      <p className="px-2 py-1 text-[10px] text-slate-600 dark:text-slate-300 truncate">
                        {img.file.name}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={limpiarImagenes}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    Quitar todas
                  </button>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={analizarImagenesIA}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {isAnalyzing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    <span>
                      {isAnalyzing && analyzeStatusText
                        ? analyzeStatusText
                        : `Reconocer información (${imageDrafts.length})`}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Pestaña 2: SUBIR ARCHIVO */}
        {activeTab === 'file' && (
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-3">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Selecciona uno o más archivos (.docx, .xlsx, .pdf, .csv, .tsv, .txt, .json o imágenes · máx 10 MB c/u)
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                type="file"
                multiple
                accept=".xlsx,.docx,.pdf,.csv,.tsv,.txt,.json,image/*"
                onChange={(e) => setSelectedFiles(e.target.files ? Array.from(e.target.files) : [])}
                className="flex-1 text-xs text-slate-700 dark:text-slate-200 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-200 file:text-slate-800 dark:file:bg-slate-700 dark:file:text-slate-100 cursor-pointer"
              />
              <button
                type="button"
                disabled={isAnalyzing || selectedFiles.length === 0}
                onClick={analizarArchivo}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-700 text-white text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                <span>Analizar {selectedFiles.length > 1 ? `(${selectedFiles.length})` : 'archivo'}</span>
              </button>
            </div>
            <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={forceAiOnDocs}
                onChange={(e) => setForceAiOnDocs(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>
                Forzar análisis inteligente con IA para documentos con formatos irregulares o texto narrativo
              </span>
            </label>
          </div>
        )}

        {/* Pestaña 3: ONEDRIVE */}
        {activeTab === 'onedrive' && (
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-3">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Enlace compartido de OneDrive o SharePoint (.xlsx, .docx, .pdf, .csv, .txt o imagen)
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
              El enlace en OneDrive debe estar configurado en modo &quot;Cualquier persona con el vínculo&quot;. Si la guardia tiene restricciones corporativas, descarga el Word/Excel o sube capturas aquí.
            </p>
          </div>
        )}

        {/* Pestaña 4: PEGAR TEXTO */}
        {activeTab === 'paste' && (
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Pega filas de Excel, Word, mensajes de WhatsApp o notas de guardia libres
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
              placeholder="Pega aquí la tabla o bloque completo del paciente (ej. 210 C2, fecha, AMC:, MED:, HOSP:, QX:, ALERG:, labs, pendientes...)"
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => analizarTextoPegado(false)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 text-slate-800 dark:text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <ClipboardPaste className="w-4 h-4" />}
                <span>Detección rápida</span>
              </button>
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => analizarTextoPegado(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>IA Auto-ordenar texto libre</span>
              </button>
            </div>
          </div>
        )}

        {/* Pestaña 5: MANUAL */}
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
              <div className="grid grid-cols-3 gap-1.5">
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
                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Sexo
                  </label>
                  <select
                    value={manualForm.sex}
                    onChange={(e) => setManualForm({ ...manualForm, sex: e.target.value })}
                    className="w-full px-1.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="Femenino">F</option>
                    <option value="Masculino">M</option>
                    <option value="No especificado">N/E</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    TIPIF
                  </label>
                  <input
                    value={manualForm.bloodType}
                    onChange={(e) => setManualForm({ ...manualForm, bloodType: e.target.value })}
                    placeholder="O+"
                    className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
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
                  placeholder="Ej. 210"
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
                  placeholder="Ej. Cama 2"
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
                  placeholder="Ej. Penicilina o Niega alergias"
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
                  placeholder="Diagnóstico principal"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Diagnósticos Secundarios
                </label>
                <input
                  value={manualForm.secondaryDiagnoses}
                  onChange={(e) => setManualForm({ ...manualForm, secondaryDiagnoses: e.target.value })}
                  placeholder="Comorbilidades y diagnósticos adicionales"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Patológicos (AMC)
                </label>
                <input
                  value={manualForm.pathologicalHistory}
                  onChange={(e) => setManualForm({ ...manualForm, pathologicalHistory: e.target.value })}
                  placeholder="HTA, DM2..."
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Medicamentos Habituales (MED)
                </label>
                <input
                  value={manualForm.currentMedications}
                  onChange={(e) => setManualForm({ ...manualForm, currentMedications: e.target.value })}
                  placeholder="Metformina, etc."
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Quirúrgicos (QX)
                </label>
                <input
                  value={manualForm.surgicalHistory}
                  onChange={(e) => setManualForm({ ...manualForm, surgicalHistory: e.target.value })}
                  placeholder="Cirugías previas"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {esMedicinaInterna ? 'Otros (Hosp/Traum/Transf)' : 'Familiares / Otros'}
                </label>
                <input
                  value={manualForm.otherHistory}
                  onChange={(e) => setManualForm({ ...manualForm, otherHistory: e.target.value })}
                  placeholder="Hosp, traumáticos, transfusiones"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Laboratorios (opcional: [DD/MM/YYYY] Parámetro: Valor)
                </label>
                <input
                  value={manualForm.labsSummary}
                  onChange={(e) => setManualForm({ ...manualForm, labsSummary: e.target.value })}
                  placeholder="[16/12/2026] Urea: 48.6; [16/12/2026] Creat: 0.67"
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
                  placeholder="RX pierna derecha pend; Hemocultivo 15/12/26"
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
                      : 'Dpto. de Base / Interconsultante'}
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
                  placeholder="Ej. Medicina Interna"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Tratamiento Actual
                </label>
                <input
                  value={manualForm.currentTreatment}
                  onChange={(e) => setManualForm({ ...manualForm, currentTreatment: e.target.value })}
                  placeholder="Plan terapéutico"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Hábitos Tóxicos
                </label>
                <input
                  value={manualForm.habitsHistory}
                  onChange={(e) => setManualForm({ ...manualForm, habitsHistory: e.target.value })}
                  placeholder="Tabaquismo, alcohol..."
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

        {/* Vista previa editable detallada antes de guardar */}
        {stagingRecords.length > 0 && (
          <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-700">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                  Vista previa editable ({stagingRecords.length} registro/s listos para ubicar)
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

            <div className="space-y-3">
              {stagingRecords.map((rec, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700">
                    <span className="font-bold text-slate-800 dark:text-white">
                      Paciente #{idx + 1} · {rec.firstName} {rec.lastName}
                    </span>
                    <button
                      type="button"
                      onClick={() => eliminarRegistro(idx)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Quitar</span>
                    </button>
                  </div>

                  {/* Fila 1: Identidad, Ubicación, Fecha y Acápite */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Nombre</label>
                      <input
                        value={rec.firstName}
                        onChange={(e) => actualizarCampoRegistro(idx, 'firstName', e.target.value)}
                        className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900 font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Apellido</label>
                      <input
                        value={rec.lastName}
                        onChange={(e) => actualizarCampoRegistro(idx, 'lastName', e.target.value)}
                        className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900 font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Edad / Sexo</label>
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
                          className="w-14 px-1.5 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900 tabular-nums"
                        />
                        <select
                          value={rec.sex}
                          onChange={(e) => actualizarCampoRegistro(idx, 'sex', e.target.value)}
                          className="flex-1 min-w-0 px-1 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                        >
                          <option value="Femenino">F</option>
                          <option value="Masculino">M</option>
                          <option value="No especificado">N/E</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">TIPIF / Exp.</label>
                      <div className="flex gap-1">
                        <input
                          value={rec.bloodType}
                          onChange={(e) => actualizarCampoRegistro(idx, 'bloodType', e.target.value)}
                          placeholder="O+"
                          className="w-12 px-1.5 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900 font-bold text-rose-700"
                        />
                        <input
                          value={rec.expedienteNumber}
                          onChange={(e) => actualizarCampoRegistro(idx, 'expedienteNumber', e.target.value)}
                          placeholder="Auto"
                          className="flex-1 min-w-0 px-1.5 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900 font-mono"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Hab / Cama</label>
                      <div className="flex gap-1">
                        <input
                          value={rec.room}
                          onChange={(e) => actualizarCampoRegistro(idx, 'room', e.target.value)}
                          placeholder="Hab"
                          className="w-1/2 px-1.5 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                        />
                        <input
                          value={rec.bed}
                          onChange={(e) => actualizarCampoRegistro(idx, 'bed', e.target.value)}
                          placeholder="Cama"
                          className="w-1/2 px-1.5 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Fecha ingreso</label>
                      <input
                        type="date"
                        value={rec.admissionDate}
                        onChange={(e) => actualizarCampoRegistro(idx, 'admissionDate', e.target.value)}
                        className="w-full px-1.5 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Dpto. Base</label>
                      <input
                        value={rec.consultingDepartment}
                        onChange={(e) => actualizarCampoRegistro(idx, 'consultingDepartment', e.target.value)}
                        placeholder="Medicina Interna"
                        className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        {esMedicinaInterna ? 'Acápite / Área MI' : 'Acápite'}
                      </label>
                      <div className="space-y-1">
                        <select
                          value={rec.serviceType}
                          onChange={(e) => actualizarCampoRegistro(idx, 'serviceType', e.target.value)}
                          className="w-full px-1.5 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900 font-medium"
                        >
                          <option value="propio">Propios</option>
                          <option value="interconsulta">Interconsultas</option>
                          <option value="consulta">Consulta</option>
                          <option value="hemodialisis">Hemodiálisis</option>
                          <option value="biopsia">Biopsias</option>
                        </select>
                        {esMedicinaInterna && rec.serviceType === 'propio' && (
                          <select
                            value={rec.inpatientArea}
                            onChange={(e) => actualizarCampoRegistro(idx, 'inpatientArea', e.target.value)}
                            className="w-full px-1.5 py-1 border border-indigo-300 rounded bg-indigo-50 text-indigo-900 font-medium"
                          >
                            <option value="">Sin área</option>
                            {areasMI.map((a) => (
                              <option key={a} value={a}>
                                {a}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Fila 2: Diagnósticos y Alergias */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Diagnóstico Principal
                      </label>
                      <textarea
                        rows={2}
                        value={rec.primaryDiagnosis}
                        onChange={(e) => actualizarCampoRegistro(idx, 'primaryDiagnosis', e.target.value)}
                        className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Diagnósticos Secundarios
                      </label>
                      <textarea
                        rows={2}
                        value={rec.secondaryDiagnoses}
                        onChange={(e) => actualizarCampoRegistro(idx, 'secondaryDiagnoses', e.target.value)}
                        className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Alergias (ALERG)
                      </label>
                      <input
                        value={rec.allergies}
                        onChange={(e) => actualizarCampoRegistro(idx, 'allergies', e.target.value)}
                        placeholder="Niega alergias o listar alergias"
                        className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900 mb-1"
                      />
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        TFG (opcional)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={rec.gfrValue ?? ''}
                        onChange={(e) =>
                          actualizarCampoRegistro(
                            idx,
                            'gfrValue',
                            e.target.value ? parseFloat(e.target.value) : null
                          )
                        }
                        placeholder="mL/min/1.73m²"
                        className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                      />
                    </div>
                  </div>

                  {/* Fila 3: Antecedentes desglosados */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Patológicos (AMC)
                      </label>
                      <textarea
                        rows={2}
                        value={rec.pathologicalHistory}
                        onChange={(e) => actualizarCampoRegistro(idx, 'pathologicalHistory', e.target.value)}
                        className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Medicamentos (MED)
                      </label>
                      <textarea
                        rows={2}
                        value={rec.currentMedications}
                        onChange={(e) => actualizarCampoRegistro(idx, 'currentMedications', e.target.value)}
                        className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Quirúrgicos (QX)
                      </label>
                      <textarea
                        rows={2}
                        value={rec.surgicalHistory}
                        onChange={(e) => actualizarCampoRegistro(idx, 'surgicalHistory', e.target.value)}
                        className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        {esMedicinaInterna ? 'Otros (Hosp/Traum/Transf)' : 'Otros / Familiares'}
                      </label>
                      <textarea
                        rows={2}
                        value={rec.otherHistory || rec.familyHistory}
                        onChange={(e) => actualizarCampoRegistro(idx, 'otherHistory', e.target.value)}
                        className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Hábitos Tóxicos (HB TOX)
                      </label>
                      <textarea
                        rows={2}
                        value={rec.habitsHistory}
                        onChange={(e) => actualizarCampoRegistro(idx, 'habitsHistory', e.target.value)}
                        className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                      />
                    </div>
                  </div>

                  {/* Fila 4: Laboratorios con fecha, Pendientes, Estudios y Tratamiento */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Laboratorios (con fecha)
                      </label>
                      <textarea
                        rows={3}
                        value={rec.labsSummary}
                        onChange={(e) => actualizarCampoRegistro(idx, 'labsSummary', e.target.value)}
                        className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900 font-mono text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Pendientes / Órdenes
                      </label>
                      <textarea
                        rows={3}
                        value={rec.pendingTasks}
                        onChange={(e) => actualizarCampoRegistro(idx, 'pendingTasks', e.target.value)}
                        className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Estudios realizados (RMN/TAC/RX/Eco)
                      </label>
                      <textarea
                        rows={3}
                        value={rec.studiesSummary}
                        onChange={(e) => actualizarCampoRegistro(idx, 'studiesSummary', e.target.value)}
                        className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Tratamiento / Vitales
                      </label>
                      <textarea
                        rows={2}
                        value={rec.currentTreatment}
                        onChange={(e) => actualizarCampoRegistro(idx, 'currentTreatment', e.target.value)}
                        placeholder="Tratamiento"
                        className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900 mb-1"
                      />
                      <input
                        value={rec.vitalsSummary}
                        onChange={(e) => actualizarCampoRegistro(idx, 'vitalsSummary', e.target.value)}
                        placeholder="Vitales (TA, FC, Temp...)"
                        className="w-full px-2 py-1 border border-slate-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </details>
  )
}
