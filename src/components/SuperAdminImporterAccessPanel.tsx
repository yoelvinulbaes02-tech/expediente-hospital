'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  CheckCircle2,
  ChevronDown,
  KeyRound,
  Loader2,
  Search,
  ShieldCheck,
  ShieldOff,
  UserCheck,
  UserX,
} from 'lucide-react'
import { togglePermisoImportadorUsuarioAction } from '@/app/dashboard/plataforma/actions'

export type ImporterAccessUserItem = {
  id: string
  fullName: string
  email: string
  role: string
  residencyId: string
  residencyName: string
  interfaceMode: string
  isDemoModel: boolean
  enabled: boolean
}

export type ImporterAccessResidencyItem = {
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

export function SuperAdminImporterAccessPanel({
  residencias,
  initialUsers,
}: {
  residencias: ImporterAccessResidencyItem[]
  initialUsers: ImporterAccessUserItem[]
}) {
  const router = useRouter()
  const [optimisticEnabled, setOptimisticEnabled] = useState<Record<string, boolean>>({})
  const [selectedResidencyId, setSelectedResidencyId] = useState<string>(
    residencias.find((r) => !r.isDemoModel)?.id ?? residencias[0]?.id ?? ''
  )
  const [selectedUserId, setSelectedUserId] = useState<string>('')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [pendingUserId, setPendingUserId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null)
  const [, startTransition] = useTransition()

  const users = useMemo(
    () =>
      initialUsers.map((u) => ({
        ...u,
        enabled: u.id in optimisticEnabled ? optimisticEnabled[u.id] : u.enabled,
      })),
    [initialUsers, optimisticEnabled]
  )

  const residenciasReales = useMemo(
    () => residencias.filter((r) => !r.isDemoModel),
    [residencias]
  )
  const residenciasModelo = useMemo(
    () => residencias.filter((r) => r.isDemoModel),
    [residencias]
  )

  const selectedResidency = useMemo(
    () => residencias.find((r) => r.id === selectedResidencyId) ?? null,
    [residencias, selectedResidencyId]
  )

  const usersAutorizados = useMemo(
    () => users.filter((u) => u.enabled),
    [users]
  )

  const usersDeResidenciaSeleccionada = useMemo(() => {
    if (!selectedResidency) return []
    if (selectedResidency.isDemoModel) {
      return users.filter((u) => u.isDemoModel)
    }
    return users.filter((u) => u.residencyId === selectedResidency.id)
  }, [users, selectedResidency])

  const effectiveSelectedUserId = useMemo(() => {
    if (usersDeResidenciaSeleccionada.some((u) => u.id === selectedUserId)) {
      return selectedUserId
    }
    return usersDeResidenciaSeleccionada[0]?.id ?? ''
  }, [usersDeResidenciaSeleccionada, selectedUserId])

  const selectedUserObj = useMemo(
    () => usersDeResidenciaSeleccionada.find((u) => u.id === effectiveSelectedUserId) ?? null,
    [usersDeResidenciaSeleccionada, effectiveSelectedUserId]
  )

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return []
    return users
      .filter(
        (u) =>
          u.fullName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.residencyName.toLowerCase().includes(q) ||
          (ETIQUETA_MODO[u.interfaceMode] ?? u.interfaceMode).toLowerCase().includes(q)
      )
      .slice(0, 12)
  }, [users, searchQuery])

  function handleToggle(user: ImporterAccessUserItem, nextEnabled: boolean) {
    setFeedback(null)
    setPendingUserId(user.id)
    startTransition(async () => {
      const res = await togglePermisoImportadorUsuarioAction({
        userId: user.id,
        enabled: nextEnabled,
      })
      setPendingUserId(null)
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error || 'No se pudo actualizar el permiso.' })
        return
      }
      setOptimisticEnabled((prev) => ({ ...prev, [user.id]: nextEnabled }))
      setFeedback({
        type: 'ok',
        text:
          res.message ||
          (nextEnabled
            ? `Permiso de importación habilitado para ${user.fullName}.`
            : `Permiso de importación revocado a ${user.fullName}.`),
      })
      router.refresh()
    })
  }

  return (
    <details
      id="permisos-importador"
      className="group bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden"
    >
      <summary className="list-none cursor-pointer px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-700/30 transition-colors">
        <div className="flex items-start gap-2.5">
          <KeyRound className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Permisos Delegados del Importador Clínico (Por Usuario)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Autoriza a cualquier médico o administrador de cualquier residencia/interfaz para usar el mismo importador (solo en su residencia) y retírale el acceso cuando termine.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border whitespace-nowrap tabular-nums ${
              usersAutorizados.length > 0
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800'
                : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{usersAutorizados.length} usuario(s) con acceso</span>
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
            className={`px-4 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2 border ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/30 dark:border-rose-800 dark:text-rose-200'
            }`}
          >
            {feedback.type === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* USUARIOS CON ACCESO ACTIVO (REVOCACIÓN EN 1 CLIC) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Usuarios habilitados actualmente ({usersAutorizados.length})
            </h3>
          </div>

          {usersAutorizados.length === 0 ? (
            <div className="px-4 py-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 text-xs text-slate-500 dark:text-slate-400">
              Actualmente ningún usuario externo tiene el importador habilitado (solo SuperAdmin). Selecciona una residencia y un usuario debajo para otorgar acceso temporal.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {usersAutorizados.map((u) => {
                const cargando = pendingUserId === u.id
                return (
                  <div
                    key={u.id}
                    className="px-3.5 py-2.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {u.fullName}{' '}
                        <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                          ({u.role})
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                        {u.email}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {u.isDemoModel
                          ? 'Modelo Único de Presentación (todas las interfaces demo)'
                          : `${u.residencyName} · ${ETIQUETA_MODO[u.interfaceMode] ?? u.interfaceMode}`}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={cargando}
                      onClick={() => handleToggle(u, false)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-300 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      {cargando ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ShieldOff className="w-3.5 h-3.5" />
                      )}
                      <span>Quitar acceso</span>
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* SELECCIÓN POR RESIDENCIA Y USUARIO */}
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                1. Selecciona la residencia / interfaz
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
                2. Selecciona el usuario ({usersDeResidenciaSeleccionada.length})
              </label>
              <select
                value={effectiveSelectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                disabled={usersDeResidenciaSeleccionada.length === 0}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium disabled:opacity-60"
              >
                {usersDeResidenciaSeleccionada.length === 0 ? (
                  <option value="">Sin usuarios activos en esta residencia</option>
                ) : (
                  usersDeResidenciaSeleccionada.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} ({u.role}) · {u.email} {u.enabled ? '✓ Con acceso' : ''}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="flex items-end">
              {selectedUserObj ? (
                <button
                  type="button"
                  disabled={pendingUserId === selectedUserObj.id}
                  onClick={() => handleToggle(selectedUserObj, !selectedUserObj.enabled)}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-60 ${
                    selectedUserObj.enabled
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-700 text-white'
                  }`}
                >
                  {pendingUserId === selectedUserObj.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : selectedUserObj.enabled ? (
                    <UserX className="w-4 h-4" />
                  ) : (
                    <UserCheck className="w-4 h-4" />
                  )}
                  <span>
                    {selectedUserObj.enabled
                      ? 'Quitar opción de importar'
                      : 'Permitir importar datos'}
                  </span>
                </button>
              ) : (
                <div className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-400 text-center">
                  Selecciona un usuario
                </div>
              )}
            </div>
          </div>

          {/* BUSCADOR RÁPIDO GLOBAL DE CUALQUIER USUARIO */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="relative max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Búsqueda rápida de usuario por nombre, correo o residencia..."
                className="w-full pl-8 pr-3 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>

            {searchQuery.trim() !== '' && (
              <div className="divide-y divide-slate-200 dark:divide-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 overflow-hidden">
                {searchResults.length === 0 ? (
                  <p className="px-3 py-2.5 text-xs text-slate-500">
                    No se encontraron usuarios activos que coincidan con &quot;{searchQuery}&quot;.
                  </p>
                ) : (
                  searchResults.map((u) => {
                    const cargando = pendingUserId === u.id
                    return (
                      <div
                        key={u.id}
                        className="px-3 py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-white truncate">
                            {u.fullName}{' '}
                            <span className="font-semibold text-slate-500">({u.role})</span>
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {u.email} · {u.residencyName} (
                            {ETIQUETA_MODO[u.interfaceMode] ?? u.interfaceMode})
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={cargando}
                          onClick={() => handleToggle(u, !u.enabled)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                            u.enabled
                              ? 'border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700'
                              : 'border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {cargando
                            ? 'Guardando...'
                            : u.enabled
                              ? 'Quitar importar'
                              : '+ Permitir importar'}
                        </button>
                      </div>
                    )
                  })
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </details>
  )
}
