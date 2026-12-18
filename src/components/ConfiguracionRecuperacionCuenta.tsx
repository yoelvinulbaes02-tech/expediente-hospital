'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Copy,
  HelpCircle,
  KeyRound,
  Lock,
  ShieldCheck,
} from 'lucide-react'
import type { EstadoRecuperacionUsuario } from '@/lib/account-recovery'
import { InputPassword } from '@/components/InputPassword'

type SeccionAbierta = 'backup' | 'pin' | 'questions' | null

const CUSTOM_QUESTION_VALUE = '__custom__'

export function ConfiguracionRecuperacionCuenta({
  initialState,
  presetQuestions,
  requiereOnboarding = false,
  passwordYaActualizada = false,
}: {
  initialState: EstadoRecuperacionUsuario
  presetQuestions: readonly string[]
  requiereOnboarding?: boolean
  passwordYaActualizada?: boolean
}) {
  const router = useRouter()
  const [estado, setEstado] = useState<EstadoRecuperacionUsuario>(initialState)
  const [abierta, setAbierta] = useState<SeccionAbierta>(requiereOnboarding ? 'pin' : null)
  const [onboardingDone, setOnboardingDone] = useState(false)

  // Método 1: Códigos de respaldo
  const [backupCurrentPassword, setBackupCurrentPassword] = useState('')
  const [backupLoading, setBackupLoading] = useState(false)
  const [backupError, setBackupError] = useState<string | null>(null)
  const [generatedCodes, setGeneratedCodes] = useState<string[] | null>(null)
  const [codesCopied, setCodesCopied] = useState(false)

  // Método 2: PIN personal
  const [pinCurrentPassword, setPinCurrentPassword] = useState('')
  const [pinValue, setPinValue] = useState('')
  const [pinConfirm, setPinConfirm] = useState('')
  const [pinLoading, setPinLoading] = useState(false)
  const [pinError, setPinError] = useState<string | null>(null)
  const [pinSuccess, setPinSuccess] = useState<string | null>(null)

  // Método 3: Preguntas de seguridad
  const [qCurrentPassword, setQCurrentPassword] = useState('')
  const [q1Select, setQ1Select] = useState<string>(presetQuestions[0] ?? CUSTOM_QUESTION_VALUE)
  const [q1Custom, setQ1Custom] = useState('')
  const [q1Answer, setQ1Answer] = useState('')
  const [q2Select, setQ2Select] = useState<string>(presetQuestions[1] ?? CUSTOM_QUESTION_VALUE)
  const [q2Custom, setQ2Custom] = useState('')
  const [q2Answer, setQ2Answer] = useState('')
  const [qLoading, setQLoading] = useState(false)
  const [qError, setQError] = useState<string | null>(null)
  const [qSuccess, setQSuccess] = useState<string | null>(null)

  const toggleSeccion = (sec: Exclude<SeccionAbierta, null>) => {
    setAbierta((prev) => (prev === sec ? null : sec))
  }

  async function handleGenerateBackupCodes(e: React.FormEvent) {
    e.preventDefault()
    setBackupError(null)
    setCodesCopied(false)
    setBackupLoading(true)
    try {
      const res = await fetch('/api/perfil/recuperacion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate_backup_codes',
          currentPassword: backupCurrentPassword,
        }),
      })
      const data = (await res.json()) as {
        ok?: boolean
        error?: string
        codes?: string[]
        estado?: EstadoRecuperacionUsuario
        onboardingCompleted?: boolean
      }
      if (!res.ok || !data.ok || !Array.isArray(data.codes)) {
        setBackupError(data.error ?? 'No se pudieron generar los códigos de respaldo.')
        return
      }
      setGeneratedCodes(data.codes)
      if (data.estado) setEstado(data.estado)
      setBackupCurrentPassword('')
      if (data.onboardingCompleted) {
        setOnboardingDone(true)
        router.refresh()
      }
    } catch {
      setBackupError('Error de conexión al generar los códigos.')
    } finally {
      setBackupLoading(false)
    }
  }

  async function handleCopyCodes() {
    if (!generatedCodes || generatedCodes.length === 0) return
    try {
      await navigator.clipboard.writeText(generatedCodes.join('\n'))
      setCodesCopied(true)
    } catch {
      setCodesCopied(false)
    }
  }

  async function handleSavePin(e: React.FormEvent) {
    e.preventDefault()
    setPinError(null)
    setPinSuccess(null)
    setPinLoading(true)
    try {
      const res = await fetch('/api/perfil/recuperacion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'set_pin',
          currentPassword: pinCurrentPassword,
          pin: pinValue,
          confirmPin: pinConfirm,
        }),
      })
      const data = (await res.json()) as {
        ok?: boolean
        error?: string
        estado?: EstadoRecuperacionUsuario
        onboardingCompleted?: boolean
      }
      if (!res.ok || !data.ok) {
        setPinError(data.error ?? 'No se pudo guardar el PIN de recuperación.')
        return
      }
      if (data.estado) setEstado(data.estado)
      setPinCurrentPassword('')
      setPinValue('')
      setPinConfirm('')
      setPinSuccess('PIN personal guardado y cifrado correctamente.')
      if (data.onboardingCompleted) {
        setOnboardingDone(true)
        router.refresh()
      }
    } catch {
      setPinError('Error de conexión al guardar el PIN.')
    } finally {
      setPinLoading(false)
    }
  }

  async function handleSaveQuestions(e: React.FormEvent) {
    e.preventDefault()
    setQError(null)
    setQSuccess(null)
    setQLoading(true)
    const prompt1 = q1Select === CUSTOM_QUESTION_VALUE ? q1Custom : q1Select
    const prompt2 = q2Select === CUSTOM_QUESTION_VALUE ? q2Custom : q2Select

    try {
      const res = await fetch('/api/perfil/recuperacion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'set_questions',
          currentPassword: qCurrentPassword,
          prompt1,
          answer1: q1Answer,
          prompt2,
          answer2: q2Answer,
        }),
      })
      const data = (await res.json()) as {
        ok?: boolean
        error?: string
        estado?: EstadoRecuperacionUsuario
        onboardingCompleted?: boolean
      }
      if (!res.ok || !data.ok) {
        setQError(data.error ?? 'No se pudieron guardar las preguntas de seguridad.')
        return
      }
      if (data.estado) setEstado(data.estado)
      setQCurrentPassword('')
      setQ1Answer('')
      setQ2Answer('')
      setQSuccess('Preguntas de seguridad guardadas y cifradas correctamente.')
      if (data.onboardingCompleted) {
        setOnboardingDone(true)
        router.refresh()
      }
    } catch {
      setQError('Error de conexión al guardar las preguntas.')
    } finally {
      setQLoading(false)
    }
  }

  const passwordLabel = passwordYaActualizada
    ? 'Confirma tu nueva contraseña (la que acabas de guardar)'
    : 'Confirma tu contraseña actual'

  return (
    <div
      className={`bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm space-y-4 ${
        requiereOnboarding && !onboardingDone
          ? 'border-2 border-blue-400 dark:border-sky-500 ring-2 ring-blue-500/15'
          : 'border border-slate-200 dark:border-slate-700'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Lock className="w-4 h-4 text-blue-600 dark:text-sky-400" />
            <span>Recuperación Autónoma de Cuenta</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Configura hasta 3 métodos independientes para recuperar tu contraseña si la olvidas, sin depender de administradores.
          </p>
        </div>
        <span
          className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold tabular-nums ${
            estado.configuredMethodsCount > 0
              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
              : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
          }`}
        >
          {estado.configuredMethodsCount}/3 activos
        </span>
      </div>

      {requiereOnboarding && !onboardingDone && (
        <div className="rounded-lg border border-blue-200 dark:border-sky-800 bg-blue-50 dark:bg-sky-950/40 px-3.5 py-2.5 text-xs font-semibold text-blue-900 dark:text-sky-200">
          {passwordYaActualizada
            ? 'Paso 2 obligatorio: elige y guarda al menos 1 de los 3 métodos abajo para habilitar tu acceso (puedes activar varios si lo deseas).'
            : 'Paso 2 obligatorio: al entrar por primera vez también debes configurar al menos 1 método de Recuperación Autónoma de Cuenta (puedes usar tu clave actual antes o la nueva después del Paso 1).'}
        </div>
      )}

      {onboardingDone && (
        <div className="rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 p-3.5 space-y-2.5">
          <div className="flex items-start gap-2 text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <p className="text-xs font-bold">
              ¡Primer acceso completado! Ya configuraste tu contraseña y tu recuperación autónoma. Puedes agregar otro método o entrar al sistema ahora.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-lg text-xs font-bold transition-colors shadow-sm"
          >
            <span>Ir a la Página Principal</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 px-3 py-2 text-[11px] text-slate-600 dark:text-slate-300">
        Todos los códigos, el PIN y tus respuestas se almacenan cifrados de forma irreversible. Ningún administrador de residencia o plataforma puede consultarlos.
      </div>

      {/* MÉTODO 1: CÓDIGOS DE RESPALDO */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => toggleSeccion('backup')}
          className="w-full px-4 py-3 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900/40 hover:bg-slate-100/80 dark:hover:bg-slate-900/70 transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <KeyRound className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                1. Códigos de Respaldo Únicos
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {estado.backupCodesRemaining > 0
                  ? `${estado.backupCodesRemaining} de ${estado.backupCodesTotal} códigos disponibles`
                  : 'Genera 6 llaves personales de un solo uso'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                estado.backupCodesRemaining > 0
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {estado.backupCodesRemaining > 0 ? 'Activo' : 'Pendiente'}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 transition-transform ${
                abierta === 'backup' ? 'rotate-180' : ''
              }`}
            />
          </div>
        </button>

        {abierta === 'backup' && (
          <div className="p-4 border-t border-slate-200 dark:border-slate-700 space-y-3">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Cada código funciona una sola vez para restablecer tu contraseña desde la pantalla de inicio de sesión. Si generas un lote nuevo, los códigos anteriores quedan invalidados.
            </p>

            {generatedCodes && (
              <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                    Guarda estos códigos ahora (no se volverán a mostrar):
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyCodes}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-200/80 dark:bg-amber-900/70 hover:bg-amber-300 dark:hover:bg-amber-800 text-amber-950 dark:text-amber-100 text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{codesCopied ? 'Copiados' : 'Copiar'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {generatedCodes.map((code) => (
                    <div
                      key={code}
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 text-center font-mono text-xs font-bold tracking-wider text-slate-800 dark:text-slate-100 select-all"
                    >
                      {code}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleGenerateBackupCodes} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {passwordLabel}
                </label>
                <InputPassword
                  name="backupCurrentPassword"
                  value={backupCurrentPassword}
                  onChange={(e) => setBackupCurrentPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>

              {backupError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">{backupError}</p>
              )}

              <button
                type="submit"
                disabled={backupLoading}
                className="w-full px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
              >
                {backupLoading
                  ? 'Generando códigos...'
                  : estado.backupCodesTotal > 0
                    ? 'Regenerar 6 códigos de respaldo'
                    : 'Generar 6 códigos de respaldo'}
              </button>
            </form>
          </div>
        )}
      </div>

      {/* MÉTODO 2: PIN PERSONAL */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => toggleSeccion('pin')}
          className="w-full px-4 py-3 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900/40 hover:bg-slate-100/80 dark:hover:bg-slate-900/70 transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                2. PIN Personal de Recuperación
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Código numérico privado de 6 a 8 dígitos + nombre registrado
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                estado.hasPin
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {estado.hasPin ? 'Activo' : 'Pendiente'}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 transition-transform ${
                abierta === 'pin' ? 'rotate-180' : ''
              }`}
            />
          </div>
        </button>

        {abierta === 'pin' && (
          <form
            onSubmit={handleSavePin}
            className="p-4 border-t border-slate-200 dark:border-slate-700 space-y-3"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Nuevo PIN de recuperación (6 a 8 dígitos)
              </label>
              <InputPassword
                name="pinValue"
                inputMode="numeric"
                value={pinValue}
                onChange={(e) => setPinValue(e.target.value.replace(/\D/g, '').slice(0, 8))}
                required
                placeholder="Ej. 482915"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Confirmar PIN
              </label>
              <InputPassword
                name="pinConfirm"
                inputMode="numeric"
                value={pinConfirm}
                onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 8))}
                required
                placeholder="Repite los 6 a 8 dígitos"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {passwordLabel}
              </label>
              <InputPassword
                name="pinCurrentPassword"
                value={pinCurrentPassword}
                onChange={(e) => setPinCurrentPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>

            {pinError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{pinError}</p>
            )}
            {pinSuccess && (
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{pinSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={pinLoading}
              className="w-full px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {pinLoading ? 'Guardando PIN...' : estado.hasPin ? 'Actualizar PIN' : 'Guardar PIN Personal'}
            </button>
          </form>
        )}
      </div>

      {/* MÉTODO 3: PREGUNTAS DE SEGURIDAD */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => toggleSeccion('questions')}
          className="w-full px-4 py-3 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900/40 hover:bg-slate-100/80 dark:hover:bg-slate-900/70 transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <HelpCircle className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                3. Preguntas de Seguridad Privadas
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                2 preguntas personales con respuestas cifradas
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                estado.hasSecurityQuestions
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {estado.hasSecurityQuestions ? 'Activo' : 'Pendiente'}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 transition-transform ${
                abierta === 'questions' ? 'rotate-180' : ''
              }`}
            />
          </div>
        </button>

        {abierta === 'questions' && (
          <form
            onSubmit={handleSaveQuestions}
            className="p-4 border-t border-slate-200 dark:border-slate-700 space-y-3"
          >
            {estado.hasSecurityQuestions && estado.questionPrompts.length === 2 && (
              <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 p-2.5 text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                <p className="font-semibold text-slate-700 dark:text-slate-200">Preguntas actuales:</p>
                <p>1. {estado.questionPrompts[0]}</p>
                <p>2. {estado.questionPrompts[1]}</p>
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Pregunta 1
              </label>
              <select
                value={q1Select}
                onChange={(e) => setQ1Select(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {presetQuestions.map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
                <option value={CUSTOM_QUESTION_VALUE}>Escribir pregunta personalizada...</option>
              </select>
              {q1Select === CUSTOM_QUESTION_VALUE && (
                <input
                  type="text"
                  value={q1Custom}
                  onChange={(e) => setQ1Custom(e.target.value)}
                  required
                  minLength={8}
                  maxLength={140}
                  placeholder="Escribe tu primera pregunta de seguridad"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              )}
              <input
                type="text"
                value={q1Answer}
                onChange={(e) => setQ1Answer(e.target.value)}
                required
                minLength={2}
                maxLength={100}
                placeholder="Respuesta privada 1 (sin distinción de mayúsculas/tildes)"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Pregunta 2
              </label>
              <select
                value={q2Select}
                onChange={(e) => setQ2Select(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {presetQuestions.map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
                <option value={CUSTOM_QUESTION_VALUE}>Escribir pregunta personalizada...</option>
              </select>
              {q2Select === CUSTOM_QUESTION_VALUE && (
                <input
                  type="text"
                  value={q2Custom}
                  onChange={(e) => setQ2Custom(e.target.value)}
                  required
                  minLength={8}
                  maxLength={140}
                  placeholder="Escribe tu segunda pregunta de seguridad"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              )}
              <input
                type="text"
                value={q2Answer}
                onChange={(e) => setQ2Answer(e.target.value)}
                required
                minLength={2}
                maxLength={100}
                placeholder="Respuesta privada 2 (sin distinción de mayúsculas/tildes)"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {passwordLabel}
              </label>
              <InputPassword
                name="qCurrentPassword"
                value={qCurrentPassword}
                onChange={(e) => setQCurrentPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>

            {qError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{qError}</p>
            )}
            {qSuccess && (
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{qSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={qLoading}
              className="w-full px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {qLoading
                ? 'Guardando preguntas...'
                : estado.hasSecurityQuestions
                  ? 'Actualizar preguntas de seguridad'
                  : 'Guardar preguntas de seguridad'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
