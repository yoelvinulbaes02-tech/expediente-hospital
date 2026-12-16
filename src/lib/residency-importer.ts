import dns from 'dns/promises'
import net from 'net'
import JSZip from 'jszip'
import { prisma } from '@/lib/prisma'
import { logAudit } from '@/lib/audit'
import type { InterfaceMode } from '@/generated/prisma'

const MAX_REMOTE_BYTES = 10 * 1024 * 1024 // 10 MB
const MAX_ZIP_ENTRIES = 120
const MAX_ZIP_TEXT_BYTES = 20 * 1024 * 1024 // 20 MB
const MAX_IMPORT_ROWS = 250

export type ImportedClinicalRecord = {
  expedienteNumber: string
  firstName: string
  lastName: string
  age: number | null
  sex: string
  phone: string
  cedula: string
  bloodType: string
  serviceType: 'propio' | 'interconsulta' | 'consulta' | 'hemodialisis' | 'biopsia'
  consultingDepartment: string
  room: string
  bed: string
  admissionDate: string
  admissionType: string
  attendingDoctor: string
  chiefComplaint: string
  primaryDiagnosis: string
  secondaryDiagnoses: string
  allergies: string
  pathologicalHistory: string
  surgicalHistory: string
  familyHistory: string
  habitsHistory: string
  currentMedications: string
  currentTreatment: string
  pendingTasks: string
  vitalsSummary: string
  labsSummary: string
  // Específicos de especialidad
  clinicalStatus: string
  codeStatus: string
  isolationType: string
  oxygenSupport: string
  procedureName: string
  surgeryType: string
  surgeryStatus: string
  affectedLimb: string
  triageLevel: string
  amc: string
  dispositionPlan: string
  bleedingWatch: string
  pendingBloodProducts: string
  clinicSite: string
  visitType: string
  consultationStatus: string
  vascularAccess: string
  viralSerology: string
  clinicalNotes: string
}

export function crearRegistroVacio(idx = 1): ImportedClinicalRecord {
  return {
    expedienteNumber: '',
    firstName: '',
    lastName: '',
    age: null,
    sex: 'No especificado',
    phone: '',
    cedula: '',
    bloodType: '',
    serviceType: 'propio',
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
    clinicSite: 'Clínica Semeco',
    visitType: idx === 1 ? 'Primera vez' : 'Subsecuente',
    consultationStatus: 'PROGRAMADA',
    vascularAccess: '',
    viralSerology: '',
    clinicalNotes: '',
  }
}

function normalizarClave(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16)
      return Number.isFinite(code) ? String.fromCodePoint(code) : ''
    })
    .replace(/&#([0-9]+);/g, (_, dec) => {
      const code = parseInt(dec, 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : ''
    })
}

function stripXmlTags(xml: string): string {
  return decodeXmlEntities(xml.replace(/<[^>]+>/g, ''))
}

function colRefToIndex(ref: string): number {
  const lettersMatch = /^([A-Za-z]+)/.exec(ref.trim())
  if (!lettersMatch) return -1
  const letters = lettersMatch[1].toUpperCase()
  let index = 0
  for (let i = 0; i < letters.length; i++) {
    index = index * 26 + (letters.charCodeAt(i) - 64)
  }
  return index - 1
}

function excelSerialToIso(serialStr: string): string {
  const num = Number(serialStr)
  if (!Number.isFinite(num) || num < 20000 || num > 70000) return serialStr
  const utcDays = Math.floor(num - 25569)
  const date = new Date(utcDays * 86400 * 1000)
  return Number.isNaN(date.getTime()) ? serialStr : date.toISOString().slice(0, 10)
}

export async function parseXlsxBuffer(buffer: Buffer): Promise<{
  sheets: Array<{ name: string; rows: string[][] }>
}> {
  const zip = await JSZip.loadAsync(buffer)
  const fileNames = Object.keys(zip.files)
  if (fileNames.length > MAX_ZIP_ENTRIES) {
    throw new Error('El archivo Excel excede el límite permitido de hojas/entradas.')
  }

  let extractedBytes = 0
  const readZipText = async (path: string): Promise<string | null> => {
    const entry = zip.file(path)
    if (!entry) return null
    const text = await entry.async('string')
    extractedBytes += text.length
    if (extractedBytes > MAX_ZIP_TEXT_BYTES) {
      throw new Error('El archivo Excel descomprimido excede el límite seguro de 20 MB.')
    }
    return text
  }

  // Leer sharedStrings
  const sharedStrings: string[] = []
  const sstXml = await readZipText('xl/sharedStrings.xml')
  if (sstXml) {
    const siMatches = sstXml.match(/<si\b[^>]*>[\s\S]*?<\/si>/g) ?? []
    for (const si of siMatches) {
      const tMatches = si.match(/<t\b[^>]*>([\s\S]*?)<\/t>/g) ?? []
      const joined = tMatches.map((t) => stripXmlTags(t)).join('')
      sharedStrings.push(joined)
    }
  }

  // Nombres de hojas
  const workbookXml = await readZipText('xl/workbook.xml')
  const sheetNames: string[] = []
  if (workbookXml) {
    const sMatches = workbookXml.match(/<sheet\b[^>]*>/g) ?? []
    for (const tag of sMatches) {
      const m = /\bname="([^"]+)"/.exec(tag)
      if (m) sheetNames.push(decodeXmlEntities(m[1]))
    }
  }

  const worksheetPaths = fileNames
    .filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(n))
    .sort((a, b) => {
      const na = parseInt(/\d+/.exec(a)?.[0] ?? '0', 10)
      const nb = parseInt(/\d+/.exec(b)?.[0] ?? '0', 10)
      return na - nb
    })

  const sheets: Array<{ name: string; rows: string[][] }> = []

  for (let i = 0; i < worksheetPaths.length; i++) {
    const sheetXml = await readZipText(worksheetPaths[i])
    if (!sheetXml) continue

    const rows: string[][] = []
    const rowMatches = sheetXml.match(/<row\b[^>]*>[\s\S]*?<\/row>/g) ?? []

    for (const rowXml of rowMatches) {
      const rowCells: string[] = []
      const cellMatches = rowXml.match(/<c\b[^>]*>[\s\S]*?<\/c>|<c\b[^>]*\/>/g) ?? []

      let fallbackCol = 0
      for (const cellXml of cellMatches) {
        const refMatch = /\br="([^"]+)"/.exec(cellXml)
        const typeMatch = /\bt="([^"]+)"/.exec(cellXml)
        const colIdx = refMatch ? colRefToIndex(refMatch[1]) : fallbackCol
        const targetIdx = colIdx >= 0 ? colIdx : fallbackCol
        fallbackCol = targetIdx + 1

        while (rowCells.length <= targetIdx) {
          rowCells.push('')
        }

        const cellType = typeMatch?.[1] ?? 'n'
        let val = ''

        if (cellType === 'inlineStr') {
          const tMatches = cellXml.match(/<t\b[^>]*>([\s\S]*?)<\/t>/g) ?? []
          val = tMatches.map((t) => stripXmlTags(t)).join('')
        } else {
          const vMatch = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(cellXml)
          const rawV = vMatch ? stripXmlTags(vMatch[1]).trim() : ''
          if (cellType === 's') {
            const idx = parseInt(rawV, 10)
            val = Number.isFinite(idx) ? (sharedStrings[idx] ?? '') : ''
          } else if (cellType === 'b') {
            val = rawV === '1' ? 'Sí' : 'No'
          } else {
            val = rawV
          }
        }

        rowCells[targetIdx] = val.trim()
      }

      if (rowCells.some((c) => c !== '')) {
        rows.push(rowCells)
      }
    }

    if (rows.length > 0) {
      sheets.push({
        name: sheetNames[i] ?? `Hoja ${i + 1}`,
        rows,
      })
    }
  }

  return { sheets }
}

