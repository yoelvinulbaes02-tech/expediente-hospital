'use client'

import { useRef, useState } from 'react'
import { Camera, Download, Loader2, Trash2, X, ZoomIn } from 'lucide-react'
import {
  MAX_BASE64_FOTO_LEN,
  MAX_FOTOS_POR_REGISTRO,
  esDataUrlImagenSegura,
  type FotoClinicaItem,
} from '@/lib/fotos-clinicas'

const TIPOS_PERMITIDOS = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp'])
const MAX_ARCHIVO_ORIGINAL_BYTES = 12 * 1024 * 1024

function comprimirImagenADataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!TIPOS_PERMITIDOS.has(file.type.toLowerCase())) {
      reject(new Error('Solo se permiten imágenes JPG, PNG o WEBP.'))
      return
    }
    if (file.size > MAX_ARCHIVO_ORIGINAL_BYTES) {
      reject(new Error('La imagen es demasiado grande (máximo 12 MB antes de comprimir).'))
      return
    }

    const reader = new FileReader()
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('El archivo no es una imagen válida.'))
      img.onload = () => {
        const tryEncode = (maxDim: number, quality: number): string => {
          const ratio = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1))
          const w = Math.max(1, Math.round((img.width || 1) * ratio))
          const h = Math.max(1, Math.round((img.height || 1) * ratio))
          const canvas = document.createElement('canvas')
          canvas.width = w
          canvas.height = h
          const ctx = canvas.getContext('2d')
          if (!ctx) throw new Error('No se pudo procesar la imagen.')
          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(0, 0, w, h)
          ctx.drawImage(img, 0, 0, w, h)
          return canvas.toDataURL('image/jpeg', quality)
        }

        try {
          let dataUrl = tryEncode(1024, 0.78)
          if (dataUrl.length > MAX_BASE64_FOTO_LEN) {
            dataUrl = tryEncode(840, 0.65)
          }
          if (dataUrl.length > MAX_BASE64_FOTO_LEN) {
            dataUrl = tryEncode(680, 0.52)
          }
          if (!esDataUrlImagenSegura(dataUrl)) {
            reject(new Error('La imagen comprimida excede el tamaño permitido. Intenta otra foto.'))
            return
          }
          resolve(dataUrl)
        } catch (e) {
          reject(e instanceof Error ? e : new Error('No se pudo comprimir la imagen.'))
        }
      }
      img.src = typeof reader.result === 'string' ? reader.result : ''
    }
    reader.readAsDataURL(file)
  })
}

