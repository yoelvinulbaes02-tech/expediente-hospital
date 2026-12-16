import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { obtenerContextoResidencia } from '@/lib/tenant'
import {
  fetchOneDriveFileSafely,
  importarRegistrosAResidencia,
  parseClinicalBufferOrText,
  type ImportedClinicalRecord,
} from '@/lib/residency-importer'

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024 // 10 MB

export async function POST(req: NextRequest) {
  try {
    const ctx = await obtenerContextoResidencia()
    if (!ctx?.user) {
      return NextResponse.json({ ok: false, error: 'Sesión requerida.' }, { status: 401 })
    }
    if (ctx.user.role !== 'SUPERADMIN' || ctx.user.mustChangePassword) {
      return NextResponse.json(
        { ok: false, error: 'Acceso restringido exclusivamente a SuperAdmin.' },
        { status: 403 }
      )
    }

    const ct = req.headers.get('content-type') ?? ''

    if (ct.includes('multipart/form-data')) {
      const formData = await req.formData()
      const file = formData.get('file')
      if (!(file instanceof File)) {
        return NextResponse.json(
          { ok: false, error: 'Selecciona un archivo válido (.xlsx, .docx, .csv, .txt o .json).' },
          { status: 400 }
        )
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        return NextResponse.json(
          { ok: false, error: 'El archivo supera el máximo permitido de 10 MB.' },
          { status: 400 }
        )
      }

      const buffer = Buffer.from(await file.arrayBuffer())
      const parsed = await parseClinicalBufferOrText({
        buffer,
        filename: file.name,
        contentType: file.type,
      })

      return NextResponse.json({
        ok: true,
        records: parsed.records,
        detectedFormat: parsed.detectedFormat,
        warnings: parsed.warnings,
      })
    }

    const body = (await req.json().catch(() => null)) as {
      action?: string
      oneDriveUrl?: string
      rawText?: string
      residencyId?: string
      sourceLabel?: string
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
      const parsed = await parseClinicalBufferOrText({
        buffer: downloaded.buffer,
        filename: downloaded.filename,
        contentType: downloaded.contentType,
      })
      return NextResponse.json({
        ok: true,
        records: parsed.records,
        detectedFormat: `OneDrive (${downloaded.filename} · ${parsed.detectedFormat})`,
        warnings: parsed.warnings,
      })
    }

    if (body.action === 'parse-text') {
      const rawText = String(body.rawText ?? '')
      if (!rawText.trim()) {
        return NextResponse.json(
          { ok: false, error: 'Pega el texto o tabla de guardia antes de analizar.' },
          { status: 400 }
        )
      }
      const parsed = await parseClinicalBufferOrText({ rawText })
      return NextResponse.json({
        ok: true,
        records: parsed.records,
        detectedFormat: parsed.detectedFormat,
        warnings: parsed.warnings,
      })
    }

    if (body.action === 'commit') {
      const residencyId = String(body.residencyId ?? '').trim()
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

      const result = await importarRegistrosAResidencia({
        residencyId,
        records,
        actorId: ctx.user.id,
        actorEmail: ctx.user.email,
        actorRole: String(ctx.user.role),
        sourceLabel: String(body.sourceLabel ?? 'SuperAdmin Importer').slice(0, 80),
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