export async function parseDocxBuffer(buffer: Buffer): Promise<{
  tables: string[][][]
  paragraphs: string[]
}> {
  const zip = await JSZip.loadAsync(buffer)
  const fileNames = Object.keys(zip.files)
  if (fileNames.length > MAX_ZIP_ENTRIES) {
    throw new Error('El documento Word excede el límite seguro de entradas.')
  }

  const docEntry = zip.file('word/document.xml')
  if (!docEntry) {
    throw new Error('El archivo .docx no contiene un documento válido (word/document.xml).')
  }

  const xml = await docEntry.async('string')
  if (xml.length > MAX_ZIP_TEXT_BYTES) {
    throw new Error('El documento Word descomprimido excede el límite de 20 MB.')
  }

  const tables: string[][][] = []
  const tblMatches = xml.match(/<w:tbl\b[^>]*>[\s\S]*?<\/w:tbl>/g) ?? []
  for (const tbl of tblMatches) {
    const tableRows: string[][] = []
    const trMatches = tbl.match(/<w:tr\b[^>]*>[\s\S]*?<\/w:tr>/g) ?? []
    for (const tr of trMatches) {
      const rowCells: string[] = []
      const tcMatches = tr.match(/<w:tc\b[^>]*>[\s\S]*?<\/w:tc>/g) ?? []
      for (const tc of tcMatches) {
        const pMatches = tc.match(/<w:p\b[^>]*>[\s\S]*?<\/w:p>/g) ?? [tc]
        const cellLines = pMatches
          .map((p) => {
            const tMatches = p.match(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g) ?? []
            return tMatches.map((t) => stripXmlTags(t)).join('')
          })
          .map((s) => s.trim())
          .filter(Boolean)
        rowCells.push(cellLines.join(' · '))
      }
      if (rowCells.some((c) => c !== '')) {
        tableRows.push(rowCells)
      }
    }
    if (tableRows.length > 0) {
      tables.push(tableRows)
    }
  }

  // Párrafos fuera o dentro del documento
  const xmlSinTablas = xml.replace(/<w:tbl\b[^>]*>[\s\S]*?<\/w:tbl>/g, '\n')
  const pMatches = xmlSinTablas.match(/<w:p\b[^>]*>[\s\S]*?<\/w:p>/g) ?? []
  const paragraphs: string[] = []
  for (const p of pMatches) {
    const tMatches = p.match(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g) ?? []
    const line = tMatches.map((t) => stripXmlTags(t)).join('').trim()
    if (line) paragraphs.push(line)
  }

  return { tables, paragraphs }
}

function parseDelimitedText(text: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    const next = text[i + 1]

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        field += ch
      }
      continue
    }

    if (ch === '"') {
      inQuotes = true
    } else if (ch === delimiter) {
      row.push(field.trim())
      field = ''
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim())
      if (row.some((c) => c !== '')) rows.push(row)
      row = []
      field = ''
      i++
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim())
      if (row.some((c) => c !== '')) rows.push(row)
      row = []
      field = ''
    } else {
      field += ch
    }
  }

  row.push(field.trim())
  if (row.some((c) => c !== '')) rows.push(row)
  return rows
}

function splitNombreCompleto(full: string): { firstName: string; lastName: string } {
  const clean = full.replace(/\s+/g, ' ').trim()
  if (!clean) return { firstName: '', lastName: '' }
  const parts = clean.split(' ')
  if (parts.length === 1) return { firstName: parts[0], lastName: '—' }
  if (parts.length === 2) return { firstName: parts[0], lastName: parts[1] }
  if (parts.length === 3) return { firstName: parts[0], lastName: `${parts[1]} ${parts[2]}` }
  return {
    firstName: parts.slice(0, 2).join(' '),
    lastName: parts.slice(2).join(' '),
  }
}

