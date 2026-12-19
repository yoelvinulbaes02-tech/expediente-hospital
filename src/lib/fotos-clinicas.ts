export type FotoClinicaItem = {
  id: string
  dataUrl: string
  caption?: string
  takenAt?: string
}

export const MAX_FOTOS_POR_REGISTRO = 6
export const MAX_BASE64_FOTO_LEN = 460_000

const SAFE_IMAGE_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/

export function esDataUrlImagenSegura(val: unknown): val is string {
  if (typeof val !== 'string') return false
  const limpio = val.trim()
  if (!limpio || limpio.length > MAX_BASE64_FOTO_LEN) return false
  return SAFE_IMAGE_DATA_URL_RE.test(limpio)
}

export function sanitizarFotosClinicas(raw: unknown): FotoClinicaItem[] {
  if (!Array.isArray(raw)) return []
  const out: FotoClinicaItem[] = []
  for (const item of raw) {
    if (out.length >= MAX_FOTOS_POR_REGISTRO) break
    if (!item || typeof item !== 'object') continue
    const obj = item as Record<string, unknown>
    const dataUrl = typeof obj.dataUrl === 'string' ? obj.dataUrl.trim() : ''
    if (!esDataUrlImagenSegura(dataUrl)) continue
    const idRaw = typeof obj.id === 'string' ? obj.id.trim().slice(0, 64) : ''
    const captionRaw = typeof obj.caption === 'string' ? obj.caption.trim().slice(0, 120) : ''
    const takenAtRaw = typeof obj.takenAt === 'string' ? obj.takenAt.trim().slice(0, 32) : ''
    out.push({
      id: idRaw || `foto-${out.length + 1}-${Date.now()}`,
      dataUrl,
      ...(captionRaw ? { caption: captionRaw } : {}),
      ...(takenAtRaw ? { takenAt: takenAtRaw } : {}),
    })
  }
  return out
}

const PHOTOS_ENVELOPE_KEY = '__nexoPhotosV1'

export function codificarResultadoConFotos(
  texto: string,
  fotos: FotoClinicaItem[] | null | undefined
): string {
  const textoLimpio = (texto ?? '').trim()
  const fotosLimpias = sanitizarFotosClinicas(fotos)
  if (fotosLimpias.length === 0) {
    return textoLimpio
  }
  return JSON.stringify({
    [PHOTOS_ENVELOPE_KEY]: 1,
    text: textoLimpio,
    photos: fotosLimpias,
  })
}

export function decodificarResultadoConFotos(raw?: string | null): {
  text: string
  photos: FotoClinicaItem[]
} {
  const s = (raw ?? '').trim()
  if (!s) return { text: '', photos: [] }
  if (s.startsWith('{') && s.includes(`"${PHOTOS_ENVELOPE_KEY}"`)) {
    try {
      const parsed = JSON.parse(s) as Record<string, unknown>
      if (parsed && typeof parsed === 'object' && parsed[PHOTOS_ENVELOPE_KEY] === 1) {
        return {
          text: typeof parsed.text === 'string' ? parsed.text : '',
          photos: sanitizarFotosClinicas(parsed.photos),
        }
      }
    } catch {
      // Continuar como texto plano si el JSON no es válido
    }
  }
  return { text: s, photos: [] }
}
