import { obtenerSesionSegura, signIn } from '@/auth'
import { prisma } from '@/lib/prisma'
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
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col justify-center items-center p-4 pt-16 transition-colors duration-300 relative">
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
            className="inline-block hover:opacity-90 transition-opacity"
          >
            <img
              src="/Logo.png"
              alt="Logo Nexo Medical Team Workflow"
              className="h-16 md:h-20 w-auto object-contain mx-auto mb-2"
            />
            <div className="nexo-brand-locked">
              {/* 1. NEXO CON LA X EN TEAL */}
              <h1 className="nexo-brand-locked text-3xl md:text-4xl font-black tracking-tight leading-none text-[#41274A] dark:text-[#F0EAF3]">
                NE<span className="text-[#1C6462] dark:text-[#2D8682]">X</span>O
              </h1>

              {/* 2. MEDICAL TEAM WORKFLOW */}
              <p className="nexo-brand-locked text-xs md:text-sm font-extrabold text-[#41274A] dark:text-[#EAE0EF] tracking-wider uppercase mt-1">
                MEDICAL TEAM WORKFLOW
              </p>

              {/* 3. LÍNEA LARGA CON EL PULSO ECG */}
              <svg className="nexo-brand-locked w-full max-w-60 h-2.5 mx-auto my-1.5" viewBox="0 0 220 12" fill="none">
                <line x1="0" y1="6" x2="88" y2="6" stroke="#1C6462" strokeWidth="1.5" />
                <polyline
                  points="88,6 94,6 97,2 101,10 105,1 109,11 113,6 119,6"
                  stroke="#1C6462"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <line x1="119" y1="6" x2="220" y2="6" stroke="#1C6462" strokeWidth="1.5" />
              </svg>
            </div>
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