function mapearCampoPorCabecera(
  headerNorm: string,
  valRaw: string,
  rec: ImportedClinicalRecord
): boolean {
  const val = valRaw.trim()
  if (!val) return false

  if (
    headerNorm === 'nombre' ||
    headerNorm === 'nombres' ||
    headerNorm === 'first name' ||
    headerNorm === 'firstname' ||
    headerNorm === 'primer nombre'
  ) {
    if (!rec.lastName && val.includes(' ')) {
      const split = splitNombreCompleto(val)
      rec.firstName = split.firstName
      rec.lastName = split.lastName
    } else {
      rec.firstName = val
    }
    return true
  }

  if (
    headerNorm === 'apellido' ||
    headerNorm === 'apellidos' ||
    headerNorm === 'last name' ||
    headerNorm === 'lastname'
  ) {
    rec.lastName = val
    return true
  }

  if (
    headerNorm.includes('paciente') ||
    headerNorm.includes('nombre completo') ||
    headerNorm === 'usuario'
  ) {
    const split = splitNombreCompleto(val)
    rec.firstName = split.firstName
    rec.lastName = split.lastName
    return true
  }

  if (
    headerNorm.includes('expediente') ||
    headerNorm.includes('historia') ||
    headerNorm === 'exp' ||
    headerNorm === 'hc' ||
    headerNorm === 'record'
  ) {
    rec.expedienteNumber = val
    return true
  }

  if (headerNorm === 'edad' || headerNorm === 'age' || headerNorm === 'anos') {
    const n = parseInt(val.replace(/[^\d]/g, ''), 10)
    if (Number.isFinite(n) && n >= 0 && n <= 125) rec.age = n
    return true
  }

  if (headerNorm === 'sexo' || headerNorm === 'genero' || headerNorm === 'sex') {
    const lower = val.toLowerCase()
    if (lower.startsWith('m') || lower.includes('masc') || lower.includes('hombre')) {
      rec.sex = 'Masculino'
    } else if (lower.startsWith('f') || lower.includes('fem') || lower.includes('mujer')) {
      rec.sex = 'Femenino'
    } else {
      rec.sex = val
    }
    return true
  }

  if (headerNorm.includes('telefono') || headerNorm === 'tel' || headerNorm.includes('celular') || headerNorm === 'phone') {
    rec.phone = val
    return true
  }

  if (headerNorm.includes('cedula') || headerNorm === 'dni' || headerNorm.includes('documento')) {
    rec.cedula = val
    return true
  }

  if (headerNorm.includes('sangre') || headerNorm.includes('grupo') || headerNorm === 'rh') {
    rec.bloodType = val
    return true
  }

  if (
    headerNorm.includes('acapite') ||
    headerNorm.includes('tipo servicio') ||
    headerNorm === 'categoria' ||
    headerNorm === 'seccion' ||
    headerNorm === 'tipo'
  ) {
    const n = normalizarClave(val)
    if (n.includes('inter')) rec.serviceType = 'interconsulta'
    else if (n.includes('hemo') || n.includes('dialis')) rec.serviceType = 'hemodialisis'
    else if (n.includes('biops')) rec.serviceType = 'biopsia'
    else if (n.includes('consul') || n.includes('ambulat')) rec.serviceType = 'consulta'
    else rec.serviceType = 'propio'
    return true
  }

  if (headerNorm.includes('departamento') || headerNorm === 'depto' || headerNorm.includes('servicio base')) {
    rec.consultingDepartment = val
    return true
  }

  if (headerNorm.includes('habitacion') || headerNorm === 'hab' || headerNorm === 'sala' || headerNorm === 'cubiculo') {
    rec.room = val
    return true
  }

  if (headerNorm === 'cama' || headerNorm === 'bed') {
    rec.bed = val
    return true
  }

  if (headerNorm.includes('fecha') && headerNorm.includes('ingr')) {
    rec.admissionDate = /^\d+(\.\d+)?$/.test(val) ? excelSerialToIso(val) : val
    return true
  }

  if (headerNorm.includes('tipo ingreso') || headerNorm === 'procedencia') {
    rec.admissionType = val
    return true
  }

  if (headerNorm.includes('medico') || headerNorm.includes('doctor') || headerNorm.includes('tratante') || headerNorm.includes('a cargo')) {
    rec.attendingDoctor = val
    return true
  }

  if (headerNorm.includes('motivo') || headerNorm.includes('queja')) {
    rec.chiefComplaint = val
    return true
  }

  if (
    headerNorm === 'diagnostico' ||
    headerNorm === 'dx' ||
    headerNorm.includes('diagnostico principal') ||
    headerNorm.includes('impresion diagnostica')
  ) {
    rec.primaryDiagnosis = val
    return true
  }

  if (headerNorm.includes('secundario') || headerNorm.includes('comorbil') || headerNorm === 'dx secundarios') {
    rec.secondaryDiagnoses = val
    return true
  }

  if (headerNorm.includes('alerg')) {
    rec.allergies = val
    return true
  }

  if (headerNorm.includes('patologic') || headerNorm === 'antecedentes' || headerNorm === 'app' || headerNorm.includes('historia psiquiatrica anterior')) {
    rec.pathologicalHistory = val
    return true
  }

  if (headerNorm.includes('quirurg') && headerNorm.includes('ant')) {
    rec.surgicalHistory = val
    return true
  }

  if (headerNorm.includes('familiar')) {
    rec.familyHistory = val
    return true
  }

  if (headerNorm.includes('habito')) {
    rec.habitsHistory = val
    return true
  }

  if (headerNorm.includes('medicamento') && (headerNorm.includes('uso') || headerNorm.includes('prev') || headerNorm.includes('habit'))) {
    rec.currentMedications = val
    return true
  }

  if (
    headerNorm.includes('tratamiento') ||
    headerNorm.includes('plan') ||
    headerNorm.includes('indicacion') ||
    headerNorm === 'tx'
  ) {
    rec.currentTreatment = val
    return true
  }

  if (headerNorm.includes('pendient') || headerNorm.includes('tarea') || headerNorm.includes('orden')) {
    rec.pendingTasks = val
    return true
  }

  if (
    headerNorm.includes('vital') ||
    headerNorm === 'sv' ||
    headerNorm === 'ta' ||
    headerNorm.includes('presion')
  ) {
    rec.vitalsSummary = rec.vitalsSummary ? `${rec.vitalsSummary}; ${val}` : val
    return true
  }

  if (
    headerNorm.includes('lab') ||
    headerNorm.includes('quimica') ||
    headerNorm.includes('hemograma') ||
    headerNorm.includes('analitica')
  ) {
    rec.labsSummary = rec.labsSummary ? `${rec.labsSummary}; ${val}` : val
    return true
  }

  if (headerNorm.includes('estado clinico') || headerNorm === 'condicion') {
    rec.clinicalStatus = val
    return true
  }

  if (headerNorm.includes('codigo') || headerNorm.includes('reanim')) {
    rec.codeStatus = val
    return true
  }

  if (headerNorm.includes('aislamiento')) {
    rec.isolationType = val
    return true
  }

  if (headerNorm.includes('oxigeno') || headerNorm === 'o2') {
    rec.oxygenSupport = val
    return true
  }

  if (headerNorm.includes('procedimiento') || headerNorm.includes('cirugia')) {
    rec.procedureName = val
    return true
  }

  if (headerNorm.includes('miembro')) {
    rec.affectedLimb = val
    return true
  }

  if (headerNorm.includes('triage')) {
    rec.triageLevel = val
    return true
  }

  if (headerNorm === 'amc') {
    rec.amc = val
    return true
  }

  if (headerNorm.includes('sangrado')) {
    rec.bleedingWatch = val
    return true
  }

  if (headerNorm.includes('hemoderivado') || headerNorm.includes('sangre pend')) {
    rec.pendingBloodProducts = val
    return true
  }

  if (headerNorm.includes('clinica') || headerNorm.includes('sede')) {
    rec.clinicSite = val
    return true
  }

  if (headerNorm.includes('acceso') && headerNorm.includes('vasc')) {
    rec.vascularAccess = val
    return true
  }

  if (headerNorm.includes('serolog') || headerNorm.includes('viral')) {
    rec.viralSerology = val
    return true
  }

  if (headerNorm.includes('nota') || headerNorm.includes('observ') || headerNorm.includes('comentario')) {
    rec.clinicalNotes = val
    return true
  }

  return false
}

function rowsToRecords(rows: string[][], sheetServiceHint?: ImportedClinicalRecord['serviceType']): ImportedClinicalRecord[] {
  if (rows.length < 2) return []

  // Encontrar fila de cabecera real (primera fila con >= 2 columnas y que parezca etiqueta médica)
  let headerIdx = 0
  for (let i = 0; i < Math.min(rows.length, 6); i++) {
    const joined = normalizarClave(rows[i].join(' '))
    if (
      joined.includes('nombre') ||
      joined.includes('paciente') ||
      joined.includes('diagnostico') ||
      joined.includes('expediente') ||
      joined.includes('cama') ||
      joined.includes('habitacion')
    ) {
      headerIdx = i
      break
    }
  }

  const headers = rows[headerIdx].map((h) => normalizarClave(h))
  const results: ImportedClinicalRecord[] = []

  for (let r = headerIdx + 1; r < rows.length && results.length < MAX_IMPORT_ROWS; r++) {
    const row = rows[r]
    if (!row.some((c) => c.trim() !== '')) continue

    const rec = crearRegistroVacio(results.length + 1)
    if (sheetServiceHint) rec.serviceType = sheetServiceHint

    let matchedAny = false
    for (let c = 0; c < headers.length; c++) {
      const h = headers[c]
      const v = row[c] ?? ''
      if (!h || !v) continue
      if (mapearCampoPorCabecera(h, v, rec)) {
        matchedAny = true
      }
    }

    // Fallback si la tabla no tenía cabeceras estándar: col 0 nombre, col 1 expediente/edad, col 2 dx
    if (!matchedAny && row[0]) {
      const sp = splitNombreCompleto(row[0])
      rec.firstName = sp.firstName
      rec.lastName = sp.lastName
      rec.primaryDiagnosis = row.slice(1).filter(Boolean).join(' · ')
    }

    if (rec.firstName || rec.primaryDiagnosis || rec.expedienteNumber) {
      if (!rec.firstName) rec.firstName = 'Paciente'
      if (!rec.lastName) rec.lastName = 'Importado'
      results.push(rec)
    }
  }

  return results
}

