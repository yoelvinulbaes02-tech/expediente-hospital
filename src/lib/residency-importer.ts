import dns from 'dns/promises'
import net from 'net'
import JSZip from 'jszip'
import { prisma } from '@/lib/prisma'
import { logAudit } from '@/lib/audit'
import { actualizarSurgicalStatsExtraConLock } from '@/lib/tenant'
import {
  extraerAreasMedicinaInterna,
  extraerMapaAreasPacientesMI,
  resolverAreaCanonicaMI,
} from '@/lib/medicina-interna-constants'
import { sincronizarExpedientesHRJPPSiAplica } from '@/lib/hrjpp-expediente'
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
  inpatientArea: string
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
  otherHistory: string
  habitsHistory: string
  currentMedications: string
  currentTreatment: string
  pendingTasks: string
  vitalsSummary: string
  labsSummary: string
  studiesSummary: string
  gfrValue: number | null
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
    clinicSite: 'Clínica Semeco',
    visitType: idx === 1 ? 'Primera vez' : 'Subsecuente',
    consultationStatus: 'PROGRAMADA',
    vascularAccess: '',
    viralSerology: '',
    clinicalNotes: '',
  }
}

export function parseClinicalDate(raw?: string | null): Date | null {
  const s = (raw ?? '').trim()
  if (!s) return null

  if (/^\d+(\.\d+)?$/.test(s)) {
    const iso = excelSerialToIso(s)
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
      const d = new Date(`${iso}T12:00:00-04:00`)
      return Number.isNaN(d.getTime()) ? null : d
    }
  }

  // ISO YYYY-MM-DD (or YYYY/MM/DD)
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(s)
  if (isoMatch) {
    const y = parseInt(isoMatch[1], 10)
    const m = parseInt(isoMatch[2], 10)
    const d = parseInt(isoMatch[3], 10)
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const dt = new Date(
        `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}T12:00:00-04:00`
      )
      return Number.isNaN(dt.getTime()) ? null : dt
    }
  }

  // DD/MM/YY o DD/MM/YYYY (formato clínico estándar RD / LatAm)
  const latamMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/.exec(s)
  if (latamMatch) {
    let day = parseInt(latamMatch[1], 10)
    let month = parseInt(latamMatch[2], 10)
    let year = parseInt(latamMatch[3], 10)
    if (year < 100) {
      year += year >= 70 ? 1900 : 2000
    }
    if (month > 12 && day <= 12) {
      const tmp = day
      day = month
      month = tmp
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 1900 && year <= 2100) {
      const dt = new Date(
        `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T12:00:00-04:00`
      )
      return Number.isNaN(dt.getTime()) ? null : dt
    }
  }

  const fallback = new Date(s)
  return Number.isNaN(fallback.getTime()) ? null : fallback
}

export function formatClinicalDateIso(raw?: string | null): string {
  const dt = parseClinicalDate(raw)
  if (!dt) return ''
  const parts = dt
    .toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' })
    .trim()
  return /^\d{4}-\d{2}-\d{2}$/.test(parts) ? parts : dt.toISOString().slice(0, 10)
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

function extractWordParagraphText(pXml: string): string {
  // Preservar saltos de línea internos (<w:br/>, <w:cr/>) y tabuladores (<w:tab/>)
  const normalized = pXml
    .replace(/<w:br\b[^>]*\/?>/gi, '\n')
    .replace(/<w:cr\b[^>]*\/?>/gi, '\n')
    .replace(/<w:tab\b[^>]*\/?>/gi, ' ')

  let out = ''
  const tokenRe = /<w:t\b[^>]*>([\s\S]*?)<\/w:t>|\n/g
  let match: RegExpExecArray | null
  while ((match = tokenRe.exec(normalized)) !== null) {
    if (match[0] === '\n') {
      out += '\n'
    } else {
      out += stripXmlTags(match[1] ?? '')
    }
  }
  return out
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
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
  fullText: string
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
          .map((p) => extractWordParagraphText(p))
          .map((s) => s.trim())
          .filter(Boolean)
        // Preservar saltos de línea reales por párrafo dentro de la celda
        rowCells.push(cellLines.join('\n'))
      }
      if (rowCells.some((c) => c !== '')) {
        tableRows.push(rowCells)
      }
    }
    if (tableRows.length > 0) {
      tables.push(tableRows)
    }
  }

  const xmlSinTablas = xml.replace(/<w:tbl\b[^>]*>[\s\S]*?<\/w:tbl>/g, '\n')
  const pMatches = xmlSinTablas.match(/<w:p\b[^>]*>[\s\S]*?<\/w:p>/g) ?? []
  const paragraphs: string[] = []
  for (const p of pMatches) {
    const line = extractWordParagraphText(p)
    if (line) paragraphs.push(line)
  }

  const tableText = tables
    .map((tbl, ti) =>
      `[Tabla ${ti + 1}]\n` +
      tbl.map((row, ri) => `Fila ${ri + 1}: ` + row.map((c, ci) => `[Col ${ci + 1}] ${c}`).join(' | ')).join('\n')
    )
    .join('\n\n')
  const fullText = [paragraphs.join('\n'), tableText].filter(Boolean).join('\n\n')

  return { tables, paragraphs, fullText }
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

function appendField(existing: string, addition: string, sep = ' · '): string {
  const cleanAdd = addition.trim()
  if (!cleanAdd) return existing
  if (!existing.trim()) return cleanAdd
  return `${existing.trim()}${sep}${cleanAdd}`
}

