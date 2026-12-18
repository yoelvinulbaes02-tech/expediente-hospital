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

function normalizeMimeType(mime: string, kind: 'image' | 'document'): string {
  const clean = mime.split(';')[0].trim().toLowerCase()
  if (clean === 'image/jpg') return 'image/jpeg'
  if (kind === 'document') return clean || 'application/pdf'
  if (clean.startsWith('image/')) return clean
  return 'image/jpeg'
}

function extractTextFromInteraction(interaction: unknown): string {
  if (!interaction || typeof interaction !== 'object') return ''
  const obj = interaction as {
    output_text?: unknown
    steps?: Array<{
      type?: string
      content?: Array<{ type?: string; text?: string }> | string
      text?: string
    }>
    outputs?: Array<{ type?: string; text?: string }>
  }

  if (typeof obj.output_text === 'string' && obj.output_text.trim()) {
    return obj.output_text
  }

  if (Array.isArray(obj.outputs)) {
    const joined = obj.outputs
      .filter((o) => typeof o?.text === 'string')
      .map((o) => o.text as string)
      .join('\n')
      .trim()
    if (joined) return joined
  }

  if (Array.isArray(obj.steps)) {
    const chunks: string[] = []
    for (const step of obj.steps) {
      if (step?.type === 'thought') continue
      if (typeof step?.text === 'string') chunks.push(step.text)
      if (typeof step?.content === 'string') chunks.push(step.content)
      if (Array.isArray(step?.content)) {
        for (const c of step.content) {
          if (c?.type === 'text' && typeof c.text === 'string') {
            chunks.push(c.text)
          }
        }
      }
    }
    const joined = chunks.join('\n').trim()
    if (joined) return joined
  }

  return ''
}

function parseJsonPayloadSafely(rawText: string): {
  records?: Array<Record<string, unknown>>
  warnings?: string[]
} {
  const normalizeParsed = (val: unknown): {
    records?: Array<Record<string, unknown>>
    warnings?: string[]
  } => {
    if (Array.isArray(val)) {
      return {
        records: val.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object')),
      }
    }
    if (val && typeof val === 'object') {
      return val as {
        records?: Array<Record<string, unknown>>
        warnings?: string[]
      }
    }
    return { records: [] }
  }

  const trimmed = rawText.trim()
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed

  try {
    return normalizeParsed(JSON.parse(candidate))
  } catch {
    const firstBrace = candidate.indexOf('{')
    const lastBrace = candidate.lastIndexOf('}')
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return normalizeParsed(JSON.parse(candidate.slice(firstBrace, lastBrace + 1)))
      } catch {
        // Intentar extraer arreglo JSON directo si no es objeto
      }
    }
    const firstBracket = candidate.indexOf('[')
    const lastBracket = candidate.lastIndexOf(']')
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      return normalizeParsed(JSON.parse(candidate.slice(firstBracket, lastBracket + 1)))
    }
    throw new Error('No se pudo interpretar la respuesta estructurada de la IA.')
  }
}

function formatGeminiErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '')
  const lower = raw.toLowerCase()
  if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('401')) {
    return 'La clave GEMINI_API_KEY configurada no es válida. Revísala en las variables de entorno.'
  }
  if (lower.includes('429') || lower.includes('quota') || lower.includes('resource_exhausted')) {
    return 'Se alcanzó temporalmente el límite de consultas de la API de Gemini. Espera unos segundos e intenta de nuevo.'
  }
  if (lower.includes('403') || lower.includes('permission_denied')) {
    return 'La clave GEMINI_API_KEY no tiene permiso para usar este modelo en el proyecto configurado.'
  }
  if (lower.includes('unsupported') && lower.includes('mime')) {
    return 'El formato de la imagen no es compatible. Intenta convertir o pegar la captura como JPG o PNG.'
  }
  if (lower.includes('timeout') || lower.includes('aborted')) {
    return 'Gemini tardó demasiado en responder. Intenta nuevamente con 1 imagen a la vez.'
  }
  if (raw.trim()) {
    return `Error al analizar con IA: ${raw.slice(0, 220)}`
  }
  return 'La IA no pudo procesar las imágenes enviadas.'
}

function isFatalAuthError(err: unknown): boolean {
  const raw = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase()
  return (
    raw.includes('api_key_invalid') ||
    raw.includes('api key not valid') ||
    raw.includes('401') ||
    raw.includes('403') ||
    raw.includes('permission_denied')
  )
}

