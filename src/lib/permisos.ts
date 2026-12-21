import { prisma } from '@/lib/prisma'
import { obtenerContextoResidencia, verificarEscrituraResidencia } from '@/lib/tenant'
import { redirect } from 'next/navigation'

// TIPADO COMO readonly string[] PARA PERMITIR VALIDACIONES DE ROLES (INCLUYENDO ADMIN Y STRINGS)
export const ROLES_MEDICOS: readonly string[] = ['DOCTOR', 'RESIDENT']
export const ROLES_CLINICOS: readonly string[] = ['SUPERADMIN', 'ADMIN', 'DOCTOR', 'RESIDENT', 'NURSE', 'LAB']

export type Permisos = {
  activo: boolean
  esAdmin: boolean
  esMedico: boolean
  esResponsable: boolean
  sinResponsable: boolean
  puedeRegistrar: boolean
  puedeEditar: boolean
  puedeMarcarTareas: boolean
  puedeDarAlta: boolean
  puedeTomar: boolean
  puedeReasignar: boolean
  puedeEntregar: boolean
}

export function volverAlExpediente(episodeId: string, error: string): never {
  redirect(`/dashboard/paciente/${episodeId}?error=${encodeURIComponent(error)}`)
}

export function calcularPermisos(
  role: string,
  userId: string,
  episode: { status?: string | null; responsibleId?: string | null } | null | undefined,
  adminSoloGestion = false
): Permisos {
  const activo = episode?.status === 'active'
  const esAdmin = role === 'ADMIN' || role === 'SUPERADMIN'
  const bloqueadoGestion = role === 'ADMIN' && adminSoloGestion
  const esMedico = role === 'DOCTOR' || role === 'RESIDENT'
  const esClinico = !bloqueadoGestion && (esAdmin || esMedico || role === 'NURSE' || role === 'LAB')
  const esResponsable = episode?.responsibleId === userId
  const sinResponsable = !episode?.responsibleId

  // CUALQUIER MÉDICO O RESIDENTE PUEDE DAR EL ALTA A CUALQUIER PACIENTE
  // ADMIN en residencias con >2 usuarios (no Plan Único) es solo de gestión
  const puedeDarAlta = !bloqueadoGestion && activo && (esAdmin || esMedico)
  const puedeEditar = !bloqueadoGestion && activo && (esAdmin || esMedico || esResponsable)
  const puedeTomar = !bloqueadoGestion && activo && (esAdmin || esMedico) && (!esResponsable || sinResponsable)
  const puedeReasignar = !bloqueadoGestion && activo && esAdmin
  const puedeEntregar = !bloqueadoGestion && activo && (esAdmin || esResponsable || esMedico)

  return {
    activo,
    esAdmin,
    esMedico,
    esResponsable,
    sinResponsable,
    puedeRegistrar: activo && esClinico,
    puedeEditar,
    puedeMarcarTareas: activo && esClinico,
    puedeDarAlta,
    puedeTomar,
    puedeReasignar,
    puedeEntregar,
  }
}

export async function exigirPermiso(
  episodeId: string,
  accion: 'registrar' | 'editar' | 'tareas' | 'alta' | 'tomar' | string
) {
  const ctx = await obtenerContextoResidencia()
  if (!ctx?.user) redirect('/login')

  const usuarioDb = ctx.user
  if (!usuarioDb.isActive) redirect('/login')
  if (usuarioDb.mustChangePassword) redirect('/dashboard/perfil?force=true')

  const episode = await prisma.episode.findUnique({
    where: { id: episodeId },
    select: {
      id: true,
      patientId: true,
      status: true,
      responsibleId: true,
      serviceType: true,
      residencyId: true,
    },
  })

  if (!episode) redirect('/dashboard')

  const userId = usuarioDb.id
  const role = String(usuarioDb.role)
  const email = usuarioDb.email
  const nombre = usuarioDb.fullName || email
  const activeResidencyId = ctx.residency?.id ?? usuarioDb.residencyId

  if (role !== 'SUPERADMIN') {
    if (!activeResidencyId || !episode.residencyId || episode.residencyId !== activeResidencyId) {
      redirect('/dashboard')
    }
  }

  const checkSuscripcion = await verificarEscrituraResidencia(
    episode.residencyId ?? activeResidencyId,
    userId
  )
  if (!checkSuscripcion.ok) {
    volverAlExpediente(episodeId, checkSuscripcion.error)
  }

  if (episode.status !== 'active') {
    volverAlExpediente(episodeId, 'El expediente está cerrado (paciente dado de alta).')
  }

  if (ctx.adminSoloGestion) {
    volverAlExpediente(
      episodeId,
      'Tu cuenta de Administrador en residencias con más de 2 usuarios es solo para gestión (usuarios, auditoría y pagos grupales). No puedes modificar pacientes ni expedientes.'
    )
  }

  const esAdmin = role === 'ADMIN' || role === 'SUPERADMIN'
  const esMedico = role === 'DOCTOR' || role === 'RESIDENT'
  const esClinico = esAdmin || esMedico || role === 'NURSE' || role === 'LAB'
  const esResponsable = episode.responsibleId === userId

  if (accion === 'registrar' && !esClinico) {
    volverAlExpediente(episodeId, 'No tienes permiso para registrar datos clínicos.')
  }

  if (accion === 'tareas' && !esClinico) {
    volverAlExpediente(episodeId, 'No tienes permiso para gestionar pendientes.')
  }

  if (accion === 'tomar' && !esAdmin && !esMedico) {
    volverAlExpediente(episodeId, 'Solo médicos o residentes pueden tomar a cargo un paciente.')
  }

  // ACCIÓN DE ALTA O EDICIÓN: PERMITIDA A CUALQUIER MÉDICO, RESIDENTE O ADMIN
  if ((accion === 'editar' || accion === 'alta') && !esAdmin && !esMedico && !esResponsable) {
    volverAlExpediente(episodeId, 'Solo médicos o residentes de guardia pueden realizar esta acción.')
  }

  return { userId, role, email, nombre, episode }
}