'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  Highlighter,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import type { ConsultaLabReportItem, ConsultaLabsData } from '@/lib/consultas-auth'
import { formatFechaIsoDisplay } from '@/lib/consultas-auth'
import { TextareaConDeshacer } from '@/components/TextareaConDeshacer'
import {
  limpiarMarcadoresClinicos,
  marcarResultadoLab,
  parseResultadoLab,
  renderTextoClinico,
} from '@/lib/texto-clinico'
import { evaluarTfgConsulta } from '@/lib/ckd-epi'
import type { EspecialidadClinica } from '@/lib/especialidad-clinica'

const CATALOGO_LAB_NEFROLOGIA: Record<string, string[]> = {
  'I- HEMATOLOGÍA': [
    'Hemograma Completo',
    'Hematocrito y Hemoglobina',
    'Recuento de Plaquetas',
    'Tiempo de Protrombina (TP)',
    'Tiempo Parcial de Tromboplastina (TPT)',
    'Tipificación y RH',
    'Test de Coombs Directo-Indirecto',
    'Conteo de Reticulocitos',
    'Eritrosedimentación (VSG)',
    'Hierro Sérico / Ferritina / Transferrina',
  ],
  'II- UROANÁLISIS': [
    'Examen de Orina Completo',
    'Proteína en Orina de 24 Horas',
    'Relación Albúmina/Creatinina en Orina (RAC)',
    'Depuración Endógena de Creatinina (DCE)',
    'Sedimento Urinario',
    'Gravindex (HCG Orina)',
  ],
  'III- CULTIVOS Y BACTERIOLOGÍA': [
    'Urocultivo',
    'Hemocultivo',
    'Coprocultivo',
    'Cultivo de Secreción',
    'Cultivo de Punta de Catéter',
    'Baciloscopia (BAAR)',
    'BK - Orina 24 Horas',
  ],
  'IV- PARASITOLOGÍA Y LÍQUIDOS': [
    'Coprológico',
    'Investigación Sangre Oculta en Heces',
    'Citoquímico de Líquido Biológico',
  ],
  'VI- QUÍMICA SANGUÍNEA': [
    'Química',
    'Creatinina',
    'Nitrógeno Ureico (BUN)',
    'Tasa de Filtración Glomerular (TFG)',
    'Glicemia en Ayunas',
    'Hb Glicosilada (HbA1c)',
    'Electrolitos Séricos (Na, K, Cl)',
    'Calcio',
    'Fósforo',
    'Magnesio',
    'PTH Intacta (Paratohormona)',
    'Gasometría Arterial / Venosa',
    'Ácido Úrico',
    'Colesterol Total / HDL / LDL',
    'Triglicéridos',
    'Transaminasas (AST / ALT)',
    'Bilirrubina Total y Fraccionada',
    'Fosfatasa Alcalina',
    'Proteínas Totales y Albúmina',
    'LDH',
  ],
  'VII- SEROLOGÍA E INMUNOLOGÍA': [
    'HIV I-II',
    'HBsAg (Hepatitis B)',
    'HCV (Hepatitis C)',
    'V.D.R.L.',
    'TSH / T4 Libre',
    'Proteína C Reactiva (PCR)',
    'Factor Reumatoide',
    'Complemento C3 y C4',
    'Detección Anticuerpos Antinucleares (ANA)',
    'Anti D.N.A.',
    'ANCA (c-ANCA / p-ANCA)',
    'Anti-PLA2R',
    'Electroforesis de Proteínas / Cadenas Ligeras',
  ],
}

const CATALOGO_LAB_PSIQUIATRIA: Record<string, string[]> = {
  'I- PSICOFÁRMACOS Y NIVELES SÉRICOS': [
    'Litemia (Niveles de Litio)',
    'Ácido Valproico sérico',
    'Carbamazepina sérica',
    'Clozapina / Niveles séricos',
    'Lamotrigina / Anticonvulsivante',
    'Screening de Tóxicos en Orina',
  ],
  'II- PERFIL TIROIDEO Y ENDOCRINO': [
    'TSH',
    'T3 Total / Libre',
    'T4 Libre',
    'Prolactina Sérica',
    'Cortisol Basal',
    'Test de Embarazo (β-hCG)',
  ],
  'III- PERFIL METABÓLICO Y HEPÁTICO': [
    'Glicemia en Ayunas',
    'Hb Glicosilada (HbA1c)',
    'Perfil Lipídico Completo (Colesterol / LDL / HDL / TG)',
    'Transaminasas (AST / ALT)',
    'Bilirrubina Total y Fraccionada',
    'Gamma-GT (GGT)',
    'Electrolitos Séricos (Na, K, Cl)',
    'Creatinina / BUN Basal',
    'CK Total (Creatina Quinasa)',
  ],
  'IV- HEMATOLOGÍA Y COAGULACIÓN': [
    'Hemograma Completo (Hb/Hct/Leu/Plq)',
    'Recuento de Plaquetas',
    'TP / TPT / INR',
    'Velocidad de Sedimentación (VSG)',
  ],
  'V- VITAMINAS, SEROLOGÍA Y ESTUDIOS BÁSICOS': [
    'Vitamina B12',
    'Ácido Fólico',
    'Vitamina D (25-OH)',
    'Perfil Férrico / Ferritina',
    'HIV I-II',
    'V.D.R.L. / Sífilis',
    'Examen de Orina Completo',
    'EKG / Intervalo QTc',
  ],
}

const CATALOGO_LAB_NEUROLOGIA: Record<string, string[]> = {
  'I- HEMATOLOGÍA, COAGULACIÓN Y VASCULAR': [
    'Hemograma Completo',
    'Hematocrito y Hemoglobina',
    'Recuento de Plaquetas',
    'Tiempo de Protrombina (TP)',
    'Tiempo Parcial de Tromboplastina (TPT)',
    'TP / TPT / INR',
    'Dímero D',
    'Tipificación y RH',
    'Test de Coombs Directo-Indirecto',
    'Conteo de Reticulocitos',
    'Eritrosedimentación (VSG)',
    'Hierro Sérico / Ferritina / Transferrina',
    'Homocisteína Sérica',
    'Perfil de Trombofilia (Proteína C, S, Antifosfolípidos)',
  ],
  'II- QUÍMICA SANGUÍNEA, VITAMINAS Y TIROIDEO': [
    'Química',
    'Creatinina',
    'Nitrógeno Ureico (BUN)',
    'Tasa de Filtración Glomerular (TFG)',
    'Glicemia en Ayunas',
    'Hb Glicosilada (HbA1c)',
    'Electrolitos Séricos (Na, K, Cl)',
    'Calcio',
    'Fósforo',
    'Magnesio',
    'PTH Intacta (Paratohormona)',
    'Gasometría Arterial / Venosa',
    'Ácido Úrico',
    'Colesterol Total / HDL / LDL',
    'Triglicéridos',
    'Transaminasas (AST / ALT)',
    'Bilirrubina Total y Fraccionada',
    'Gamma-GT (GGT)',
    'Fosfatasa Alcalina',
    'Proteínas Totales y Albúmina',
    'LDH',
    'CK Total (Creatina Quinasa)',
    'Vitamina B12',
    'Ácido Fólico',
    'Vitamina D (25-OH)',
    'TSH / T4 Libre',
    'T3 Total / Libre',
    'Prolactina Sérica',
    'Cortisol Basal',
    'Amonio Sérico',
    'Ceruloplasmina / Cobre Sérico',
  ],
  'III- UROANÁLISIS': [
    'Examen de Orina Completo',
    'Proteína en Orina de 24 Horas',
    'Relación Albúmina/Creatinina en Orina (RAC)',
    'Depuración Endógena de Creatinina (DCE)',
    'Sedimento Urinario',
    'Gravindex (HCG Orina)',
  ],
  'IV- CULTIVOS Y BACTERIOLOGÍA': [
    'Urocultivo',
    'Hemocultivo',
    'Coprocultivo',
    'Cultivo de Secreción',
    'Cultivo de Punta de Catéter',
    'Baciloscopia (BAAR)',
    'BK - Orina 24 Horas',
  ],
  'V- PARASITOLOGÍA Y LÍQUIDOS': [
    'Coprológico',
    'Investigación Sangre Oculta en Heces',
    'Citoquímico de Líquido Biológico',
  ],
  'VI- INMUNOLOGÍA, AUTOINMUNIDAD Y SEROLOGÍA': [
    'HIV I-II',
    'HBsAg (Hepatitis B)',
    'HCV (Hepatitis C)',
    'V.D.R.L.',
    'Proteína C Reactiva (PCR)',
    'Factor Reumatoide',
    'Complemento C3 y C4',
    'Detección Anticuerpos Antinucleares (ANA)',
    'Anti D.N.A.',
    'ANCA (c-ANCA / p-ANCA)',
    'Anti-PLA2R',
    'Electroforesis de Proteínas / Cadenas Ligeras',
    'Anticuerpos Anti-NMDA / Encefalitis Autoinmune',
    'ENA',
    'Anti-AQP4 / Anti-MOG',
    'Anti-Receptor de Acetilcolina (AChR) / MuSK',
  ],
  'VII- NEUROFÁRMACOS Y NIVELES SÉRICOS': [
    'Ácido Valproico sérico',
    'Carbamazepina sérica',
    'Fenitoína sérica',
    'Levetiracetam (niveles séricos)',
    'Lamotrigina (niveles séricos)',
    'Topiramato / Fenobarbital',
    'Litemia (Niveles de Litio)',
    'Screening de Tóxicos en Orina',
  ],
  'VIII- LÍQUIDO CEFALORRAQUÍDEO (LCR)': [
    'Citoquímico de LCR (células, proteínas, glucosa)',
    'Tinción de Gram y Cultivo de LCR',
    'Bandas Oligoclonales / Índice de IgG',
    'Panel Viral / PCR en LCR (HSV, VZV, Enterovirus)',
    'VDRL / FTA-ABS en LCR',
    'Citología de LCR',
  ],
}