export async function extraerRegistrosClinicosConIA(params: {
  media?: AiMediaInput[]
  rawText?: string
  targetInterfaceMode?: string
  areasDisponibles?: string[]
  onProgress?: () => void
  onStatus?: (stage: string) => void
}): Promise<{
  records: ImportedClinicalRecord[]
  warnings: string[]
}> {
  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) {
    throw new Error(
      'Falta configurar GEMINI_API_KEY en el servidor (Vercel Environment Variables o .env.local) para analizar imágenes, PDFs o texto con IA.'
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
Tu trabajo es extraer TODOS los datos clínicos reales de cada paciente presente en las imágenes, PDFs o texto y devolver exclusivamente JSON válido con la forma:
{
  "records": [
    {
      "expedienteNumber": "",
      "firstName": "",
      "lastName": "",
      "age": 0,
      "sex": "Femenino | Masculino | No especificado",
      "phone": "",
      "cedula": "",
      "bloodType": "",
      "serviceType": "propio | interconsulta | consulta | hemodialisis | biopsia",
      "inpatientArea": "",
      "consultingDepartment": "",
      "room": "",
      "bed": "",
      "admissionDate": "YYYY-MM-DD",
      "admissionType": "",
      "attendingDoctor": "",
      "chiefComplaint": "",
      "primaryDiagnosis": "",
      "secondaryDiagnoses": "",
      "allergies": "",
      "pathologicalHistory": "",
      "surgicalHistory": "",
      "familyHistory": "",
      "otherHistory": "",
      "habitsHistory": "",
      "currentMedications": "",
      "currentTreatment": "",
      "pendingTasks": "",
      "vitalsSummary": "",
      "labsSummary": "",
      "studiesSummary": "",
      "gfrValue": null,
      "clinicalStatus": "",
      "oxygenSupport": "",
      "procedureName": "",
      "affectedLimb": "",
      "triageLevel": "",
      "amc": "",
      "viralSerology": "",
      "vascularAccess": "",
      "clinicalNotes": ""
    }
  ],
  "warnings": []
}

Reglas estrictas de extracción:
1. Nombres y edad: Si aparece "MARTINA POCHE, 72A" o "ZOILIA PUELLO 93A", separa firstName ("Zoilia"), lastName ("Puello") y age (93). Si el sexo es evidente por nombre o texto indícalo ("Femenino" / "Masculino"), de lo contrario "No especificado".
2. Habitación, Cama y Dpto de base: Si dice "127 C1" o "210 C2", room="127", bed="Cama 1". Si dice "MED INTERNA" o "CIRUGIA", normaliza consultingDepartment ("Medicina Interna", "Cirugía General", "Neurología", "Neurocirugía", "Nefrología", "Cardiología", "Ortopedia y Traumatología").
3. Fechas DD/MM/YY: En censos hispanos "6/12/26" significa 6 de diciembre de 2026 -> admissionDate="2026-12-06". Convierte siempre fechas de ingreso a formato ISO YYYY-MM-DD.
4. Antecedentes exactos:
   - AMC (Antecedentes Médicos / Patológicos) -> pathologicalHistory y amc.
   - MED (Medicamentos habituales) -> currentMedications.
   - QX / CX (Quirúrgicos) -> surgicalHistory.
   - HOSP, TRAUM, TRANSF, OTROS -> otherHistory (ej. "Traum: Negados · Transf: Negados"). Si dice una línea combinada como "QX, TRAUM, TRANSF, ALERG: NEGADOS", asigna surgicalHistory="Negados", otherHistory="Traum: Negados · Transf: Negados" y allergies="Niega alergias".
   - HB TOX (Hábitos tóxicos) -> habitsHistory.
   - HF / Familiares -> familyHistory.
   - ALERG -> allergies (si dice NEGADOS / NIEGA / NO REFIERE pon "Niega alergias").
   - MC (Motivo de Consulta) -> chiefComplaint.
5. Diagnósticos: El diagnóstico principal va en primaryDiagnosis; los demás diagnósticos o comorbilidades van en secondaryDiagnoses separados por " · ".
6. Laboratorios con fecha: En labsSummary incluye cada resultado precedido por su fecha en formato "[DD/MM/YYYY] PARÁMETRO: VALOR" separado por saltos de línea ("\\n"). Corrige años obviamente mal tipeados si el contexto es claro (ej. "7/12/265" -> "[07/12/2026]").
7. Tipificación sanguínea: Si aparece "TIPIF: O+" o similar, pon "O+" en bloodType (NO lo mezcles en labsSummary).
8. Pendientes vs Estudios realizados:
   - Órdenes o cultivos pendientes -> pendingTasks separados por "; ".
   - Reportes/hallazgos de estudios ya realizados (TAC, RMN, Sonografía, RX con hallazgo) -> studiesSummary separados por "\\n".
9. TFG: Si aparece TFG / Filtración glomerular numérica, pon el número en gfrValue.
10. Nunca inventes información que no esté en la fuente; deja "" o null si un dato no aparece.`

  const promptText = [
    `Interfaz destino: ${params.targetInterfaceMode || 'Hospitalización General'}.`,
    areasHint,
    params.rawText?.trim()
      ? `Contenido textual adicional a analizar:\n"""\n${params.rawText.trim().slice(0, 35000)}\n"""`
      : 'Analiza las imágenes o documentos adjuntos y extrae TODOS los pacientes y todos sus datos clínicos en el JSON indicado.',
  ]
    .filter(Boolean)
    .join('\n\n')

  const inputParts: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; data: string; mime_type: string }
    | { type: 'document'; data: string; mime_type: string }
  > = [{ type: 'text', text: promptText }]

  for (const item of params.media ?? []) {
    const cleanMime = normalizeMimeType(item.mimeType, item.kind)
    if (item.kind === 'image') {
      inputParts.push({
        type: 'image',
        data: item.base64,
        mime_type: cleanMime,
      })
    } else {
      inputParts.push({
        type: 'document',
        data: item.base64,
        mime_type: cleanMime,
      })
    }
  }

  const runStreamingAttempt = async (opts: {
    model: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite'
    thinkingLevel: 'low' | 'minimal'
    useSchema: boolean
    timeoutMs: number
  }): Promise<string> => {
    params.onStatus?.(`Analizando con ${opts.model}...`)
    const stream = await ai.interactions.create(
      {
        model: opts.model,
        input: inputParts,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: opts.thinkingLevel,
        },
        response_format: opts.useSchema
          ? {
              type: 'text',
              mime_type: 'application/json',
              schema: CLINICAL_EXTRACTION_SCHEMA,
            }
          : {
              type: 'text',
              mime_type: 'application/json',
            },
        stream: true,
        store: false,
      },
      {
        retries: { strategy: 'none' },
        timeout_ms: opts.timeoutMs,
      }
    )

    const textChunks: string[] = []
    let completedInteraction: unknown = null

    for await (const event of stream) {
      const ev = event as unknown as {
        event_type?: string
        delta?: { type?: string; text?: string }
        interaction?: unknown
      }
      if (ev.event_type === 'step.delta' && ev.delta?.type === 'text' && ev.delta.text) {
        textChunks.push(ev.delta.text)
        params.onProgress?.()
      } else if (ev.event_type === 'interaction.completed' && ev.interaction) {
        completedInteraction = ev.interaction
      }
    }

    const joined = textChunks.join('').trim()
    return joined || extractTextFromInteraction(completedInteraction)
  }

  const hasMedia = (params.media?.length ?? 0) > 0
  const attempts: Array<{
    model: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite'
    thinkingLevel: 'low' | 'minimal'
    useSchema: boolean
    timeoutMs: number
  }> = hasMedia
    ? [
        // Priorizar velocidad en imágenes/PDFs para completar en ~2-5s dentro de cualquier límite de Vercel
        {
          model: 'gemini-3.5-flash-lite',
          thinkingLevel: 'minimal',
          useSchema: false,
          timeoutMs: 9000,
        },
        {
          model: 'gemini-4-hydrogen',
          thinkingLevel: 'low',
          useSchema: false,
          timeoutMs: 18000,
        },
      ]
    : [
        {
          model: 'gemini-4-hydrogen',
          thinkingLevel: 'low',
          useSchema: false,
          timeoutMs: 9000,
        },
        {
          model: 'gemini-3.5-flash-lite',
          thinkingLevel: 'minimal',
          useSchema: false,
          timeoutMs: 12000,
        },
      ]

  let parsedJson: {
    records?: Array<Record<string, unknown>>
    warnings?: string[]
  } | null = null
  let lastError: unknown = null

  for (const attempt of attempts) {
    try {
      const rawOut = await runStreamingAttempt(attempt)
      if (!rawOut.trim()) {
        continue
      }
      const parsed = parseJsonPayloadSafely(rawOut)
      if (Array.isArray(parsed.records) && parsed.records.length > 0) {
        parsedJson = parsed
        break
      }
      // Guardar respuesta válida aunque sea vacía por si el siguiente intento también devuelve vacío
      if (!parsedJson) {
        parsedJson = parsed
      }
    } catch (err) {
      if (isFatalAuthError(err)) {
        throw new Error(formatGeminiErrorMessage(err))
      }
      lastError = err
    }
  }

  if (!parsedJson) {
    if (lastError) {
      throw new Error(formatGeminiErrorMessage(lastError))
    }
    throw new Error('La IA no devolvió datos reconocibles de la fuente proporcionada.')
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
