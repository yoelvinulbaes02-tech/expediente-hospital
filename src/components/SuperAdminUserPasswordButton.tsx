'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Copy, KeyRound, Loader2, X } from 'lucide-react'
import { restablecerPasswordUsuarioSuperAdminAction } from '@/app/dashboard/plataforma/actions'

export function SuperAdminUserPasswordButton({
  userId,
  fullName,
  email,
  role,
}: {
  userId: string
  fullName: string
  email: string
  role: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [requireChange, setRequireChange] = useState(true)
  const [result, setResult] = useState<{
    ok: boolean
    text: string
    password?: string
  } | null>(null)
  const [copied, setCopied] = useState(false)
  const [isPending, startTransition] = useTransition()

  function handleSubmit() {
    setResult(null)
    setCopied(false)
    startTransition(async () => {
      const res = await restablecerPasswordUsuarioSuperAdminAction({
        userId,
        newPassword: newPassword.trim() || undefined,
        generateRandom: newPassword.trim() === '',
        requireChange,
      })

      if (!res.ok || !res.password) {
        setResult({
          ok: false,
          text: res.error || 'No se pudo restablecer la contraseña.',
        })
        return
      }

      setNewPassword('')
      setResult({
        ok: true,
        text: `Clave asignada para ${email}:`,
        password: res.password,
      })
      router.refresh()
    })
  }

  return (
    <div className="inline-flex flex-col items-end gap-1.5">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v)
          setResult(null)
        }}
        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold cursor-pointer whitespace-nowrap"
        title={`Restablecer contraseña de ${fullName} (${role})`}
      >
        <KeyRound className="w-3 h-3" />
        <span>Reset clave</span>
      </button>

      {open && (
        <div className="w-64 p-3 rounded-xl border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-900 shadow-lg text-left space-y-2 z-20">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
              {fullName} ({role})
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <input
            type="text"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Nueva clave (vacío = automática)"
            className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-md text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
          />

          <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={requireChange}
              onChange={(e) => setRequireChange(e.target.checked)}
              className="rounded accent-amber-600"
            />
            <span>Pedir cambio al iniciar sesión</span>
          </label>

          <button
            type="button"
            disabled={isPending}
            onClick={handleSubmit}
            className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
            <span>Confirmar restablecimiento</span>
          </button>

          {result && (
            <div
              className={`p-2 rounded-md text-[11px] ${
                result.ok
                  ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}
            >
              <p className="font-semibold">{result.text}</p>
              {result.password && (
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="font-mono font-bold select-all">{result.password}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(result.password!).catch(() => null)
                      setCopied(true)
                      setTimeout(() => setCopied(false), 2000)
                    }}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                  >
                    {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copied ? 'OK' : 'Copiar'}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
