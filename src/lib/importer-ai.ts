import { GoogleGenAI } from '@google/genai'
import {
  crearRegistroVacio,
  formatClinicalDateIso,
  type ImportedClinicalRecord,
} from '@/lib/residency-importer'

export type AiMediaInput = {
  base64: string
  mimeType: string
  filename?: string
  kind: 'image' | 'document'
}

export function isGeminiImporterConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0)
}

const CLINICAL_EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    records: {
      type: 'array',
      description: 'Lista de pacientes clínicos detectados en las imágenes, documentos o texto.',
      items: {
        type: 'object',
        properties: {
          expedienteNumber: { type: 'string' },
          firstName: { type: 'string' },
          lastName: { type: 'string' },
          age: { type: 'number' },
          sex: { type: 'string' },
          phone: { type: 'string' },
          cedula: { type: 'string' },
          bloodType: { type: 'string' },
          serviceType: {
            type: 'string',
            enum: ['propio', 'interconsulta', 'consulta', 'hemodialisis', 'biopsia'],
          },
          inpatientArea: { type: 'string' },
          consultingDepartment: { type: 'string' },
          room: { type: 'string' },
          bed: { type: 'string' },
          admissionDate: { type: 'string' },
          admissionType: { type: 'string' },
          attendingDoctor: { type: 'string' },
          chiefComplaint: { type: 'string' },
          primaryDiagnosis: { type: 'string' },
          secondaryDiagnoses: { type: 'string' },
          allergies: { type: 'string' },
          pathologicalHistory: { type: 'string' },
          surgicalHistory: { type: 'string' },
          familyHistory: { type: 'string' },
          otherHistory: { type: 'string' },
          habitsHistory: { type: 'string' },
          currentMedications: { type: 'string' },
          currentTreatment: { type: 'string' },
          pendingTasks: { type: 'string' },
          vitalsSummary: { type: 'string' },
          labsSummary: { type: 'string' },
          studiesSummary: { type: 'string' },
          gfrValue: { type: 'number' },
          clinicalStatus: { type: 'string' },
          oxygenSupport: { type: 'string' },
          procedureName: { type: 'string' },
          affectedLimb: { type: 'string' },
          triageLevel: { type: 'string' },
          amc: { type: 'string' },
          viralSerology: { type: 'string' },
          vascularAccess: { type: 'string' },
          clinicalNotes: { type: 'string' },
        },
        required: ['firstName', 'lastName'],
      },
    },
    warnings: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['records'],
}