function parseFreeTextGuardia(rawText: string): ImportedClinicalRecord[] {
  const cleanText = rawText.replace(/\r\n/g, '\n').trim()
  if (!cleanText) return []

  // Detectar si es TSV o CSV multi-línea
  const lines = cleanText.split('\n').filter((l) => l.trim() !== '')
  if (lines.length >= 2) {
    const tabCount = (lines[0].match(/\t/g) ?? []).length
    if (tabCount >= 1) {
      const tsvRows = parseDelimitedText(cleanText, '\t')
      const recs = rowsToRecords(tsvRows)
      if (recs.length > 0) return recs
    }
    const commaCount = (lines[0].match(/,/g) ?? []).length
    const semiCount = (lines[0].match(/;/g) ?? []).length
    if (semiCount >= 2 && lines.slice(1, 4).every((l) => l.includes(';'))) {
      const csvRows = parseDelimitedText(cleanText, ';')
      const recs = rowsToRecords(csvRows)
      if (recs.length > 0) return recs
    }
    if (commaCount >= 2 && lines.slice(1, 4).every((l) => l.includes(','))) {
      const csvRows = parseDelimitedText(cleanText, ',')
      const recs = rowsToRecords(csvRows)
      if (recs.length > 0) return recs
    }
  }

  // Dividir bloques de pacientes (por línea vacía, --- o prefijos Paciente:/Nombre:/1.)
  const blocks = cleanText
    .split(/\n\s*(?:---+|\*\*\*+)\s*\n|\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean)

  const records: ImportedClinicalRecord[] = []

  const parseBlockKeyValues = (block: string) => {
    const rec = crearRegistroVacio(records.length + 1)
    const blockLines = block.split('\n').map((l) => l.trim()).filter(Boolean)

    // Detectar si cada línea es un paciente formato compacto "Hab 204 - Juan Pérez - 45a - Dx: ..."
    const todasCompactas =
      blockLines.length > 1 &&
      blockLines.every((l) => !/^(diagnostico|dx|tratamiento|pendientes|alergias|antecedentes)\s*:/i.test(normalizarClave(l))) &&
      blockLines.some((l) => l.includes(' - ') || l.includes(' | '))

    if (todasCompactas) {
      for (const l of blockLines) {
        if (records.length >= MAX_IMPORT_ROWS) break
        const sub = parseCompactLine(l, records.length + 1)
        if (sub) records.push(sub)
      }
      return
    }

    const notasSueltas: string[] = []
    for (const line of blockLines) {
      const colonIdx = line.indexOf(':')
      if (colonIdx > 1 && colonIdx <= 36) {
        const keyNorm = normalizarClave(line.slice(0, colonIdx))
        const val = line.slice(colonIdx + 1).trim()
        if (mapearCampoPorCabecera(keyNorm, val, rec)) {
          continue
        }
      }
      // Línea sin clave conocida -> si no tenemos nombre aún, intentar compacto
      if (!rec.firstName && (line.includes(' - ') || line.includes(' | '))) {
        const compact = parseCompactLine(line, records.length + 1)
        if (compact) {
          Object.assign(rec, compact)
          continue
        }
      }
      if (!rec.firstName) {
        const sp = splitNombreCompleto(line.replace(/^\d+[\).\-\s]+/, ''))
        rec.firstName = sp.firstName
        rec.lastName = sp.lastName
      } else {
        notasSueltas.push(line)
      }
    }

    if (notasSueltas.length > 0) {
      if (!rec.primaryDiagnosis) {
        rec.primaryDiagnosis = notasSueltas[0]
        if (notasSueltas.length > 1) {
          rec.clinicalNotes = notasSueltas.slice(1).join(' · ')
        }
      } else {
        rec.clinicalNotes = [rec.clinicalNotes, ...notasSueltas].filter(Boolean).join(' · ')
      }
    }

    if (rec.firstName || rec.primaryDiagnosis || rec.expedienteNumber) {
      if (!rec.firstName) rec.firstName = 'Paciente'
      if (!rec.lastName) rec.lastName = 'Importado'
      records.push(rec)
    }
  }

  for (const block of blocks) {
    if (records.length >= MAX_IMPORT_ROWS) break
    parseBlockKeyValues(block)
  }

  return records
}

function parseCompactLine(line: string, idx: number): ImportedClinicalRecord | null {
  const parts = line
    .split(/\s+\-\s+|\s+\|\s+/)
    .map((p) => p.trim())
    .filter(Boolean)
  if (parts.length < 2) return null

  const rec = crearRegistroVacio(idx)
  for (const part of parts) {
    const colon = part.indexOf(':')
    if (colon > 1 && colon <= 25) {
      const k = normalizarClave(part.slice(0, colon))
      const v = part.slice(colon + 1).trim()
      if (mapearCampoPorCabecera(k, v, rec)) continue
    }
    if (/^(hab|sala|cub|cama)/i.test(part)) {
      const camaM = /cama\s*([a-z0-9\-]+)/i.exec(part)
      if (camaM) rec.bed = camaM[1]
      const habM = /(?:hab|sala|cub[ií]culo)\s*([a-z0-9\-]+)/i.exec(part)
      rec.room = habM ? habM[1] : part
    } else if (/^\d{1,3}\s*(?:a|anos|años|y)?$/i.test(part)) {
      rec.age = parseInt(part, 10)
    } else if (/^(m|f|masculino|femenino)$/i.test(part)) {
      rec.sex = part.toLowerCase().startsWith('m') ? 'Masculino' : 'Femenino'
    } else if (!rec.firstName) {
      const sp = splitNombreCompleto(part.replace(/^\d+[\).\-\s]+/, ''))
      rec.firstName = sp.firstName
      rec.lastName = sp.lastName
    } else if (!rec.primaryDiagnosis) {
      rec.primaryDiagnosis = part
    } else {
      rec.clinicalNotes = [rec.clinicalNotes, part].filter(Boolean).join(' · ')
    }
  }

  return rec.firstName || rec.primaryDiagnosis ? rec : null
}

function inferServiceTypeFromSheetName(name: string): ImportedClinicalRecord['serviceType'] | undefined {
  const n = normalizarClave(name)
  if (n.includes('inter')) return 'interconsulta'
  if (n.includes('hemo') || n.includes('dialis')) return 'hemodialisis'
  if (n.includes('biop')) return 'biopsia'
  if (n.includes('consul')) return 'consulta'
  if (n.includes('prop')) return 'propio'
  return undefined
}

