import { Allergy } from '@/generated/prisma'

export function BannerAlergias({ alergias }: { alergias: Allergy[] }) {
  // 1. Si no hay registros o está pendiente de evaluación
  if (!alergias || alergias.length === 0 || alergias[0].status === 'no_evaluada') {
    return (
      <div className="bg-amber-100 dark:bg-[#3A2A24] border border-amber-300 dark:border-[#6E4F3D] text-amber-800 dark:text-[#F4DFC8] px-4 py-2 rounded-lg flex items-center gap-2 mb-4">
        <span className="text-xl">⚠️</span>
        <div>
          <p className="font-bold text-sm">ALERGIAS NO EVALUADAS</p>
          <p className="text-xs">Requiere confirmación médica o de enfermería.</p>
        </div>
      </div>
    )
  }

  // 2. Si el paciente niega alergias (Banner verde)
  if (alergias[0].status === 'sin_alergias') {
    return (
      <div className="bg-emerald-100 dark:bg-[#19332D] border border-emerald-300 dark:border-[#2C5C52] text-emerald-800 dark:text-[#CBEBE2] px-4 py-2 rounded-lg flex items-center gap-2 mb-4">
        <span className="text-xl">✅</span>
        <div>
          <p className="font-bold text-sm">PACIENTE NIEGA ALERGIAS</p>
          <p className="text-xs">Sin antecedentes de alergias conocidas.</p>
        </div>
      </div>
    )
  }

  // 3. Si tiene alergias registradas (Banner rojo directo sin leve/moderado)
  return (
    <div className="bg-red-100 dark:bg-[#3D1D28] border border-red-300 dark:border-[#78394C] text-red-900 dark:text-[#F8DCE2] px-4 py-2 rounded-lg flex items-start gap-2 mb-4">
      <span className="text-xl">🚨</span>
      <div>
        <p className="font-bold text-sm">ALERGIAS CONOCIDAS</p>
        <div className="flex flex-wrap gap-2 mt-1">
          {alergias.map((alergia) => (
            <span key={alergia.id} className="bg-white dark:bg-[#592534] text-red-800 dark:text-[#F8DCE2] border border-red-200 dark:border-[#8C4558] px-2 py-0.5 rounded text-xs font-bold shadow-sm">
              {alergia.allergen}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}