const CATALOGO_LAB_COSMIATRIA: Record<string, string[]> = {
  'I- PERFIL HORMONAL Y ENDOCRINO': [
    'TSH / T4 Libre',
    'TSH / T3 / T4 Libre',
    'T3 Total / Libre',
    'Testosterona Total y Libre',
    'DHEA-S / Androstenediona',
    'Prolactina Sérica',
    'FSH / LH / Estradiol',
    'Insulina Basal / Índice HOMA',
    'Cortisol Basal',
    'PTH Intacta (Paratohormona)',
    'Test de Embarazo (β-hCG)',
    'Gravindex (HCG Orina)',
  ],
  'II- VITAMINAS, MICRONUTRIENTES Y CAPILAR': [
    'Vitamina D (25-OH)',
    'Vitamina B12',
    'Ácido Fólico',
    'Vitamina B12 / Ácido Fólico',
    'Ferritina Sérica / Hierro / Transferrina',
    'Zinc Sérico',
    'Biotina / Panel Nutricional',
  ],
  'III- METABÓLICO, QUÍMICA SANGUÍNEA Y HEPÁTICO': [
    'Química',
    'Creatinina',
    'Nitrógeno Ureico (BUN)',
    'Tasa de Filtración Glomerular (TFG)',
    'Glicemia en Ayunas',
    'Hb Glicosilada (HbA1c)',
    'Glicemia en Ayunas / HbA1c',
    'Electrolitos Séricos (Na, K, Cl)',
    'Calcio',
    'Fósforo',
    'Magnesio',
    'Gasometría Arterial / Venosa',
    'Ácido Úrico',
    'Colesterol Total / HDL / LDL',
    'Triglicéridos',
    'Perfil Lipídico (Colesterol / Triglicéridos / HDL / LDL)',
    'Transaminasas (AST / ALT)',
    'Bilirrubina Total y Fraccionada',
    'Gamma-GT (GGT)',
    'Fosfatasa Alcalina',
    'Gamma-GT / Fosfatasa Alcalina',
    'Proteínas Totales y Albúmina',
    'LDH',
    'CK Total (Creatina Quinasa)',
  ],
  'IV- HEMATOLOGÍA Y COAGULACIÓN': [
    'Hemograma Completo',
    'Hematocrito y Hemoglobina',
    'Recuento de Plaquetas',
    'Tiempo de Protrombina (TP)',
    'Tiempo Parcial de Tromboplastina (TPT)',
    'TP / TPT / INR',
    'Tipificación y RH',
    'Test de Coombs Directo-Indirecto',
    'Conteo de Reticulocitos',
    'Eritrosedimentación (VSG)',
    'Proteína C Reactiva (PCR)',
    'VSG / PCR',
    'Hierro Sérico / Ferritina / Transferrina',
  ],
  'V- UROANÁLISIS': [
    'Examen de Orina Completo',
    'Proteína en Orina de 24 Horas',
    'Relación Albúmina/Creatinina en Orina (RAC)',
    'Depuración Endógena de Creatinina (DCE)',
    'Sedimento Urinario',
    'Gravindex (HCG Orina)',
  ],
  'VI- CULTIVOS Y BACTERIOLOGÍA': [
    'Cultivo de Lesión / Pústula y Antibiograma',
    'Cultivo de Secreción',
    'Urocultivo',
    'Hemocultivo',
    'Coprocultivo',
    'Cultivo de Punta de Catéter',
    'Baciloscopia (BAAR)',
    'BK - Orina 24 Horas',
    'KOH / Micológico Directo',
    'Histopatología / Biopsia de Piel',
  ],
  'VII- PARASITOLOGÍA Y LÍQUIDOS': [
    'Coprológico',
    'Investigación Sangre Oculta en Heces',
    'Citoquímico de Líquido Biológico',
  ],
  'VIII- INMUNOLOGÍA, ALERGIAS Y SEROLOGÍA': [
    'IgE Total',
    'Panel de Alergenos / Prueba de Parche',
    'HIV I-II',
    'HBsAg (Hepatitis B)',
    'HCV (Hepatitis C)',
    'V.D.R.L.',
    'Proteína C Reactiva (PCR)',
    'Factor Reumatoide',
    'Complemento C3 y C4',
    'Detección Anticuerpos Antinucleares (ANA)',
    'Anti D.N.A.',
    'ANCA (c-ANCA / p-ANCA)',
    'Electroforesis de Proteínas / Cadenas Ligeras',
  ],
}

const CATALOGO_OTROS_NEFRO = [
  '25-OH Vitamina D',
  'Cistatina C',
  'Crioglobulinas',
  'Dímero D',
  'Procalcitonina',
  'BNP / NT-proBNP',
  'Troponina I / T',
  'Tacrolimus / Ciclosporina (Niveles)',
  'Ácido Micofenólico',
  'Beta-2 Microglobulina',
  'Inmunofijación en Suero / Orina',
]

const CATALOGO_OTROS_NEUROLOGIA = [
  'Anticuerpos Anti-GAD65',
  'Anticuerpos Antigangliósidos (GM1 / GQ1b)',
  'Panel Paraneoplásico Neurológico',
  'Proteína 14-3-3 / Tau en LCR',
  'Lactato y Piruvato Sérico',
  'Ácido Metilmalónico',
  'Cobre en Orina de 24h',
  'Panel Genético / Cariotipo',
  'Cistatina C',
  'Crioglobulinas',
  'Procalcitonina',
  'BNP / NT-proBNP',
  'Troponina I / T',
  'Beta-2 Microglobulina',
  'Inmunofijación en Suero / Orina',
  'EKG / Intervalo QTc',
  'Tacrolimus / Ciclosporina (Niveles)',
  'Ácido Micofenólico',
]

const CATALOGO_OTROS_COSMIATRIA = [
  'SHBG (Globulina Fijadora de Hormonas Sexuales)',
  '17-OH Progesterona',
  'Anti-TPO / Antitiroglobulina',
  'Proteína C Reactiva Ultrasensible',
  'Selenio Sérico',
  'Panel de Intolerancias Alimentarias',
  'Serología Herpes Simple (HSV-1/2)',
  'Cistatina C',
  'Dímero D',
  'Procalcitonina',
  'BNP / NT-proBNP',
  'Troponina I / T',
  'Beta-2 Microglobulina',
  'Inmunofijación en Suero / Orina',
]

const CATALOGO_OTROS_PSIQUIATRIA = [
  'Niveles de Oxcarbazepina',
  'Niveles de Fenitoína',
  'Amonio Sérico',
  'Ceruloplasmina / Cobre Sérico',
  'Anticuerpos Anti-TPO / Antitiroglobulina',
  'Panel Autoinmune (ANA / Anti-NMDA)',
  'Ferritina Sérica',
  'Perfil Androgénico / Hormonal',
  'Alcoholemia',
]

