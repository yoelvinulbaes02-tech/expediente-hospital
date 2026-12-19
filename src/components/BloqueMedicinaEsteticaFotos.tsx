'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, Loader2 } from 'lucide-react'
import {
  MAX_FOTOS_POR_REGISTRO,
  decodificarResultadoConFotos,
  type FotoClinicaItem,
} from '@/lib/fotos-clinicas'
import {
  FotoClinicaUploader,
  GaleriaFotosClinicas,
  procesarArchivosFoto,
} from '@/components/FotoClinicaUploader'

export type RegistroFotoItem = {
  id: string
  studyType: string
  title: string
  studyDate: string
  result: string
}

export function BloqueMedicinaEsteticaFotos({
  episodeId,
  registros,
  puedeRegistrar,
  hoyIso,
}: {
  episodeId: string
  registros: RegistroFotoItem[]
  puedeRegistrar: boolean
  hoyIso: string
}) {
  const router = useRouter()
  const appendInputRef = useRef<HTMLInputElement | null>(null)
  const [appendTargetId, setAppendTargetId] = useState<string | null>(null)
  const [abierto, setAbierto] = useState(false)
  const [studyType, setStudyType] = useState('Fotografía Clínica')
  const [title, setTitle] = useState('')
  const [result, setResult] = useState('')
  const [fotos, setFotos] = useState<FotoClinicaItem[]>([])
  const [guardando, setGuardando] = useState(false)
  const [actualizandoId, setActualizandoId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [okMsg, setOkMsg] = useState<string | null>(null)

  async function guardarNuevo(e: React.FormEvent) {
    e.preventDefault()
    if (guardando) return
    if (!title.trim()) {
      setErrorMsg('Escribe el título o descripción del control fotográfico.')
      return
    }
    if (!result.trim() && fotos.length === 0) {
      setErrorMsg('Adjunta al menos una foto o escribe los hallazgos.')
      return
    }
    setGuardando(true)
    setErrorMsg(null)
    setOkMsg(null)
    try {
      const resp = await fetch('/api/paciente/estudio-fotos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          episodeId,
          studyType,
          studyDate: hoyIso,
          title: title.trim(),
          result: result.trim(),
          photos: fotos,
        }),
      })
      const data = (await resp.json().catch(() => null)) as { ok?: boolean; error?: string } | null
      if (!resp.ok || !data?.ok) {
        setErrorMsg(data?.error || 'No se pudo guardar el registro fotográfico.')
        setGuardando(false)
        return
      }
      setTitle('')
      setResult('')
      setFotos([])
      setAbierto(false)
      setOkMsg('Registro fotográfico guardado.')
      router.refresh()
    } catch {
      setErrorMsg('Error de conexión al guardar las fotografías.')
    } finally {
      setGuardando(false)
    }
  }

  async function agregarFotosARegistro(studyId: string, cantidadActual: number, files: FileList) {
    setActualizandoId(studyId)
    setErrorMsg(null)
    setOkMsg(null)
    const { fotos: nuevas, error } = await procesarArchivosFoto(files, cantidadActual)
    if (error && nuevas.length === 0) {
      setErrorMsg(error)
      setActualizandoId(null)
      return
    }
    try {
      const resp = await fetch('/api/paciente/estudio-fotos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'append',
          episodeId,
          studyId,
          photos: nuevas,
        }),
      })
      const data = (await resp.json().catch(() => null)) as { ok?: boolean; error?: string } | null
      if (!resp.ok || !data?.ok) {
        setErrorMsg(data?.error || 'No se pudieron agregar las fotos.')
      } else {
        setOkMsg('Fotografía agregada al registro.')
        router.refresh()
      }
    } catch {
      setErrorMsg('Error de conexión al subir la fotografía.')
    } finally {
      setActualizandoId(null)
    }
  }

  async function eliminarFoto(studyId: string, photoId: string) {
    setActualizandoId(studyId)
    setErrorMsg(null)
    setOkMsg(null)
    try {
      const resp = await fetch('/api/paciente/estudio-fotos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete_photo',
          episodeId,
          studyId,
          photoId,
        }),
      })
      const data = (await resp.json().catch(() => null)) as { ok?: boolean; error?: string } | null
      if (!resp.ok || !data?.ok) {
        setErrorMsg(data?.error || 'No se pudo eliminar la foto.')
      } else {
        router.refresh()
      }
    } catch {
      setErrorMsg('Error de conexión al eliminar la foto.')
    } finally {
      setActualizandoId(null)
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 space-y-2">
      <h3 className="text-xs font-bold uppercase tracking-wider text-rose-800 dark:text-rose-300">
        Registro Fotográfico ({registros.length})
      </h3>

      <input
        ref={appendInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = e.target.files
          const targetId = appendTargetId
          if (files && files.length > 0 && targetId) {
            const reg = registros.find((r) => r.id === targetId)
            const count = reg ? decodificarResultadoConFotos(reg.result).photos.length : 0
            void agregarFotosARegistro(targetId, count, files)
          }
          if (appendInputRef.current) appendInputRef.current.value = ''
          setAppendTargetId(null)
        }}
      />

      {okMsg && (
        <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg px-2 py-1">
          {okMsg}
        </p>
      )}
      {errorMsg && (
        <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-lg px-2 py-1">
          {errorMsg}
        </p>
      )}

      {registros.length > 0 ? (
        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          {registros.slice(0, 5).map((s) => {
            const decoded = decodificarResultadoConFotos(s.result)
            const ocupado = actualizandoId === s.id
            return (
              <div
                key={s.id}
                className="rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2 space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                      {s.studyType}: {s.title}
                    </p>
                    <p className="text-[10px] text-slate-500 whitespace-pre-line line-clamp-2">
                      {decoded.text || 'Registro fotográfico'}
                    </p>
                  </div>
                  {puedeRegistrar && decoded.photos.length < MAX_FOTOS_POR_REGISTRO && (
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => {
                        setAppendTargetId(s.id)
                        appendInputRef.current?.click()
                      }}
                      title="Agregar foto a este registro"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-[10px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      {ocupado ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Camera className="w-3 h-3" />
                      )}
                      <span>+ Foto</span>
                    </button>
                  )}
                </div>

                {decoded.photos.length > 0 && (
                  <GaleriaFotosClinicas
                    fotos={decoded.photos}
                    compacta
                    onEliminar={
                      puedeRegistrar ? (photoId) => void eliminarFoto(s.id, photoId) : undefined
                    }
                  />
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <p className="text-xs text-slate-400 italic">
          Sin fotografías clínicas ni análisis cutáneos.
        </p>
      )}

      {puedeRegistrar && (
        <div className="pt-1">
          {!abierto ? (
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null)
                setOkMsg(null)
                setAbierto(true)
              }}
              className="text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:underline cursor-pointer"
            >
              + Añadir registro fotográfico / fotos
            </button>
          ) : (
            <form onSubmit={(e) => void guardarNuevo(e)} className="mt-2 space-y-2">
              <select
                value={studyType}
                onChange={(e) => setStudyType(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                <option value="Fotografía Clínica">Fotografía Clínica (Antes/Después)</option>
                <option value="Dermatoscopía">Dermatoscopía</option>
                <option value="Lámpara de Wood">Lámpara de Wood</option>
                <option value="Análisis Facial Digital">Análisis Facial Digital</option>
              </select>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder="Ej. Control frontal / lateral 30 días"
                className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <textarea
                value={result}
                onChange={(e) => setResult(e.target.value)}
                rows={2}
                placeholder="Hallazgos, mejoría percibida, observaciones..."
                className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />

              <FotoClinicaUploader
                fotos={fotos}
                onChange={setFotos}
                compacto
                titulo="Fotos"
              />

              <div className="flex gap-1.5">
                <button
                  type="submit"
                  disabled={guardando}
                  className="flex-1 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1"
                >
                  {guardando && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>Guardar registro</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAbierto(false)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  )
}