export async function procesarArchivosFoto(
  files: FileList | File[],
  cantidadActual: number
): Promise<{ fotos: FotoClinicaItem[]; error: string | null }> {
  const disponibles = Math.max(0, MAX_FOTOS_POR_REGISTRO - cantidadActual)
  if (disponibles === 0) {
    return {
      fotos: [],
      error: `Máximo ${MAX_FOTOS_POR_REGISTRO} fotos por registro.`,
    }
  }

  const lista = Array.from(files).slice(0, disponibles)
  const nuevas: FotoClinicaItem[] = []
  let errorMsg: string | null = null

  for (const file of lista) {
    try {
      const dataUrl = await comprimirImagenADataUrl(file)
      nuevas.push({
        id: `foto-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        dataUrl,
        caption: '',
        takenAt: new Date().toISOString().slice(0, 10),
      })
    } catch (e) {
      errorMsg = e instanceof Error ? e.message : 'No se pudo cargar una de las imágenes.'
    }
  }

  return { fotos: nuevas, error: errorMsg }
}

export function GaleriaFotosClinicas({
  fotos,
  onEliminar,
  onCambiarEtiqueta,
  compacta = false,
}: {
  fotos: FotoClinicaItem[]
  onEliminar?: (id: string) => void
  onCambiarEtiqueta?: (id: string, caption: string) => void
  compacta?: boolean
}) {
  const [zoomFoto, setZoomFoto] = useState<FotoClinicaItem | null>(null)
  const seguras = fotos.filter((f) => esDataUrlImagenSegura(f.dataUrl))
  if (seguras.length === 0) return null

  return (
    <>
      <div
        className={
          compacta
            ? 'grid grid-cols-3 gap-1.5'
            : 'grid grid-cols-2 sm:grid-cols-3 gap-2.5'
        }
      >
        {seguras.map((foto) => (
          <div
            key={foto.id}
            className="group relative rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setZoomFoto(foto)}
              className="block w-full text-left cursor-pointer relative"
              title="Ampliar fotografía"
            >
              <img
                src={foto.dataUrl}
                alt={foto.caption || 'Fotografía clínica'}
                className={`w-full object-cover ${compacta ? 'h-16' : 'h-28'}`}
              />
              <span className="absolute bottom-1 right-1 p-1 rounded-md bg-slate-900/65 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                <ZoomIn className="w-3 h-3" />
              </span>
            </button>

            {onEliminar && (
              <button
                type="button"
                onClick={() => onEliminar(foto.id)}
                title="Quitar foto"
                aria-label="Quitar foto"
                className="absolute top-1 right-1 p-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white shadow-xs cursor-pointer print:hidden"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}

            {onCambiarEtiqueta ? (
              <input
                type="text"
                value={foto.caption ?? ''}
                onChange={(e) => onCambiarEtiqueta(foto.id, e.target.value)}
                placeholder="Ej. Antes / Después"
                maxLength={120}
                className="w-full px-2 py-1 text-[11px] border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none"
              />
            ) : foto.caption ? (
              <p className="px-2 py-1 text-[10px] font-medium text-slate-600 dark:text-slate-300 truncate border-t border-slate-100 dark:border-slate-800">
                {foto.caption}
              </p>
            ) : null}
          </div>
        ))}
      </div>

      {zoomFoto && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 print:hidden"
          onClick={() => setZoomFoto(null)}
        >
          <div
            className="max-w-3xl w-full bg-white dark:bg-slate-900 rounded-xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {zoomFoto.caption || 'Registro fotográfico'}
                </p>
                {zoomFoto.takenAt && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Fecha: {zoomFoto.takenAt}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={zoomFoto.dataUrl}
                  download={`foto-medicina-estetica-${zoomFoto.takenAt || 'registro'}.jpg`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  Descargar
                </a>
                <button
                  type="button"
                  onClick={() => setZoomFoto(null)}
                  aria-label="Cerrar imagen"
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="bg-slate-950 flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={zoomFoto.dataUrl}
                alt={zoomFoto.caption || 'Fotografía clínica ampliada'}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export function FotoClinicaUploader({
  fotos,
  onChange,
  compacto = false,
  titulo = 'Fotografías adjuntas (Antes / Después / Control)',
}: {
  fotos: FotoClinicaItem[]
  onChange: (next: FotoClinicaItem[]) => void
  compacto?: boolean
  titulo?: string
}) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [procesando, setProcesando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSeleccion = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return
    setProcesando(true)
    setError(null)
    const { fotos: nuevas, error: err } = await procesarArchivosFoto(files, fotos.length)
    if (nuevas.length > 0) {
      onChange([...fotos, ...nuevas].slice(0, MAX_FOTOS_POR_REGISTRO))
    }
    if (err) setError(err)
    setProcesando(false)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          {titulo} ({fotos.length}/{MAX_FOTOS_POR_REGISTRO})
        </span>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={(e) => void handleSeleccion(e)}
          className="hidden"
        />
        <button
          type="button"
          disabled={procesando || fotos.length >= MAX_FOTOS_POR_REGISTRO}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/40 text-xs font-bold text-rose-800 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/50 cursor-pointer disabled:opacity-50"
        >
          {procesando ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Procesando...</span>
            </>
          ) : (
            <>
              <Camera className="w-3.5 h-3.5" />
              <span>{fotos.length > 0 ? 'Agregar más fotos' : 'Subir / Tomar foto'}</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-lg px-2.5 py-1.5">
          {error}
        </p>
      )}

      {fotos.length > 0 ? (
        <GaleriaFotosClinicas
          fotos={fotos}
          compacta={compacto}
          onEliminar={(id) => onChange(fotos.filter((f) => f.id !== id))}
          onCambiarEtiqueta={(id, caption) =>
            onChange(fotos.map((f) => (f.id === id ? { ...f, caption } : f)))
          }
        />
      ) : (
        <p className="text-[11px] text-slate-400 italic">
          JPG, PNG o WEBP. Se optimizan automáticamente al guardar para conservar nitidez sin ocupar espacio excesivo.
        </p>
      )}
    </div>
  )
}
