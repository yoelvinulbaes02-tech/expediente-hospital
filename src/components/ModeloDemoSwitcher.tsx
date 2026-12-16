'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeftRight, Layers, Loader2 } from 'lucide-react'
import type { ModeloInterfaceResumen } from '@/lib/modelo-demo-bootstrap'

export function ModeloDemoSwitcher({
  interfaces,
  activeResidencyId,
}: {
  interfaces: ModeloInterfaceResumen[]
  activeResidencyId: string
}) {
  const router = useRouter()
  const [switchingId, setSwitchingId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  if (interfaces.length === 0) return null

  const activa = interfaces.find((i) => i.residencyId === activeResidencyId) ?? interfaces[0]

  async function cambiarInterfaz(targetId: string) {
    if (!targetId || targetId === activeResidencyId || switchingId) return
    setSwitchingId(targetId)
    setErrorMsg(null)
    try {
      const resp = await fetch('/api/modelo-demo/switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ residencyId: targetId }),
      })
      const data = (await resp.json().catch(() => null)) as { ok?: boolean; error?: string } | null
      if (!resp.ok || !data?.ok) {
        setErrorMsg(data?.error || 'No se pudo cambiar la interfaz.')
        setSwitchingId(null)
        return
      }
      router.push('/dashboard')
      router.refresh()
      setSwitchingId(null)
    } catch {
      setErrorMsg('Error de conexión al cambiar de interfaz.')
      setSwitchingId(null)
    }
  }

  return (
    <div
      role="region"
      aria-label="Selector de interfaz del Modelo de Presentación"
      className="bg-slate-900 text-slate-100 border-b border-slate-800 px-3 md:px-6 py-2"
    >
      <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-2">
        <div className="flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Layers className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="text-xs font-semibold tracking-tight text-white whitespace-nowrap">
              Modo Presentación
            </span>
            <span className="text-slate-500 text-xs" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-slate-300 truncate max-w-[220px]">
              {activa?.shortLabel}
            </span>
          </div>

          <div className="lg:hidden flex items-center gap-1.5">
            {switchingId && <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />}
            <select
              aria-label="Cambiar interfaz"
              value={activeResidencyId}
              disabled={Boolean(switchingId)}
              onChange={(e) => cambiarInterfaz(e.target.value)}
              className="px-2.5 py-1.5 rounded-md bg-slate-800 border border-slate-700 text-xs font-medium text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              {interfaces.map((item) => (
                <option key={item.residencyId} value={item.residencyId}>
                  {item.shortLabel}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-1 overflow-x-auto py-0.5">
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 mr-1 whitespace-nowrap shrink-0">
            <ArrowLeftRight className="w-3 h-3" />
            Cambiar interfaz:
          </span>
          {interfaces.map((item) => {
            const isActive = item.residencyId === activeResidencyId
            const isLoading = switchingId === item.residencyId
            return (
              <button
                key={item.residencyId}
                type="button"
                aria-pressed={isActive}
                disabled={Boolean(switchingId)}
                onClick={() => cambiarInterfaz(item.residencyId)}
                title={item.name}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
                } disabled:opacity-60`}
              >
                {isLoading && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>{item.shortLabel}</span>
              </button>
            )
          })}
        </div>
      </div>

      {errorMsg && (
        <p className="max-w-7xl mx-auto mt-1 text-[11px] text-rose-300">
          {errorMsg}
        </p>
      )}
    </div>
  )
}
