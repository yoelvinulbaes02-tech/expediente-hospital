import { obtenerSesionSegura, signIn } from '@/auth'
import { cookies } from 'next/headers'
import { prisma } from '@/lib/prisma'
import { MODELO_DEMO_COOKIE_NAME } from '@/lib/modelo-demo-bootstrap'
import { redirect, unstable_rethrow } from 'next/navigation'
import { AuthError } from 'next-auth'
import Link from 'next/link'
import { ArrowLeft, Home } from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { InputPassword } from '@/components/InputPassword'
import { LegalFooter } from '@/components/LegalFooter'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; reset?: string; motivo?: string }>
}) {
  const session = await obtenerSesionSegura()
  if (session?.user?.id) {
    let usuarioActivo = false
    try {
      const dbUser = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { isActive: true },
      })
      usuarioActivo = Boolean(dbUser?.isActive)
    } catch (err) {
      console.error('[login] Error verificando usuario activo:', err)
    }

    if (usuarioActivo) {
      redirect('/dashboard')
    } else {
      redirect('/api/auth/limpiar-sesion')
    }
  }

  const { error, reset, motivo } = await searchParams

  async function loginAction(formData: FormData) {
    'use server'
    try {
      const cookieStore = await cookies()
      cookieStore.delete(MODELO_DEMO_COOKIE_NAME)
    } catch {
      // Ignorar si no hay cookies modificables
    }
    try {
      await signIn('credentials', {
        email: formData.get('email'),
        password: formData.get('password'),
        redirectTo: '/dashboard',
      })
    } catch (err) {
      unstable_rethrow(err)
      if (err instanceof AuthError) {
        redirect('/login?error=Credenciales incorrectas')
      }
      throw err
    }
  }

  return (
    <div
      data-nexo-interface="AUTH_LOGIN"
      className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col justify-center items-center p-4 pt-16 transition-colors duration-300 relative"
    >
      <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-[#0D2344] dark:text-slate-100 hover:border-blue-400 shadow-xs transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#00A8B5]" />
          <Home className="w-3.5 h-3.5 text-[#00A8B5]" />
          <span>Inicio</span>
        </Link>
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 space-y-6">
        <div className="text-center space-y-1">
          <Link
            href="/"
            title="Ir a la página principal de NEXO"
            className="nexo-brand-locked inline-flex items-center justify-center gap-2.5 hover:opacity-95 transition-opacity py-1"
          >
            <h1 className="sr-only">NEXO Medical Team Workflow</h1>
            <img
              src="/Logo.png"
              alt="Logo Nexo Medical Team Workflow"
              className="h-14 md:h-16 w-auto object-contain shrink-0 dark:hidden"
            />
            <img
              src="/Logo-dark.png"
              alt="Logo Nexo Medical Team Workflow"
              className="hidden h-14 md:h-16 w-auto object-contain shrink-0 dark:block"
            />
            <img
              src="/nexo-wordmark.png"
              alt="NEXO Medical Team Workflow"
              className="h-14 md:h-16 w-auto object-contain shrink-0 dark:hidden"
            />
            <img
              src="/nexo-wordmark-dark.png"
              alt="NEXO Medical Team Workflow"
              className="hidden h-14 md:h-16 w-auto object-contain shrink-0 dark:block"
            />
          </Link>

          <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
            Sistema de Guardia Hospitalaria y Seguimiento de Pacientes
          </p>
        </div>

        {reset === '1' && !error && (
          <div
            className={`px-4 py-2.5 rounded-lg text-xs font-medium text-center border ${
              motivo === 'limite_sesiones'
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                : 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200'
            }`}
          >
            {motivo === 'limite_sesiones'
              ? 'Tu sesión se cerró porque esta cuenta alcanzó el límite de 2 sesiones simultáneas en otro dispositivo.'
              : 'Tu sesión anterior caducó o fue reiniciada. Inicia sesión nuevamente.'}
          </div>
        )}

        {error && (
          <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300 px-4 py-2.5 rounded-lg text-xs font-semibold text-center">
            ⚠️ {error}
          </div>
        )}

        <form action={loginAction} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Correo Electrónico
            </label>
            <input
              name="email"
              type="email"
              required
              placeholder="tu-correo@hospital.com"
              className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Contraseña
            </label>
            <InputPassword
              name="password"
              required
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl text-sm transition-colors shadow-sm cursor-pointer"
          >
            Iniciar Sesión
          </button>
        </form>

        <p className="text-center text-[11px] text-slate-400 dark:text-slate-500">
          Acceso exclusivo para personal médico y de enfermería autorizado. Utilizamos únicamente cookies
          técnicas esenciales de sesión.
        </p>

        <LegalFooter compact />
      </div>
    </div>
  )
}