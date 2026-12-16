'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AlertTriangle, Eye, EyeOff, Loader2, Trash2, X } from 'lucide-react'
import { eliminarResidenciaCompletaAction } from '@/app/dashboard/plataforma/actions'

export function BotonEliminarResidencia({
  residencyId,
  residencyName,
  residencySlug,
  usersCount,
  patientsCount,
  episodesCount,
  consultationsCount,
}: {
  residencyId: string
  residencyName: string
  residencySlug: string
  usersCount: number
  patientsCount: number
  episodesCount: number
  consultationsCount: number
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        setOpen(false)
        setPassword('')
        setErrorMsg(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, isDeleting])

  function abrirModal() {
    setPassword('')
    setShowPassword(false)
    setErrorMsg(null)
    setOpen(true)
  }

  function cerrarModal() {
    if (isDeleting) return
    setOpen(false)
    setPassword('')
    setErrorMsg(null)
  }

  async function manejarEliminacion(e: React.FormEvent) {
    e.preventDefault()
    if (!password.trim()) {
      setErrorMsg('Ingresa tu contraseña de SuperAdmin para confirmar.')
      return
    }
    setIsDeleting(true)
    setErrorMsg(null)

    try {
      const res = await eliminarResidenciaCompletaAction({
        residencyId,
        superAdminPassword: password,
      })
      if (!res.ok) {
        setErrorMsg(res.error || 'No se pudo eliminar la residencia.')
        setIsDeleting(false)
        return
      }
      setOpen(false)
      setPassword('')
      setIsDeleting(false)
      const okMsg = res.message || `Residencia "${residencyName}" eliminada por completo.`
      router.push(`/dashboard/plataforma?ok=${encodeURIComponent(okMsg)}`)
      router.refresh()
    } catch {
      setErrorMsg('Error de conexión al intentar eliminar la residencia.')
      setIsDeleting(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={abrirModal}
        title={`Eliminar residencia ${residencyName}`}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:hover:bg-red-900/50 dark:text-red-300 text-xs font-bold cursor-pointer whitespace-nowrap"
      >
        <Trash2 className="w-3.5 h-3.5" />
        <span>Eliminar</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={cerrarModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`eliminar-res-title-${residencyId}`}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden text-left"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <h3
                    id={`eliminar-res-title-${residencyId}`}
                    className="text-sm font-bold text-slate-900 dark:text-white"
                  >
                    Eliminar residencia completa
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Esta acción no se puede deshacer.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={cerrarModal}
                disabled={isDeleting}
                aria-label="Cerrar"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={manejarEliminacion} className="p-5 space-y-4">
              <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 p-3.5 space-y-1.5 text-xs">
                <p className="font-bold text-red-900 dark:text-red-200">
                  {residencyName}
                </p>
                <p className="text-red-800 dark:text-red-300 font-mono text-[11px]">
                  Slug: {residencySlug}
                </p>
                <p className="text-red-800 dark:text-red-300 tabular-nums pt-1">
                  Se eliminarán permanentemente: <strong>{usersCount}</strong> usuario(s),{' '}
                  <strong>{patientsCount}</strong> paciente(s),{' '}
                  <strong>{episodesCount}</strong> episodio(s),{' '}
                  <strong>{consultationsCount}</strong> consulta(s), sus notas, laboratorios, signos, tareas, pagos y registros asociados.
                </p>
              </div>

              <div>
                <label
                  htmlFor={`superadmin-pass-${residencyId}`}
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Contraseña de SuperAdmin *
                </label>
                <div className="relative">
                  <input
                    id={`superadmin-pass-${residencyId}`}
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoFocus
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Ingresa tu contraseña de SuperAdmin"
                    className="w-full pl-3 pr-10 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div className="px-3 py-2 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-medium">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={cerrarModal}
                  disabled={isDeleting}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isDeleting || !password.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {isDeleting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>Eliminar residencia</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
