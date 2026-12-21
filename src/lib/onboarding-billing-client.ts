export type OnboardingPeriodMonths = 1 | 3 | 6 | 12

export const ONBOARDING_PLAN_OPTIONS: ReadonlyArray<{
  months: OnboardingPeriodMonths
  label: string
  descripcion: string
}> = [
  { months: 1, label: '1 mes', descripcion: 'Renovación mensual automática' },
  { months: 3, label: '3 meses', descripcion: 'Renovación trimestral automática' },
  { months: 6, label: '6 meses', descripcion: 'Renovación semestral automática' },
  { months: 12, label: '1 año', descripcion: 'Renovación anual automática' },
]

export function etiquetaPeriodoOnboarding(months: OnboardingPeriodMonths | number): string {
  if (months === 12) return '1 año'
  if (months === 1) return '1 mes'
  return `${months} meses`
}
