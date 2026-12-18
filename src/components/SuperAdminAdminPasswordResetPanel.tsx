'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react'
import { restablecerPasswordUsuarioSuperAdminAction } from '@/app/dashboard/plataforma/actions'

export type PasswordResetUserItem = {
  id: string
  fullName: string
  email: string
  role: string
  isActive: boolean
  residencyId: string
  residencyName: string
  interfaceMode: string
  isDemoModel: boolean
}

export type PasswordResetResidencyItem = {
  id: string
  name: string
  slug: string
  interfaceMode: string
  isDemoModel: boolean
}

const ETIQUETA_MODO: Record<string, string> = {
  HOSPITALIZACION: 'Hospitalización / Nefrología',
  MEDICINA_INTERNA: 'Medicina Interna',
  CIRUGIA: 'Cirugía',
  ORTOPEDIA: 'Ortopedia y Traumatología',
  EMERGENCIA: 'Emergencia',
  HEMATOLOGIA: 'Hematología',
  HEMODIALISIS: 'Hemodiálisis Ambulatoria',
  CARDIOLOGIA: 'Cardiología',
  CONSULTAS: 'Consulta Externa',
  PSIQUIATRIA: 'Psiquiatría',
}

function generarClaveLocal(largo = 10): string {
  const mayus = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const minus = 'abcdefghijkmnopqrstuvwxyz'
  const nums = '23456789'
  const todo = mayus + minus + nums
  const pick = (s: string) => s[Math.floor(Math.random() * s.length)]!
  const arr = [pick(mayus), pick(minus), pick(nums)]
  while (arr.length < largo) arr.push(pick(todo))
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = arr[i]!
    arr[i] = arr[j]!
    arr[j] = tmp
  }
  return arr.join('')
}

