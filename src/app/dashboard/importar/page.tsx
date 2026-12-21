import { resolverClaveTemaInterfaz } from '@/lib/especialidad-clinica'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft, ArrowLeftRight } from 'lucide-react'
import { obtenerContextoResidencia } from '@/lib/tenant'
import { verificarAccesoImportador } from '@/lib/importer-permissions'
import { extraerAreasMedicinaInterna } from '@/lib/medicina-interna-constants'
import { isGeminiImporterConfigured } from '@/lib/importer-ai'
import { esResidenciaModeloDemo } from '@/lib/modelo-demo-bootstrap'
import {
  SuperAdminImporter,
  type ImporterResidencyOption,
} from '@/components/SuperAdminImporter'
import { ThemeToggle } from '@/components/ThemeToggle'
import { LegalFooter } from '@/components/LegalFooter'

export default async function ImportarClinicoPage() {
  const ctx = await obtenerContextoResidencia()
  if (!ctx?.user) redirect('/login')
  if (ctx.user.mustChangePassword) redirect('/dashboard/perfil?force=true')
  if (ctx.esSuperAdmin) redirect('/dashboard/plataforma#importador-residencias')
  if (ctx.adminSoloGestion) redirect('/dashboard')

  const perm = await verificarAccesoImportador(ctx)
  if (!perm.allowed || perm.isSuperAdmin || !ctx.residency) {
    redirect('/dashboard')
  }

  const residency = ctx.residency
  const opcionResidencia: ImporterResidencyOption = {
    id: residency.id,
    name: residency.name,
    slug: residency.slug,
    specialty: residency.specialty,
    interfaceMode: residency.interfaceMode,
    isDemoModel: esResidenciaModeloDemo(residency.slug),
    medicinaInternaAreas:
      residency.interfaceMode === 'MEDICINA_INTERNA'
        ? extraerAreasMedicinaInterna(residency.surgicalStatsExtra)
        : [],
  }

  return (
    <div
      data-nexo-interface={resolverClaveTemaInterfaz(ctx.residency)}
      data-nexo-modelo={ctx.esModeloDemo && ctx.residency?.slug ? ctx.residency.slug : undefined}
      className="min-h-screen bg-slate-50 dark:bg-slate-900 transition-colors duration-300 flex flex-col"
    >
      <header className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm sticky top-0 z-10">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver al Panel</span>
          </Link>

          <div className="min-w-0">
            <h1 className="text-base font-black text-slate-900 dark:text-white tracking-tight truncate">
              Importador Clínico · {residency.name}
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Autorizado para {ctx.user.fullName} ({ctx.user.email})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {ctx.esModeloDemo && (
            <Link
              href="/dashboard?modelos=1"
              className="inline-flex items-center gap-1.5 bg-slate-900 dark:bg-sky-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-slate-800 dark:hover:bg-sky-700 transition-colors whitespace-nowrap"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Modelos</span>
            </Link>
          )}
          <ThemeToggle />
        </div>
      </header>

      <main className="p-4 md:p-8 max-w-6xl mx-auto w-full flex-1 space-y-6">
        <SuperAdminImporter
          lockedToResidency
          aiConfigured={isGeminiImporterConfigured()}
          residencias={[opcionResidencia]}
        />

        <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800">
          <LegalFooter compact />
        </div>
      </main>
    </div>
  )
}
