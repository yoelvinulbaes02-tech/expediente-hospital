import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import bcrypt from 'bcryptjs'
import { obtenerSesionSegura } from '@/auth'
import { prisma } from '@/lib/prisma'
import { obtenerMetaSolicitudHttp } from '@/lib/legal'
import {
  generarCodigosRespaldoUsuario,
  guardarPinRecuperacionUsuario,
  guardarPreguntasSeguridadUsuario,
  normalizeSecurityAnswer,
  obtenerEstadoRecuperacionUsuario,
  validateRecoveryPin,
} from '@/lib/account-recovery'

function esMismoOrigen(req: Request): boolean {
  const origin = req.headers.get('origin')
  if (!origin) return true
  try {
    const originHost = new URL(origin).host.toLowerCase()
    const hostHeader = (
      req.headers.get('x-forwarded-host') ||
      req.headers.get('host') ||
      ''
    )
      .split(',')[0]
      .trim()
      .toLowerCase()
    if (!hostHeader) return true
    return originHost === hostHeader
  } catch {
    return false
  }
}

export async function GET() {
  const session = await obtenerSesionSegura()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Sesión requerida' }, { status: 401 })
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, isActive: true },
  })
  if (!user || !user.isActive) {
    return NextResponse.json({ error: 'Cuenta no disponible' }, { status: 403 })
  }

  const estado = await obtenerEstadoRecuperacionUsuario(user.id)
  return NextResponse.json({ ok: true, estado })
}

export async function POST(req: Request) {
  if (!esMismoOrigen(req)) {
    return NextResponse.json({ error: 'Origen no autorizado' }, { status: 403 })
  }

  const session = await obtenerSesionSegura()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Tu sesión expiró. Vuelve a iniciar sesión.' }, { status: 401 })
  }

  let body: Record<string, unknown>
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Solicitud inválida' }, { status: 400 })
  }

  const action = typeof body.action === 'string' ? body.action : ''
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : ''

  if (!currentPassword) {
    return NextResponse.json(
      { error: 'Ingresa tu contraseña actual para confirmar esta configuración.' },
      { status: 400 }
    )
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true, isActive: true, passwordHash: true },
  })

  if (!user || !user.isActive) {
    return NextResponse.json({ error: 'Usuario no encontrado o inactivo' }, { status: 403 })
  }

  const validPassword = await bcrypt.compare(currentPassword, user.passwordHash)
  if (!validPassword) {
    return NextResponse.json(
      { error: 'La contraseña actual es incorrecta.' },
      { status: 403 }
    )
  }

  const meta = await obtenerMetaSolicitudHttp()

  if (action === 'generate_backup_codes') {
    const { codes, estado, onboardingCompleted } = await generarCodigosRespaldoUsuario({
      userId: user.id,
      actorRole: String(user.role),
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    })
    revalidatePath('/dashboard')
    revalidatePath('/dashboard/notificaciones')
    revalidatePath('/dashboard/turnos-pendientes')
    revalidatePath('/dashboard/perfil')
    return NextResponse.json({ ok: true, codes, estado, onboardingCompleted })
  }

  if (action === 'set_pin') {
    const pin = typeof body.pin === 'string' ? body.pin.trim() : ''
    const confirmPin = typeof body.confirmPin === 'string' ? body.confirmPin.trim() : ''

    const pinError = validateRecoveryPin(pin)
    if (pinError) {
      return NextResponse.json({ error: pinError }, { status: 400 })
    }
    if (pin !== confirmPin) {
      return NextResponse.json(
        { error: 'La confirmación del PIN no coincide.' },
        { status: 400 }
      )
    }

    const { estado, onboardingCompleted } = await guardarPinRecuperacionUsuario({
      userId: user.id,
      actorRole: String(user.role),
      pin,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    })
    revalidatePath('/dashboard')
    revalidatePath('/dashboard/notificaciones')
    revalidatePath('/dashboard/turnos-pendientes')
    revalidatePath('/dashboard/perfil')
    return NextResponse.json({ ok: true, estado, onboardingCompleted })
  }

  if (action === 'set_questions') {
    const prompt1 = typeof body.prompt1 === 'string' ? body.prompt1.trim() : ''
    const answer1 = typeof body.answer1 === 'string' ? body.answer1 : ''
    const prompt2 = typeof body.prompt2 === 'string' ? body.prompt2.trim() : ''
    const answer2 = typeof body.answer2 === 'string' ? body.answer2 : ''

    if (prompt1.length < 8 || prompt1.length > 140 || prompt2.length < 8 || prompt2.length > 140) {
      return NextResponse.json(
        { error: 'Cada pregunta de seguridad debe tener entre 8 y 140 caracteres.' },
        { status: 400 }
      )
    }

    if (prompt1.toLowerCase() === prompt2.toLowerCase()) {
      return NextResponse.json(
        { error: 'Debes elegir dos preguntas de seguridad diferentes.' },
        { status: 400 }
      )
    }

    const normAns1 = normalizeSecurityAnswer(answer1)
    const normAns2 = normalizeSecurityAnswer(answer2)
    if (normAns1.length < 2 || normAns2.length < 2) {
      return NextResponse.json(
        { error: 'Cada respuesta debe tener al menos 2 caracteres válidos.' },
        { status: 400 }
      )
    }
    if (normAns1.length > 100 || normAns2.length > 100) {
      return NextResponse.json(
        { error: 'Las respuestas no pueden superar los 100 caracteres.' },
        { status: 400 }
      )
    }

    const { estado, onboardingCompleted } = await guardarPreguntasSeguridadUsuario({
      userId: user.id,
      actorRole: String(user.role),
      questions: [
        { prompt: prompt1, answer: answer1 },
        { prompt: prompt2, answer: answer2 },
      ],
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    })
    revalidatePath('/dashboard')
    revalidatePath('/dashboard/notificaciones')
    revalidatePath('/dashboard/turnos-pendientes')
    revalidatePath('/dashboard/perfil')
    return NextResponse.json({ ok: true, estado, onboardingCompleted })
  }

  return NextResponse.json({ error: 'Acción no reconocida' }, { status: 400 })
}