export async function parseClinicalBufferOrText(input: {
  buffer?: Buffer
  filename?: string
  contentType?: string
  rawText?: string
}): Promise<{
  records: ImportedClinicalRecord[]
  detectedFormat: string
  warnings: string[]
}> {
  const warnings: string[] = []
  const ext = (input.filename?.split('.').pop() ?? '').toLowerCase()
  const ct = (input.contentType ?? '').toLowerCase()

  if (input.buffer) {
    const isZipMagic =
      input.buffer.length >= 4 && input.buffer[0] === 0x50 && input.buffer[1] === 0x4b

    if (
      ext === 'xlsx' ||
      ct.includes('spreadsheetml') ||
      (isZipMagic && (ext === 'xls' || !ext) && (await isZipXlsx(input.buffer)))
    ) {
      const parsed = await parseXlsxBuffer(input.buffer)
      const all: ImportedClinicalRecord[] = []
      for (const sheet of parsed.sheets) {
        const hint = inferServiceTypeFromSheetName(sheet.name)
        const recs = rowsToRecords(sheet.rows, hint)
        all.push(...recs)
      }
      if (all.length === 0) {
        warnings.push('El libro Excel no contenía filas con datos clínicos reconocibles.')
      }
      return {
        records: all.slice(0, MAX_IMPORT_ROWS),
        detectedFormat: `Excel (.xlsx · ${parsed.sheets.length} hoja/s)`,
        warnings,
      }
    }

    if (
      ext === 'docx' ||
      ct.includes('wordprocessingml') ||
      (isZipMagic && (await isZipDocx(input.buffer)))
    ) {
      const parsed = await parseDocxBuffer(input.buffer)
      const all: ImportedClinicalRecord[] = []
      for (const tbl of parsed.tables) {
        all.push(...rowsToRecords(tbl))
      }
      if (parsed.paragraphs.length > 0) {
        all.push(...parseFreeTextGuardia(parsed.paragraphs.join('\n')))
      }
      if (all.length === 0) {
        warnings.push('El documento Word (.docx) no contenía tablas o bloques clínicos reconocibles.')
      }
      return {
        records: all.slice(0, MAX_IMPORT_ROWS),
        detectedFormat: 'Word (.docx)',
        warnings,
      }
    }

    const text = input.buffer.toString('utf8')
    return parsePlainString(text, ext, warnings)
  }

  if (input.rawText) {
    return parsePlainString(input.rawText, ext || 'txt', warnings)
  }

  return { records: [], detectedFormat: 'Vacío', warnings: ['No se proporcionaron datos para analizar.'] }
}

async function isZipXlsx(buf: Buffer): Promise<boolean> {
  try {
    const zip = await JSZip.loadAsync(buf)
    return Boolean(zip.file('xl/workbook.xml'))
  } catch {
    return false
  }
}

async function isZipDocx(buf: Buffer): Promise<boolean> {
  try {
    const zip = await JSZip.loadAsync(buf)
    return Boolean(zip.file('word/document.xml'))
  } catch {
    return false
  }
}

function parsePlainString(
  text: string,
  ext: string,
  warnings: string[]
): {
  records: ImportedClinicalRecord[]
  detectedFormat: string
  warnings: string[]
} {
  const trimmed = text.trim()
  if (!trimmed) {
    return { records: [], detectedFormat: 'Texto vacío', warnings: ['El contenido está vacío.'] }
  }

  if (ext === 'json' || trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown
      const arr = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as Record<string, unknown>).records)
          ? ((parsed as Record<string, unknown>).records as unknown[])
          : []
      const records: ImportedClinicalRecord[] = []
      for (const item of arr) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue
        const rec = crearRegistroVacio(records.length + 1)
        for (const [k, v] of Object.entries(item as Record<string, unknown>)) {
          if (v === null || v === undefined) continue
          mapearCampoPorCabecera(normalizarClave(k), String(v), rec)
        }
        if (rec.firstName || rec.primaryDiagnosis) {
          if (!rec.firstName) rec.firstName = 'Paciente'
          if (!rec.lastName) rec.lastName = 'Importado'
          records.push(rec)
        }
      }
      if (records.length > 0) {
        return { records: records.slice(0, MAX_IMPORT_ROWS), detectedFormat: 'JSON', warnings }
      }
    } catch {
      // Continuar como texto plano
    }
  }

  if (ext === 'csv') {
    const rows = parseDelimitedText(trimmed, trimmed.includes(';') && !trimmed.includes(',') ? ';' : ',')
    const recs = rowsToRecords(rows)
    return { records: recs.slice(0, MAX_IMPORT_ROWS), detectedFormat: 'CSV', warnings }
  }

  if (ext === 'tsv') {
    const rows = parseDelimitedText(trimmed, '\t')
    const recs = rowsToRecords(rows)
    return { records: recs.slice(0, MAX_IMPORT_ROWS), detectedFormat: 'TSV', warnings }
  }

  const recs = parseFreeTextGuardia(trimmed)
  if (recs.length === 0) {
    warnings.push(
      'No se detectaron columnas o etiquetas estándar. Puedes agregar los datos manualmente abajo o usar el formato "Paciente: ... | Dx: ...".'
    )
  }
  return {
    records: recs.slice(0, MAX_IMPORT_ROWS),
    detectedFormat: 'Texto / Guardia / Tabla pegada',
    warnings,
  }
}

// ─── DESCARGA SEGURA ANTI-SSRF DESDE ONEDRIVE / SHAREPOINT ───
function isPrivateOrBlockedIp(ip: string): boolean {
  const clean = ip.toLowerCase().trim()
  if (clean.startsWith('::ffff:')) {
    return isPrivateOrBlockedIp(clean.slice(7))
  }
  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map((n) => parseInt(n, 10))
    if (parts.length !== 4 || parts.some((p) => Number.isNaN(p))) return true
    const [a, b] = parts
    if (a === 0 || a === 10 || a === 127) return true
    if (a === 169 && b === 254) return true
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
    if (a === 100 && b >= 64 && b <= 127) return true
    if (a >= 224) return true
    return false
  }
  if (net.isIPv6(clean)) {
    if (clean === '::' || clean === '::1') return true
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true // ULA
    if (clean.startsWith('fe8') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) {
      return true // link-local
    }
    return false
  }
  return true
}

function isAllowedOneDriveHost(hostname: string): boolean {
  const h = hostname.toLowerCase()
  if (
    h === '1drv.ms' ||
    h === '1drv.ws' ||
    h === 'onedrive.live.com' ||
    h === 'api.onedrive.com' ||
    h === 'onedrive.com'
  ) {
    return true
  }
  if (
    h.endsWith('.1drv.com') ||
    h.endsWith('.onedrive.com') ||
    h.endsWith('.sharepoint.com') ||
    h.endsWith('.svc.ms') ||
    h.endsWith('.files.1drv.com') ||
    h.endsWith('.microsoftpersonalcontent.com')
  ) {
    return true
  }
  return false
}

