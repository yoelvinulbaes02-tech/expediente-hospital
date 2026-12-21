'use server'

import { prisma } from '@/lib/prisma'
import { logAudit } from '@/lib/audit'
import { ROLES_CLINICOS } from '@/lib/permisos'
import {
  actualizarSurgicalStatsExtraConLock,
  obtenerContextoResidencia,
  verificarEscrituraResidencia,
} from '@/lib/tenant'
import {
  extraerAreasMedicinaInterna,
  extraerMapaAreasPacientesMI,
  normalizarTextoAreaMI,
  resolverAreaCanonicaMI,
} from '@/lib/medicina-interna-constants'
import {
  esResidenciaHRJPPEnDb,
  sincronizarExpedientesHRJPP,
} from '@/lib/hrjpp-expediente'
import { redirect, unstable_rethrow } from 'next/navigation'
import { revalidatePath } from 'next/cache'

export type CrearPacienteState = {
  ok: boolean
  error?: string
  activeEpisodeId?: string
  patientName?: string
} | null

export async function crearPaciente(
  _prevState: CrearPacienteState,
  formData: FormData
): Promise<CrearPacienteState> {
  let destinoRedireccion: string | null = null

  try {
    const ctx = await obtenerContextoResidencia()
    if (!ctx?.user || !ctx.residency) {
      return { ok: false, error: 'Tu sesión expiró. Inicia sesión nuevamente.' }
    }
    const residencyId = ctx.residency.id
    if (ctx.user.mustChangePassword) redirect('/dashboard/perfil?force=true')
    if (ctx.adminSoloGestion) {
      return {
        ok: false,
        error:
          'Tu cuenta de Administrador en residencias con más de 2 usuarios es solo para gestión (usuarios, auditoría y pagos grupales). No puedes modificar pacientes ni expedientes.',
      }
    }
    if (!ROLES_CLINICOS.includes(String(ctx.user.role))) {
      return { ok: false, error: 'No tienes permisos clínicos para registrar pacientes.' }
    }

    const checkSuscripcion = await verificarEscrituraResidencia(residencyId)
    if (!checkSuscripcion.ok) {
      return { ok: false, error: checkSuscripcion.error }
    }

    const serviceTypeRaw = String(formData.get('serviceType') ?? 'propio').trim()
    const serviceType = serviceTypeRaw === 'interconsulta' ? 'interconsulta' : 'propio'
    const deptoRaw = String(formData.get('consultingDepartment') ?? '').trim()
    const customDepto = String(formData.get('customConsultingDepartment') ?? '').trim()
    const consultingDepartment = deptoRaw === 'OTRO' ? customDepto : deptoRaw
    const consultingResident = String(formData.get('consultingResident') ?? '').trim()

    const fechaIngresoHospitalStr = String(formData.get('hospitalAdmissionDate') ?? '').trim()
    const hospitalAdmissionDate = fechaIngresoHospitalStr
      ? new Date(`${fechaIngresoHospitalStr}T12:00:00-04:00`)
      : null
    if (hospitalAdmissionDate && Number.isNaN(hospitalAdmissionDate.getTime())) {
      return { ok: false, error: 'La fecha de ingreso hospitalario no es válida.' }
    }

    const admissionDateStr = String(formData.get('admissionDate') ?? '').trim()
    const admissionDate = admissionDateStr
      ? new Date(`${admissionDateStr}:00-04:00`)
      : new Date()
    if (Number.isNaN(admissionDate.getTime())) {
      return { ok: false, error: 'La fecha de ingreso no es válida.' }
    }

    const initialWeightStr = String(formData.get('initialWeight') ?? '').trim()
    const initialWeight = initialWeightStr ? parseFloat(initialWeightStr) : null
    const initialWeightUnit =
      String(formData.get('initialWeightUnit') ?? 'kg').trim() === 'lb' ? 'lb' : 'kg'

    const esAutoExpedienteHRJPP = await esResidenciaHRJPPEnDb(ctx.residency)
    const selectedPatientId = String(formData.get('selectedPatientId') ?? '').trim()
    const expedienteNumberInput = String(formData.get('expedienteNumber') ?? '').trim()
    const cedula = String(formData.get('cedula') ?? '').trim() || null
    const firstName = String(formData.get('firstName') ?? '').trim()
    const lastName = String(formData.get('lastName') ?? '').trim()
    const age = parseInt(String(formData.get('age') ?? '0'), 10)
    const sex = String(formData.get('sex') ?? '').trim()
    const admissionType = String(formData.get('admissionType') ?? 'Consulta').trim()
    const chiefComplaint = String(formData.get('chiefComplaint') ?? '').trim()
    const room = String(formData.get('room') ?? '').trim()
    const bed = String(formData.get('bed') ?? '').trim()
    const admittingDoctor = String(formData.get('admittingDoctor') ?? '').trim()
    const attendingDoctor = String(formData.get('attendingDoctor') ?? '').trim()
    const primaryDiagnosis = String(formData.get('primaryDiagnosis') ?? '').trim()
    const secondaryDiagnoses = String(formData.get('secondaryDiagnoses') ?? '').trim()
    const alergiasRaw = String(formData.get('alergiasEstado') ?? 'no_evaluada').trim()
    const alergiasEstado =
      alergiasRaw === 'sin_alergias'
        ? 'sin_alergias'
        : alergiasRaw === 'mantener_previas'
          ? 'mantener_previas'
          : 'no_evaluada'

    if ((!esAutoExpedienteHRJPP && !expedienteNumberInput) || firstName.length < 2 || lastName.length < 2) {
      return {
        ok: false,
        error: esAutoExpedienteHRJPP
          ? 'Completa el nombre y apellido del paciente.'
          : 'Completa el número de expediente, nombre y apellido del paciente.',
      }
    }

    if (
      initialWeight !== null &&
      (!Number.isFinite(initialWeight) || initialWeight <= 0 || initialWeight > 500)
    ) {
      return { ok: false, error: 'El peso inicial debe estar entre 0.1 y 500.' }
    }
    if (!Number.isNaN(age) && (age < 0 || age > 130)) {
      return { ok: false, error: 'La edad del paciente debe estar entre 0 y 130 años.' }
    }

    let areaMedicinaInterna: string | null = null
    if (ctx.interfaceMode === 'MEDICINA_INTERNA' && serviceType === 'propio') {
      const areasDisponibles = extraerAreasMedicinaInterna(ctx.residency.surgicalStatsExtra)
      const areaRaw = String(formData.get('inpatientArea') ?? '').trim()
      const areaCanonica = resolverAreaCanonicaMI(areaRaw, areasDisponibles)
      const esValida =
        !!areaCanonica &&
        areasDisponibles.some(
          (a) => normalizarTextoAreaMI(a) === normalizarTextoAreaMI(areaCanonica)
        )
      if (!esValida || !areaCanonica) {
        return {
          ok: false,
          error: 'Selecciona el área donde estará ingresado el paciente en Medicina Interna.',
        }
      }
      areaMedicinaInterna = areaCanonica
    }

    const selectPacienteLookup = {
      id: true,
      expedienteNumber: true,
      firstName: true,
      lastName: true,
      age: true,
      sex: true,
      cedula: true,
      episodes: {
        where: { residencyId: ctx.residency.id, status: 'active' },
        select: { id: true },
        take: 1,
      },
      allergies: {
        where: { status: 'evaluada' },
        orderBy: { createdAt: 'desc' as const },
        select: { allergen: true, type: true, severity: true, reaction: true },
      },
    }

    const [pacientePorId, pacientePorExpExacto] = await Promise.all([
      selectedPatientId
        ? prisma.patient.findFirst({
            where: { id: selectedPatientId, residencyId: ctx.residency.id },
            select: selectPacienteLookup,
          })
        : Promise.resolve(null),
      !esAutoExpedienteHRJPP && expedienteNumberInput
        ? prisma.patient.findFirst({
            where: { expedienteNumber: expedienteNumberInput, residencyId: ctx.residency.id },
            select: selectPacienteLookup,
          })
        : Promise.resolve(null),
    ])

    const pacientePorExp =
      pacientePorExpExacto ??
      (!esAutoExpedienteHRJPP && expedienteNumberInput
        ? await prisma.patient.findFirst({
            where: {
              expedienteNumber: { equals: expedienteNumberInput, mode: 'insensitive' },
              residencyId: ctx.residency.id,
            },
            select: selectPacienteLookup,
          })
        : null)

    if (pacientePorId && pacientePorExp && pacientePorId.id !== pacientePorExp.id) {
      return {
        ok: false,
        error: `El número de expediente ${expedienteNumberInput} ya pertenece a otro paciente (${pacientePorExp.firstName} ${pacientePorExp.lastName}).`,
      }
    }

    const pacienteExistente = pacientePorId ?? pacientePorExp
    const tempHrjppExp = `__TMP_NEW_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
    let expedienteFinal = esAutoExpedienteHRJPP
      ? tempHrjppExp
      : (pacientePorExp?.expedienteNumber ?? expedienteNumberInput)

    let patientId = ''
    let episodeId = ''
    let esReingreso = false

    if (pacienteExistente) {
      const episodioActivo = pacienteExistente.episodes[0]
      if (episodioActivo) {
        return {
          ok: false,
          error: `El paciente ${pacienteExistente.firstName} ${pacienteExistente.lastName} (Exp: ${pacienteExistente.expedienteNumber}) ya tiene un ingreso activo en este momento.`,
          activeEpisodeId: episodioActivo.id,
          patientName: `${pacienteExistente.firstName} ${pacienteExistente.lastName}`,
        }
      }

      esReingreso = true
      patientId = pacienteExistente.id

      const { nuevoEpisodio, syncedExp } = await prisma.$transaction(async (tx) => {
        await tx.patient.update({
          where: { id: pacienteExistente.id },
          data: {
            expedienteNumber: esAutoExpedienteHRJPP ? tempHrjppExp : expedienteFinal,
            firstName,
            lastName,
            age: Number.isNaN(age) ? pacienteExistente.age : age,
            sex: sex || pacienteExistente.sex,
            cedula: cedula ?? pacienteExistente.cedula,
          },
        })

        const epCreado = await tx.episode.create({
          data: {
            residencyId,
            patientId: pacienteExistente.id,
            serviceType,
            consultingDepartment: consultingDepartment || null,
            consultingResident: consultingResident || null,
            hospitalAdmissionDate,
            admissionDate,
            admissionType,
            chiefComplaint,
            room,
            bed,
            admittingDoctor: admittingDoctor || null,
            attendingDoctor: attendingDoctor || consultingResident || null,
            primaryDiagnosis: primaryDiagnosis || null,
            secondaryDiagnoses: secondaryDiagnoses || null,
            initialWeight,
            initialWeightUnit,
            ...(initialWeight !== null && !Number.isNaN(initialWeight)
              ? {
                  anthropometryWeight: initialWeight,
                  anthropometryWeightUnit: initialWeightUnit,
                  anthropometryUpdatedBy: ctx.user.email,
                  anthropometryUpdatedAt: admissionDate,
                }
              : {}),
          },
        })

        let expAsignado = expedienteFinal
        if (esAutoExpedienteHRJPP) {
          const syncRes = await sincronizarExpedientesHRJPP(tx, residencyId)
          expAsignado = syncRes.expedientesPorPaciente.get(pacienteExistente.id) ?? expAsignado
        }

        return { nuevoEpisodio: epCreado, syncedExp: expAsignado }
      })

      expedienteFinal = syncedExp
      episodeId = nuevoEpisodio.id

      // Conservar alergias reales registradas previamente si aplica
      const alergiasPreviasUnicas = new Map<
        string,
        { allergen: string; type: string; severity: string | null; reaction: string | null }
      >()
      for (const al of pacienteExistente.allergies) {
        const key = `${al.allergen.trim().toLowerCase()}|${(al.reaction ?? '').trim().toLowerCase()}`
        if (!alergiasPreviasUnicas.has(key)) {
          alergiasPreviasUnicas.set(key, al)
        }
      }

      if (
        (alergiasEstado === 'mantener_previas' || alergiasEstado === 'no_evaluada') &&
        alergiasPreviasUnicas.size > 0
      ) {
        await prisma.allergy.createMany({
          data: Array.from(alergiasPreviasUnicas.values()).map((al) => ({
            patientId,
            episodeId,
            allergen: al.allergen,
            type: al.type || 'otro',
            severity: al.severity || 'no_especificada',
            reaction: al.reaction,
            status: 'evaluada',
            createdBy: ctx.user.email,
          })),
        })
      } else {
        const estadoFallback = alergiasEstado === 'mantener_previas' ? 'sin_alergias' : alergiasEstado
        await prisma.allergy.create({
          data: {
            patientId,
            episodeId,
            allergen: estadoFallback === 'sin_alergias' ? 'Ninguna' : 'No evaluadas',
            type: 'otro',
            severity: 'no_especificada',
            reaction: estadoFallback === 'sin_alergias' ? 'Niega alergias' : null,
            status: estadoFallback,
            createdBy: ctx.user.email,
          },
        })
      }
    } else {
      let nuevoPaciente: { id: string; episodes: Array<{ id: string }> }
      try {
        const resCreacion = await prisma.$transaction(async (tx) => {
          const creado = await tx.patient.create({
            data: {
              residencyId,
              expedienteNumber: expedienteFinal,
              cedula,
              firstName,
              lastName,
              age: Number.isNaN(age) ? null : age,
              sex,
              episodes: {
                create: {
                  residencyId,
                  serviceType,
                  consultingDepartment: consultingDepartment || null,
                  consultingResident: consultingResident || null,
                  hospitalAdmissionDate,
                  admissionDate,
                  admissionType,
                  chiefComplaint,
                  room,
                  bed,
                  admittingDoctor: admittingDoctor || null,
                  attendingDoctor: attendingDoctor || consultingResident || null,
                  primaryDiagnosis: primaryDiagnosis || null,
                  secondaryDiagnoses: secondaryDiagnoses || null,
                  initialWeight,
                  initialWeightUnit,
                  ...(initialWeight !== null && !Number.isNaN(initialWeight)
                    ? {
                        anthropometryWeight: initialWeight,
                        anthropometryWeightUnit: initialWeightUnit,
                        anthropometryUpdatedBy: ctx.user.email,
                        anthropometryUpdatedAt: admissionDate,
                      }
                    : {}),
                },
              },
            },
            include: { episodes: true },
          })

          let expAsignado = expedienteFinal
          if (esAutoExpedienteHRJPP) {
            const syncRes = await sincronizarExpedientesHRJPP(tx, residencyId)
            expAsignado = syncRes.expedientesPorPaciente.get(creado.id) ?? expAsignado
          }

          return { creado, expAsignado }
        })
        nuevoPaciente = resCreacion.creado
        expedienteFinal = resCreacion.expAsignado
      } catch (err: unknown) {
        if ((err as { code?: string })?.code === 'P2002') {
          return {
            ok: false,
            error:
              'Ese número de expediente ya existe. Intenta buscarlo en "Reingresar paciente dado de alta" o recarga la página.',
          }
        }
        throw err
      }

      patientId = nuevoPaciente.id
      episodeId = nuevoPaciente.episodes[0].id

      const estadoInicial = alergiasEstado === 'sin_alergias' ? 'sin_alergias' : 'no_evaluada'
      await prisma.allergy.create({
        data: {
          patientId,
          episodeId,
          allergen: estadoInicial === 'sin_alergias' ? 'Ninguna' : 'No evaluadas',
          type: 'otro',
          severity: 'no_especificada',
          reaction: estadoInicial === 'sin_alergias' ? 'Niega alergias' : null,
          status: estadoInicial,
          createdBy: ctx.user.email,
        },
      })
    }

    if (
      initialWeight !== null &&
      !Number.isNaN(initialWeight) &&
      ctx.interfaceMode === 'HOSPITALIZACION'
    ) {
      await prisma.vitalSign.create({
        data: {
          episodeId,
          weight: initialWeight,
          weightUnit: initialWeightUnit,
          recordedBy: ctx.user.email,
          createdAt: admissionDate,
        },
      })
    }

    let initialSpecialtyMeta: Record<string, unknown> | undefined

    if (ctx.interfaceMode === 'EMERGENCIA') {
      const amc = String(formData.get('emergencyAmc') ?? '').trim() || null
      const specialty = String(formData.get('emergencySpecialty') ?? '').trim() || null
      const triageLevel =
        String(formData.get('emergencyTriageLevel') ?? 'Emergencia').trim() || 'Emergencia'
      const relevantLabsStudies = String(formData.get('emergencyRelevantLabs') ?? '').trim() || null
      const interestsPending =
        String(formData.get('emergencyInterestsPending') ?? '').trim() || null
      await prisma.emergencyProfile
        .create({
          data: {
            episodeId,
            amc,
            specialty,
            triageLevel,
            relevantLabsStudies,
            interestsPending,
            updatedBy: ctx.user.email,
          },
        })
        .catch(() => null)
      initialSpecialtyMeta = {
        amc,
        specialty,
        triageLevel,
        relevantLabsStudies,
        interestsPending,
      }
      await logAudit({
        actorId: ctx.user.id,
        actorRole: String(ctx.user.role),
        action: 'create',
        entity: 'emergency_profile',
        entityId: episodeId,
        patientId,
        episodeId,
        newValue: {
          ...initialSpecialtyMeta,
          actualizadoPor: ctx.user.email,
          actorRole: String(ctx.user.role),
        },
        reason: 'Perfil inicial de Emergencia creado al ingresar paciente',
      })
    } else if (ctx.interfaceMode === 'HEMATOLOGIA') {
      const vitalSignsFrequency =
        String(formData.get('hemaVitalFreq') ?? 'c/8 horas').trim() || 'c/8 horas'
      const bleedingWatch = String(formData.get('hemaBleedingWatch') ?? '').trim() || null
      const pendingBloodProducts =
        String(formData.get('hemaPendingBlood') ?? '').trim() || null
      const pendingStudies = String(formData.get('hemaPendingStudies') ?? '').trim() || null
      await prisma.hematologyProfile
        .create({
          data: {
            episodeId,
            vitalSignsFrequency,
            bleedingWatch,
            pendingBloodProducts,
            pendingStudies,
            updatedBy: ctx.user.email,
          },
        })
        .catch(() => null)
      initialSpecialtyMeta = {
        vitalSignsFrequency,
        bleedingWatch,
        pendingBloodProducts,
        pendingStudies,
      }
      await logAudit({
        actorId: ctx.user.id,
        actorRole: String(ctx.user.role),
        action: 'create',
        entity: 'hematology_profile',
        entityId: episodeId,
        patientId,
        episodeId,
        newValue: {
          ...initialSpecialtyMeta,
          actualizadoPor: ctx.user.email,
          actorRole: String(ctx.user.role),
        },
        reason: 'Perfil inicial de Hematología creado al ingresar paciente',
      })
    }

    if (areaMedicinaInterna && episodeId) {
      await actualizarSurgicalStatsExtraConLock(ctx.residency.id, (actualExtra) => {
        const mapa = extraerMapaAreasPacientesMI(actualExtra)
        return {
          patch: {
            medicinaInternaPacienteArea: {
              ...mapa,
              [episodeId]: areaMedicinaInterna,
            },
          },
        }
      })
    }

    await logAudit({
      actorId: ctx.user.id,
      actorRole: String(ctx.user.role),
      action: 'create',
      entity: esReingreso ? 'episode' : 'patient',
      entityId: esReingreso ? episodeId : patientId,
      patientId,
      episodeId,
      newValue: {
        expedienteNumber: expedienteFinal,
        cedula,
        tipoGuardia: serviceType,
        departamento: consultingDepartment,
        ...(areaMedicinaInterna ? { areaMedicinaInterna } : {}),
        fechaIngreso: admissionDate.toISOString(),
        pesoInicial: initialWeight ? `${initialWeight} ${initialWeightUnit}` : null,
        nombre: `${firstName} ${lastName}`,
        esReingreso,
        ...(initialSpecialtyMeta ? { perfilInicial: initialSpecialtyMeta } : {}),
      },
      reason: esReingreso
        ? `Reingreso de paciente dado de alta (${serviceType === 'interconsulta' ? 'Interconsulta' : 'Paciente Propio'})`
        : `Apertura de expediente (${serviceType === 'interconsulta' ? 'Interconsulta' : 'Paciente Propio'})`,
    })

    revalidatePath('/dashboard')
    revalidatePath('/dashboard/archivo')
    revalidatePath('/dashboard/nuevo-paciente')
    destinoRedireccion =
      ctx.interfaceMode === 'EMERGENCIA'
        ? '/dashboard?vista=interconsulta'
        : areaMedicinaInterna
          ? `/dashboard?area=${encodeURIComponent(areaMedicinaInterna)}`
          : '/dashboard'
  } catch (err) {
    unstable_rethrow(err)
    console.error('[crearPaciente] Error inesperado al guardar ingreso:', err)
    return {
      ok: false,
      error: 'Ocurrió un problema temporal al guardar el ingreso. Intenta nuevamente.',
    }
  }

  if (destinoRedireccion) {
    redirect(destinoRedireccion)
  }

  return { ok: true }
}