const GRUPOS_NEFROLOGIA = [
  { id: 'HEMATOLOGÍA', icono: '🩸', titulo: 'Hematología' },
  { id: 'QUÍMICA SANGUÍNEA', icono: '🧪', titulo: 'Química Sanguínea' },
  { id: 'UROANÁLISIS', icono: '🟡', titulo: 'Uroanálisis' },
  { id: 'CULTIVOS Y BACTERIOLOGÍA', icono: '🧫', titulo: 'Cultivos y Bacteriología' },
  { id: 'PARASITOLOGÍA Y LÍQUIDOS', icono: '🔬', titulo: 'Parasitología y Líquidos' },
  { id: 'SEROLOGÍA E INMUNOLOGÍA', icono: '🛡️', titulo: 'Serología e Inmunología' },
  { id: 'OTRAS ANALÍTICAS', icono: '📋', titulo: 'Otras Analíticas' },
]

const GRUPOS_NEUROLOGIA = [
  { id: 'HEMATOLOGÍA, COAGULACIÓN Y VASCULAR', icono: '🩸', titulo: 'Hematología, Coagulación y Vascular' },
  { id: 'QUÍMICA SANGUÍNEA, VITAMINAS Y TIROIDEO', icono: '🧪', titulo: 'Química Sanguínea, Vitaminas y Tiroideo' },
  { id: 'UROANÁLISIS', icono: '🟡', titulo: 'Uroanálisis' },
  { id: 'CULTIVOS Y BACTERIOLOGÍA', icono: '🧫', titulo: 'Cultivos y Bacteriología' },
  { id: 'PARASITOLOGÍA Y LÍQUIDOS', icono: '🔬', titulo: 'Parasitología y Líquidos' },
  { id: 'INMUNOLOGÍA, AUTOINMUNIDAD Y SEROLOGÍA', icono: '🛡️', titulo: 'Inmunología, Autoinmunidad y Serología' },
  { id: 'NEUROFÁRMACOS Y NIVELES SÉRICOS', icono: '💊', titulo: 'Neurofármacos y Niveles Séricos' },
  { id: 'LÍQUIDO CEFALORRAQUÍDEO (LCR)', icono: '🧠', titulo: 'Líquido Cefalorraquídeo (LCR)' },
  { id: 'OTRAS ANALÍTICAS', icono: '📋', titulo: 'Otras Analíticas' },
]

const GRUPOS_COSMIATRIA = [
  { id: 'PERFIL HORMONAL Y ENDOCRINO', icono: '⚖️', titulo: 'Perfil Hormonal y Endocrino' },
  { id: 'VITAMINAS, MICRONUTRIENTES Y CAPILAR', icono: '✨', titulo: 'Vitaminas, Micronutrientes y Capilar' },
  { id: 'METABÓLICO, QUÍMICA SANGUÍNEA Y HEPÁTICO', icono: '🧪', titulo: 'Metabólico, Química Sanguínea y Hepático' },
  { id: 'HEMATOLOGÍA Y COAGULACIÓN', icono: '🩸', titulo: 'Hematología y Coagulación' },
  { id: 'UROANÁLISIS', icono: '🟡', titulo: 'Uroanálisis' },
  { id: 'CULTIVOS Y BACTERIOLOGÍA', icono: '🧫', titulo: 'Cultivos y Bacteriología' },
  { id: 'PARASITOLOGÍA Y LÍQUIDOS', icono: '🔬', titulo: 'Parasitología y Líquidos' },
  { id: 'INMUNOLOGÍA, ALERGIAS Y SEROLOGÍA', icono: '🛡️', titulo: 'Inmunología, Alergias y Serología' },
  { id: 'OTRAS ANALÍTICAS', icono: '📋', titulo: 'Otras Analíticas' },
]

const GRUPOS_PSIQUIATRIA = [
  { id: 'PSICOFÁRMACOS Y NIVELES SÉRICOS', icono: '💊', titulo: 'Psicofármacos y Niveles Séricos' },
  { id: 'PERFIL TIROIDEO Y ENDOCRINO', icono: '🦋', titulo: 'Perfil Tiroideo y Endocrino' },
  { id: 'PERFIL METABÓLICO Y HEPÁTICO', icono: '🧪', titulo: 'Perfil Metabólico y Hepático' },
  { id: 'HEMATOLOGÍA Y COAGULACIÓN', icono: '🩸', titulo: 'Hematología y Coagulación' },
  { id: 'VITAMINAS, SEROLOGÍA Y ESTUDIOS BÁSICOS', icono: '🛡️', titulo: 'Vitaminas, Serología y Básicos' },
  { id: 'OTRAS ANALÍTICAS', icono: '📋', titulo: 'Otras Analíticas' },
]

