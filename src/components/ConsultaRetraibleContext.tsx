'use client'

import { createContext, useCallback, useContext, useState } from 'react'
import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react'

type BulkState = {
  seq: number
  open: boolean
}

type ConsultaRetraibleContextValue = {
  bulkState: BulkState | null
  expandirTodo: () => void
  retraerTodo: () => void
}

const ConsultaRetraibleContext = createContext<ConsultaRetraibleContextValue | null>(null)

export function ConsultaRetraibleProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const [bulkState, setBulkState] = useState<BulkState | null>(null)

  const expandirTodo = useCallback(() => {
    setBulkState((prev) => ({ seq: (prev?.seq ?? 0) + 1, open: true }))
  }, [])

  const retraerTodo = useCallback(() => {
    setBulkState((prev) => ({ seq: (prev?.seq ?? 0) + 1, open: false }))
  }, [])

  return (
    <ConsultaRetraibleContext.Provider value={{ bulkState, expandirTodo, retraerTodo }}>
      {children}
    </ConsultaRetraibleContext.Provider>
  )
}

export function useConsultaRetraible() {
  return useContext(ConsultaRetraibleContext)
}

export function useSeccionRetraible(defaultOpen: boolean) {
  const ctx = useContext(ConsultaRetraibleContext)
  const [localState, setLocalState] = useState<{ seq: number; open: boolean }>({
    seq: 0,
    open: defaultOpen,
  })

  const bulk = ctx?.bulkState ?? null
  const abierto = bulk && bulk.seq > localState.seq ? bulk.open : localState.open
  const currentSeq = bulk?.seq ?? 0

  const toggle = useCallback(() => {
    setLocalState((prev) => {
      const currentlyOpen = bulk && bulk.seq > prev.seq ? bulk.open : prev.open
      return { seq: currentSeq, open: !currentlyOpen }
    })
  }, [bulk, currentSeq])

  const abrir = useCallback(() => {
    setLocalState({ seq: currentSeq, open: true })
  }, [currentSeq])

  return { abierto, toggle, abrir }
}

export function BotonesRetraerExpandirTodo({
  esExpedienteAnterior = false,
}: {
  esExpedienteAnterior?: boolean
}) {
  const ctx = useConsultaRetraible()
  if (!ctx) return null

  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 print:hidden">
      <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
        {esExpedienteAnterior
          ? 'Expediente anterior · Secciones retraídas para lectura rápida (abre las que necesites o expande todo).'
          : 'Control de vista del expediente · Retrae o expande acápites individualmente o en bloque.'}
      </p>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={ctx.expandirTodo}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-50 dark:bg-teal-950/40 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-teal-800 dark:text-teal-200 border border-teal-200 dark:border-teal-800 transition-colors cursor-pointer"
        >
          <ChevronsUpDown className="w-3.5 h-3.5" />
          <span>Expandir todo</span>
        </button>
        <button
          type="button"
          onClick={ctx.retraerTodo}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 transition-colors cursor-pointer"
        >
          <ChevronsDownUp className="w-3.5 h-3.5" />
          <span>Retraer todo</span>
        </button>
      </div>
    </div>
  )
}
