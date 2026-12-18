import type { ConsultaLabsData } from '@/lib/consultas-auth'

export type EstadioKdigo = 'G1' | 'G2' | 'G3a' | 'G3b' | 'G4' | 'G5'

export type SexoCkdEpi = 'Femenino' | 'Masculino'

export type ResultadoTfgCkdEpi = {
  tfg: number
  tfgDisplay: string
  estadio: EstadioKdigo
  descripcion: string
  badgeClass: string
  panelClass: string
  textClass: string
  creatinineMgDl: number
  creatinineSource: 'rapido' | 'reporte'
  age: number
  sex: SexoCkdEpi
  formula: 'CKD-EPI 2021'
}

export type EvaluacionTfgConsulta =
  | { status: 'ok'; resultado: ResultadoTfgCkdEpi }
  | { status: 'sin_creatinina' }
  | { status: 'creatinina_invalida'; raw: string }
  | { status: 'falta_edad'; creatinineMgDl: number; creatinineSource: 'rapido' | 'reporte' }
  | { status: 'menor_edad'; age: number; creatinineMgDl: number; creatinineSource: 'rapido' | 'reporte' }
  | { status: 'falta_sexo'; creatinineMgDl: number; creatinineSource: 'rapido' | 'reporte' }

function normalizarTextoSimple(raw?: string | null): string {
  return (raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function normalizarSexoCkdEpi(sex?: string | null): SexoCkdEpi | null {
  const s = normalizarTextoSimple(sex)
  if (!s) return null
  if (
    s === 'f' ||
    s === 'femenino' ||
    s === 'femenina' ||
    s === 'mujer' ||
    s === 'female' ||
    s.startsWith('fem')
  ) {
    return 'Femenino'
  }
  if (
    s === 'm' ||
    s === 'masculino' ||
    s === 'masculina' ||
    s === 'hombre' ||
    s === 'varon' ||
    s === 'male' ||
    s.startsWith('masc')
  ) {
    return 'Masculino'
  }
  return null
}

export function parsearCreatininaMgDl(raw?: string | null): number | null {
  if (!raw) return null
  // Eliminar marcadores de resalte clínico ==valor== o etiquetas HTML simples
  const limpio = raw.replace(/==/g, '').trim()
  if (!limpio) return null

  const match = limpio.match(/(\d+(?:[.,]\d+)?)/)
  if (!match) return null

  const numero = Number(match[1].replace(',', '.'))
  if (!Number.isFinite(numero) || numero < 0.1 || numero > 30) {
    return null
  }
  return numero
}

function esReporteCreatininaSerica(testName?: string | null): boolean {
  const n = normalizarTextoSimple(testName)
  if (!n) return false
  if (
    n.includes('orina') ||
    n.includes('rac') ||
    n.includes('albumina') ||
    n.includes('depuracion') ||
    n.includes('aclara') ||
    n.includes('dce') ||
    n.includes('24 h') ||
    n.includes('24h') ||
    n.includes('quinasa') ||
    n.includes('kinasa') ||
    n.includes('ck')
  ) {
    return false
  }
  return n === 'creatinina' || n.startsWith('creatinina ') || n.startsWith('crea ')
}

export function extraerCreatininaDeLabs(labs: ConsultaLabsData): {
  value: number | null
  raw: string
  source: 'rapido' | 'reporte'
} | null {
  const rapidoRaw = (labs.creatinine ?? '').trim()
  if (rapidoRaw) {
    return {
      value: parsearCreatininaMgDl(rapidoRaw),
      raw: rapidoRaw,
      source: 'rapido',
    }
  }

  const reportes = Array.isArray(labs.reports) ? labs.reports : []
  const candidatos = reportes
    .filter((r) => esReporteCreatininaSerica(r.testName))
    .sort((a, b) => (b.sampleDate || '').localeCompare(a.sampleDate || ''))

  for (const rep of candidatos) {
    const val = parsearCreatininaMgDl(rep.result)
    if (val !== null) {
      return {
        value: val,
        raw: rep.result,
        source: 'reporte',
      }
    }
  }

  return null
}

export function clasificarEstadioKdigo(tfg: number): {
  estadio: EstadioKdigo
  descripcion: string
  badgeClass: string
  panelClass: string
  textClass: string
} {
  if (tfg >= 90) {
    return {
      estadio: 'G1',
      descripcion: 'Normal o elevada (≥ 90)',
      badgeClass:
        'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300',
      panelClass:
        'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800',
      textClass: 'text-emerald-800 dark:text-emerald-300',
    }
  }
  if (tfg >= 60) {
    return {
      estadio: 'G2',
      descripcion: 'Levemente disminuida (60–89)',
      badgeClass:
        'bg-teal-50 dark:bg-teal-900/30 border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300',
      panelClass:
        'bg-teal-50/70 dark:bg-teal-950/25 border-teal-200 dark:border-teal-800',
      textClass: 'text-teal-800 dark:text-teal-300',
    }
  }
  if (tfg >= 45) {
    return {
      estadio: 'G3a',
      descripcion: 'Descenso leve a moderado (45–59)',
      badgeClass:
        'bg-amber-50 dark:bg-amber-900/30 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-300',
      panelClass:
        'bg-amber-50/75 dark:bg-amber-950/25 border-amber-300 dark:border-amber-700',
      textClass: 'text-amber-900 dark:text-amber-300',
    }
  }
  if (tfg >= 30) {
    return {
      estadio: 'G3b',
      descripcion: 'Descenso moderado a grave (30–44)',
      badgeClass:
        'bg-orange-50 dark:bg-orange-900/30 border-orange-300 dark:border-orange-700 text-orange-900 dark:text-orange-300',
      panelClass:
        'bg-orange-50/75 dark:bg-orange-950/25 border-orange-300 dark:border-orange-700',
      textClass: 'text-orange-900 dark:text-orange-300',
    }
  }
  if (tfg >= 15) {
    return {
      estadio: 'G4',
      descripcion: 'Descenso grave (15–29)',
      badgeClass:
        'bg-rose-50 dark:bg-rose-900/30 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-300',
      panelClass:
        'bg-rose-50/75 dark:bg-rose-950/25 border-rose-300 dark:border-rose-700',
      textClass: 'text-rose-900 dark:text-rose-300',
    }
  }
  return {
    estadio: 'G5',
    descripcion: 'Falla renal (< 15)',
    badgeClass:
      'bg-red-100 dark:bg-red-950/50 border-red-300 dark:border-red-700 text-red-900 dark:text-red-200',
    panelClass:
      'bg-red-50/85 dark:bg-red-950/35 border-red-300 dark:border-red-800',
    textClass: 'text-red-900 dark:text-red-200',
  }
}

/**
 * Ecuación CKD-EPI Creatinina 2021 (sin ajuste por raza, Inker et al., NEJM 2021):
 * TFG = 142 * min(Scr/κ, 1)^α * max(Scr/κ, 1)^(-1.200) * 0.9938^Edad * (1.012 si Femenino)
 * - Femenino: κ = 0.7, α = -0.241, factor = 1.012
 * - Masculino: κ = 0.9, α = -0.302, factor = 1.0
 */
export function calcularTfgCkdEpi2021({
  creatinineMgDl,
  age,
  sex,
  creatinineSource = 'rapido',
}: {
  creatinineMgDl: number
  age: number | null | undefined
  sex: string | null | undefined
  creatinineSource?: 'rapido' | 'reporte'
}): ResultadoTfgCkdEpi | null {
  if (!Number.isFinite(creatinineMgDl) || creatinineMgDl < 0.1 || creatinineMgDl > 30) {
    return null
  }
  if (typeof age !== 'number' || !Number.isFinite(age) || age < 18 || age > 120) {
    return null
  }
  const sexoNorm = normalizarSexoCkdEpi(sex)
  if (!sexoNorm) return null

  const esFemenino = sexoNorm === 'Femenino'
  const kappa = esFemenino ? 0.7 : 0.9
  const alpha = esFemenino ? -0.241 : -0.302
  const factorSexo = esFemenino ? 1.012 : 1.0

  const ratio = creatinineMgDl / kappa
  const minPart = Math.pow(Math.min(ratio, 1), alpha)
  const maxPart = Math.pow(Math.max(ratio, 1), -1.2)
  const agePart = Math.pow(0.9938, age)

  const tfgExact = 142 * minPart * maxPart * agePart * factorSexo
  if (!Number.isFinite(tfgExact) || tfgExact <= 0) return null

  const tfg = Math.round(tfgExact * 10) / 10
  const kdigo = clasificarEstadioKdigo(tfg)

  return {
    tfg,
    tfgDisplay: tfg.toFixed(1),
    estadio: kdigo.estadio,
    descripcion: kdigo.descripcion,
    badgeClass: kdigo.badgeClass,
    panelClass: kdigo.panelClass,
    textClass: kdigo.textClass,
    creatinineMgDl,
    creatinineSource,
    age,
    sex: sexoNorm,
    formula: 'CKD-EPI 2021',
  }
}

export function evaluarTfgConsulta({
  labs,
  age,
  sex,
}: {
  labs: ConsultaLabsData
  age: number | null | undefined
  sex: string | null | undefined
}): EvaluacionTfgConsulta {
  const encontrado = extraerCreatininaDeLabs(labs)
  if (!encontrado) {
    return { status: 'sin_creatinina' }
  }
  if (encontrado.value === null) {
    return { status: 'creatinina_invalida', raw: encontrado.raw }
  }
  if (typeof age !== 'number' || !Number.isFinite(age) || age <= 0 || age > 120) {
    return {
      status: 'falta_edad',
      creatinineMgDl: encontrado.value,
      creatinineSource: encontrado.source,
    }
  }
  if (age < 18) {
    return {
      status: 'menor_edad',
      age,
      creatinineMgDl: encontrado.value,
      creatinineSource: encontrado.source,
    }
  }
  const sexoNorm = normalizarSexoCkdEpi(sex)
  if (!sexoNorm) {
    return {
      status: 'falta_sexo',
      creatinineMgDl: encontrado.value,
      creatinineSource: encontrado.source,
    }
  }

  const resultado = calcularTfgCkdEpi2021({
    creatinineMgDl: encontrado.value,
    age,
    sex: sexoNorm,
    creatinineSource: encontrado.source,
  })
  if (!resultado) {
    return { status: 'creatinina_invalida', raw: encontrado.raw }
  }

  return { status: 'ok', resultado }
}
