'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'

export function OnboardingBillingGuard({
  active,
  children,
}: {
  active: boolean
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const enPerfil = pathname === '/dashboard/perfil'
  const bloqueado = active && !enPerfil

  useEffect(() => {
    if (bloqueado) {
      router.replace('/dashboard/perfil?force=true')
    }
  }, [bloqueado, router])

  if (bloqueado) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center p-6">
        <div className="max-w-sm w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-6 text-center space-y-2 shadow-sm">
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            Completa tu registro inicial
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Redirigiendo al cambio de contraseña, elección de plan y registro de tarjeta o PayPal...
          </p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
