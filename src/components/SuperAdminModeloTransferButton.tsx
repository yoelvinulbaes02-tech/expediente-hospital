'use client'

import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Building2, Eye, EyeOff, Layers, Loader2, X } from 'lucide-react'
import {
  agregarResidenciaAModeloAction,
  sacarResidenciaDeModeloAction,
} from '@/app/dashboard/plataforma/actions'

export function SuperAdminModeloTransferButton({
  mode,
  residencyId,
  residencyName,
  residencySlug,
  currentShortLabel,
  currentDescription,
  modeloEmail,
  hasRestorableUsers = false,
  restorableUsersCount = 0,
  isLastModeloInterface = false,
}: {
  mode: 'TO_MODELO' | 'TO_NORMAL'
  residencyId: string
  residencyName: string
  residencySlug: string
  currentShortLabel?: string
  currentDescription?: string
  modeloEmail?: string | null
  hasRestorableUsers?: boolean
  restorableUsersCount?: number
  isLastModeloInterface?: boolean
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [shortLabel, setShortLabel] = useState(
    currentShortLabel || residencyName.replace(/^Modelo Demo\s*[—-]\s*/i, '').trim()
  )
  const [description, setDescription] = useState(currentDescription || '')

  const [adminName, setAdminName] = useState('')
  const [adminEmail, setAdminEmail] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [billingMode, setBillingMode] = useState<'RESIDENCY' | 'INDIVIDUAL' | 'UNICO'>('RESIDENCY')
  const [monthlyPriceUsd, setMonthlyPriceUsd] = useState(49)
  const [individualPriceUsd, setIndividualPriceUsd] = useState(15)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        setOpen(false)
        setErrorMsg(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, isSubmitting])

  function abrirModal() {
    setErrorMsg(null)
    setShortLabel(currentShortLabel || residencyName.replace(/^Modelo Demo\s*[—-]\s*/i, '').trim())
    setDescription(currentDescription || '')
    setAdminName('')
    setAdminEmail('')
    setAdminPassword('')
    setShowPassword(false)
    setOpen(true)
  }

  function cerrarModal() {
    if (isSubmitting) return
    setOpen(false)
    setErrorMsg(null)
  }

  async function manejarConfirmacion(e: React.FormEvent) {
    e.preventDefault()
    setIsSubmitting(true)
    setErrorMsg(null)

    try {
      if (mode === 'TO_MODELO') {
        const res = await agregarResidenciaAModeloAction({
          residencyId,
          shortLabel,
          description,
        })
        if (!res.ok) {
          setErrorMsg(res.error || 'No se pudo mover la interfaz al Modelo.')
          setIsSubmitting(false)
          return
        }
        setOpen(false)
        setIsSubmitting(false)
        const basePath = pathname || '/dashboard/plataforma'
        router.replace(`${basePath}?ok=${encodeURIComponent(res.message || 'Movida al Modelo.')}`)
        router.refresh()
        return
      }

      const res = await sacarResidenciaDeModeloAction({
        residencyId,
        ...(hasRestorableUsers
          ? {}
          : {
              adminName,
              adminEmail,
              adminPassword,
              billingMode,
              monthlyPriceUsd,
              individualPriceUsd,
            }),
      })
      if (!res.ok) {
        setErrorMsg(res.error || 'No se pudo convertir la interfaz en residencia normal.')
        setIsSubmitting(false)
        return
      }
      setOpen(false)
      setIsSubmitting(false)
      const basePath = pathname || '/dashboard/plataforma'
      router.replace(`${basePath}?ok=${encodeURIComponent(res.message || 'Convertida a residencia normal.')}`)
      router.refresh()
    } catch {
      setErrorMsg('Error de conexión al procesar el cambio.')
      setIsSubmitting(false)
    }
  }

  const esHaciaModelo = mode === 'TO_MODELO'

  return (
    <>
      {esHaciaModelo ? (
        <button
          type="button"
          onClick={abrirModal}
          title={`Agregar ${residencyName} al Modelo de Presentación`}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-800 dark:border-sky-800 dark:bg-sky-950/40 dark:hover:bg-sky-900/50 dark:text-sky-300 text-xs font-bold cursor-pointer whitespace-nowrap"
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Agregar al Modelo</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={abrirModal}
          disabled={isLastModeloInterface}
          title={
            isLastModeloInterface
              ? 'No puedes sacar la última interfaz activa del Modelo'
              : `Convertir ${residencyName} en residencia normal independiente`
          }
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:hover:bg-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Building2 className="w-3.5 h-3.5" />
          <span>Poner normal</span>
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={cerrarModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden text-left"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                {esHaciaModelo ? (
                  <Layers className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
                ) : (
                  <Building2 className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {esHaciaModelo
                      ? 'Mover interfaz al Modelo de Presentación'
                      : 'Convertir en residencia normal independiente'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {residencyName} · <span className="font-mono">{residencySlug}</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={cerrarModal}
                disabled={isSubmitting}
                aria-label="Cerrar"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={manejarConfirmacion} className="p-5 space-y-4">
              {esHaciaModelo ? (
                <>
                  <div className="rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30 p-3.5 text-xs text-sky-950 dark:text-sky-100 space-y-1.5">
                    <p>
                      • Saldrá del listado de residencias normales y quedará <strong>únicamente dentro del Modelo Único</strong>.
                    </p>
                    <p>
                      • Adoptará automáticamente la credencial del Modelo{' '}
                      <strong className="font-mono">{modeloEmail || '(credencial única del Modelo)'}</strong> y sus cuentas independientes previas quedarán pausadas mientras permanezca aquí.
                    </p>
                    <p>
                      • Todos sus pacientes, episodios y consultas se conservan intactos y podrás devolverla a normal cuando quieras.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Etiqueta corta en el selector del Modelo
                    </label>
                    <input
                      type="text"
                      value={shortLabel}
                      onChange={(e) => setShortLabel(e.target.value)}
                      placeholder="Ej. Pediatría"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Descripción breve en tarjeta de presentación
                    </label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Ej. Consulta ambulatoria y seguimiento"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                </>
              ) : hasRestorableUsers ? (
                <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 p-3.5 text-xs text-blue-950 dark:text-blue-100 space-y-1.5">
                  <p>
                    • Esta interfaz saldrá del Modelo Único de Presentación y volverá al listado de <strong>Residencias y Servicios Registrados</strong>.
                  </p>
                  <p>
                    • Se restaurará su configuración original y se reactivarán automáticamente sus{' '}
                    <strong>{restorableUsersCount} cuenta(s)</strong> previa(s).
                  </p>
                  <p>
                    • Dejará de mostrarse dentro del selector de compradores.
                  </p>
                </div>
              ) : (
                <>
                  <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-950 dark:text-amber-100">
                    Como esta interfaz no tenía cuentas independientes propias, asigna su Administrador inicial y plan para separarla del Modelo.
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Nombre del Admin Inicial *
                      </label>
                      <input
                        type="text"
                        required
                        value={adminName}
                        onChange={(e) => setAdminName(e.target.value)}
                        placeholder="Ej. Dr. Juan Pérez"
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Correo del Admin *
                      </label>
                      <input
                        type="email"
                        required
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        placeholder="admin@clinica.com"
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Contraseña temporal * (mín. 8 caracteres, letras y números)
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder="Ej. Nexo2026Clave"
                        className="w-full pl-3 pr-10 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Modalidad cobro
                      </label>
                      <select
                        value={billingMode}
                        onChange={(e) => {
                          const v = e.target.value
                          setBillingMode(
                            v === 'INDIVIDUAL' ? 'INDIVIDUAL' : v === 'UNICO' ? 'UNICO' : 'RESIDENCY'
                          )
                        }}
                        className="w-full px-2 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      >
                        <option value="RESIDENCY">Grupal</option>
                        <option value="INDIVIDUAL">Individual</option>
                        <option value="UNICO">Único (1 usuario)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        USD Grupal
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={monthlyPriceUsd}
                        onChange={(e) => setMonthlyPriceUsd(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full px-2 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        USD Ind.
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={individualPriceUsd}
                        onChange={(e) =>
                          setIndividualPriceUsd(Math.max(0, Number(e.target.value) || 0))
                        }
                        className="w-full px-2 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white tabular-nums"
                      />
                    </div>
                  </div>
                </>
              )}

              {errorMsg && (
                <div className="px-3 py-2 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-medium">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={cerrarModal}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-bold cursor-pointer disabled:opacity-60 ${
                    esHaciaModelo ? 'bg-sky-600 hover:bg-sky-700' : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {esHaciaModelo
                      ? 'Mover al Modelo ahora'
                      : 'Convertir en residencia normal'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