export async function extraerRegistrosClinicosConIA(params: {
  media?: AiMediaInput[]
  rawText?: string
  targetInterfaceMode?: string
  areasDisponibles?: string[]
}): Promise<{
  records: ImportedClinicalRecord[]
  warnings: string[]
}> {
  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) {
    throw new Error(
      'Falta configurar GEMINI_API_KEY en el servidor (Settings > Secrets / variables de entorno) para analizar imágenes, PDFs o texto con IA.'
    )
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  })

  const areasHint =
    params.areasDisponibles && params.areasDisponibles.length > 0
      ? `Áreas válidas configuradas para Medicina Interna: ${params.areasDisponibles.join(', ')}.`
      : ''

  const systemInstruction = `Eres un asistente médico experto en digitalización de censos hospitalarios, pases de guardia, hojas de evolución y listas de consulta de hospitales en República Dominicana y Latinoamérica.
Tu trabajo es extraer TODOS los datos clínicos reales de cada paciente presente en las imágenes, PDFs o texto y ubicarlos con precisión en el esquema JSON estructurado.

Reglas estrictas de extracción:
1. Nombres y edad: Si aparece "MARTINA POCHE, 72A" o "JUAN PEREZ (54 años)", separa firstName ("Martina"), lastName ("Poche") y age (72). Si el sexo es obvio por nombre o texto indícalo ("Femenino" / "Masculino"), de lo contrario "No especificado".
2. Habitación, Cama y Dpto de base: Si dice "210 C2", room="210", bed="Cama 2". Si dice "MED INTERNA" o "CIRUGIA", normaliza consultingDepartment (ej. "Medicina Interna", "Cirugía General", "Neurología", "Neurocirugía", "Nefrología", "Cardiología", "Ortopedia y Traumatología").
3. Fechas DD/MM/YY: En censos hispanos "9/12/26" significa 9 de diciembre de 2026 -> admissionDate="2026-12-09". Convierte siempre fechas de ingreso a formato ISO YYYY-MM-DD. No confundas mes y día.
4. Antecedentes exactos:
   - AMC (Antecedentes Médicos / Patológicos) -> pathologicalHistory (y también amc si aplica).
   - MED (Medicamentos habituales) -> currentMedications.
   - QX / CX (Quirúrgicos) -> surgicalHistory.
   - HOSP, TRAUM, TRANSF, OTROS -> agrúpalos de forma clara en otherHistory (ej. "Hosp: No referidos · Traum: Negados · Transf: Positivos (1 paquete globular)...").
   - HB TOX (Hábitos tóxicos) -> habitsHistory.
   - HF / Familiares -> familyHistory (si aplica).
   - ALERG -> allergies (si dice NEGADOS / NIEGA / NO REFIERE pon "Niega alergias").
5. Diagnósticos: El diagnóstico principal va en primaryDiagnosis; los demás diagnósticos o comorbilidades van en secondaryDiagnoses separados por " · ".
6. Laboratorios con fecha: En labsSummary incluye cada resultado precedido por su fecha en formato "[DD/MM/YYYY] PARÁMETRO: VALOR" separado por saltos de línea ("\\n"). Ejemplo: "[16/12/2026] UREA: 48.6\\n[16/12/2026] CREAT: 0.67\\n[15/12/2026] WBC: 24.1".
7. Tipificación sanguínea: Si aparece "TIPIF: O+" o similar, pon "O+" en bloodType (NO lo mezcles en labsSummary).
8. Pendientes vs Estudios realizados:
   - Órdenes pendientes, estudios pendientes ("RX PIERNA Y RODILLA DERECHA PEND", "SE TOMÓ HEMOCULTIVO 15/12/26" pendiente resultado) -> pendingTasks separados por "; ".
   - Reportes/hallazgos de estudios ya realizados (TAC, RMN, Sonografía, RX con conclusión) -> studiesSummary separados por "\\n".
9. TFG: Si aparece TFG / Filtración glomerular numérica, pon el número en gfrValue.
10. Nunca inventes información que no esté en la fuente; deja vacío "" si un dato no aparece.`

  const promptText = [
    `Interfaz destino: ${params.targetInterfaceMode || 'Hospitalización General'}.`,
    areasHint,
    params.rawText?.trim()
      ? `Contenido textual adicional a analizar:\n"""\n${params.rawText.trim().slice(0, 35000)}\n"""`
      : 'Analiza las imágenes/documentos adjuntos y extrae todos los pacientes en orden.',
  ]
    .filter(Boolean)
    .join('\n\n')

  const inputParts: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; data: string; mime_type: string }
    | { type: 'document'; data: string; mime_type: string }
  > = [{ type: 'text', text: promptText }]

  for (const item of params.media ?? []) {
    if (item.kind === 'image') {
      inputParts.push({
        type: 'image',
        data: item.base64,
        mime_type: item.mimeType,
      })
    } else {
      inputParts.push({
        type: 'document',
        data: item.base64,
        mime_type: item.mimeType,
      })
    }
  }

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: inputParts,
    system_instruction: systemInstruction,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: CLINICAL_EXTRACTION_SCHEMA,
    },
    store: false,
  })

  const rawOut = interaction.output_text ?? ''
  if (!rawOut.trim()) {
    throw new Error('La IA no devolvió datos reconocibles de la fuente proporcionada.')
  }

  let parsedJson: { records?: Array<Record<string, unknown>>; warnings?: string[] }
  try {
    parsedJson = JSON.parse(rawOut) as {
      records?: Array<Record<string, unknown>>
      warnings?: string[]
    }
  } catch {
    throw new Error('No se pudo interpretar la respuesta estructurada de la IA.')
  }

  const rawList = Array.isArray(parsedJson.records) ? parsedJson.records : []
  const records: ImportedClinicalRecord[] = []

  const defaultService: ImportedClinicalRecord['serviceType'] =
    params.targetInterfaceMode === 'HEMODIALISIS'
      ? 'hemodialisis'
      : params.targetInterfaceMode === 'CONSULTAS' || params.targetInterfaceMode === 'PSIQUIATRIA'
        ? 'consulta'
        : 'propio'

  for (let i = 0; i < rawList.length; i++) {
    const src = rawList[i]
    const rec = crearRegistroVacio(i + 1)
    rec.serviceType = defaultService

    const str = (k: string) => (typeof src[k] === 'string' ? src[k].trim() : '')
    const num = (k: string): number | null => {
      const v = src[k]
      if (typeof v === 'number' && Number.isFinite(v)) return v
      if (typeof v === 'string') {
        const parsed = parseFloat(v.replace(/[^\d.]/g, ''))
        return Number.isFinite(parsed) ? parsed : null
      }
      return null
    }

    rec.expedienteNumber = str('expedienteNumber')
    rec.firstName = str('firstName') || 'Paciente'
    rec.lastName = str('lastName') || 'Importado'
    const ageVal = num('age')
    rec.age = ageVal !== null && ageVal >= 0 && ageVal <= 125 ? Math.round(ageVal) : null
    rec.sex = str('sex') || 'No especificado'
    rec.phone = str('phone')
    rec.cedula = str('cedula')
    rec.bloodType = str('bloodType').toUpperCase().replace(/\s+/g, '')

    const rawSvc = str('serviceType')
    if (
      rawSvc === 'propio' ||
      rawSvc === 'interconsulta' ||
      rawSvc === 'consulta' ||
      rawSvc === 'hemodialisis' ||
      rawSvc === 'biopsia'
    ) {
      rec.serviceType = rawSvc
    }

    rec.inpatientArea = str('inpatientArea')
    rec.consultingDepartment = str('consultingDepartment')
    rec.room = str('room')
    rec.bed = str('bed')

    const rawAdmDate = str('admissionDate')
    const isoAdm = formatClinicalDateIso(rawAdmDate)
    rec.admissionDate = isoAdm || rec.admissionDate

    rec.admissionType = str('admissionType') || rec.admissionType
    rec.attendingDoctor = str('attendingDoctor')
    rec.chiefComplaint = str('chiefComplaint')
    rec.primaryDiagnosis = str('primaryDiagnosis')
    rec.secondaryDiagnoses = str('secondaryDiagnoses')
    rec.allergies = str('allergies')
    rec.pathologicalHistory = str('pathologicalHistory')
    rec.surgicalHistory = str('surgicalHistory')
    rec.familyHistory = str('familyHistory')
    rec.otherHistory = str('otherHistory')
    rec.habitsHistory = str('habitsHistory')
    rec.currentMedications = str('currentMedications')
    rec.currentTreatment = str('currentTreatment')
    rec.pendingTasks = str('pendingTasks')
    rec.vitalsSummary = str('vitalsSummary')
    rec.labsSummary = str('labsSummary')
    rec.studiesSummary = str('studiesSummary')

    const gfr = num('gfrValue')
    rec.gfrValue = gfr !== null && gfr >= 0 && gfr <= 300 ? gfr : null

    rec.clinicalStatus = str('clinicalStatus') || rec.clinicalStatus
    rec.oxygenSupport = str('oxygenSupport') || rec.oxygenSupport
    rec.procedureName = str('procedureName')
    rec.affectedLimb = str('affectedLimb')
    rec.triageLevel = str('triageLevel') || rec.triageLevel
    rec.amc = str('amc') || rec.pathologicalHistory
    rec.viralSerology = str('viralSerology')
    rec.vascularAccess = str('vascularAccess')
    rec.clinicalNotes = str('clinicalNotes')

    records.push(rec)
  }

  return {
    records,
    warnings: Array.isArray(parsedJson.warnings)
      ? parsedJson.warnings.filter((w): w is string => typeof w === 'string')
      : [],
  }
}