function normalizar(texto?: string | null): string {
  return (texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function normalizarCat(cat: string, esp: EspecialidadClinica): string {
  const c = normalizar(cat)
  if (esp === 'NEUROLOGIA') {
    if (c.includes('neurofarm') || c.includes('nivel') || c.includes('valpro') || c.includes('toxic')) {
      return 'NEUROFÁRMACOS Y NIVELES SÉRICOS'
    }
    if (c.includes('lcr') || c.includes('cefalorraq')) {
      return 'LÍQUIDO CEFALORRAQUÍDEO (LCR)'
    }
    if (c.includes('hemato') || c.includes('coag') || c.includes('vascular')) {
      return 'HEMATOLOGÍA, COAGULACIÓN Y VASCULAR'
    }
    if (c.includes('uro')) {
      return 'UROANÁLISIS'
    }
    if (c.includes('cultiv') || c.includes('bacter')) {
      return 'CULTIVOS Y BACTERIOLOGÍA'
    }
    if (c.includes('parasit') || c.includes('liquid')) {
      return 'PARASITOLOGÍA Y LÍQUIDOS'
    }
    if (c.includes('vitam') || c.includes('metab') || c.includes('tiroid') || c.includes('quim')) {
      return 'QUÍMICA SANGUÍNEA, VITAMINAS Y TIROIDEO'
    }
    if (c.includes('inmuno') || c.includes('auto') || c.includes('serol')) {
      return 'INMUNOLOGÍA, AUTOINMUNIDAD Y SEROLOGÍA'
    }
    return 'OTRAS ANALÍTICAS'
  }
  if (esp === 'COSMIATRIA') {
    if (c.includes('hormon') || c.includes('endocr') || c.includes('tiroid')) {
      return 'PERFIL HORMONAL Y ENDOCRINO'
    }
    if (c.includes('vitam') || c.includes('micro') || c.includes('capil') || c.includes('ferrit')) {
      return 'VITAMINAS, MICRONUTRIENTES Y CAPILAR'
    }
    if (c.includes('uro')) {
      return 'UROANÁLISIS'
    }
    if (c.includes('cultiv') || c.includes('bacter') || c.includes('koh') || c.includes('biops')) {
      return 'CULTIVOS Y BACTERIOLOGÍA'
    }
    if (c.includes('parasit') || c.includes('liquid')) {
      return 'PARASITOLOGÍA Y LÍQUIDOS'
    }
    if (c.includes('metab') || c.includes('hepat') || c.includes('quim') || c.includes('lipid')) {
      return 'METABÓLICO, QUÍMICA SANGUÍNEA Y HEPÁTICO'
    }
    if (c.includes('hemato') || c.includes('coag')) return 'HEMATOLOGÍA Y COAGULACIÓN'
    if (c.includes('alerg') || c.includes('inmuno') || c.includes('serol') || c.includes('cutan') || c.includes('piel')) {
      return 'INMUNOLOGÍA, ALERGIAS Y SEROLOGÍA'
    }
    return 'OTRAS ANALÍTICAS'
  }
  if (esp === 'PSIQUIATRIA') {
    if (c.includes('psicofarm') || c.includes('litio') || c.includes('nivel') || c.includes('toxic')) {
      return 'PSICOFÁRMACOS Y NIVELES SÉRICOS'
    }
    if (c.includes('tiroid') || c.includes('endocr')) return 'PERFIL TIROIDEO Y ENDOCRINO'
    if (c.includes('metab') || c.includes('hepat') || c.includes('quim')) {
      return 'PERFIL METABÓLICO Y HEPÁTICO'
    }
    if (c.includes('hemato') || c.includes('coag')) return 'HEMATOLOGÍA Y COAGULACIÓN'
    if (c.includes('vitam') || c.includes('serol') || c.includes('basic')) {
      return 'VITAMINAS, SEROLOGÍA Y ESTUDIOS BÁSICOS'
    }
    return 'OTRAS ANALÍTICAS'
  }
  if (c.includes('hemato')) return 'HEMATOLOGÍA'
  if (c.includes('quim')) return 'QUÍMICA SANGUÍNEA'
  if (c.includes('uro')) return 'UROANÁLISIS'
  if (c.includes('cultiv') || c.includes('bacter')) return 'CULTIVOS Y BACTERIOLOGÍA'
  if (c.includes('parasit') || c.includes('liquid')) return 'PARASITOLOGÍA Y LÍQUIDOS'
  if (c.includes('serol') || c.includes('inmuno')) return 'SEROLOGÍA E INMUNOLOGÍA'
  return 'OTRAS ANALÍTICAS'
}

function SearchableAnaliticaDropdown({
  value,
  catalogo,
  placeholder = 'Seleccione un análisis...',
  incluirOtroCultivo = false,
  onSelect,
}: {
  value: string
  catalogo: Record<string, string[]>
  placeholder?: string
  incluirOtroCultivo?: boolean
  onSelect: (testName: string, category: string) => void
}) {
  const [abierto, setAbierto] = useState(false)
  const [q, setQ] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setAbierto(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const labelActual =
    value === 'OTRO'
      ? 'Otra analítica no listada...'
      : value === 'OTRO_CULTIVO'
        ? 'Otro cultivo no listado...'
        : value || placeholder

  const gruposFiltrados = useMemo(() => {
    const tokens = normalizar(q).split(/\s+/).filter(Boolean)
    const salida: Array<{ grupo: string; categoriaLimpia: string; items: string[] }> = []
    for (const [grupo, items] of Object.entries(catalogo)) {
      const cat = grupo.replace(/^[IVXLC]+-\s*/, '')
      const matches = items.filter((item) => {
        if (tokens.length === 0) return true
        const hay = normalizar(`${item} ${cat}`)
        return tokens.every((t) => hay.includes(t))
      })
      if (matches.length > 0) {
        salida.push({ grupo, categoriaLimpia: cat, items: matches })
      }
    }
    return salida
  }, [catalogo, q])

  const totalCoincidencias = useMemo(
    () => gruposFiltrados.reduce((acc, g) => acc + g.items.length, 0),
    [gruposFiltrados]
  )

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white flex items-center justify-between gap-2 text-left cursor-pointer focus:ring-2 focus:ring-teal-500 outline-none"
      >
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <Search className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
          <span className={`truncate ${value ? 'font-semibold' : 'text-slate-400'}`}>
            {labelActual}
          </span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${
            abierto ? 'rotate-180' : ''
          }`}
        />
      </button>

      {abierto && (
        <div className="absolute left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl shadow-xl z-30 overflow-hidden">
          <div className="p-2 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar laboratorio letra por letra..."
                className="w-full pl-8 pr-16 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-500"
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                {q.trim().length > 0 && (
                  <span className="text-[10px] font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 px-1.5 py-0.5 rounded tabular-nums">
                    {totalCoincidencias}
                  </span>
                )}
                {q && (
                  <button
                    type="button"
                    onClick={() => setQ('')}
                    aria-label="Limpiar búsqueda"
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {gruposFiltrados.map(({ grupo, categoriaLimpia, items }) => (
              <div key={grupo} className="py-1">
                <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/40">
                  {grupo}
                </p>
                {items.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      onSelect(item, categoriaLimpia)
                      setAbierto(false)
                      setQ('')
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs hover:bg-teal-50 dark:hover:bg-teal-950/40 cursor-pointer transition-colors ${
                      value === item
                        ? 'bg-teal-50 dark:bg-teal-950/40 font-bold text-teal-800 dark:text-teal-300'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            ))}

            {gruposFiltrados.length === 0 && (
              <p className="px-3 py-3 text-xs text-slate-400 italic text-center">
                No hay coincidencias para &ldquo;{q}&rdquo;. Usa &ldquo;Otra analítica&rdquo; debajo.
              </p>
            )}

            <div className="p-1.5 bg-slate-50/70 dark:bg-slate-800/40 space-y-1">
              {incluirOtroCultivo && (
                <button
                  type="button"
                  onClick={() => {
                    onSelect('OTRO_CULTIVO', 'CULTIVOS Y BACTERIOLOGÍA')
                    setAbierto(false)
                    setQ('')
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md text-xs font-semibold text-teal-800 dark:text-teal-300 hover:bg-teal-100/70 dark:hover:bg-teal-900/40 cursor-pointer"
                >
                  + Otro cultivo no listado...
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onSelect('OTRO', 'OTRAS ANALÍTICAS')
                  setAbierto(false)
                  setQ('')
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-md text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
              >
                + Otra analítica / Otros (desplegable y texto libre)...
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function SearchableOtrosDropdown({
  value,
  opciones,
  onChange,
}: {
  value: string
  opciones: string[]
  onChange: (val: string) => void
}) {
  const [abierto, setAbierto] = useState(false)
  const [q, setQ] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setAbierto(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const opcionesFiltradas = useMemo(() => {
    const tokens = normalizar(q).split(/\s+/).filter(Boolean)
    if (tokens.length === 0) return opciones
    return opciones.filter((op) => tokens.every((t) => normalizar(op).includes(t)))
  }, [opciones, q])

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 flex items-center justify-between gap-2 cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5 truncate text-slate-600 dark:text-slate-300">
          <Search className="w-3 h-3 shrink-0" />
          <span className="truncate">
            {value ? `Sugerencia / Otros: ${value}` : 'Lista desplegable de otros estudios / analíticas...'}
          </span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${
            abierto ? 'rotate-180' : ''
          }`}
        />
      </button>

      {abierto && (
        <div className="absolute left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl shadow-xl z-30 overflow-hidden">
          <div className="p-2 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar en otros análisis..."
                className="w-full pl-8 pr-7 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-teal-500"
              />
              {q && (
                <button
                  type="button"
                  onClick={() => setQ('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {opcionesFiltradas.map((op) => (
              <button
                key={op}
                type="button"
                onClick={() => {
                  onChange(op)
                  setAbierto(false)
                  setQ('')
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 hover:bg-teal-50 dark:hover:bg-teal-950/40 cursor-pointer"
              >
                {op}
              </button>
            ))}
            {q.trim() && (
              <button
                type="button"
                onClick={() => {
                  onChange(q.trim())
                  setAbierto(false)
                  setQ('')
                }}
                className="w-full text-left px-3 py-2 text-xs font-bold text-teal-700 dark:text-teal-300 bg-teal-50/70 dark:bg-teal-950/30 hover:bg-teal-100 cursor-pointer"
              >
                Usar &ldquo;{q.trim()}&rdquo;
              </button>
            )}
          </div>
        </div>
      )}

      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="O escribe manualmente el nombre de la analítica..."
        className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
      />
    </div>
  )
}

export function ConsultaLaboratoriosPanel({
  labs,
  esPsiquiatria = false,
  especialidad,
  puedeEditar,
  editandoResumen,
  pacienteAge = null,
  pacienteSex = null,
  onChangeField,
  onChangeReports,
  onBlurField,
}: {
  labs: ConsultaLabsData
  esPsiquiatria?: boolean
  especialidad?: EspecialidadClinica
  puedeEditar: boolean
  editandoResumen: boolean
  pacienteAge?: number | null
  pacienteSex?: string | null
  onChangeField: <K extends Exclude<keyof ConsultaLabsData, 'reports'>>(
    campo: K,
    valor: string
  ) => void
  onChangeReports: (reports: ConsultaLabReportItem[]) => void
  onBlurField: () => void
}) {
  const esp: EspecialidadClinica =
    especialidad ?? (esPsiquiatria ? 'PSIQUIATRIA' : 'NEFROLOGIA')
  const esNefrologia = esp === 'NEFROLOGIA'

  const catalogo =
    esp === 'NEUROLOGIA'
      ? CATALOGO_LAB_NEUROLOGIA
      : esp === 'COSMIATRIA'
        ? CATALOGO_LAB_COSMIATRIA
        : esp === 'PSIQUIATRIA'
          ? CATALOGO_LAB_PSIQUIATRIA
          : CATALOGO_LAB_NEFROLOGIA
  const grupos =
    esp === 'NEUROLOGIA'
      ? GRUPOS_NEUROLOGIA
      : esp === 'COSMIATRIA'
        ? GRUPOS_COSMIATRIA
        : esp === 'PSIQUIATRIA'
          ? GRUPOS_PSIQUIATRIA
          : GRUPOS_NEFROLOGIA
  const todasCatalogo = useMemo(() => Object.values(catalogo).flat(), [catalogo])
  const opcionesOtros =
    esp === 'NEUROLOGIA'
      ? CATALOGO_OTROS_NEUROLOGIA
      : esp === 'COSMIATRIA'
        ? CATALOGO_OTROS_COSMIATRIA
        : esp === 'PSIQUIATRIA'
          ? CATALOGO_OTROS_PSIQUIATRIA
          : CATALOGO_OTROS_NEFRO

  const [busqueda, setBusqueda] = useState('')
  const [soloImportantes, setSoloImportantes] = useState(false)
  const [mostrarFechaNefro, setMostrarFechaNefro] = useState(Boolean(labs.date))
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>((): Record<string, boolean> => {
    if (esp === 'NEUROLOGIA') {
      return {
        'HEMATOLOGÍA, COAGULACIÓN Y VASCULAR': true,
        'QUÍMICA SANGUÍNEA, VITAMINAS Y TIROIDEO': true,
        'NEUROFÁRMACOS Y NIVELES SÉRICOS': false,
        'LÍQUIDO CEFALORRAQUÍDEO (LCR)': false,
      }
    }
    if (esp === 'COSMIATRIA') {
      return {
        'PERFIL HORMONAL Y ENDOCRINO': true,
        'VITAMINAS, MICRONUTRIENTES Y CAPILAR': true,
        'METABÓLICO Y HEPÁTICO (CONTROL TRATAMIENTO)': true,
      }
    }
    if (esp === 'PSIQUIATRIA') {
      return {
        'PSICOFÁRMACOS Y NIVELES SÉRICOS': true,
        'PERFIL TIROIDEO Y ENDOCRINO': true,
        'PERFIL METABÓLICO Y HEPÁTICO': true,
      }
    }
    return {
      HEMATOLOGÍA: true,
      'QUÍMICA SANGUÍNEA': true,
      UROANÁLISIS: true,
    }
  })

  // Nuevo análisis
  const [formAbierto, setFormAbierto] = useState(false)
  const [analiticaElegida, setAnaliticaElegida] = useState('')
  const [categoriaElegida, setCategoriaElegida] = useState(grupos[0].id)
  const [customTest, setCustomTest] = useState('')
  const [sampleDate, setSampleDate] = useState('')
  const [resultText, setResultText] = useState('')
  const [isImportant, setIsImportant] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  // Edición
  const [editId, setEditId] = useState<string | null>(null)
  const [editAnalitica, setEditAnalitica] = useState('')
  const [editCategoria, setEditCategoria] = useState('')
  const [editCustomTest, setEditCustomTest] = useState('')
  const [editSampleDate, setEditSampleDate] = useState('')
  const [editResultText, setEditResultText] = useState('')
  const [editImportant, setEditImportant] = useState(false)

  const reports = useMemo(() => labs.reports ?? [], [labs.reports])

  const cantidadDestacados = useMemo(
    () =>
      reports.filter(
        (r) => r.isImportant || parseResultadoLab(r.result).esImportante || r.result.includes('==')
      ).length,
    [reports]
  )

  const filtrados = useMemo(() => {
    const q = normalizar(busqueda)
    const terminos = q ? q.split(/\s+/).filter(Boolean) : []
    return reports.filter((r) => {
      if (soloImportantes) {
        const dest =
          r.isImportant || parseResultadoLab(r.result).esImportante || r.result.includes('==')
        if (!dest) return false
      }
      if (terminos.length === 0) return true
      const hay = normalizar(
        `${r.testName} ${r.category} ${limpiarMarcadoresClinicos(r.result)} ${r.sampleDate}`
      )
      return terminos.every((t) => hay.includes(t))
    })
  }, [reports, busqueda, soloImportantes])

  const gruposConDatos = useMemo(() => {
    const mapa: Record<string, ConsultaLabReportItem[]> = {}
    for (const r of filtrados) {
      const cat = normalizarCat(r.category, esp)
      if (!mapa[cat]) mapa[cat] = []
      mapa[cat].push(r)
    }
    for (const k of Object.keys(mapa)) {
      mapa[k].sort((a, b) => (b.sampleDate || '').localeCompare(a.sampleDate || ''))
    }
    return mapa
  }, [filtrados, esp])

  const hayBusqueda = busqueda.trim().length > 0
  const gruposActivos = grupos.filter((g) => (gruposConDatos[g.id]?.length ?? 0) > 0)
  const algunoAbierto = gruposActivos.some((g) => abiertos[g.id])

  const toggleGrupo = (id: string) => {
    setAbiertos((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const toggleTodosGrupos = (abrir: boolean) => {
    const next: Record<string, boolean> = {}
    for (const g of grupos) next[g.id] = abrir
    setAbiertos(next)
  }

  const handleAgregarReporte = () => {
    const esOtro = analiticaElegida === 'OTRO' || analiticaElegida === 'OTRO_CULTIVO'
    const testFinal = esOtro ? customTest.trim() : analiticaElegida.trim()
    if (!testFinal) {
      setFormError('Selecciona o escribe el nombre de la analítica.')
      return
    }
    if (!resultText.trim()) {
      setFormError('Escribe el resultado de la analítica.')
      return
    }
    const nuevo: ConsultaLabReportItem = {
      id: `lab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      category: normalizarCat(categoriaElegida, esp),
      testName: testFinal,
      sampleDate: sampleDate.trim(),
      result: marcarResultadoLab(resultText.trim(), isImportant),
      isImportant,
    }
    const catKey = nuevo.category
    setAbiertos((prev) => ({ ...prev, [catKey]: true }))
    onChangeReports([nuevo, ...reports])
    setFormAbierto(false)
    setAnaliticaElegida('')
    setCustomTest('')
    setSampleDate('')
    setResultText('')
    setIsImportant(false)
    setFormError(null)
  }

  const iniciarEdicion = (rep: ConsultaLabReportItem) => {
    const parsed = parseResultadoLab(rep.result)
    const estaEnCat = todasCatalogo.includes(rep.testName)
    setEditId(rep.id)
    setEditCategoria(normalizarCat(rep.category, esp))
    if (estaEnCat) {
      setEditAnalitica(rep.testName)
      setEditCustomTest('')
    } else {
      setEditAnalitica(
        normalizarCat(rep.category, esp) === 'CULTIVOS Y BACTERIOLOGÍA'
          ? 'OTRO_CULTIVO'
          : 'OTRO'
      )
      setEditCustomTest(rep.testName)
    }
    setEditSampleDate(rep.sampleDate || '')
    setEditResultText(parsed.texto)
    setEditImportant(Boolean(rep.isImportant || parsed.esImportante))
  }

  const guardarEdicion = () => {
    if (!editId) return
    const esOtro = editAnalitica === 'OTRO' || editAnalitica === 'OTRO_CULTIVO'
    const testFinal = esOtro ? editCustomTest.trim() : editAnalitica.trim()
    if (!testFinal || !editResultText.trim()) return

    const siguiente = reports.map((r) =>
      r.id === editId
        ? {
            ...r,
            category: normalizarCat(editCategoria, esp),
            testName: testFinal,
            sampleDate: editSampleDate.trim(),
            result: marcarResultadoLab(editResultText.trim(), editImportant),
            isImportant: editImportant,
          }
        : r
    )
    onChangeReports(siguiente)
    setEditId(null)
  }

  const toggleImportante = (rep: ConsultaLabReportItem) => {
    const parsed = parseResultadoLab(rep.result)
    const siguienteEstado = !(rep.isImportant || parsed.esImportante)
    const siguiente = reports.map((r) =>
      r.id === rep.id
        ? {
            ...r,
            isImportant: siguienteEstado,
            result: marcarResultadoLab(parsed.texto, siguienteEstado),
          }
        : r
    )
    onChangeReports(siguiente)
  }

  const eliminarReporte = (id: string) => {
    onChangeReports(reports.filter((r) => r.id !== id))
  }

  const evaluacionTfg = useMemo(
    () =>
      !esNefrologia
        ? ({ status: 'sin_creatinina' } as const)
        : evaluarTfgConsulta({
            labs,
            age: pacienteAge,
            sex: pacienteSex,
          }),
    [esNefrologia, labs, pacienteAge, pacienteSex]
  )

  const tieneResumenRapido = !esNefrologia
    ? Boolean(labs.date || labs.hgb || labs.hct || labs.glucose)
    : Boolean(
        labs.date ||
          labs.hgb ||
          labs.hct ||
          labs.creatinine ||
          labs.urea ||
          labs.glucose ||
          labs.potassium ||
          labs.ego ||
          evaluacionTfg.status === 'ok'
      )

  return (
    <div className="space-y-4">
      {/* 1. VALORES CLAVE RÁPIDOS (HEMOGLOBINA + HEMATOCRITO Y PERFIL DEL SERVICIO; FECHA INLINE OPCIONAL EN NEFROLOGÍA) */}
      {editandoResumen && puedeEditar ? (
        <div className="space-y-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5">
          {!esPsiquiatria && (
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-700/70">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Valores rápidos
              </span>
              {mostrarFechaNefro || labs.date ? (
                <div className="inline-flex items-center gap-1.5 text-xs">
                  <Calendar className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Fecha:
                  </label>
                  <input
                    type="date"
                    value={labs.date}
                    onChange={(e) => onChangeField('date', e.target.value)}
                    onBlur={onBlurField}
                    className="px-1.5 py-0.5 border-b border-slate-300 dark:border-slate-600 bg-transparent text-xs text-slate-900 dark:text-white tabular-nums outline-none focus:border-teal-600"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onChangeField('date', '')
                      setMostrarFechaNefro(false)
                    }}
                    title="Quitar fecha"
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setMostrarFechaNefro(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  <Calendar className="w-3 h-3" />
                  <span>+ Agregar fecha</span>
                </button>
              )}
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {esPsiquiatria && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Fecha
                </label>
                <input
                  type="date"
                  value={labs.date}
                  onChange={(e) => onChangeField('date', e.target.value)}
                  onBlur={onBlurField}
                  className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Hemoglobina (g/dL)
              </label>
              <input
                value={labs.hgb}
                onChange={(e) => onChangeField('hgb', e.target.value)}
                onBlur={onBlurField}
                placeholder="Ej. 11.4"
                className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Hematocrito (%)
              </label>
              <input
                value={labs.hct}
                onChange={(e) => onChangeField('hct', e.target.value)}
                onBlur={onBlurField}
                placeholder="Ej. 35.2"
                className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
              />
            </div>

            {esNefrologia && (
              <>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Creatinina (mg/dL)
                  </label>
                  <input
                    value={labs.creatinine}
                    onChange={(e) => onChangeField('creatinine', e.target.value)}
                    onBlur={onBlurField}
                    placeholder="Ej. 1.2"
                    className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Urea / BUN
                  </label>
                  <input
                    value={labs.urea}
                    onChange={(e) => onChangeField('urea', e.target.value)}
                    onBlur={onBlurField}
                    placeholder="Ej. 42 mg/dL"
                    className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Glucosa / HbA1c
              </label>
              <input
                value={labs.glucose}
                onChange={(e) => onChangeField('glucose', e.target.value)}
                onBlur={onBlurField}
                placeholder="Ej. 98 mg/dL · 6.4%"
                className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
              />
            </div>

            {esNefrologia && (
              <>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Potasio (K+)
                  </label>
                  <input
                    value={labs.potassium}
                    onChange={(e) => onChangeField('potassium', e.target.value)}
                    onBlur={onBlurField}
                    placeholder="Ej. 4.3 mEq/L"
                    className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Examen de Orina / Proteinuria
                  </label>
                  <input
                    value={labs.ego}
                    onChange={(e) => onChangeField('ego', e.target.value)}
                    onBlur={onBlurField}
                    placeholder="Ej. EGO sin piuria · RAC 45 mg/g"
                    className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
              </>
            )}
          </div>

          {/* CÁLCULO AUTOMÁTICO DE TFG (CKD-EPI 2021) EN TIEMPO REAL — SOLO NEFROLOGÍA */}
          {esNefrologia && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 transition-colors ${
                evaluacionTfg.status === 'ok'
                  ? evaluacionTfg.resultado.panelClass
                  : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700'
              }`}
            >
              {evaluacionTfg.status === 'ok' ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        TFG estimada (CKD-EPI 2021)
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-extrabold ${evaluacionTfg.resultado.badgeClass}`}
                      >
                        Estadio {evaluacionTfg.resultado.estadio} · {evaluacionTfg.resultado.descripcion}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
                      Calculada automáticamente con Creatinina {evaluacionTfg.resultado.creatinineMgDl} mg/dL
                      {evaluacionTfg.resultado.creatinineSource === 'reporte' ? ' (desde reportes)' : ''} ·{' '}
                      {evaluacionTfg.resultado.age} años · {evaluacionTfg.resultado.sex}
                    </p>
                  </div>
                  <div className="flex items-baseline gap-1 shrink-0">
                    <strong className={`text-xl font-black tabular-nums ${evaluacionTfg.resultado.textClass}`}>
                      {evaluacionTfg.resultado.tfgDisplay}
                    </strong>
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      mL/min/1.73m²
                    </span>
                  </div>
                </div>
              ) : evaluacionTfg.status === 'sin_creatinina' ? (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  <strong className="text-slate-700 dark:text-slate-200">
                    TFG automática (CKD-EPI 2021):
                  </strong>{' '}
                  Ingresa la Creatinina (mg/dL) para calcularla automáticamente usando la edad (
                  {pacienteAge ?? 'sin edad'}) y sexo ({pacienteSex || 'sin sexo'}) del paciente.
                </p>
              ) : evaluacionTfg.status === 'creatinina_invalida' ? (
                <p className="text-[11px] text-amber-800 dark:text-amber-300">
                  <strong>TFG (CKD-EPI 2021):</strong> Ingresa un valor numérico válido de creatinina
                  entre 0.1 y 30 mg/dL (valor actual: &ldquo;{evaluacionTfg.raw}&rdquo;).
                </p>
              ) : evaluacionTfg.status === 'menor_edad' ? (
                <p className="text-[11px] text-amber-800 dark:text-amber-300">
                  <strong>TFG (CKD-EPI 2021):</strong> El paciente tiene {evaluacionTfg.age} años; la
                  ecuación CKD-EPI 2021 aplica para adultos (≥ 18 años).
                </p>
              ) : (
                <p className="text-[11px] text-amber-800 dark:text-amber-300">
                  <strong>TFG (CKD-EPI 2021):</strong> Falta registrar{' '}
                  {evaluacionTfg.status === 'falta_edad' ? 'la edad (≥ 18 años)' : 'el sexo'} en{' '}
                  <em>Datos del Paciente</em> para calcular automáticamente con Creatinina{' '}
                  {evaluacionTfg.creatinineMgDl} mg/dL.
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        tieneResumenRapido && (
          <div className="space-y-2">
            {!esPsiquiatria && labs.date && (
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                <Calendar className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Fecha de laboratorios: {formatFechaIsoDisplay(labs.date)}</span>
              </p>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {esPsiquiatria && labs.date && (
                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5">
                  <span className="block text-[10px] text-slate-500">Fecha</span>
                  <strong className="text-slate-900 dark:text-white tabular-nums">
                    {formatFechaIsoDisplay(labs.date)}
                  </strong>
                </div>
              )}
              {labs.hgb && (
                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5">
                  <span className="block text-[10px] text-slate-500">Hemoglobina</span>
                  <strong className="text-slate-900 dark:text-white tabular-nums">{labs.hgb}</strong>
                </div>
              )}
              {labs.hct && (
                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5">
                  <span className="block text-[10px] text-slate-500">Hematocrito</span>
                  <strong className="text-slate-900 dark:text-white tabular-nums">{labs.hct}</strong>
                </div>
              )}
              {esNefrologia && labs.creatinine && (
                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5">
                  <span className="block text-[10px] text-slate-500">Creatinina</span>
                  <strong className="text-slate-900 dark:text-white tabular-nums">
                    {labs.creatinine}
                  </strong>
                </div>
              )}
              {esNefrologia && evaluacionTfg.status === 'ok' && (
                <div
                  className={`col-span-2 sm:col-span-2 rounded-lg border px-2.5 py-1.5 print:bg-white print:border-slate-400 ${evaluacionTfg.resultado.panelClass}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                      TFG (CKD-EPI 2021)
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${evaluacionTfg.resultado.badgeClass}`}
                    >
                      {evaluacionTfg.resultado.estadio}
                    </span>
                  </div>
                  <strong
                    className={`text-sm font-black tabular-nums ${evaluacionTfg.resultado.textClass} print:text-slate-900`}
                  >
                    {evaluacionTfg.resultado.tfgDisplay} mL/min/1.73m²
                  </strong>
                  <span className="block text-[10px] text-slate-600 dark:text-slate-400">
                    {evaluacionTfg.resultado.descripcion}
                  </span>
                </div>
              )}
              {esNefrologia && labs.urea && (
                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5">
                  <span className="block text-[10px] text-slate-500">Urea / BUN</span>
                  <strong className="text-slate-900 dark:text-white tabular-nums">{labs.urea}</strong>
                </div>
              )}
              {labs.glucose && (
                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5">
                  <span className="block text-[10px] text-slate-500">Glucosa / HbA1c</span>
                  <strong className="text-slate-900 dark:text-white tabular-nums">
                    {labs.glucose}
                  </strong>
                </div>
              )}
              {esNefrologia && labs.potassium && (
                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5">
                  <span className="block text-[10px] text-slate-500">Potasio (K+)</span>
                  <strong className="text-slate-900 dark:text-white tabular-nums">
                    {labs.potassium}
                  </strong>
                </div>
              )}
              {esNefrologia && labs.ego && (
                <div className="col-span-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5">
                  <span className="block text-[10px] text-slate-500">Orina / Proteinuria</span>
                  <strong className="text-slate-900 dark:text-white">{labs.ego}</strong>
                </div>
              )}
            </div>
          </div>
        )
      )}

      {/* 2. OTROS LABORATORIOS / RESULTADOS DETALLADOS (CON FORMATO DE NEFROLOGÍA + LUPA + OTROS DESPLEGABLE) */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 md:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-200 dark:border-slate-700 pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base">🧪</span>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">
              {esPsiquiatria
                ? 'Reportes de Laboratorio'
                : 'Otros laboratorios / Resultados detallados'}
            </h4>
            <span className="text-[11px] bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 font-bold px-2 py-0.5 rounded-full border border-teal-200 dark:border-teal-800 tabular-nums">
              {reports.length} analítica{reports.length === 1 ? '' : 's'}
            </span>
            {cantidadDestacados > 0 && (
              <button
                type="button"
                onClick={() => setSoloImportantes((v) => !v)}
                className={`text-[11px] font-bold px-2 py-0.5 rounded border inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  soloImportantes
                    ? 'bg-red-600 text-white border-red-700'
                    : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                }`}
              >
                <AlertTriangle className="w-3 h-3" />
                <span>Alterados ({cantidadDestacados})</span>
              </button>
            )}
            {gruposActivos.length > 1 && !hayBusqueda && !soloImportantes && (
              <button
                type="button"
                onClick={() => toggleTodosGrupos(!algunoAbierto)}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline ml-1 cursor-pointer"
              >
                {algunoAbierto ? 'Retraer todo' : 'Expandir todo'}
              </button>
            )}
          </div>

          {/* LUPA QUE BUSCA MIENTRAS SE ESCRIBE EN LA LISTA */}
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar laboratorio o valor..."
              className="w-full pl-8 pr-20 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:bg-white focus:ring-2 focus:ring-teal-500 outline-none"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {hayBusqueda && (
                <span className="text-[10px] font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 px-1.5 py-0.5 rounded tabular-nums">
                  {filtrados.length}/{reports.length}
                </span>
              )}
              {busqueda && (
                <button
                  type="button"
                  onClick={() => setBusqueda('')}
                  aria-label="Limpiar búsqueda"
                  className="text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Nota previa heredada en labs.detail (si existía de consultas anteriores) */}
        {labs.detail.trim() && (
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 p-2.5 space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Nota previa de laboratorio
            </p>
            {editandoResumen && puedeEditar ? (
              <textarea
                rows={2}
                value={labs.detail}
                onChange={(e) => onChangeField('detail', e.target.value)}
                onBlur={onBlurField}
                className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            ) : (
              <p className="text-xs text-slate-800 dark:text-slate-100 whitespace-pre-wrap">
                {labs.detail}
              </p>
            )}
          </div>
        )}

        {reports.length === 0 ? (
          <p className="text-xs text-slate-400 italic py-2">
            {tieneResumenRapido
              ? esp === 'NEUROLOGIA'
                ? 'Puedes añadir aquí niveles de anticonvulsivantes, estudio de LCR, vitamina B12, perfil tiroideo, coagulación, autoinmunidad u otros análisis usando "+ Agregar nueva analítica".'
                : esp === 'COSMIATRIA'
                  ? 'Puedes añadir aquí perfil hormonal, tiroideo, vitamina D, ferritina, zinc, perfil hepático/lipídico, alergias o cultivos cutáneos usando "+ Agregar nueva analítica".'
                  : esp === 'PSIQUIATRIA'
                    ? 'Puedes añadir aquí niveles de psicofármacos, perfil tiroideo, hepático, metabólico, vitaminas u otros análisis usando "+ Agregar nueva analítica".'
                    : 'Puedes añadir aquí leucocitos, plaquetas, sodio, calcio, fósforo, PTH, perfil lipídico, urocultivo, serologías u otros análisis usando "+ Agregar nueva analítica".'
              : 'Sin otros laboratorios registrados.'}
          </p>
        ) : Object.keys(gruposConDatos).length === 0 ? (
          <p className="text-xs text-slate-400 italic py-2 text-center">
            No se encontraron análisis que coincidan con &ldquo;{busqueda}&rdquo;.
          </p>
        ) : (
          <div className="space-y-2">
            {grupos.map((g) => {
              const items = gruposConDatos[g.id]
              if (!items || items.length === 0) return null
              const estaAbierto = hayBusqueda || soloImportantes || !!abiertos[g.id]

              return (
                <div
                  key={g.id}
                  className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleGrupo(g.id)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-700/40 flex items-center justify-between text-left transition-colors select-none cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm">{g.icono}</span>
                      <strong className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider truncate">
                        {g.titulo}
                      </strong>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 tabular-nums">
                        {items.length}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-slate-400 ml-2 shrink-0">
                      {estaAbierto ? '▲ Colapsar' : '▼ Ver análisis'}
                    </span>
                  </button>

                  {estaAbierto && (
                    <div className="border-t border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-800">
                      {items.map((rep) => {
                        const parsed = parseResultadoLab(rep.result)
                        const imp = Boolean(rep.isImportant || parsed.esImportante)
                        const tieneResalte = parsed.texto.includes('==')

                        if (editId === rep.id && puedeEditar) {
                          const esOtroEdit =
                            editAnalitica === 'OTRO' || editAnalitica === 'OTRO_CULTIVO'
                          return (
                            <div
                              key={rep.id}
                              className="p-3 bg-blue-50/40 dark:bg-slate-900/50 space-y-2.5"
                            >
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                    Analítica / Examen *
                                  </label>
                                  <SearchableAnaliticaDropdown
                                    value={editAnalitica}
                                    catalogo={catalogo}
                                    incluirOtroCultivo={
                                      esNefrologia ||
                                      esp === 'NEUROLOGIA' ||
                                      esp === 'COSMIATRIA' ||
                                      esp === 'CONSULTA_UNICO' ||
                                      esp === 'CONSULTA_MEDICINA_INTERNA'
                                    }
                                    onSelect={(name, cat) => {
                                      setEditAnalitica(name)
                                      setEditCategoria(cat)
                                    }}
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                    Fecha de la Muestra
                                  </label>
                                  <input
                                    type="date"
                                    value={editSampleDate}
                                    onChange={(e) => setEditSampleDate(e.target.value)}
                                    className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                                  />
                                </div>
                              </div>

                              {esOtroEdit && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                      Nombre en Otros *
                                    </label>
                                    <SearchableOtrosDropdown
                                      value={editCustomTest}
                                      opciones={opcionesOtros}
                                      onChange={setEditCustomTest}
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                      Grupo / Categoría
                                    </label>
                                    <select
                                      value={editCategoria}
                                      onChange={(e) => setEditCategoria(e.target.value)}
                                      className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                                    >
                                      {grupos.map((gr) => (
                                        <option key={gr.id} value={gr.id}>
                                          {gr.titulo}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                              )}

                              <div>
                                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                  Resultado / Valores *
                                </label>
                                <TextareaConDeshacer
                                  rows={2}
                                  conFormatoClinico
                                  value={editResultText}
                                  onValueChange={(val) => setEditResultText(val)}
                                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                                />
                                <label className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-red-800 bg-red-50 border border-red-200 px-2.5 py-1 rounded-lg cursor-pointer select-none">
                                  <input
                                    type="checkbox"
                                    checked={editImportant}
                                    onChange={(e) => setEditImportant(e.target.checked)}
                                    className="rounded border-red-400 text-red-600"
                                  />
                                  <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                                  <span>Marcar como resultado alterado / importante</span>
                                </label>
                              </div>

                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditId(null)}
                                  className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold text-slate-600 cursor-pointer"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="button"
                                  onClick={guardarEdicion}
                                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                                >
                                  Guardar Cambios
                                </button>
                              </div>
                            </div>
                          )
                        }

                        return (
                          <div
                            key={rep.id}
                            className={`p-2.5 sm:px-4 sm:py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors text-xs ${
                              imp
                                ? 'bg-red-50/75 dark:bg-red-950/25'
                                : tieneResalte
                                  ? 'bg-amber-50/35 dark:bg-amber-950/20'
                                  : 'hover:bg-slate-50/80 dark:hover:bg-slate-700/30'
                            }`}
                          >
                            <div className="sm:w-1/3 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {imp && (
                                  <AlertTriangle
                                    className="w-3.5 h-3.5 text-red-600 shrink-0"
                                    aria-label="Resultado alterado"
                                  />
                                )}
                                <strong
                                  className={`font-semibold ${
                                    imp
                                      ? 'text-red-950 dark:text-red-200'
                                      : 'text-slate-800 dark:text-slate-100'
                                  }`}
                                >
                                  {rep.testName}
                                </strong>
                              </div>
                              {imp && (
                                <span className="inline-block text-[10px] font-bold text-red-700 dark:text-red-400 uppercase tracking-wide mt-0.5">
                                  Alterado / Importante
                                </span>
                              )}
                              {rep.sampleDate && (
                                <span className="block sm:inline sm:ml-2 text-[11px] text-slate-400 tabular-nums">
                                  {formatFechaIsoDisplay(rep.sampleDate)}
                                </span>
                              )}
                            </div>

                            <div
                              className={`sm:flex-1 font-mono font-bold rounded px-2.5 py-1 text-xs whitespace-pre-line border ${
                                imp
                                  ? 'bg-white dark:bg-slate-900 text-red-950 dark:text-red-200 border-red-300 dark:border-red-800'
                                  : 'bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {renderTextoClinico(parsed.texto)}
                            </div>

                            {puedeEditar && (
                              <div className="flex items-center gap-1 shrink-0 print:hidden">
                                <button
                                  type="button"
                                  onClick={() => toggleImportante(rep)}
                                  title={
                                    imp
                                      ? 'Quitar resalte de resultado alterado'
                                      : 'Resaltar como alterado o importante'
                                  }
                                  className={`px-1.5 py-1 rounded border transition-colors cursor-pointer ${
                                    imp
                                      ? 'border-red-300 bg-red-100 text-red-700 hover:bg-red-200'
                                      : 'border-amber-200 text-amber-700 hover:bg-amber-50'
                                  }`}
                                >
                                  <Highlighter className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => iniciarEdicion(rep)}
                                  title="Editar reporte"
                                  className="px-1.5 py-1 rounded border border-blue-200 text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => eliminarReporte(rep.id)}
                                  title="Eliminar reporte"
                                  className="px-1.5 py-1 rounded border border-red-200 text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {puedeEditar && (
          <div className="pt-2 border-t border-slate-200 dark:border-slate-700 print:hidden">
            {!formAbierto ? (
              <button
                type="button"
                onClick={() => {
                  setFormError(null)
                  setFormAbierto(true)
                }}
                className="text-xs font-bold text-teal-700 dark:text-teal-400 hover:text-teal-900 flex items-center gap-1.5 py-1 cursor-pointer"
              >
                <span className="text-sm font-bold bg-teal-100 dark:bg-teal-900/40 text-teal-800 dark:text-teal-300 w-5 h-5 rounded-full flex items-center justify-center">
                  +
                </span>
                Agregar nueva analítica de laboratorio
              </button>
            ) : (
              <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5 space-y-3 mt-1">
                <div className="flex justify-between items-center pb-1.5 border-b border-slate-200 dark:border-slate-700">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">
                    Registrar Resultado de Laboratorio
                  </span>
                  <button
                    type="button"
                    onClick={() => setFormAbierto(false)}
                    className="text-xs text-slate-400 hover:text-slate-600 font-semibold cursor-pointer"
                  >
                    ✕ Cerrar
                  </button>
                </div>

                {formError && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5 font-medium">
                    {formError}
                  </p>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Seleccionar Analítica / Examen * (con buscador 🔍)
                    </label>
                    <SearchableAnaliticaDropdown
                      value={analiticaElegida}
                      catalogo={catalogo}
                      incluirOtroCultivo={
                        esNefrologia ||
                        esp === 'NEUROLOGIA' ||
                        esp === 'COSMIATRIA' ||
                        esp === 'CONSULTA_UNICO' ||
                        esp === 'CONSULTA_MEDICINA_INTERNA'
                      }
                      onSelect={(name, cat) => {
                        setAnaliticaElegida(name)
                        setCategoriaElegida(cat)
                        setFormError(null)
                      }}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Fecha de la Muestra
                    </label>
                    <input
                      type="date"
                      value={sampleDate}
                      onChange={(e) => setSampleDate(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                    />
                  </div>
                </div>

                {(analiticaElegida === 'OTRO' || analiticaElegida === 'OTRO_CULTIVO') && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {analiticaElegida === 'OTRO_CULTIVO'
                          ? 'Nombre del cultivo (lista desplegable o manual) *'
                          : 'Otros análisis (lista desplegable con buscador 🔍) *'}
                      </label>
                      <SearchableOtrosDropdown
                        value={customTest}
                        opciones={opcionesOtros}
                        onChange={(v) => {
                          setCustomTest(v)
                          setFormError(null)
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Grupo / Categoría
                      </label>
                      <select
                        value={categoriaElegida}
                        onChange={(e) => setCategoriaElegida(e.target.value)}
                        className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      >
                        {grupos.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.titulo}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Resultado / Valores *
                  </label>
                  <TextareaConDeshacer
                    rows={2}
                    conFormatoClinico
                    value={resultText}
                    onValueChange={(val) => {
                      setResultText(val)
                      setFormError(null)
                    }}
                    placeholder={
                      esp === 'NEUROLOGIA'
                        ? 'Ej. Ácido valproico: 78 mcg/mL, Vitamina B12: 410 pg/mL, LCR: normal...'
                        : esp === 'COSMIATRIA'
                          ? 'Ej. TSH: 2.3 uUI/mL, Ferritina: 45 ng/mL, Vitamina D: 32 ng/mL...'
                          : esp === 'PSIQUIATRIA'
                            ? 'Ej. Litemia: 0.85 mEq/L, TSH: 2.1 uUI/mL...'
                            : 'Ej. WBC: 8.5, Hb: ==6.8 g/dL==, Hct: 21%...'
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-500"
                  />
                  <label className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-red-800 bg-red-50 border border-red-200 px-2.5 py-1.5 rounded-lg cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isImportant}
                      onChange={(e) => setIsImportant(e.target.checked)}
                      className="rounded border-red-400 text-red-600 focus:ring-red-500"
                    />
                    <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                    <span>Marcar analítica completa como valor alterado / importante</span>
                  </label>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleAgregarReporte}
                    className="flex-1 bg-teal-700 hover:bg-teal-800 text-white py-2 rounded-lg text-xs font-bold transition-colors shadow-sm cursor-pointer"
                  >
                    Guardar Resultado
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormAbierto(false)}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