async function assertSafePublicHttpsUrl(rawUrl: string): Promise<URL> {
  let parsed: URL
  try {
    parsed = new URL(rawUrl.trim())
  } catch {
    throw new Error('El enlace de OneDrive no tiene un formato de URL válido.')
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Solo se permiten enlaces HTTPS seguros de OneDrive o SharePoint.')
  }
  if (parsed.username || parsed.password) {
    throw new Error('No se permiten credenciales incrustadas en la URL.')
  }
  if (net.isIP(parsed.hostname)) {
    throw new Error('No se permiten direcciones IP directas.')
  }
  if (!isAllowedOneDriveHost(parsed.hostname)) {
    throw new Error(
      'Solo se aceptan enlaces oficiales de OneDrive o SharePoint (1drv.ms, onedrive.live.com, *.sharepoint.com).'
    )
  }

  const resolved = await dns.lookup(parsed.hostname, { all: true }).catch(() => [])
  if (resolved.length === 0) {
    throw new Error('No se pudo resolver el dominio de OneDrive.')
  }
  for (const addr of resolved) {
    if (isPrivateOrBlockedIp(addr.address)) {
      throw new Error('Destino de red bloqueado por política de seguridad.')
    }
  }

  return parsed
}

function buildOneDriveDownloadCandidates(originalUrl: URL): string[] {
  const raw = originalUrl.toString()
  const base64 = Buffer.from(raw, 'utf8')
    .toString('base64')
    .replace(/=+$/g, '')
    .replace(/\//g, '_')
    .replace(/\+/g, '-')

  const candidates: string[] = [`https://api.onedrive.com/v1.0/shares/u!${base64}/root/content`]

  const withDownload = new URL(raw)
  withDownload.searchParams.set('download', '1')
  candidates.push(withDownload.toString())

  if (originalUrl.hostname === 'onedrive.live.com' && originalUrl.pathname.includes('view.aspx')) {
    const dlUrl = new URL(raw)
    dlUrl.pathname = dlUrl.pathname.replace('view.aspx', 'download.aspx')
    candidates.push(dlUrl.toString())
  }

  return candidates
}

async function fetchWithSafeRedirects(startUrl: string): Promise<{
  buffer: Buffer
  contentType: string
  filename: string
}> {
  let currentUrl = startUrl
  for (let hop = 0; hop < 5; hop++) {
    const safeUrl = await assertSafePublicHttpsUrl(currentUrl)
    const resp = await fetch(safeUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(12_000),
      headers: {
        'User-Agent': 'NEXO-Importer/1.0',
      },
    })

    if (resp.status >= 300 && resp.status < 400) {
      const loc = resp.headers.get('location')
      if (!loc) throw new Error('Redirección de OneDrive sin destino.')
      currentUrl = new URL(loc, safeUrl).toString()
      continue
    }

    if (!resp.ok) {
      throw new Error(`OneDrive devolvió estado HTTP ${resp.status}.`)
    }

    const contentLength = Number(resp.headers.get('content-length') ?? '0')
    if (Number.isFinite(contentLength) && contentLength > MAX_REMOTE_BYTES) {
      throw new Error('El archivo en OneDrive supera el tamaño máximo de 10 MB.')
    }

    const ab = await resp.arrayBuffer()
    if (ab.byteLength > MAX_REMOTE_BYTES) {
      throw new Error('El archivo descargado supera el tamaño máximo de 10 MB.')
    }

    const ct = resp.headers.get('content-type') ?? ''
    const disp = resp.headers.get('content-disposition') ?? ''
    const nameMatch = /filename\*?=(?:UTF-8'')?"?([^";\n]+)"?/i.exec(disp)
    const filename = nameMatch ? decodeURIComponent(nameMatch[1]) : safeUrl.pathname.split('/').pop() || 'onedrive-archivo'

    return {
      buffer: Buffer.from(ab),
      contentType: ct,
      filename,
    }
  }

  throw new Error('Demasiadas redirecciones al intentar descargar desde OneDrive.')
}

export async function fetchOneDriveFileSafely(rawUrl: string): Promise<{
  buffer: Buffer
  contentType: string
  filename: string
}> {
  const safeInitial = await assertSafePublicHttpsUrl(rawUrl)
  const candidates = buildOneDriveDownloadCandidates(safeInitial)

  let lastError = 'No se pudo descargar el archivo desde OneDrive.'
  for (const candidate of candidates) {
    try {
      const result = await fetchWithSafeRedirects(candidate)
      if (result.contentType.toLowerCase().includes('text/html')) {
        lastError =
          'El enlace de OneDrive devolvió una página de inicio de sesión. Configura el archivo como "Cualquier persona con el vínculo" en OneDrive, o descárgalo y súbelo directamente aquí.'
        continue
      }
      return result
    } catch (err) {
      lastError = err instanceof Error ? err.message : lastError
    }
  }

  throw new Error(lastError)
}

// ─── ESCRITURA TRANSACCIONAL EN CADA ACÁPITE DE LA INTERFAZ DESTINO ───
function parseVitalsFromSummary(summary: string): {
  systolic?: number
  diastolic?: number
  heartRate?: number
  respiratoryRate?: number
  temperature?: number
  oxygenSat?: number
  weight?: number
} {
  const out: {
    systolic?: number
    diastolic?: number
    heartRate?: number
    respiratoryRate?: number
    temperature?: number
    oxygenSat?: number
    weight?: number
  } = {}
  const ta = /(\d{2,3})\s*\/\s*(\d{2,3})/.exec(summary)
  if (ta) {
    out.systolic = parseInt(ta[1], 10)
    out.diastolic = parseInt(ta[2], 10)
  }
  const fc = /(?:fc|hr|pulso)\s*[:=]?\s*(\d{2,3})/i.exec(summary)
  if (fc) out.heartRate = parseInt(fc[1], 10)
  const fr = /(?:fr|rr)\s*[:=]?\s*(\d{1,2})/i.exec(summary)
  if (fr) out.respiratoryRate = parseInt(fr[1], 10)
  const temp = /(?:t|temp|temperatura)\s*[:=]?\s*(\d{2}(?:[.,]\d)?)/i.exec(summary)
  if (temp) out.temperature = parseFloat(temp[1].replace(',', '.'))
  const spo2 = /(?:spo2|sat|o2)\s*[:=]?\s*(\d{2,3})/i.exec(summary)
  if (spo2) out.oxygenSat = parseInt(spo2[1], 10)
  const peso = /(?:peso)\s*[:=]?\s*(\d{2,3}(?:[.,]\d)?)/i.exec(summary)
  if (peso) out.weight = parseFloat(peso[1].replace(',', '.'))
  return out
}

function mapModoHospitalAServicioValido(
  mode: InterfaceMode,
  rawService: ImportedClinicalRecord['serviceType']
): 'propio' | 'interconsulta' {
  if (rawService === 'interconsulta') return 'interconsulta'
  if (mode === 'HOSPITALIZACION' || mode === 'MEDICINA_INTERNA' || mode === 'CIRUGIA' || mode === 'ORTOPEDIA' || mode === 'EMERGENCIA' || mode === 'HEMATOLOGIA' || mode === 'CARDIOLOGIA') {
    return 'propio'
  }
  return 'propio'
}

