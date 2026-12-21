import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { obtenerContextoResidencia } from '@/lib/tenant'
import { extraerAreasMedicinaInterna } from '@/lib/medicina-interna-constants'
import { verificarAccesoImportador } from '@/lib/importer-permissions'
import {
  fetchOneDriveFileSafely,
  importarRegistrosAResidencia,
  parseClinicalBufferOrText,
  type ImportedClinicalRecord,
} from '@/lib/residency-importer'
import {
  extraerRegistrosClinicosConIA,
  isGeminiImporterConfigured,
  type AiMediaInput,
} from '@/lib/importer-ai'

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024 // 10 MB por archivo
const MAX_MULTI_FILES = 10

export const maxDuration = 300
export const dynamic = 'force-dynamic'

const IMAGE_MIME_MAP: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  heif: 'image/heif',
}

function getFileExtension(name: string): string {
  return (name.split('.').pop() ?? '').toLowerCase()
}

function isImageFile(file: File): boolean {
  const ext = getFileExtension(file.name)
  return file.type.startsWith('image/') || Boolean(IMAGE_MIME_MAP[ext])
}

function isPdfFile(file: File): boolean {
  const ext = getFileExtension(file.name)
  return file.type === 'application/pdf' || ext === 'pdf'
}

function resolveMimeType(file: File): string {
  const rawType = (file.type || '').split(';')[0].trim().toLowerCase()
  if (rawType === 'image/jpg') return 'image/jpeg'
  if (rawType && rawType !== 'application/octet-stream') return rawType
  const ext = getFileExtension(file.name)
  if (ext === 'pdf') return 'application/pdf'
  return IMAGE_MIME_MAP[ext] ?? 'image/jpeg'
}