export function SuperAdminAdminPasswordResetPanel({
  residencias,
  users,
}: {
  residencias: PasswordResetResidencyItem[]
  users: PasswordResetUserItem[]
}) {
  const router = useRouter()
  const [selectedResidencyId, setSelectedResidencyId] = useState<string>(
    residencias.find((r) => !r.isDemoModel)?.id ?? residencias[0]?.id ?? ''
  )
  const [selectedUserId, setSelectedUserId] = useState<string>('')
  const [onlyAdmins, setOnlyAdmins] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [requireChange, setRequireChange] = useState(true)
  const [copied, setCopied] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'error'
    text: string
    credentials?: {
      fullName: string
      email: string
      password: string
      residencyName: string
      role: string
      requireChange: boolean
    }
  } | null>(null)

  const totalAdmins = useMemo(
    () => users.filter((u) => u.role === 'ADMIN' && u.isActive).length,
    [users]
  )

  const residenciasReales = useMemo(
    () => residencias.filter((r) => !r.isDemoModel),
    [residencias]
  )
  const residenciasModelo = useMemo(
    () => residencias.filter((r) => r.isDemoModel),
    [residencias]
  )

  const usersDeResidencia = useMemo(() => {
    const res = residencias.find((r) => r.id === selectedResidencyId)
    if (!res) return []
    const base = res.isDemoModel
      ? users.filter((u) => u.isDemoModel)
      : users.filter((u) => u.residencyId === res.id)
    const filtrados = onlyAdmins ? base.filter((u) => u.role === 'ADMIN') : base
    return [...filtrados].sort((a, b) => {
      if (a.role === 'ADMIN' && b.role !== 'ADMIN') return -1
      if (b.role === 'ADMIN' && a.role !== 'ADMIN') return 1
      return a.fullName.localeCompare(b.fullName)
    })
  }, [residencias, selectedResidencyId, users, onlyAdmins])

  const effectiveUserId = useMemo(() => {
    if (usersDeResidencia.some((u) => u.id === selectedUserId)) {
      return selectedUserId
    }
    return usersDeResidencia[0]?.id ?? ''
  }, [usersDeResidencia, selectedUserId])

  const selectedUserObj = useMemo(
    () => usersDeResidencia.find((u) => u.id === effectiveUserId) ?? null,
    [usersDeResidencia, effectiveUserId]
  )

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return []
    return users
      .filter((u) => {
        if (onlyAdmins && u.role !== 'ADMIN') return false
        return (
          u.fullName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.residencyName.toLowerCase().includes(q) ||
          (ETIQUETA_MODO[u.interfaceMode] ?? u.interfaceMode).toLowerCase().includes(q)
        )
      })
      .slice(0, 10)
  }, [users, searchQuery, onlyAdmins])

  function handleReset(targetUserId: string) {
    setFeedback(null)
    setCopied(false)
    if (!targetUserId) {
      setFeedback({ type: 'error', text: 'Selecciona un administrador o usuario.' })
      return
    }
    startTransition(async () => {
      const res = await restablecerPasswordUsuarioSuperAdminAction({
        userId: targetUserId,
        newPassword: newPassword.trim() || undefined,
        generateRandom: newPassword.trim() === '',
        requireChange,
      })

      if (!res.ok || !res.password) {
        setFeedback({
          type: 'error',
          text: res.error || 'No se pudo restablecer la contraseña.',
        })
        return
      }

      setNewPassword('')
      setFeedback({
        type: 'ok',
        text: res.message || 'Contraseña restablecida correctamente.',
        credentials: {
          fullName: res.fullName || '',
          email: res.email || '',
          password: res.password,
          residencyName: res.residencyName || '',
          role: res.role || 'ADMIN',
          requireChange: Boolean(res.requireChange),
        },
      })
      router.refresh()
    })
  }

  async function copiarCredenciales() {
    if (!feedback?.credentials) return
    const c = feedback.credentials
    const texto = `NEXO - Acceso restablecido (${c.residencyName})\nCorreo: ${c.email}\nContraseña temporal: ${c.password}${
      c.requireChange ? '\n(El sistema pedirá cambiarla al iniciar sesión)' : ''
    }`
    await navigator.clipboard.writeText(texto).catch(() => null)
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  return (
    <details
      id="restablecer-passwords"
      className="group bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden"
    >
      <summary className="list-none cursor-pointer px-6 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-700/30 transition-colors">
        <div className="flex items-start gap-2.5">
          <KeyRound className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Restablecer Contraseñas de Administradores de Interfaces
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Asigna una nueva contraseña o genera una clave temporal para administradores (y demás usuarios) de cualquier interfaz si olvidaron sus credenciales.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs font-bold tabular-nums">
            {totalAdmins} admin(s) activos
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <ChevronDown className="w-4 h-4 transition-transform -rotate-90 group-open:rotate-0" />
            <span className="group-open:hidden">Expandir</span>
            <span className="hidden group-open:inline">Contraer</span>
          </span>
        </div>
      </summary>

      <div className="border-t border-slate-200 dark:border-slate-700 p-6 space-y-5">
        {feedback && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs space-y-2 ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/30 dark:border-rose-800 dark:text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2 font-bold">
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>

            {feedback.credentials && (
              <div className="p-3 rounded-lg bg-white/90 dark:bg-slate-900/80 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 text-xs">
                  <p>
                    <strong>Interfaz / Residencia:</strong> {feedback.credentials.residencyName} (
                    {feedback.credentials.role})
                  </p>
                  <p>
                    <strong>Correo:</strong>{' '}
                    <span className="font-mono select-all">{feedback.credentials.email}</span>
                  </p>
                  <p>
                    <strong>Nueva contraseña:</strong>{' '}
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 select-all">
                      {feedback.credentials.password}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {feedback.credentials.requireChange
                      ? 'Se le pedirá cambiarla al iniciar sesión.'
                      : 'Puede usar esta contraseña directamente sin cambio obligatorio.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={copiarCredenciales}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copiado' : 'Copiar credenciales'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar admin por nombre, correo o residencia..."
              className="w-full pl-8 pr-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyAdmins}
              onChange={(e) => {
                setOnlyAdmins(e.target.checked)
                setSelectedUserId('')
              }}
              className="w-4 h-4 rounded accent-amber-600"
            />
            <span>Mostrar solo Administradores (ADMIN)</span>
          </label>
        </div>

        {searchQuery.trim() !== '' && (
          <div className="divide-y divide-slate-200 dark:divide-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-900/60 overflow-hidden">
            {searchResults.length === 0 ? (
              <p className="px-3 py-2.5 text-xs text-slate-500">
                No se encontraron cuentas que coincidan con &quot;{searchQuery}&quot;.
              </p>
            ) : (
              searchResults.map((u) => (
                <div
                  key={u.id}
                  className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 dark:text-white truncate">
                      {u.fullName}{' '}
                      <span className="font-semibold text-amber-700 dark:text-amber-300">
                        ({u.role})
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {u.email} · {u.residencyName} (
                      {ETIQUETA_MODO[u.interfaceMode] ?? u.interfaceMode})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedResidencyId(u.residencyId)
                      setSelectedUserId(u.id)
                      setSearchQuery('')
                    }}
                    className="px-2.5 py-1 rounded-md border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11px] font-bold cursor-pointer"
                  >
                    Seleccionar
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                1. Residencia / Interfaz
              </label>
              <select
                value={selectedResidencyId}
                onChange={(e) => {
                  setSelectedResidencyId(e.target.value)
                  setSelectedUserId('')
                }}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium"
              >
                {residenciasReales.length > 0 && (
                  <optgroup label="Residencias de Hospital / Clínicas">
                    {residenciasReales.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({ETIQUETA_MODO[r.interfaceMode] ?? r.interfaceMode})
                      </option>
                    ))}
                  </optgroup>
                )}
                {residenciasModelo.length > 0 && (
                  <optgroup label="Modelo Único de Presentación">
                    {residenciasModelo.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({ETIQUETA_MODO[r.interfaceMode] ?? r.interfaceMode})
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                2. Administrador / Usuario ({usersDeResidencia.length})
              </label>
              <select
                value={effectiveUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                disabled={usersDeResidencia.length === 0}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium disabled:opacity-60"
              >
                {usersDeResidencia.length === 0 ? (
                  <option value="">
                    {onlyAdmins
                      ? 'Sin cuentas ADMIN en esta residencia (desmarca el filtro para ver todos)'
                      : 'Sin usuarios en esta residencia'}
                  </option>
                ) : (
                  usersDeResidencia.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} ({u.role}) · {u.email}
                      {!u.isActive ? ' [Desactivada]' : ''}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div className="md:col-span-2">
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  3. Nueva contraseña (dejar vacío para generar automática · mín. 8 caracteres)
                </label>
                <button
                  type="button"
                  onClick={() => setNewPassword(generarClaveLocal(10))}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Generar clave sugerida</span>
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Ej. Nexo2026Clave o dejar vacío para clave aleatoria"
                  autoComplete="new-password"
                  className="w-full pr-9 px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <button
                type="button"
                disabled={isPending || !selectedUserObj}
                onClick={() => selectedUserObj && handleReset(selectedUserObj.id)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <KeyRound className="w-4 h-4" />
                )}
                <span>Restablecer contraseña</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={requireChange}
                onChange={(e) => setRequireChange(e.target.checked)}
                className="w-4 h-4 rounded accent-amber-600"
              />
              <span>Pedir que cambie esta contraseña temporal al iniciar sesión</span>
            </label>

            {selectedUserObj && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Seleccionado: <strong>{selectedUserObj.email}</strong>
              </span>
            )}
          </div>
        </div>
      </div>
    </details>
  )
}