export async function importarRegistrosAResidencia(params: {
  residencyId: string
  records: ImportedClinicalRecord[]
  actorId: string
  actorEmail: string
  actorRole: string
  sourceLabel: string
}): Promise<{
  importedCount: number
  createdPatients: number
  createdEpisodes: number
  createdConsultations: number
  createdOutpatientHd: number
  createdBiopsies: number
  residencyName: string
  interfaceMode: InterfaceMode
}> {
  const residency = await prisma.residency.findUnique({
    where: { id: params.residencyId },
    select: { id: true, name: true, interfaceMode: true },
  })
  if (!residency) {
    throw new Error('Residencia de destino no encontrada.')
  }

  const validRecords = params.records.slice(0, MAX_IMPORT_ROWS)
  if (validRecords.length === 0) {
    throw new Error('No hay registros válidos para importar.')
  }

  let createdPatients = 0
  let createdEpisodes = 0
  let createdConsultations = 0
  let createdOutpatientHd = 0
  let createdBiopsies = 0

  await prisma.$transaction(async (tx) => {
    const batchSuffix = Date.now().toString().slice(-5)

    for (let i = 0; i < validRecords.length; i++) {
      const r = validRecords[i]
      const firstName = (r.firstName || 'Paciente').trim().slice(0, 100)
      const lastName = (r.lastName || 'Importado').trim().slice(0, 100)
      const expClean =
        (r.expedienteNumber || '').trim().slice(0, 40) || `IMP-${batchSuffix}-${i + 1}`

      if (residency.interfaceMode === 'HEMODIALISIS') {
        await tx.outpatientHemodialysis.create({
          data: {
            residencyId: residency.id,
            firstName,
            lastName,
            expedienteNumber: expClean,
            age: r.age,
            sex: r.sex || null,
            phone: r.phone || null,
            cedula: r.cedula || null,
            bloodType: r.bloodType || null,
            diagnosisAndTime: r.primaryDiagnosis || r.chiefComplaint || null,
            medications: r.currentTreatment || r.currentMedications || null,
            allergies: r.allergies || 'Niega alergias',
            pathologicalHistory: r.pathologicalHistory || null,
            surgicalHistory: r.surgicalHistory || null,
            familyHistory: r.familyHistory || null,
            viralHiv: r.viralSerology || null,
            labOther: r.labsSummary || null,
            accessAvFistula: r.vascularAccess || null,
            clinicalNotes: [r.clinicalNotes, r.pendingTasks].filter(Boolean).join(' · ') || null,
            isActive: true,
            createdBy: params.actorEmail,
            createdByName: 'Importación SuperAdmin',
            createdByRole: params.actorRole,
          },
        })
        createdOutpatientHd++
        continue
      }

      if (
        residency.interfaceMode === 'HOSPITALIZACION' &&
        r.serviceType === 'biopsia'
      ) {
        await tx.biopsyRecord.create({
          data: {
            residencyId: residency.id,
            status: 'agendada',
            patientName: `${firstName} ${lastName}`.trim(),
            phone: r.phone || null,
            labsStatus: r.labsSummary || 'Pendiente verificar',
            scheduledDate: r.admissionDate || new Date().toISOString().slice(0, 10),
            note: [r.primaryDiagnosis, r.clinicalNotes].filter(Boolean).join(' · ') || null,
            highlightTag: 'programada',
            createdBy: params.actorEmail,
            createdByName: 'Importación SuperAdmin',
            createdByRole: params.actorRole,
          },
        })
        createdBiopsies++
        continue
      }

      // Buscar o crear paciente único dentro de esa residencia
      let patient = await tx.patient.findUnique({
        where: {
          residencyId_expedienteNumber: {
            residencyId: residency.id,
            expedienteNumber: expClean,
          },
        },
        select: { id: true },
      })

      if (!patient) {
        patient = await tx.patient.create({
          data: {
            residencyId: residency.id,
            expedienteNumber: expClean,
            firstName,
            lastName,
            age: r.age,
            sex: r.sex || 'No especificado',
            phone: r.phone || null,
            cedula: r.cedula || null,
            bloodType: r.bloodType || null,
          },
          select: { id: true },
        })
        createdPatients++
      }

      if (
        r.pathologicalHistory ||
        r.surgicalHistory ||
        r.familyHistory ||
        r.habitsHistory ||
        r.currentMedications
      ) {
        await tx.medicalHistory.upsert({
          where: { patientId: patient.id },
          update: {
            ...(r.pathologicalHistory ? { pathological: r.pathologicalHistory } : {}),
            ...(r.surgicalHistory ? { surgical: r.surgicalHistory } : {}),
            ...(r.familyHistory ? { family: r.familyHistory } : {}),
            ...(r.habitsHistory ? { habits: r.habitsHistory } : {}),
            ...(r.currentMedications ? { medications: r.currentMedications } : {}),
            updatedBy: params.actorEmail,
          },
          create: {
            patientId: patient.id,
            pathological: r.pathologicalHistory || null,
            surgical: r.surgicalHistory || null,
            family: r.familyHistory || null,
            habits: r.habitsHistory || null,
            medications: r.currentMedications || null,
            updatedBy: params.actorEmail,
          },
        })
      }

      if (residency.interfaceMode === 'CONSULTAS' || residency.interfaceMode === 'PSIQUIATRIA') {
        const vitals = parseVitalsFromSummary(r.vitalsSummary)
        const parsedDate = r.admissionDate ? new Date(r.admissionDate) : new Date()
        const safeDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate

        await tx.consultation.create({
          data: {
            residencyId: residency.id,
            patientId: patient.id,
            doctorName: r.attendingDoctor || null,
            consultationDate: safeDate,
            status: ['PROGRAMADA', 'EN_SALA', 'EN_CONSULTA', 'COMPLETADA'].includes(r.consultationStatus)
              ? r.consultationStatus
              : 'PROGRAMADA',
            visitType: r.visitType || 'Primera vez',
            consultationType:
              residency.interfaceMode === 'PSIQUIATRIA'
                ? r.clinicSite || 'Clínica Semeco'
                : r.clinicSite || 'Consulta general',
            chiefComplaint: r.chiefComplaint || r.primaryDiagnosis || 'Evaluación clínica importada',
            bloodPressure:
              vitals.systolic && vitals.diastolic
                ? `${vitals.systolic}/${vitals.diastolic}`
                : null,
            heartRate: vitals.heartRate ?? null,
            temperature: vitals.temperature ?? null,
            oxygenSat: vitals.oxygenSat ?? null,
            weight: vitals.weight ?? null,
            historyIllness: r.pathologicalHistory || null,
            diagnosis: r.primaryDiagnosis || null,
            treatmentPlan: r.currentTreatment || null,
            labOrders: [r.labsSummary, r.pendingTasks].filter(Boolean).join(' · ') || null,
            notes: r.clinicalNotes || null,
            createdBy: params.actorEmail,
          },
        })

        if (r.allergies && !/niega/i.test(r.allergies)) {
          await tx.allergy.create({
            data: {
              patientId: patient.id,
              allergen: r.allergies.slice(0, 160),
              type: 'otro',
              status: 'evaluada',
              createdBy: params.actorEmail,
            },
          })
        }

        createdConsultations++
        continue
      }

      // Interfaces hospitalarias (HOSPITALIZACION, MEDICINA_INTERNA, CIRUGIA, ORTOPEDIA, EMERGENCIA, HEMATOLOGIA, CARDIOLOGIA)
      const parsedAdm = r.admissionDate ? new Date(r.admissionDate) : new Date()
      const safeAdm = Number.isNaN(parsedAdm.getTime()) ? new Date() : parsedAdm

      const episode = await tx.episode.create({
        data: {
          residencyId: residency.id,
          patientId: patient.id,
          serviceType: mapModoHospitalAServicioValido(residency.interfaceMode, r.serviceType),
          consultingDepartment: r.consultingDepartment || null,
          admissionDate: safeAdm,
          admissionType: r.admissionType || 'Sala / Guardia',
          chiefComplaint: r.chiefComplaint || null,
          status: 'active',
          room: r.room || null,
          bed: r.bed || null,
          attendingDoctor: r.attendingDoctor || null,
          primaryDiagnosis: r.primaryDiagnosis || 'Ingreso importado en evaluación',
          secondaryDiagnoses: r.secondaryDiagnoses || null,
          currentTreatment: r.currentTreatment || null,
          treatmentUpdatedBy: r.currentTreatment ? params.actorEmail : null,
          treatmentUpdatedAt: r.currentTreatment ? new Date() : null,
        },
        select: { id: true },
      })

      if (r.allergies && !/niega/i.test(r.allergies)) {
        const allergens = r.allergies
          .split(/[,;]+/)
          .map((a) => a.trim())
          .filter(Boolean)
          .slice(0, 6)
        if (allergens.length > 0) {
          await tx.allergy.createMany({
            data: allergens.map((allergen) => ({
              patientId: patient.id,
              episodeId: episode.id,
              allergen: allergen.slice(0, 120),
              type: 'otro',
              status: 'evaluada',
              createdBy: params.actorEmail,
            })),
          })
        }
      }

      if (r.pendingTasks) {
        const tareas = r.pendingTasks
          .split(/[;|\n]+/)
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 12)
        if (tareas.length > 0) {
          await tx.task.createMany({
            data: tareas.map((title) => ({
              episodeId: episode.id,
              title: title.slice(0, 220),
              category: 'pendiente',
              status: 'pendiente',
              createdBy: params.actorEmail,
            })),
          })
        }
      }

      if (r.vitalsSummary) {
        const vit = parseVitalsFromSummary(r.vitalsSummary)
        if (
          vit.systolic ||
          vit.heartRate ||
          vit.respiratoryRate ||
          vit.temperature ||
          vit.oxygenSat ||
          vit.weight
        ) {
          await tx.vitalSign.create({
            data: {
              episodeId: episode.id,
              systolic: vit.systolic ?? null,
              diastolic: vit.diastolic ?? null,
              heartRate: vit.heartRate ?? null,
              respiratoryRate: vit.respiratoryRate ?? null,
              temperature: vit.temperature ?? null,
              oxygenSat: vit.oxygenSat ?? null,
              weight: vit.weight ?? null,
              recordedBy: params.actorEmail,
            },
          })
        }
      }

      if (r.labsSummary) {
        const labs = r.labsSummary
          .split(/[;|\n]+/)
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, 10)
        if (labs.length > 0) {
          await tx.labReport.createMany({
            data: labs.map((entry) => {
              const colon = entry.indexOf(':')
              return {
                episodeId: episode.id,
                category: 'Química',
                testName: colon > 0 ? entry.slice(0, colon).trim().slice(0, 100) : 'Analítica importada',
                result: colon > 0 ? entry.slice(colon + 1).trim() : entry,
                sampleDate: new Date(),
                createdBy: params.actorEmail,
              }
            }),
          })
        }
      }

      if (r.viralSerology) {
        await tx.viralSerology.create({
          data: {
            patientId: patient.id,
            episodeId: episode.id,
            status: /positiv/i.test(r.viralSerology) ? 'positivo' : 'negativo',
            details: r.viralSerology,
            recordedBy: params.actorEmail,
          },
        })
      }

      if (r.vascularAccess) {
        await tx.vascularAccess.create({
          data: {
            episodeId: episode.id,
            type: r.vascularAccess.slice(0, 80),
            notes: r.vascularAccess,
            createdBy: params.actorEmail,
          },
        })
      }

      if (r.clinicalNotes) {
        await tx.note.create({
          data: {
            episodeId: episode.id,
            content: r.clinicalNotes,
            status: 'firmada',
            createdBy: params.actorEmail,
          },
        })
      }

      // Perfiles específicos por interfaz
      if (residency.interfaceMode === 'MEDICINA_INTERNA') {
        await tx.internalMedicineProfile.create({
          data: {
            episodeId: episode.id,
            clinicalStatus: r.clinicalStatus || 'Estable',
            codeStatus: r.codeStatus || 'Full Code',
            isolationType: r.isolationType || 'Sin aislamiento',
            oxygenSupport: r.oxygenSupport || 'Aire ambiente',
            updatedBy: params.actorEmail,
          },
        })
      } else if (residency.interfaceMode === 'CIRUGIA' || residency.interfaceMode === 'ORTOPEDIA') {
        await tx.surgicalProfile.create({
          data: {
            episodeId: episode.id,
            procedureName: r.procedureName || null,
            surgeryType: r.surgeryType || 'electiva',
            surgeryStatus: r.surgeryStatus || 'pendiente',
            affectedLimb: r.affectedLimb || null,
            updatedBy: params.actorEmail,
          },
        })
      } else if (residency.interfaceMode === 'EMERGENCIA') {
        await tx.emergencyProfile.create({
          data: {
            episodeId: episode.id,
            amc: r.amc || null,
            triageLevel: r.triageLevel || 'Emergencia',
            clinicalStatus: r.clinicalStatus || 'En observación',
            oxygenSupport: r.oxygenSupport || 'Aire ambiente',
            relevantLabsStudies: r.labsSummary || null,
            interestsPending: r.pendingTasks || null,
            dispositionPlan: r.dispositionPlan || null,
            updatedBy: params.actorEmail,
          },
        })
      } else if (residency.interfaceMode === 'HEMATOLOGIA') {
        await tx.hematologyProfile.create({
          data: {
            episodeId: episode.id,
            bleedingWatch: r.bleedingWatch || null,
            pendingBloodProducts: r.pendingBloodProducts || null,
            pendingStudies: r.pendingTasks || null,
            isolationType: r.isolationType || 'Sin aislamiento',
            oxygenSupport: r.oxygenSupport || 'Aire ambiente',
            updatedBy: params.actorEmail,
          },
        })
      }

      createdEpisodes++
    }
  })

  await logAudit({
    actorId: params.actorId,
    actorRole: params.actorRole,
    action: 'create',
    entity: 'residency_import',
    entityId: residency.id,
    newValue: {
      residencyName: residency.name,
      interfaceMode: residency.interfaceMode,
      sourceLabel: params.sourceLabel,
      createdPatients,
      createdEpisodes,
      createdConsultations,
      createdOutpatientHd,
      createdBiopsies,
    },
    reason: `Importación clínica en SuperAdmin (${params.sourceLabel}) hacia ${residency.name}`,
  })

  return {
    importedCount:
      createdEpisodes + createdConsultations + createdOutpatientHd + createdBiopsies,
    createdPatients,
    createdEpisodes,
    createdConsultations,
    createdOutpatientHd,
    createdBiopsies,
    residencyName: residency.name,
    interfaceMode: residency.interfaceMode,
  }
}