async function resolveResidencyContext(
  residencyId?: string | null,
  knownResidency?: { id: string; interfaceMode: unknown; surgicalStatsExtra: unknown } | null
) {
  if (!residencyId) return { interfaceMode: undefined, areasDisponibles: undefined }
  const res =
    knownResidency && knownResidency.id === residencyId
      ? knownResidency
      : await prisma.residency
          .findUnique({
            where: { id: residencyId },
            select: { id: true, interfaceMode: true, surgicalStatsExtra: true },
          })
          .catch(() => null)
  if (!res) return { interfaceMode: undefined, areasDisponibles: undefined }
  const modeStr = String(res.interfaceMode)
  return {
    interfaceMode: modeStr,
    areasDisponibles:
      modeStr === 'MEDICINA_INTERNA'
        ? extraerAreasMedicinaInterna(res.surgicalStatsExtra)
        : undefined,
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await obtenerContextoResidencia()
    if (!ctx?.user) {
      return NextResponse.json({ ok: false, error: 'Sesión requerida.' }, { status: 401 })
    }
    if (ctx.adminSoloGestion) {
      return NextResponse.json(
        {
          ok: false,
          error:
            'Tu cuenta de Administrador en residencias con más de 2 usuarios es solo para gestión (usuarios, auditoría y pagos grupales). No puedes modificar pacientes ni expedientes.',
        },
        { status: 403 }
      )
    }
    const perm = await verificarAccesoImportador(ctx)
    if (!perm.allowed) {
      const errorText =
        perm.reason === 'password_change_required'
          ? 'Debes cambiar tu contraseña antes de continuar.'
          : perm.reason === 'subscription_blocked'
            ? 'Tu suscripción está suspendida o vencida. Renuévala para importar registros.'
            : 'No tienes permiso habilitado para usar el importador clínico.'
      return NextResponse.json({ ok: false, error: errorText }, { status: 403 })
    }

    const ct = req.headers.get('content-type') ?? ''

    if (ct.includes('multipart/form-data')) {
      const formData = await req.formData()
      const rawFiles = [
        ...formData.getAll('files'),
        ...formData.getAll('file'),
      ].filter((f): f is File => f instanceof File && f.size > 0)

      if (rawFiles.length === 0) {
        return NextResponse.json(
          {
            ok: false,
            error:
              'Selecciona uno o más archivos válidos (imágenes JPG/PNG/WebP, PDF, Excel .xlsx, Word .docx, CSV o TXT).',
          },
          { status: 400 }
        )
      }

      if (rawFiles.length > MAX_MULTI_FILES) {
        return NextResponse.json(
          { ok: false, error: `Puedes subir un máximo de ${MAX_MULTI_FILES} archivos a la vez.` },
          { status: 400 }
        )
      }

      for (const f of rawFiles) {
        if (f.size > MAX_UPLOAD_BYTES) {
          return NextResponse.json(
            { ok: false, error: `El archivo "${f.name}" supera el máximo permitido de 10 MB.` },
            { status: 400 }
          )
        }
      }

      const requestedResidencyId = String(formData.get('residencyId') ?? '').trim() || undefined
      const residencyId = perm.isSuperAdmin ? requestedResidencyId : perm.lockedResidencyId
      const forceAi = String(formData.get('forceAi') ?? '') === '1'
      const wantsStream = String(formData.get('stream') ?? '') === '1'

      const processMultipartFiles = async (
        onProgress?: () => void,
        onStatus?: (stage: string) => void
      ) => {
        const mediaFiles = rawFiles.filter((f) => isImageFile(f) || isPdfFile(f))
        const docFiles = rawFiles.filter((f) => !isImageFile(f) && !isPdfFile(f))

        onStatus?.('Preparando imagen y contexto...')
        const [resInfo, mediaInputs] = await Promise.all([
          resolveResidencyContext(residencyId, ctx.residency),
          Promise.all(
            mediaFiles.map(async (mf): Promise<AiMediaInput> => {
              const buf = Buffer.from(await mf.arrayBuffer())
              return {
                base64: buf.toString('base64'),
                mimeType: resolveMimeType(mf),
                filename: mf.name,
                kind: isPdfFile(mf) ? 'document' : 'image',
              }
            })
          ),
        ])

        const combinedRecords: ImportedClinicalRecord[] = []
        const combinedWarnings: string[] = []
        const formatLabels: string[] = []

        // 1. Procesar imágenes y/o PDFs con Gemini Vision
        if (mediaInputs.length > 0) {
          const aiRes = await extraerRegistrosClinicosConIA({
            media: mediaInputs,
            targetInterfaceMode: resInfo.interfaceMode,
            areasDisponibles: resInfo.areasDisponibles,
            onProgress,
            onStatus,
          })
          combinedRecords.push(...aiRes.records)
          combinedWarnings.push(...aiRes.warnings)
          formatLabels.push(
            `Reconocimiento IA (${mediaFiles.length} ${
              mediaFiles.length === 1 ? 'imagen/PDF' : 'imágenes/PDFs'
            })`
          )
        }

        // 2. Procesar archivos estructurados (Word/Excel/CSV/TXT/JSON)
        for (const df of docFiles) {
          onStatus?.(`Leyendo archivo ${df.name}...`)
          const buffer = Buffer.from(await df.arrayBuffer())
          const parsed = await parseClinicalBufferOrText({
            buffer,
            filename: df.name,
            contentType: df.type,
          })

          if (
            (forceAi || parsed.records.length === 0) &&
            parsed.plainTextFallback?.trim() &&
            isGeminiImporterConfigured()
          ) {
            const aiDoc = await extraerRegistrosClinicosConIA({
              rawText: parsed.plainTextFallback,
              targetInterfaceMode: resInfo.interfaceMode,
              areasDisponibles: resInfo.areasDisponibles,
              onProgress,
              onStatus,
            })
            if (aiDoc.records.length > 0) {
              combinedRecords.push(...aiDoc.records)
              combinedWarnings.push(...aiDoc.warnings)
              formatLabels.push(`${parsed.detectedFormat} + IA`)
              continue
            }
          }

          combinedRecords.push(...parsed.records)
          combinedWarnings.push(...parsed.warnings)
          formatLabels.push(parsed.detectedFormat)
        }

        return {
          ok: true as const,
          records: combinedRecords,
          detectedFormat: formatLabels.join(' · ') || 'Archivo',
          warnings: combinedWarnings,
        }
      }

      if (wantsStream) {
        const encoder = new TextEncoder()
        const stream = new ReadableStream({
          async start(controller) {
            const emit = (payload: Record<string, unknown>) => {
              try {
                controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`))
              } catch {
                // Stream ya cerrado por el cliente
              }
            }

            // Primer byte inmediato + latidos cada 1.5s para evitar timeout en Vercel
            let lastPingAt = Date.now()
            emit({ type: 'ping' })
            const heartbeat = setInterval(() => {
              lastPingAt = Date.now()
              emit({ type: 'ping' })
            }, 1500)

            const emitThrottledPing = () => {
              const now = Date.now()
              if (now - lastPingAt >= 400) {
                lastPingAt = now
                emit({ type: 'ping' })
              }
            }

            try {
              const result = await processMultipartFiles(emitThrottledPing, (stage) =>
                emit({ type: 'status', stage })
              )
              emit({ type: 'result', ...result })
            } catch (streamErr) {
              const msg =
                streamErr instanceof Error && streamErr.message.trim()
                  ? streamErr.message
                  : 'Ocurrió un error al procesar las imágenes.'
              emit({ type: 'result', ok: false, error: msg })
            } finally {
              clearInterval(heartbeat)
              try {
                controller.close()
              } catch {
                // Ignorar cierre duplicado
              }
            }
          },
        })

        return new Response(stream, {
          status: 200,
          headers: {
            'Content-Type': 'application/x-ndjson; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            'X-Accel-Buffering': 'no',
          },
        })
      }

      const result = await processMultipartFiles()
      return NextResponse.json(result)
    }

    const body = (await req.json().catch(() => null)) as {
      action?: string
      oneDriveUrl?: string
      rawText?: string
      residencyId?: string
      sourceLabel?: string
      defaultAreaMI?: string
      useAi?: boolean
      records?: ImportedClinicalRecord[]
    } | null

    if (!body?.action) {
      return NextResponse.json({ ok: false, error: 'Acción inválida.' }, { status: 400 })
    }

    if (body.action === 'parse-onedrive') {
      const url = String(body.oneDriveUrl ?? '').trim()
      if (!url) {
        return NextResponse.json(
          { ok: false, error: 'Pega un enlace de OneDrive o SharePoint.' },
          { status: 400 }
        )
      }
      const downloaded = await fetchOneDriveFileSafely(url)
      const targetResId = perm.isSuperAdmin ? body.residencyId : perm.lockedResidencyId
      const resInfo = await resolveResidencyContext(targetResId)

      const lowerCt = downloaded.contentType.toLowerCase()
      const lowerExt = getFileExtension(downloaded.filename)
      if (lowerCt.startsWith('image/') || lowerCt === 'application/pdf' || lowerExt === 'pdf' || IMAGE_MIME_MAP[lowerExt]) {
        const aiRes = await extraerRegistrosClinicosConIA({
          media: [
            {
              base64: downloaded.buffer.toString('base64'),
              mimeType:
                lowerCt && lowerCt !== 'application/octet-stream'
                  ? downloaded.contentType
                  : lowerExt === 'pdf'
                    ? 'application/pdf'
                    : IMAGE_MIME_MAP[lowerExt] ?? 'image/jpeg',
              filename: downloaded.filename,
              kind: lowerExt === 'pdf' || lowerCt === 'application/pdf' ? 'document' : 'image',
            },
          ],
          targetInterfaceMode: resInfo.interfaceMode,
          areasDisponibles: resInfo.areasDisponibles,
        })
        return NextResponse.json({
          ok: true,
          records: aiRes.records,
          detectedFormat: `OneDrive (${downloaded.filename} · IA)`,
          warnings: aiRes.warnings,
        })
      }

      const parsed = await parseClinicalBufferOrText({
        buffer: downloaded.buffer,
        filename: downloaded.filename,
        contentType: downloaded.contentType,
      })

      if (
        (body.useAi || parsed.records.length === 0) &&
        parsed.plainTextFallback?.trim() &&
        isGeminiImporterConfigured()
      ) {
        const aiRes = await extraerRegistrosClinicosConIA({
          rawText: parsed.plainTextFallback,
          targetInterfaceMode: resInfo.interfaceMode,
          areasDisponibles: resInfo.areasDisponibles,
        })
        if (aiRes.records.length > 0) {
          return NextResponse.json({
            ok: true,
            records: aiRes.records,
            detectedFormat: `OneDrive (${downloaded.filename} · ${parsed.detectedFormat} + IA)`,
            warnings: aiRes.warnings,
          })
        }
      }

      return NextResponse.json({
        ok: true,
        records: parsed.records,
        detectedFormat: `OneDrive (${downloaded.filename} · ${parsed.detectedFormat})`,
        warnings: parsed.warnings,
      })
    }

    if (body.action === 'parse-text' || body.action === 'parse-ai-text') {
      const rawText = String(body.rawText ?? '')
      if (!rawText.trim()) {
        return NextResponse.json(
          { ok: false, error: 'Pega el texto o tabla de guardia antes de analizar.' },
          { status: 400 }
        )
      }

      const targetResId = perm.isSuperAdmin ? body.residencyId : perm.lockedResidencyId
      const resInfo = await resolveResidencyContext(targetResId)

      if (body.action === 'parse-ai-text' || body.useAi) {
        const aiRes = await extraerRegistrosClinicosConIA({
          rawText,
          targetInterfaceMode: resInfo.interfaceMode,
          areasDisponibles: resInfo.areasDisponibles,
        })
        return NextResponse.json({
          ok: true,
          records: aiRes.records,
          detectedFormat: 'Texto clínico ordenado con IA',
          warnings: aiRes.warnings,
        })
      }

      const parsed = await parseClinicalBufferOrText({ rawText })
      if (parsed.records.length === 0 && isGeminiImporterConfigured()) {
        const aiRes = await extraerRegistrosClinicosConIA({
          rawText,
          targetInterfaceMode: resInfo.interfaceMode,
          areasDisponibles: resInfo.areasDisponibles,
        })
        if (aiRes.records.length > 0) {
          return NextResponse.json({
            ok: true,
            records: aiRes.records,
            detectedFormat: 'Texto clínico reconocido con IA',
            warnings: aiRes.warnings,
          })
        }
      }

      return NextResponse.json({
        ok: true,
        records: parsed.records,
        detectedFormat: parsed.detectedFormat,
        warnings: parsed.warnings,
      })
    }

    if (body.action === 'commit') {
      const requestedResidencyId = String(body.residencyId ?? '').trim()
      const residencyId = perm.isSuperAdmin ? requestedResidencyId : perm.lockedResidencyId
      const records = Array.isArray(body.records) ? body.records : []
      if (!residencyId) {
        return NextResponse.json(
          { ok: false, error: 'Selecciona la residencia o interfaz de destino.' },
          { status: 400 }
        )
      }
      if (records.length === 0) {
        return NextResponse.json(
          { ok: false, error: 'Agrega o analiza al menos un paciente antes de importar.' },
          { status: 400 }
        )
      }

      const rawLabel = String(body.sourceLabel ?? '').trim()
      const effectiveSourceLabel = perm.isSuperAdmin
        ? (rawLabel || 'SuperAdmin Importer').slice(0, 80)
        : `Delegado (${ctx.user.email})${rawLabel ? ` · ${rawLabel}` : ''}`.slice(0, 80)

      const result = await importarRegistrosAResidencia({
        residencyId,
        records,
        actorId: ctx.user.id,
        actorEmail: ctx.user.email,
        actorRole: String(ctx.user.role),
        sourceLabel: effectiveSourceLabel,
        defaultAreaMI: body.defaultAreaMI ? String(body.defaultAreaMI).trim() : undefined,
      })

      revalidatePath('/dashboard')
      revalidatePath('/dashboard/plataforma')

      return NextResponse.json({
        ok: true,
        ...result,
      })
    }

    return NextResponse.json({ ok: false, error: 'Acción no reconocida.' }, { status: 400 })
  } catch (err) {
    console.error('[api/plataforma/import]', err)
    const msg =
      err instanceof Error
        ? err.message
        : 'Ocurrió un error al procesar la importación.'
    return NextResponse.json({ ok: false, error: msg }, { status: 400 })
  }
}
