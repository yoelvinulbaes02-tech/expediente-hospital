import { obtenerContextoResidencia } from '@/lib/tenant'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import Link from 'next/link'
import { TablaAuditoria } from '@/components/TablaAuditoria'

export default async function AuditoriaPage({
  searchParams,
}: {
  searchParams: Promise<{ desde?: string; hasta?: string; q?: string; resId?: string }>
}) {
  const ctx = await obtenerContextoResidencia()
  if (!ctx?.user) redirect('/login')
  if (ctx.user.mustChangePassword) redirect('/dashboard/perfil?force=true')

  const userRole = String(ctx.user.role)
  if (userRole !== 'ADMIN' && userRole !== 'SUPERADMIN') redirect('/dashboard')

  const { desde, hasta, q, resId } = await searchParams
  const esSuperAdmin = userRole === 'SUPERADMIN'
  const resIdFiltro = esSuperAdmin && resId ? resId.trim() : ''

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = {}

  if (!esSuperAdmin && ctx.residency) {
    where.actor = { residencyId: ctx.residency.id }
  }

  if (desde || hasta) {
    const filtroFecha: { gte?: Date; lte?: Date } = {}
    if (desde) {
      const d = new Date(`${desde}T00:00:00-04:00`)
      if (!Number.isNaN(d.getTime())) filtroFecha.gte = d
    }
    if (hasta) {
      const h = new Date(`${hasta}T23:59:59-04:00`)
      if (!Number.isNaN(h.getTime())) filtroFecha.lte = h
    }
    if (filtroFecha.gte || filtroFecha.lte) {
      where.serverTs = filtroFecha
    }
  }

  if (resIdFiltro) {
    const [pacientesRes, episodiosRes] = await Promise.all([
      prisma.patient.findMany({ where: { residencyId: resIdFiltro }, select: { id: true } }),
      prisma.episode.findMany({ where: { residencyId: resIdFiltro }, select: { id: true } }),
    ])
    const pIds = pacientesRes.map((p) => p.id)
    const eIds = episodiosRes.map((e) => e.id)

    where.AND = [
      ...(Array.isArray(where.AND) ? where.AND : []),
      {
        OR: [
          { actor: { residencyId: resIdFiltro } },
          ...(pIds.length > 0 ? [{ patientId: { in: pIds } }] : []),
          ...(eIds.length > 0 ? [{ episodeId: { in: eIds } }] : []),
          { entity: { startsWith: 'residency' }, entityId: resIdFiltro },
        ],
      },
    ]
  }

  if (q) {
    const searchOr = [
      { action: { contains: q, mode: 'insensitive' } },
      { entity: { contains: q, mode: 'insensitive' } },
      { reason: { contains: q, mode: 'insensitive' } },
      { actorRole: { contains: q, mode: 'insensitive' } },
      { actor: { fullName: { contains: q, mode: 'insensitive' } } },
      { actor: { email: { contains: q, mode: 'insensitive' } } },
      ...(esSuperAdmin
        ? [{ actor: { residency: { name: { contains: q, mode: 'insensitive' } } } }]
        : []),
    ]
    where.AND = [...(Array.isArray(where.AND) ? where.AND : []), { OR: searchOr }]
  }

  const limite = desde || hasta || q || resIdFiltro ? 1000 : 300

  const [rawLogs, todasResidencias] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      take: limite,
      orderBy: { seq: 'desc' },
      include: {
        actor: {
          select: {
            fullName: true,
            email: true,
            residencyId: true,
            residency: { select: { id: true, name: true } },
          },
        },
      },
    }),
    esSuperAdmin
      ? prisma.residency.findMany({
          select: { id: true, name: true },
          orderBy: { name: 'asc' },
        })
      : Promise.resolve([]),
  ])

  const mapaResidenciaPorId = new Map<string, string>()
  const mapaPacienteResidencia = new Map<string, string>()
  const mapaEpisodioResidencia = new Map<string, string>()

  if (esSuperAdmin && rawLogs.length > 0) {
    todasResidencias.forEach((r) => mapaResidenciaPorId.set(r.id, r.name))

    const patientIds = Array.from(
      new Set(rawLogs.map((l) => l.patientId).filter((id): id is string => Boolean(id)))
    )
    const episodeIds = Array.from(
      new Set(rawLogs.map((l) => l.episodeId).filter((id): id is string => Boolean(id)))
    )

    const [pacientesLookup, episodiosLookup] = await Promise.all([
      patientIds.length > 0
        ? prisma.patient.findMany({
            where: { id: { in: patientIds } },
            select: { id: true, residency: { select: { name: true } } },
          })
        : Promise.resolve([]),
      episodeIds.length > 0
        ? prisma.episode.findMany({
            where: { id: { in: episodeIds } },
            select: { id: true, residency: { select: { name: true } } },
          })
        : Promise.resolve([]),
    ])

    pacientesLookup.forEach((p) => {
      if (p.residency?.name) mapaPacienteResidencia.set(p.id, p.residency.name)
    })
    episodiosLookup.forEach((ep) => {
      if (ep.residency?.name) mapaEpisodioResidencia.set(ep.id, ep.residency.name)
    })
  }

  const resolverNombreResidencia = (log: (typeof rawLogs)[number]): string | undefined => {
    if (!esSuperAdmin) return undefined
    if (log.patientId && mapaPacienteResidencia.has(log.patientId)) {
      return mapaPacienteResidencia.get(log.patientId)
    }
    if (log.episodeId && mapaEpisodioResidencia.has(log.episodeId)) {
      return mapaEpisodioResidencia.get(log.episodeId)
    }
    if (log.entity.startsWith('residency') && log.entityId && mapaResidenciaPorId.has(log.entityId)) {
      return mapaResidenciaPorId.get(log.entityId)
    }
    if (log.newValue && typeof log.newValue === 'object' && !Array.isArray(log.newValue)) {
      const nv = log.newValue as Record<string, unknown>
      if (typeof nv.residencyId === 'string' && mapaResidenciaPorId.has(nv.residencyId)) {
        return mapaResidenciaPorId.get(nv.residencyId)
      }
      if (typeof nv.residencyName === 'string' && nv.residencyName.trim()) {
        return nv.residencyName.trim()
      }
    }
    if (log.actor?.residency?.name) {
      return log.actor.residency.name
    }
    return 'Plataforma Global (SuperAdmin)'
  }

  const logs = rawLogs.map((log) => ({
    id: String(log.id),
    seq: Number(log.seq),
    action: log.action,
    entity: log.entity,
    entityId: log.entityId,
    patientId: log.patientId,
    episodeId: log.episodeId,
    actorId: log.actorId,
    actorRole: log.actorRole,
    actorName: log.actor?.fullName || log.actor?.email || 'Sistema',
    residencyName: resolverNombreResidencia(log),
    reason: log.reason,
    entryHash: log.entryHash,
    serverTs: log.serverTs.toISOString(),
  }))

  const bloqueadoPorSuscripcion = !ctx.esSuperAdmin && Boolean(ctx.suscripcion?.bloqueada)

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 p-4 md:p-8 transition-colors duration-300">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-200 dark:border-slate-700 pb-4">
          <div>
            <Link
              href={esSuperAdmin ? '/dashboard/plataforma' : '/dashboard'}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline mb-1 inline-block"
            >
              ← Volver al Dashboard
            </Link>
            <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight">
              Registro de Auditoría
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {ctx.residency ? `${ctx.residency.name} · ` : ''}
              {desde || hasta || resIdFiltro
                ? `Mostrando registros filtrados (${logs.length} movimientos encontrados)`
                : `Historial inmutable de acciones clínicas (últimos ${logs.length} movimientos)`}
            </p>
          </div>
        </div>

        {bloqueadoPorSuscripcion && (
          <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-900 dark:text-red-200 px-4 py-3 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <p className="font-medium">
              La suscripción está vencida o suspendida. Puedes consultar el registro en pantalla, pero la exportación masiva (CSV/Excel) está bloqueada hasta regularizar el pago.
            </p>
            <Link
              href="/dashboard/suscripcion"
              className="shrink-0 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-center"
            >
              Renovar suscripción →
            </Link>
          </div>
        )}

        <TablaAuditoria
          logs={logs}
          fechaDesde={desde || ''}
          fechaHasta={hasta || ''}
          queryInicial={q || ''}
          resIdInicial={resIdFiltro}
          residenciasFiltro={todasResidencias}
          mostrarResidencia={esSuperAdmin}
          bloqueadoPorSuscripcion={bloqueadoPorSuscripcion}
        />
      </div>
    </div>
  )
}