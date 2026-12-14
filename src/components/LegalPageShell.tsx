import Link from 'next/link'
import { ArrowLeft, Home, ShieldCheck } from 'lucide-react'
import { LegalFooter } from '@/components/LegalFooter'
import { ThemeToggle } from '@/components/ThemeToggle'

export function LegalPageShell({
  titulo,
  subtitulo,
  fechaVigencia,
  rutaActual,
  children,
}: {
  titulo: string
  subtitulo: string
  fechaVigencia: string
  rutaActual: '/terminos' | '/privacidad' | '/cookies' | '/reembolso'
  children: React.ReactNode
}) {
  const enlaces = [
    { href: '/terminos', label: 'Términos y Condiciones' },
    { href: '/privacidad', label: 'Política de Privacidad' },
    { href: '/cookies', label: 'Política de Cookies' },
    { href: '/reembolso', label: 'Política de Reembolso' },
  ] as const

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 transition-colors">
      <header className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-4 md:px-8 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D2344] dark:text-white hover:text-[#00A8B5] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#00A8B5]" />
            <Home className="w-3.5 h-3.5 text-[#00A8B5]" />
            <span>Inicio</span>
          </Link>

          <Link
            href="/"
            className="nexo-brand-locked inline-flex items-center gap-2 text-xs md:text-sm font-black tracking-tight text-[#002958] dark:text-white hover:opacity-85 whitespace-nowrap"
          >
            <img src="/Logo.png" alt="NEXO" className="h-6 w-auto object-contain dark:hidden" />
            <img src="/Logo-dark.png" alt="NEXO" className="hidden h-6 w-auto object-contain dark:block" />
            <span>
              NE<span className="text-[#757577] dark:text-slate-300">X</span>O · Marco Legal
            </span>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/login"
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              Iniciar Sesión
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 md:px-8 py-8 space-y-6">
        <nav
          aria-label="Documentos legales"
          className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-200 dark:border-slate-700 pb-3 text-xs font-medium"
        >
          {enlaces.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`whitespace-nowrap transition-colors ${
                rutaActual === item.href
                  ? 'text-blue-700 dark:text-blue-300 font-bold underline underline-offset-4'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <article className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 md:p-10 space-y-6 shadow-sm">
          <div className="space-y-2 border-b border-slate-200 dark:border-slate-700 pb-5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300">
              <ShieldCheck className="w-4 h-4" />
              <span>Documento normativo · Versión {fechaVigencia}</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              {titulo}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">{subtitulo}</p>
          </div>

          <div className="space-y-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {children}
          </div>
        </article>

        <LegalFooter />
      </main>
    </div>
  )
}
