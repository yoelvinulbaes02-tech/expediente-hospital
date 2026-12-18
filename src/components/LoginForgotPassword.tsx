'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import {
  CheckCircle2,
  HelpCircle,
  KeyRound,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react'
import { InputPassword } from '@/components/InputPassword'

type MetodoTab = 'backup_code' | 'pin' | 'questions'

export function LoginForgotPassword() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<MetodoTab>('backup_code')

  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [code, setCode] = useState('')
  const [pin, setPin] = useState('')
  const [prompts, setPrompts] = useState<[string, string] | null>(null)
  const [answer1, setAnswer1] = useState('')
  const [answer2, setAnswer2] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  function switchTab(next: MetodoTab) {
    setTab(next)
    setError(null)
    setSuccessMsg(null)
  }

  function handleOpen() {
    setError(null)
    setSuccessMsg(null)
    setOpen(true)
  }

  function handleClose() {
    setOpen(false)
    if (successMsg) {
      router.replace('/login')
    }
  }

  async function handleLookupQuestions(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res = await fetch('/api/auth/recuperar-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'lookup_questions',
          email,
          fullName,
        }),
      })
      const data = (await res.json()) as {
        ok?: boolean
        prompts?: [string, string]
        error?: string
      }
      if (!res.ok || !data.ok || !data.prompts) {
        setError(data.error ?? 'No fue posible validar los datos proporcionados.')
        return
      }
      setPrompts(data.prompts)
    } catch {
      setError('Error de conexión al consultar tus preguntas de seguridad.')
    } finally {
      setLoading(false)
    }
  }

  async function handleResetSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    if (newPassword !== confirmPassword) {
      setError('La confirmación de la nueva contraseña no coincide.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/auth/recuperar-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reset',
          method: tab,
          email,
          fullName,
          code,
          pin,
          answer1,
          answer2,
          newPassword,
          confirmPassword,
        }),
      })
      const data = (await res.json()) as {
        ok?: boolean
        error?: string
        remainingBackupCodes?: number
      }
      if (!res.ok || !data.ok) {
        setError(data.error ?? 'No se pudo restablecer la contraseña.')
        return
      }

      const extra =
        tab === 'backup_code' && typeof data.remainingBackupCodes === 'number'
          ? ` Te quedan ${data.remainingBackupCodes} códigos de respaldo disponibles.`
          : ''
      setSuccessMsg(
        `Tu contraseña se restableció de forma autónoma.${extra} Ya puedes iniciar sesión con tu nueva clave.`
      )
      setCode('')
      setPin('')
      setAnswer1('')
      setAnswer2('')
      setNewPassword('')
      setConfirmPassword('')
      setPrompts(null)
    } catch {
      setError('Error de conexión al restablecer la contraseña.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <div className="mt-2 flex justify-center">
        <button
          type="button"
          onClick={handleOpen}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-blue-700 dark:text-sky-300 bg-blue-50/90 dark:bg-sky-950/60 border border-blue-200 dark:border-sky-700/60 hover:bg-blue-100 dark:hover:bg-sky-900/70 transition-colors cursor-pointer"
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Olvidé mi contraseña</span>
        </button>
      </div>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label="Recuperar contraseña de forma autónoma"
          >
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-sky-300/25 shadow-2xl overflow-hidden my-auto">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 bg-slate-50/80 dark:bg-slate-950/60">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                  <span>Recuperación Autónoma de Contraseña</span>
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  3 métodos privados e independientes sin intervención de administradores.
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Cerrar ventana de recuperación"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Selector de 3 métodos independientes */}
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => switchTab('backup_code')}
                  className={`flex flex-col items-center gap-1 py-2 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    tab === 'backup_code'
                      ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-sky-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Código Único</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('pin')}
                  className={`flex flex-col items-center gap-1 py-2 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    tab === 'pin'
                      ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>PIN Personal</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('questions')}
                  className={`flex flex-col items-center gap-1 py-2 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    tab === 'questions'
                      ? 'bg-white dark:bg-slate-900 text-violet-700 dark:text-violet-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Preguntas</span>
                </button>
              </div>

              {successMsg ? (
                <div className="rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 p-4 space-y-3">
                  <div className="flex items-start gap-2.5 text-emerald-800 dark:text-emerald-200">
                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                    <p className="text-xs font-semibold leading-relaxed">{successMsg}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    Volver a Iniciar Sesión
                  </button>
                </div>
              ) : tab === 'questions' && !prompts ? (
                <form onSubmit={handleLookupQuestions} className="space-y-3">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Valida tu correo y nombre completo registrado para desbloquear tus 2 preguntas de seguridad privadas.
                  </p>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Correo Electrónico
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="tu-correo@hospital.com"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Nombre Completo Registrado
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ej. Dra. María Rodríguez"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  {error && (
                    <div className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/60 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {loading ? 'Validando identidad...' : 'Cargar mis Preguntas de Seguridad'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetSubmit} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Correo Electrónico
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="tu-correo@hospital.com"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  {tab === 'backup_code' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Código de Respaldo Único
                      </label>
                      <input
                        type="text"
                        required
                        value={code}
                        onChange={(e) => setCode(e.target.value.toUpperCase())}
                        placeholder="NX-XXXX-XXXX"
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-mono uppercase bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  )}

                  {tab === 'pin' && (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          Nombre Completo Registrado
                        </label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Nombre tal como aparece en tu perfil"
                          className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          PIN Personal de Recuperación (6–8 dígitos)
                        </label>
                        <InputPassword
                          name="recoveryPin"
                          inputMode="numeric"
                          required
                          value={pin}
                          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                          placeholder="••••••"
                          className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </>
                  )}

                  {tab === 'questions' && prompts && (
                    <>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>Identidad verificada para {fullName}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setPrompts(null)
                            setAnswer1('')
                            setAnswer2('')
                          }}
                          className="text-blue-600 dark:text-sky-400 hover:underline cursor-pointer"
                        >
                          Cambiar cuenta
                        </button>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          1. {prompts[0]}
                        </label>
                        <input
                          type="text"
                          required
                          value={answer1}
                          onChange={(e) => setAnswer1(e.target.value)}
                          placeholder="Tu respuesta privada"
                          className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          2. {prompts[1]}
                        </label>
                        <input
                          type="text"
                          required
                          value={answer2}
                          onChange={(e) => setAnswer2(e.target.value)}
                          placeholder="Tu respuesta privada"
                          className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </>
                  )}

                  <div className="pt-1 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Nueva Contraseña
                      </label>
                      <InputPassword
                        name="recoveryNewPassword"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Mínimo 8 caracteres, letras y números"
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Confirmar Nueva Contraseña
                      </label>
                      <InputPassword
                        name="recoveryConfirmPassword"
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repite tu nueva contraseña"
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/60 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {loading ? 'Verificando y actualizando...' : 'Restablecer Contraseña'}
                  </button>
                </form>
              )}

              <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center leading-relaxed">
                Cada método se configura desde <strong className="font-semibold">Mi Perfil → Recuperación Autónoma</strong> y no expone tus datos a ningún administrador.
              </p>
            </div>
          </div>
        </div>,
          document.body
        )}
    </>
  )
}