function normalizeAllergyText(val: string): string {
  const clean = val.trim().replace(/\.+$/, '')
  if (!clean) return ''
  if (/^(negad[oa]s?|niega|no referid[oa]s?|ningun[oa]|sin alergias?)$/i.test(clean)) {
    return 'Niega alergias'
  }
  return clean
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

  if (
    headerNorm.includes('sangre') ||
    headerNorm.includes('grupo') ||
    headerNorm === 'rh' ||
    headerNorm.startsWith('tipif')
  ) {
    rec.bloodType = val.toUpperCase().replace(/\s+/g, '')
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

  if (headerNorm === 'area' || headerNorm.includes('area ingreso') || headerNorm.includes('planta')) {
    rec.inpatientArea = val
    return true
  }

  if (headerNorm.includes('departamento') || headerNorm === 'depto' || headerNorm === 'dpto' || headerNorm.includes('servicio base')) {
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
    const iso = formatClinicalDateIso(val)
    rec.admissionDate = iso || (/^\d+(\.\d+)?$/.test(val) ? excelSerialToIso(val) : val)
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
    rec.allergies = normalizeAllergyText(val)
    return true
  }

  if (headerNorm === 'amc') {
    rec.amc = val
    rec.pathologicalHistory = appendField(rec.pathologicalHistory, val)
    return true
  }

  if (headerNorm.includes('patologic') || headerNorm === 'antecedentes' || headerNorm === 'app' || headerNorm.includes('historia psiquiatrica anterior')) {
    rec.pathologicalHistory = appendField(rec.pathologicalHistory, val)
    return true
  }

  if (headerNorm === 'qx' || headerNorm === 'cx' || (headerNorm.includes('quirurg') && headerNorm.includes('ant'))) {
    rec.surgicalHistory = appendField(rec.surgicalHistory, val)
    return true
  }

  if (headerNorm === 'hosp' || headerNorm.includes('hospitaliz') || headerNorm === 'traum' || headerNorm.includes('traumat') || headerNorm === 'transf' || headerNorm.includes('transfus') || headerNorm === 'otros') {
    const label =
      headerNorm.startsWith('hosp')
        ? 'Hosp'
        : headerNorm.startsWith('traum')
          ? 'Traum'
          : headerNorm.startsWith('transf')
            ? 'Transf'
            : ''
    rec.otherHistory = appendField(rec.otherHistory, label ? `${label}: ${val}` : val)
    return true
  }

  if (headerNorm.includes('familiar')) {
    rec.familyHistory = appendField(rec.familyHistory, val)
    return true
  }

  if (headerNorm.includes('habito') || headerNorm === 'hb tox' || headerNorm.includes('toxic')) {
    rec.habitsHistory = appendField(rec.habitsHistory, val)
    return true
  }

  if (headerNorm === 'med' || (headerNorm.includes('medicamento') && (headerNorm.includes('uso') || headerNorm.includes('prev') || headerNorm.includes('habit')))) {
    rec.currentMedications = appendField(rec.currentMedications, val)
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

  if (headerNorm.includes('estudio') || headerNorm.includes('imagen')) {
    rec.studiesSummary = appendField(rec.studiesSummary, val, '\n')
    return true
  }

  if (headerNorm === 'tfg' || headerNorm.includes('filtracion glomerular')) {
    const num = parseFloat(val.replace(/[^\d.]/g, ''))
    if (Number.isFinite(num) && num >= 0 && num <= 300) rec.gfrValue = num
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
    rec.labsSummary = rec.labsSummary ? `${rec.labsSummary}\n${val}` : val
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

// ─── PARSER DE TABLAS DE CENSO HOSPITALARIO SIN CABECERA (WORD/EXCEL) ───
const HEADER_KEYWORDS = new Set([
  'nombre',
  'nombres',
  'apellido',
  'apellidos',
  'paciente',
  'expediente',
  'exp',
  'edad',
  'sexo',
  'genero',
  'diagnostico',
  'dx',
  'habitacion',
  'hab',
  'cama',
  'alergias',
  'antecedentes',
  'tratamiento',
  'pendientes',
  'laboratorios',
  'departamento',
  'depto',
  'acapite',
])

function rowLooksLikeHeaderRow(row: string[]): boolean {
  if (row.length < 2) return false
  let shortHeaderMatches = 0
  for (const cell of row) {
    const clean = cell.trim()
    if (!clean || clean.length > 40 || clean.includes('\n')) continue
    const norm = normalizarClave(clean)
    if (HEADER_KEYWORDS.has(norm) || [...HEADER_KEYWORDS].some((k) => norm === k || norm.startsWith(`${k} `))) {
      shortHeaderMatches++
    }
  }
  return shortHeaderMatches >= 2
}

function normalizeDepartmentLabel(raw: string): string {
  const n = normalizarClave(raw)
  if (!n) return ''
  if (n.includes('med interna') || n.includes('medicina interna')) return 'Medicina Interna'
  if (n.includes('cirug')) return 'Cirugía General'
  if (n.includes('ortoped') || n.includes('traumat')) return 'Ortopedia y Traumatología'
  if (n.includes('cardio')) return 'Cardiología'
  if (n.includes('neurocir')) return 'Neurocirugía'
  if (n.includes('neuro')) return 'Neurología'
  if (n.includes('nefro')) return 'Nefrología'
  if (n.includes('neumo')) return 'Neumología'
  if (n.includes('gastro')) return 'Gastroenterología'
  if (n.includes('hemato')) return 'Hematología'
  if (n.includes('infecto')) return 'Infectología'
  if (n.includes('onco')) return 'Oncología'
  if (n.includes('uci') || n.includes('intensiv')) return 'Unidad de Cuidados Intensivos (UCI)'
  if (n.includes('emerg')) return 'Emergencia / Triaje'
  if (n.includes('ginec') || n.includes('obst')) return 'Ginecología y Obstetricia'
  if (n.includes('uro')) return 'Urología'
  if (n.includes('pediat')) return 'Pediatría'
  return raw.trim()
}

function looksLikeLabCell(cell: string): boolean {
  return /\b(urea|creat|crea|wbc|rbc|hgb|hb|hct|plt|tgo|tgp|ast|alt|gli|glic|na|k|cl|tipif|tp|tpt|bun)\s*:/i.test(cell)
}

function looksLikePatientHistoryCell(cell: string): boolean {
  return (
    /\b(amc|med|hosp|qx|cx|traum|alerg|transf|hb\s*tox|antecedentes)\s*:/i.test(cell) ||
    /^[A-ZÁÉÍÓÚÑÜ\s]{4,},\s*\d{1,3}\s*A\b/im.test(cell)
  )
}

function looksLikeLocationCell(cell: string): boolean {
  const lines = cell.split('\n').map((l) => l.trim()).filter(Boolean)
  if (lines.length === 0 || lines.length > 6) return false
  const hasDate = lines.some((l) => /^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/.test(l))
  const hasRoomBed = lines.some(
    (l) =>
      /^\d{1,4}[A-Z]?\s+(?:C|CAMA)\s*\d+[A-Z]?$/i.test(l) ||
      /^(?:HAB|SALA|CUB[IÍ]CULO)\s*[A-Z0-9-]+/i.test(l) ||
      /^\d{2,4}\s*[-/]\s*(?:C?\d+[A-Z]?)$/i.test(l)
  )
  return (hasRoomBed && lines.join(' ').length < 140) || (hasDate && lines.length <= 4 && lines.join(' ').length < 120)
}

function looksLikePendingCell(cell: string): boolean {
  return /\b(pend|pendiente|se\s+tom[oó]|hemocultivo|urocultivo|rx\b|tac\b|rmn\b|sonograf|ecocard|interconsulta|solicitar|vigilar|control)\b/i.test(cell)
}

function parseLocationCell(cell: string, rec: ImportedClinicalRecord) {
  const lines = cell.split('\n').map((l) => l.trim()).filter(Boolean)
  for (const line of lines) {
    // Fecha DD/MM/YY o DD/MM/YYYY
    if (/^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/.test(line)) {
      const iso = formatClinicalDateIso(line)
      if (iso) rec.admissionDate = iso
      continue
    }

    // Habitación + Cama: "210 C2", "210 CAMA 2", "HAB 210 C2", "210-C2"
    const rbMatch = /^(?:HAB\.?\s*)?([A-Z0-9-]+)\s*[-/]?\s*(?:CAMA|C)\s*(\d+[A-Z]?)$/i.exec(line)
    if (rbMatch) {
      rec.room = rbMatch[1].trim()
      rec.bed = `Cama ${rbMatch[2].trim()}`
      continue
    }

    const habOnly = /^(?:HAB|SALA|CUB[IÍ]CULO)\.?\s*([A-Z0-9-]+)$/i.exec(line)
    if (habOnly) {
      rec.room = habOnly[1].trim()
      continue
    }

    const areaNorm = normalizarClave(line)
    if (
      areaNorm.includes('trauma shock') ||
      areaNorm.includes('planta baja') ||
      areaNorm.includes('planta alta') ||
      areaNorm.includes('planta neumologia')
    ) {
      rec.inpatientArea = line
      continue
    }

    // Departamento de base (ej. MED INTERNA, CIRUGIA...)
    if (!rec.consultingDepartment && line.length >= 3 && !/^\d+$/.test(line)) {
      rec.consultingDepartment = normalizeDepartmentLabel(line)
    }
  }
}

function parsePatientAndHistoryCell(cell: string, rec: ImportedClinicalRecord) {
  const rawLines = cell.split('\n').map((l) => l.trim()).filter(Boolean)
  const labelRegex =
    /^(AMC|MED|MEDICAMENTOS|HOSP|QX|CX|TRAUM|ALERG|ALERGIAS|TRANSF|HB\s*TOX|HABITOS|FAM|HF|HEREDOFAMILIARES|OTROS|MOTIVO|MC|EXP|EXPEDIENTE|EDAD|SEXO)\s*:\s*(.*)$/i

  let activeKey: string | null = null
  let activeBuffer: string[] = []

  const flushActive = () => {
    if (!activeKey) return
    const val = activeBuffer.join(' ').replace(/\s+/g, ' ').trim()
    if (val) {
      mapearCampoPorCabecera(normalizarClave(activeKey), val, rec)
    }
    activeKey = null
    activeBuffer = []
  }

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i]
    const labelMatch = labelRegex.exec(line)
    if (labelMatch) {
      flushActive()
      activeKey = labelMatch[1]
      const initialVal = (labelMatch[2] ?? '').trim()
      if (initialVal) activeBuffer.push(initialVal)
      continue
    }

    // Ignorar líneas calculadas tipo "7 DÍAS DE INGRESO"
    if (/^\d+\s+d[ií]as?\s+de\s+ingreso/i.test(line)) {
      flushActive()
      continue
    }

    // Cabecera de paciente: "MARTINA POCHE, 72A" o "MARTINA POCHE, 72 AÑOS, F"
    if (!rec.firstName) {
      const patMatch = /^(.+?)[,\s]+(\d{1,3})\s*(?:a|años|anos|y)\b(?:\s*[,/]\s*(m|f|masculino|femenino))?/i.exec(line)
      if (patMatch) {
        const sp = splitNombreCompleto(patMatch[1].replace(/[.,]+$/, '').trim())
        rec.firstName = sp.firstName
        rec.lastName = sp.lastName
        const ageNum = parseInt(patMatch[2], 10)
        if (Number.isFinite(ageNum) && ageNum >= 0 && ageNum <= 125) {
          rec.age = ageNum
        }
        if (patMatch[3]) {
          rec.sex = patMatch[3].toLowerCase().startsWith('m') ? 'Masculino' : 'Femenino'
        }
        continue
      }
      if (!activeKey && line.length <= 60 && !line.includes(':')) {
        const sp = splitNombreCompleto(line)
        rec.firstName = sp.firstName
        rec.lastName = sp.lastName
        continue
      }
    }

    if (activeKey) {
      activeBuffer.push(line)
    }
  }
  flushActive()
}

function parseLabsAndTipifCell(cell: string, rec: ImportedClinicalRecord) {
  const lines = cell.split('\n').map((l) => l.trim()).filter(Boolean)
  let currentDateLabel = ''
  const entries: string[] = []

  for (const line of lines) {
    // TIPIF: O+
    const tipifMatch = /^(?:TIPIF|TIPIFICACI[ÓO]N|GRUPO(?:\s+Y\s+RH)?)\s*:\s*([ABO]{1,2}\s*[+-]?|NEG|POS)/i.exec(line)
    if (tipifMatch) {
      rec.bloodType = tipifMatch[1].toUpperCase().replace(/\s+/g, '')
      continue
    }

    // Línea de fecha standalone: "16/12/26"
    if (/^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/.test(line)) {
      const iso = formatClinicalDateIso(line)
      if (iso) {
        const [y, m, d] = iso.split('-')
        currentDateLabel = `${d}/${m}/${y}`
      } else {
        currentDateLabel = line
      }
      continue
    }

    // Múltiples pares "UREA: 48.6  CREAT: 0.67" o línea individual "UREA: 48.6"
    const cleanLine = line.replace(/\s+/g, ' ').trim()
    if (cleanLine) {
      entries.push(currentDateLabel ? `[${currentDateLabel}] ${cleanLine}` : cleanLine)
    }
  }

  if (entries.length > 0) {
    rec.labsSummary = [rec.labsSummary, ...entries].filter(Boolean).join('\n')
  }
}

function parseDiagnosesCell(cell: string, rec: ImportedClinicalRecord) {
  const lines = cell
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length === 0) return

  // Reagrupar líneas que continúan un mismo diagnóstico en mayúsculas/minúsculas?
  // En Word (<w:p>), cada diagnóstico ya viene como un párrafo separado; extractWordParagraphText preserva \n entre <w:p>
  if (!rec.primaryDiagnosis) {
    rec.primaryDiagnosis = lines[0]
    if (lines.length > 1) {
      rec.secondaryDiagnoses = appendField(rec.secondaryDiagnoses, lines.slice(1).join(' · '))
    }
  } else {
    rec.secondaryDiagnoses = appendField(rec.secondaryDiagnoses, lines.join(' · '))
  }
}

function parsePendingOrStudiesCell(cell: string, rec: ImportedClinicalRecord) {
  const lines = cell.split('\n').map((l) => l.trim()).filter(Boolean)
  if (lines.length === 0) return
  const joined = lines.join('; ')
  rec.pendingTasks = appendField(rec.pendingTasks, joined, '; ')
}

function parseHeaderlessCensusRows(
  rows: string[][],
  sheetServiceHint?: ImportedClinicalRecord['serviceType']
): ImportedClinicalRecord[] {
  const results: ImportedClinicalRecord[] = []

  for (const row of rows) {
    if (results.length >= MAX_IMPORT_ROWS) break
    const nonEmpty = row.map((c) => c.trim()).filter(Boolean)
    if (nonEmpty.length === 0) continue

    // Validar que parezca una fila clínica real (evitar títulos de tabla de 1 sola celda tipo "CENSO DE GUARDIA")
    const joinedAll = nonEmpty.join(' ')
    const isClinicalRow =
      nonEmpty.length >= 2 ||
      looksLikePatientHistoryCell(joinedAll) ||
      looksLikeLabCell(joinedAll)

    if (!isClinicalRow) continue

    const rec = crearRegistroVacio(results.length + 1)
    if (sheetServiceHint) rec.serviceType = sheetServiceHint

    const unmappedCells: string[] = []
    let sawPatientCell = false
    let sawLabCell = false
    let sawLocationCell = false

    for (let c = 0; c < row.length; c++) {
      const cell = row[c]?.trim()
      if (!cell) continue

      if (!sawLocationCell && looksLikeLocationCell(cell)) {
        parseLocationCell(cell, rec)
        sawLocationCell = true
        continue
      }

      if (!sawPatientCell && looksLikePatientHistoryCell(cell)) {
        parsePatientAndHistoryCell(cell, rec)
        sawPatientCell = true
        continue
      }

      if (looksLikeLabCell(cell)) {
        parseLabsAndTipifCell(cell, rec)
        sawLabCell = true
        continue
      }

      if (c === row.length - 1 && (looksLikePendingCell(cell) || (sawLabCell && nonEmpty.length >= 4))) {
        parsePendingOrStudiesCell(cell, rec)
        continue
      }

      unmappedCells.push(cell)
    }

    // Asignar celdas restantes (usualmente columna de diagnósticos y/o pendientes)
    for (const extra of unmappedCells) {
      if (!rec.primaryDiagnosis) {
        parseDiagnosesCell(extra, rec)
      } else if (!rec.pendingTasks && looksLikePendingCell(extra)) {
        parsePendingOrStudiesCell(extra, rec)
      } else if (!rec.pendingTasks) {
        parsePendingOrStudiesCell(extra, rec)
      } else {
        rec.clinicalNotes = appendField(rec.clinicalNotes, extra)
      }
    }

    if (rec.firstName || rec.primaryDiagnosis || rec.labsSummary || rec.pendingTasks) {
      if (!rec.firstName) rec.firstName = 'Paciente'
      if (!rec.lastName) rec.lastName = 'Importado'
      results.push(rec)
    }
  }

  return results
}

function rowsToRecords(
  rows: string[][],
  sheetServiceHint?: ImportedClinicalRecord['serviceType']
): ImportedClinicalRecord[] {
  if (rows.length === 0) return []

  // Buscar fila de cabecera real
  let headerIdx = -1
  for (let i = 0; i < Math.min(rows.length, 6); i++) {
    if (rowLooksLikeHeaderRow(rows[i])) {
      headerIdx = i
      break
    }
  }

  // Si NO hay fila de cabecera estándar (ej. hoja de censo Word/Excel con datos directos en fila 0),
  // usar el parser especializado de tablas clínicas sin cabecera
  if (headerIdx === -1) {
    const censusRecords = parseHeaderlessCensusRows(rows, sheetServiceHint)
    if (censusRecords.length > 0) return censusRecords
    if (rows.length < 2) return []
    headerIdx = 0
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

  // Si todo el texto pegado es un único bloque estilo censo Word sin líneas en blanco
  const hasMultipleSections = /\n\s*(?:---+|\*\*\*+)\s*\n|\n{2,}/.test(cleanText)
  const blocks = hasMultipleSections
    ? cleanText
        .split(/\n\s*(?:---+|\*\*\*+)\s*\n|\n{2,}/)
        .map((b) => b.trim())
        .filter(Boolean)
    : [cleanText]

  const records: ImportedClinicalRecord[] = []

  const parseBlockKeyValues = (block: string) => {
    const rec = crearRegistroVacio(records.length + 1)
    const blockLines = block.split('\n').map((l) => l.trim()).filter(Boolean)

    const todasCompactas =
      blockLines.length > 1 &&
      blockLines.every((l) => !/^(diagnostico|dx|tratamiento|pendientes|alergias|antecedentes|amc|med|hosp|qx|traum|alerg|transf|tipif)\s*:/i.test(normalizarClave(l))) &&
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
      // Hab + Cama: "210 C2"
      const rbMatch = /^(?:HAB\.?\s*)?([A-Z0-9-]+)\s*[-/]?\s*(?:CAMA|C)\s*(\d+[A-Z]?)$/i.exec(line)
      if (rbMatch && !rec.room) {
        rec.room = rbMatch[1].trim()
        rec.bed = `Cama ${rbMatch[2].trim()}`
        continue
      }
      if (/^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/.test(line)) {
        const iso = formatClinicalDateIso(line)
        if (iso && notasSueltas.length === 0 && !rec.labsSummary) {
          rec.admissionDate = iso
          continue
        }
      }

      const colonIdx = line.indexOf(':')
      if (colonIdx > 1 && colonIdx <= 36) {
        const keyNorm = normalizarClave(line.slice(0, colonIdx))
        const val = line.slice(colonIdx + 1).trim()
        if (mapearCampoPorCabecera(keyNorm, val, rec)) {
          continue
        }
      }

      if (!rec.firstName && (line.includes(' - ') || line.includes(' | '))) {
        const compact = parseCompactLine(line, records.length + 1)
        if (compact) {
          Object.assign(rec, compact)
          continue
        }
      }

      const patMatch = /^(.+?)[,\s]+(\d{1,3})\s*(?:a|años|anos|y)\b/i.exec(line)
      if (!rec.firstName && patMatch) {
        const sp = splitNombreCompleto(patMatch[1].trim())
        rec.firstName = sp.firstName
        rec.lastName = sp.lastName
        const ageNum = parseInt(patMatch[2], 10)
        if (Number.isFinite(ageNum) && ageNum >= 0 && ageNum <= 125) rec.age = ageNum
        continue
      }

      if (/^\d+\s+d[ií]as?\s+de\s+ingreso/i.test(line)) {
        continue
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
  plainTextFallback?: string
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
        plainTextFallback: parsed.sheets
          .map((s) => `Hoja: ${s.name}\n` + s.rows.map((r) => r.join(' | ')).join('\n'))
          .join('\n\n'),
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
        plainTextFallback: parsed.fullText,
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
  plainTextFallback?: string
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
    return { records: recs.slice(0, MAX_IMPORT_ROWS), detectedFormat: 'CSV', warnings, plainTextFallback: trimmed }
  }

  if (ext === 'tsv') {
    const rows = parseDelimitedText(trimmed, '\t')
    const recs = rowsToRecords(rows)
    return { records: recs.slice(0, MAX_IMPORT_ROWS), detectedFormat: 'TSV', warnings, plainTextFallback: trimmed }
  }

  const recs = parseFreeTextGuardia(trimmed)
  if (recs.length === 0) {
    warnings.push(
      'No se detectaron columnas o etiquetas estándar. Puedes activar "IA Auto-ordenar" o agregar los datos manualmente.'
    )
  }
  return {
    records: recs.slice(0, MAX_IMPORT_ROWS),
    detectedFormat: 'Texto / Guardia / Tabla pegada',
    warnings,
    plainTextFallback: trimmed,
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
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true
    if (clean.startsWith('fe8') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) {
      return true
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

// ─── CLASIFICADORES INTELIGENTES PARA LABS Y ESTUDIOS ───
function inferLabCategoryAndName(testRaw: string): {
  category: string
  defaultPanelName: string
} {
  const n = normalizarClave(testRaw)
  if (
    /\b(wbc|leuco|rbc|eritro|hgb|hb|hemoglob|hct|hemato|mcv|vcm|mch|hcm|gran|neut|linf|mono|eos|baso|plt|plaque|tp|tpt|inr|vsg|reticuloc|coombs|tipif)\b/.test(
      n
    )
  ) {
    return { category: 'I- HEMATOLOGÍA', defaultPanelName: 'Hemograma Completo' }
  }
  if (/\b(hemocult|urocult|coprocult|cultivo|baar|gram)\b/.test(n)) {
    return { category: 'III- CULTIVOS Y BACTERIOLOGÍA', defaultPanelName: 'Cultivo / Bacteriología' }
  }
  if (/\b(orina|ego|uroanal|proteinuria|dce|depuracion)\b/.test(n)) {
    return { category: 'II- UROANÁLISIS', defaultPanelName: 'Uroanálisis' }
  }
  if (/\b(coprol|heces|sangre oculta|liquido)\b/.test(n)) {
    return { category: 'IV- PARASITOLOGÍA Y LÍQUIDOS', defaultPanelName: 'Parasitología / Líquidos' }
  }
  if (/\b(hiv|vih|hbsag|hcv|vdrl|pcr|tsh|t3|t4|dengue|ana|aso|serolog|leptosp|helicob)\b/.test(n)) {
    return { category: 'VII- SEROLOGÍA E INMUNOLOGÍA', defaultPanelName: 'Serología / Inmunología' }
  }
  return { category: 'VI- QUÍMICA SANGUÍNEA', defaultPanelName: 'Química Sanguínea' }
}

type ParsedLabGroup = {
  category: string
  testName: string
  sampleDate: Date
  result: string
}

function parseLabsSummaryToReports(labsSummary: string): ParsedLabGroup[] {
  const lines = labsSummary
    .split(/[\n;|]+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 80)

  if (lines.length === 0) return []

  const buckets = new Map<
    string,
    {
      category: string
      defaultPanelName: string
      sampleDate: Date
      items: Array<{ test: string; result: string }>
    }
  >()

  let lastDate = new Date()

  for (const rawLine of lines) {
    let working = rawLine
    let lineDate = lastDate

    // Prefijo de fecha: [16/12/2026] o [2026-12-16] o 16/12/26:
    const bracketDate = /^\[([^\]]+)\]\s*(.*)$/.exec(working)
    if (bracketDate) {
      const parsed = parseClinicalDate(bracketDate[1])
      if (parsed) {
        lineDate = parsed
        lastDate = parsed
      }
      working = (bracketDate[2] ?? '').trim()
    } else {
      const colonDate = /^(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\s*[:\-]\s*(.*)$/.exec(working)
      if (colonDate) {
        const parsed = parseClinicalDate(colonDate[1])
        if (parsed) {
          lineDate = parsed
          lastDate = parsed
        }
        working = (colonDate[2] ?? '').trim()
      }
    }

    if (!working) continue

    const colon = working.indexOf(':')
    const testNameRaw = colon > 0 ? working.slice(0, colon).trim() : 'Analítica importada'
    const resultRaw = colon > 0 ? working.slice(colon + 1).trim() : working
    if (!resultRaw) continue

    const { category, defaultPanelName } = inferLabCategoryAndName(testNameRaw)
    const dateKey = lineDate.toISOString().slice(0, 10)
    const bucketKey = `${dateKey}::${category}`

    const existing = buckets.get(bucketKey)
    if (existing) {
      existing.items.push({ test: testNameRaw, result: resultRaw })
    } else {
      buckets.set(bucketKey, {
        category,
        defaultPanelName,
        sampleDate: lineDate,
        items: [{ test: testNameRaw, result: resultRaw }],
      })
    }
  }

  const output: ParsedLabGroup[] = []
  for (const bucket of buckets.values()) {
    if (bucket.items.length === 1) {
      output.push({
        category: bucket.category,
        testName: bucket.items[0].test.slice(0, 100),
        sampleDate: bucket.sampleDate,
        result: bucket.items[0].result,
      })
    } else {
      output.push({
        category: bucket.category,
        testName: bucket.defaultPanelName,
        sampleDate: bucket.sampleDate,
        result: bucket.items.map((it) => `${it.test}: ${it.result}`).join(' · '),
      })
    }
  }

  return output
}

function inferStudyType(text: string): string {
  const n = normalizarClave(text)
  if (n.includes('resonancia') || /\brmn\b|\bmri\b/.test(n)) return 'Resonancia Magnética (RMN)'
  if (n.includes('tomograf') || /\btac\b|\bct\b/.test(n)) return 'Tomografía (TAC)'
  if (n.includes('radiograf') || /\brx\b|\brayos x\b/.test(n)) return 'Radiografía (RX)'
  if (n.includes('ecocardio')) return 'Ecocardiograma'
  if (n.includes('doppler')) return 'Doppler'
  if (n.includes('sonograf') || n.includes('ultrason') || /\beco\b/.test(n)) return 'Sonografía'
  if (n.includes('biops')) return 'Biopsia'
  return 'Otro'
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
  if (
    mode === 'HOSPITALIZACION' ||
    mode === 'MEDICINA_INTERNA' ||
    mode === 'CIRUGIA' ||
    mode === 'ORTOPEDIA' ||
    mode === 'EMERGENCIA' ||
    mode === 'HEMATOLOGIA' ||
    mode === 'CARDIOLOGIA'
  ) {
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
  defaultAreaMI?: string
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
    select: { id: true, name: true, interfaceMode: true, surgicalStatsExtra: true },
  })
  if (!residency) {
    throw new Error('Residencia de destino no encontrada.')
  }

  const validRecords = params.records.slice(0, MAX_IMPORT_ROWS)
  if (validRecords.length === 0) {
    throw new Error('No hay registros válidos para importar.')
  }

  const areasDisponiblesMI =
    residency.interfaceMode === 'MEDICINA_INTERNA'
      ? extraerAreasMedicinaInterna(residency.surgicalStatsExtra)
      : []

  const areaMappingsMI: Array<{ episodeId: string; area: string }> = []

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
      const cleanBloodType = (r.bloodType || '').trim().toUpperCase().slice(0, 12)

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
            bloodType: cleanBloodType || null,
            diagnosisAndTime: r.primaryDiagnosis || r.chiefComplaint || null,
            medications: r.currentTreatment || r.currentMedications || null,
            allergies: r.allergies || 'Niega alergias',
            pathologicalHistory: r.pathologicalHistory || null,
            surgicalHistory: r.surgicalHistory || null,
            familyHistory: [r.familyHistory, r.otherHistory].filter(Boolean).join(' · ') || null,
            viralHiv: r.viralSerology || null,
            labOther: r.labsSummary || null,
            accessAvFistula: r.vascularAccess || null,
            clinicalNotes: [r.clinicalNotes, r.pendingTasks, r.studiesSummary].filter(Boolean).join(' · ') || null,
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
            scheduledDate: formatClinicalDateIso(r.admissionDate) || new Date().toISOString().slice(0, 10),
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

      let patient = await tx.patient.findUnique({
        where: {
          residencyId_expedienteNumber: {
            residencyId: residency.id,
            expedienteNumber: expClean,
          },
        },
        select: { id: true, bloodType: true },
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
            bloodType: cleanBloodType || null,
            bloodTypeRecordedBy: cleanBloodType ? params.actorEmail : null,
            bloodTypeUpdatedAt: cleanBloodType ? new Date() : null,
          },
          select: { id: true, bloodType: true },
        })
        createdPatients++
      } else if (cleanBloodType && cleanBloodType !== patient.bloodType) {
        await tx.patient.update({
          where: { id: patient.id },
          data: {
            bloodType: cleanBloodType,
            bloodTypeRecordedBy: params.actorEmail,
            bloodTypeUpdatedAt: new Date(),
          },
        })
      }

      const combinedFamilyOrOther =
        residency.interfaceMode === 'MEDICINA_INTERNA'
          ? [r.otherHistory, r.familyHistory].filter(Boolean).join(' · ')
          : [r.familyHistory, r.otherHistory].filter(Boolean).join(' · ')

      if (
        r.pathologicalHistory ||
        r.surgicalHistory ||
        combinedFamilyOrOther ||
        r.habitsHistory ||
        r.currentMedications
      ) {
        await tx.medicalHistory.upsert({
          where: { patientId: patient.id },
          update: {
            ...(r.pathologicalHistory ? { pathological: r.pathologicalHistory } : {}),
            ...(r.surgicalHistory ? { surgical: r.surgicalHistory } : {}),
            ...(combinedFamilyOrOther ? { family: combinedFamilyOrOther } : {}),
            ...(r.habitsHistory ? { habits: r.habitsHistory } : {}),
            ...(r.currentMedications ? { medications: r.currentMedications } : {}),
            updatedBy: params.actorEmail,
          },
          create: {
            patientId: patient.id,
            pathological: r.pathologicalHistory || null,
            surgical: r.surgicalHistory || null,
            family: combinedFamilyOrOther || null,
            habits: r.habitsHistory || null,
            medications: r.currentMedications || null,
            updatedBy: params.actorEmail,
          },
        })
      }

      if (residency.interfaceMode === 'CONSULTAS' || residency.interfaceMode === 'PSIQUIATRIA') {
        const vitals = parseVitalsFromSummary(r.vitalsSummary)
        const safeDate = parseClinicalDate(r.admissionDate) ?? new Date()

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
            labOrders: [r.labsSummary, r.studiesSummary, r.pendingTasks].filter(Boolean).join(' · ') || null,
            notes: r.clinicalNotes || null,
            createdBy: params.actorEmail,
          },
        })

        if (r.allergies) {
          const esNiega = /niega|negad|sin alerg|ningun|no alerg/i.test(r.allergies)
          await tx.allergy.create({
            data: {
              patientId: patient.id,
              allergen: esNiega ? 'Ninguna' : r.allergies.slice(0, 160),
              type: esNiega ? 'ninguna' : 'otro',
              reaction: esNiega ? 'Niega alergias' : null,
              status: esNiega ? 'sin_alergias' : 'evaluada',
              createdBy: params.actorEmail,
            },
          })
        }

        createdConsultations++
        continue
      }

      // Interfaces hospitalarias
      const safeAdm = parseClinicalDate(r.admissionDate) ?? new Date()
      const serviceVal = mapModoHospitalAServicioValido(residency.interfaceMode, r.serviceType)

      const episode = await tx.episode.create({
        data: {
          residencyId: residency.id,
          patientId: patient.id,
          serviceType: serviceVal,
          consultingDepartment: r.consultingDepartment || null,
          hospitalAdmissionDate: safeAdm,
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

      if (residency.interfaceMode === 'MEDICINA_INTERNA' && serviceVal === 'propio') {
        const requestedArea = (r.inpatientArea || params.defaultAreaMI || '').trim()
        if (requestedArea) {
          const canonica = resolverAreaCanonicaMI(requestedArea, areasDisponiblesMI)
          if (canonica) {
            areaMappingsMI.push({ episodeId: episode.id, area: canonica })
          }
        }
      }

      if (r.allergies) {
        const esNiega = /niega|negad|sin alerg|ningun|no alerg/i.test(r.allergies)
        if (esNiega) {
          await tx.allergy.create({
            data: {
              patientId: patient.id,
              episodeId: episode.id,
              allergen: 'Ninguna',
              type: 'ninguna',
              reaction: 'Niega alergias',
              status: 'sin_alergias',
              createdBy: params.actorEmail,
            },
          })
        } else {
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
      }

      if (r.pendingTasks) {
        const tareas = r.pendingTasks
          .split(/[;|\n]+/)
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 20)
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
        const labGroups = parseLabsSummaryToReports(r.labsSummary)
        if (labGroups.length > 0) {
          await tx.labReport.createMany({
            data: labGroups.map((lg) => ({
              episodeId: episode.id,
              category: lg.category,
              testName: lg.testName,
              result: lg.result,
              sampleDate: lg.sampleDate,
              createdBy: params.actorEmail,
            })),
          })
        }
      }

      if (r.studiesSummary) {
        const estudios = r.studiesSummary
          .split(/[;|\n]+/)
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 15)
        if (estudios.length > 0) {
          await tx.studyReport.createMany({
            data: estudios.map((est) => {
              const colon = est.indexOf(':')
              const title = colon > 0 ? est.slice(0, colon).trim().slice(0, 120) : est.slice(0, 120)
              const result = colon > 0 ? est.slice(colon + 1).trim() : est
              return {
                episodeId: episode.id,
                studyType: inferStudyType(est),
                title,
                studyDate: new Date(),
                result,
                createdBy: params.actorEmail,
              }
            }),
          })
        }
      }

      if (typeof r.gfrValue === 'number' && Number.isFinite(r.gfrValue) && r.gfrValue >= 0 && r.gfrValue <= 300) {
        await tx.gfrRecord.create({
          data: {
            episodeId: episode.id,
            value: r.gfrValue,
            recordedBy: params.actorEmail,
          },
        })
      }

      if (r.viralSerology) {
        await tx.viralSerology.create({
          data: {
            patientId: patient.id,
            episodeId: episode.id,
            status: /positiv|reactiv/i.test(r.viralSerology)
              ? 'positivo'
              : /pend/i.test(r.viralSerology)
                ? 'pendiente'
                : 'negativo',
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
            amc: r.amc || r.pathologicalHistory || null,
            triageLevel: r.triageLevel || 'Emergencia',
            clinicalStatus: r.clinicalStatus || 'En observación',
            oxygenSupport: r.oxygenSupport || 'Aire ambiente',
            relevantLabsStudies: [r.labsSummary, r.studiesSummary].filter(Boolean).join(' · ') || null,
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
            pendingStudies: [r.studiesSummary, r.pendingTasks].filter(Boolean).join(' · ') || null,
            isolationType: r.isolationType || 'Sin aislamiento',
            oxygenSupport: r.oxygenSupport || 'Aire ambiente',
            updatedBy: params.actorEmail,
          },
        })
      }

      createdEpisodes++
    }
  })

  // Guardar asignación de Áreas de Medicina Interna con lock optimista
  if (areaMappingsMI.length > 0) {
    await actualizarSurgicalStatsExtraConLock(residency.id, (extraActual) => {
      const mapaActual = { ...extraerMapaAreasPacientesMI(extraActual) }

      for (const m of areaMappingsMI) {
        mapaActual[m.episodeId] = m.area
      }

      return {
        patch: {
          medicinaInternaPacienteArea: mapaActual,
        },
      }
    })
  }

  await sincronizarExpedientesHRJPPSiAplica(residency.id).catch((err) => {
    console.error('[importarRegistrosClinicosResidencia] Error sincronizando HRJPP:', err)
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
      areasAsignadasMI: areaMappingsMI.length,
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
