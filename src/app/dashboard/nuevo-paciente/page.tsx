import { prisma } from '@/lib/prisma'
import { obtenerContextoResidencia } from '@/lib/tenant'
import { redirect } from 'next/navigation'
import {
  NuevoPacienteForm,
  type PacientePrevioReingreso,
} from '@/components/NuevoPacienteForm'
import {
  extraerAreasMedicinaInterna,
  normalizarTextoAreaMI,
} from '@/lib/medicina-interna-constants'
import {
  esResidenciaHRJPPEnDb,
  obtenerSiguienteNumeroExpedienteHRJPP,
} from '@/lib/hrjpp-expediente'

export default async function NuevoPacientePage({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string; area?: string }>
}) {
  const ctx = await obtenerContextoResidencia()
  if (!ctx?.user) redirect('/login')
  if (ctx.user.mustChangePassword) redirect('/dashboard/perfil?force=true')
  if (!ctx.residency) redirect('/dashboard')
  if (ctx.adminSoloGestion) redirect('/dashboard')

  const { tipo, area } = await searchParams
  const tipoInicial = tipo === 'interconsulta' ? 'interconsulta' : 'propio'
  const esMedicinaInterna = ctx.interfaceMode === 'MEDICINA_INTERNA'
  const areasMedicinaInterna = esMedicinaInterna
    ? extraerAreasMedicinaInterna(ctx.residency.surgicalStatsExtra)
    : []
  const areaInicial =
    esMedicinaInterna && area
      ? areasMedicinaInterna.find(
          (a) => normalizarTextoAreaMI(a) === normalizarTextoAreaMI(area)
        ) ?? areasMedicinaInterna[0] ?? ''
      : areasMedicinaInterna[0] ?? ''

  const esAutoExpediente = await esResidenciaHRJPPEnDb(ctx.residency)
  const siguienteExpediente = esAutoExpediente
    ? await obtenerSiguienteNumeroExpedienteHRJPP(ctx.residency.id)
    : ''

  const pacientesCerradosDb = await prisma.patient
    .findMany({
      where: {
        residencyId: ctx.residency.id,
        episodes: {
          some: { status: 'closed' },
          none: { status: 'active' },
        },
      },
      select: {
        id: true,
        expedienteNumber: true,
        firstName: true,
        lastName: true,
        age: true,
        sex: true,
        cedula: true,
        episodes: {
          where: { status: 'closed' },
          orderBy: [{ updatedAt: 'desc' }, { admissionDate: 'desc' }],
          take: 1,
          select: {
            id: true,
            admissionDate: true,
            updatedAt: true,
            primaryDiagnosis: true,
            chiefComplaint: true,
            dischargeType: true,
          },
        },
        allergies: {
          where: { status: 'evaluada' },
          orderBy: { createdAt: 'desc' },
          select: { allergen: true },
          take: 8,
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: 400,
    })
    .catch(() => [])

  const pacientesPrevios: PacientePrevioReingreso[] = pacientesCerradosDb.map((p) => {
    const ultimoEp = p.episodes[0]
    const alergiasUnicas = Array.from(
      new Set(p.allergies.map((a) => a.allergen.trim()).filter(Boolean))
    )
    return {
      id: p.id,
      expedienteNumber: p.expedienteNumber,
      firstName: p.firstName,
      lastName: p.lastName,
      age: p.age,
      sex: p.sex,
      cedula: p.cedula,
      ultimoIngresoId: ultimoEp?.id ?? null,
      ultimoIngresoFecha: ultimoEp
        ? ultimoEp.admissionDate.toLocaleDateString('es-DO', {
            timeZone: 'America/Santo_Domingo',
          })
        : null,
      ultimoEgresoFecha: ultimoEp
        ? ultimoEp.updatedAt.toLocaleDateString('es-DO', {
            timeZone: 'America/Santo_Domingo',
          })
        : null,
      ultimoDiagnostico:
        ultimoEp?.primaryDiagnosis || ultimoEp?.chiefComplaint || null,
      alergiasConocidas: alergiasUnicas,
    }
  })

  return (
    <NuevoPacienteForm
      interfaceMode={String(ctx.interfaceMode ?? 'HOSPITALIZACION')}
      residencyName={ctx.residency.name}
      tipoInicial={tipoInicial}
      ahoraIso={new Date().toISOString()}
      pacientesPrevios={pacientesPrevios}
      areasMedicinaInterna={areasMedicinaInterna}
      areaInicial={areaInicial}
      esAutoExpediente={esAutoExpediente}
      siguienteExpediente={siguienteExpediente}
    />
  )
}