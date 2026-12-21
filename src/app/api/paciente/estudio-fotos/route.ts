import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { logAudit } from '@/lib/audit'
import { ROLES_CLINICOS } from '@/lib/permisos'
import { obtenerContextoResidencia, verificarEscrituraResidencia } from '@/lib/tenant'
import {
  MAX_FOTOS_POR_REGISTRO,
  codificarResultadoConFotos,
  decodificarResultadoConFotos,
  sanitizarFotosClinicas,
} from '@/lib/fotos-clinicas'

function origenCoincideConHost(req: NextRequest): boolean {
  const origin = req.headers.get('origin')
  if (!origin) return true
  const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '')
    .split(',')[0]
    .trim()
    .toLowerCase()
  if (!host) return true
  try {
    return new URL(origin).host.toLowerCase() === host
  } catch {
    return false
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!origenCoincideConHost(req)) {
      return NextResponse.json(
        { ok: false, error: 'Origen de solicitud no autorizado.' },
        { status: 403 }
      )
    }

    const ctx = await obtenerContextoResidencia()
    if (!ctx?.user) {
      return NextResponse.json({ ok: false, error: 'Sesión requerida.' }, { status: 401 })
    }
    if (ctx.user.mustChangePassword) {
      return NextResponse.json(
        { ok: false, error: 'Debes cambiar tu contraseña temporal antes de continuar.' },
        { status: 403 }
      )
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
    if (!ROLES_CLINICOS.includes(ctx.user.role)) {
      return NextResponse.json(
        { ok: false, error: 'No tienes permisos clínicos para guardar fotografías.' },
        { status: 403 }
      )
    }

    const body = (await req.json().catch(() => null)) as {
      action?: unknown
      episodeId?: unknown
      studyId?: unknown
      studyType?: unknown
      title?: unknown
      studyDate?: unknown
      result?: unknown
      photos?: unknown
      photoId?: unknown
    } | null

    const action = typeof body?.action === 'string' ? body.action.trim() : 'create'
    const episodeId = typeof body?.episodeId === 'string' ? body.episodeId.trim() : ''
    if (!episodeId) {
      return NextResponse.json({ ok: false, error: 'Falta el episodio del paciente.' }, { status: 400 })
    }

    const episode = await prisma.episode.findUnique({
      where: { id: episodeId },
      select: {
        id: true,
        residencyId: true,
        patientId: true,
        status: true,
      },
    })

    if (!episode) {
      return NextResponse.json({ ok: false, error: 'Expediente no encontrado.' }, { status: 404 })
    }

    if (!ctx.esSuperAdmin && episode.residencyId !== ctx.residency?.id) {
      return NextResponse.json(
        { ok: false, error: 'No tienes acceso a este expediente.' },
        { status: 403 }
      )
    }

    if (episode.status !== 'ACTIVE') {
      return NextResponse.json(
        { ok: false, error: 'Este expediente está cerrado en modo solo lectura.' },
        { status: 403 }
      )
    }

    const escritura = await verificarEscrituraResidencia(episode.residencyId, ctx.user.id)
    if (!escritura.ok) {
      return NextResponse.json(
        { ok: false, error: escritura.error || 'No se permiten modificaciones en este plan.' },
        { status: 403 }
      )
    }

    if (action === 'append') {
      const studyId = typeof body?.studyId === 'string' ? body.studyId.trim() : ''
      const nuevasFotos = sanitizarFotosClinicas(body?.photos)
      if (!studyId || nuevasFotos.length === 0) {
        return NextResponse.json(
          { ok: false, error: 'Selecciona al menos una fotografía válida.' },
          { status: 400 }
        )
      }

      const estudio = await prisma.studyReport.findFirst({
        where: { id: studyId, episodeId },
        select: { id: true, result: true, title: true },
      })
      if (!estudio) {
        return NextResponse.json({ ok: false, error: 'Registro fotográfico no encontrado.' }, { status: 404 })
      }

      const decoded = decodificarResultadoConFotos(estudio.result)
      const combinadas = [...decoded.photos, ...nuevasFotos].slice(0, MAX_FOTOS_POR_REGISTRO)
      const encoded = codificarResultadoConFotos(decoded.text, combinadas)

      await prisma.studyReport.update({
        where: { id: estudio.id },
        data: { result: encoded },
      })

      await logAudit({
        actorId: ctx.user.id,
        actorRole: String(ctx.user.role),
        action: 'update',
        entity: 'study_report',
        entityId: estudio.id,
        patientId: episode.patientId,
        episodeId,
        newValue: { titulo: estudio.title, totalFotos: combinadas.length },
        reason: 'Fotografías agregadas al registro fotográfico',
      })

      revalidatePath(`/dashboard/paciente/${episodeId}`)
      return NextResponse.json({ ok: true, studyId: estudio.id, totalFotos: combinadas.length })
    }

    if (action === 'delete_photo') {
      const studyId = typeof body?.studyId === 'string' ? body.studyId.trim() : ''
      const photoId = typeof body?.photoId === 'string' ? body.photoId.trim() : ''
      if (!studyId || !photoId) {
        return NextResponse.json(
          { ok: false, error: 'Falta el identificador de la foto.' },
          { status: 400 }
        )
      }

      const estudio = await prisma.studyReport.findFirst({
        where: { id: studyId, episodeId },
        select: { id: true, result: true, title: true },
      })
      if (!estudio) {
        return NextResponse.json({ ok: false, error: 'Registro fotográfico no encontrado.' }, { status: 404 })
      }

      const decoded = decodificarResultadoConFotos(estudio.result)
      const restantes = decoded.photos.filter((f) => f.id !== photoId)
      const encoded = codificarResultadoConFotos(decoded.text, restantes)

      await prisma.studyReport.update({
        where: { id: estudio.id },
        data: { result: encoded },
      })

      await logAudit({
        actorId: ctx.user.id,
        actorRole: String(ctx.user.role),
        action: 'update',
        entity: 'study_report',
        entityId: estudio.id,
        patientId: episode.patientId,
        episodeId,
        newValue: { titulo: estudio.title, totalFotos: restantes.length },
        reason: 'Fotografía eliminada del registro fotográfico',
      })

      revalidatePath(`/dashboard/paciente/${episodeId}`)
      return NextResponse.json({ ok: true, studyId: estudio.id, totalFotos: restantes.length })
    }

    // action === 'create'
    const studyType = typeof body?.studyType === 'string' ? body.studyType.trim().slice(0, 80) : 'Fotografía Clínica'
    const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 160) : ''
    const resultText = typeof body?.result === 'string' ? body.result.trim().slice(0, 4000) : ''
    const fechaStr = typeof body?.studyDate === 'string' ? body.studyDate.trim() : ''
    const photos = sanitizarFotosClinicas(body?.photos)

    if (!title) {
      return NextResponse.json(
        { ok: false, error: 'Escribe el título o descripción del control fotográfico.' },
        { status: 400 }
      )
    }
    if (!resultText && photos.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'Adjunta al menos una foto o escribe los hallazgos.' },
        { status: 400 }
      )
    }

    const studyDate = fechaStr ? new Date(`${fechaStr}T12:00:00-04:00`) : new Date()
    if (Number.isNaN(studyDate.getTime())) {
      return NextResponse.json({ ok: false, error: 'La fecha indicada no es válida.' }, { status: 400 })
    }

    const encoded = codificarResultadoConFotos(resultText || 'Registro fotográfico adjunto.', photos)
    const creado = await prisma.studyReport.create({
      data: {
        episodeId,
        studyType: studyType || 'Fotografía Clínica',
        title,
        studyDate,
        result: encoded,
        createdBy: ctx.user.email,
      },
      select: { id: true },
    })

    await logAudit({
      actorId: ctx.user.id,
      actorRole: String(ctx.user.role),
      action: 'create',
      entity: 'study_report',
      entityId: creado.id,
      patientId: episode.patientId,
      episodeId,
      newValue: { tipo: studyType, titulo: title, totalFotos: photos.length },
      reason: 'Registro fotográfico guardado en Medicina Estética',
    })

    revalidatePath(`/dashboard/paciente/${episodeId}`)
    return NextResponse.json({ ok: true, studyId: creado.id, totalFotos: photos.length })
  } catch (err) {
    console.error('[api/paciente/estudio-fotos]', err)
    return NextResponse.json(
      { ok: false, error: 'No se pudo guardar el registro fotográfico.' },
      { status: 500 }
    )
  }
}
