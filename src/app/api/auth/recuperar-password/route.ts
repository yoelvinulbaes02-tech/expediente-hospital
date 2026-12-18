import { NextResponse } from 'next/server'
import {
  consultarPreguntasParaRecuperacion,
  ejecutarRecuperacionPassword,
  type RecoveryMethod,
} from '@/lib/account-recovery'

const VENTANA_IP_MS = 15 * 60 * 1000
const MAX_INTENTOS_IP = 12
const MAX_IPS_MEMORIA = 2000

const intentosPorIp = new Map<string, number[]>()

function registrarIntentoIp(ip: string): boolean {
  if (!ip) return true
  const ahora = Date.now()

  if (intentosPorIp.size > 500) {
    for (const [k, tiempos] of intentosPorIp.entries()) {
      const vigentes = tiempos.filter((t) => ahora - t < VENTANA_IP_MS)
      if (vigentes.length === 0) {
        intentosPorIp.delete(k)
      } else {
        intentosPorIp.set(k, vigentes)
      }
    }
    while (intentosPorIp.size >= MAX_IPS_MEMORIA) {
      const primeraClave = intentosPorIp.keys().next().value
      if (!primeraClave) break
      intentosPorIp.delete(primeraClave)
    }
  }

  const recientes = (intentosPorIp.get(ip) ?? []).filter((t) => ahora - t < VENTANA_IP_MS)
  if (recientes.length >= MAX_INTENTOS_IP) {
    intentosPorIp.set(ip, recientes)
    return false
  }
  recientes.push(ahora)
  intentosPorIp.set(ip, recientes)
  return true
}

function obtenerMeta(req: Request): { ipAddress?: string; userAgent?: string } {
  const xff = req.headers.get('x-forwarded-for')
  const realIp = req.headers.get('x-real-ip')
  const ipRaw = xff?.split(',')[0]?.trim() || realIp?.trim()
  const uaRaw = req.headers.get('user-agent')?.trim()
  return {
    ipAddress: ipRaw ? ipRaw.slice(0, 64) : undefined,
    userAgent: uaRaw ? uaRaw.slice(0, 255) : undefined,
  }
}

export async function POST(req: Request) {
  const meta = obtenerMeta(req)
  if (meta.ipAddress && !registrarIntentoIp(meta.ipAddress)) {
    return NextResponse.json(
      {
        error:
          'Demasiados intentos de recuperación desde esta red. Espera unos minutos antes de volver a intentarlo.',
      },
      { status: 429 }
    )
  }

  let body: Record<string, unknown>
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Solicitud inválida' }, { status: 400 })
  }

  const action = typeof body.action === 'string' ? body.action : ''
  const email = typeof body.email === 'string' ? body.email : ''

  if (action === 'lookup_questions') {
    const fullName = typeof body.fullName === 'string' ? body.fullName : ''
    const res = await consultarPreguntasParaRecuperacion({
      email,
      fullName,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    })

    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 })
    }
    return NextResponse.json({ ok: true, prompts: res.prompts })
  }

  if (action === 'reset') {
    const methodRaw = typeof body.method === 'string' ? body.method : ''
    if (
      methodRaw !== 'backup_code' &&
      methodRaw !== 'pin' &&
      methodRaw !== 'questions'
    ) {
      return NextResponse.json({ error: 'Método de recuperación inválido' }, { status: 400 })
    }

    const method: RecoveryMethod = methodRaw
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : ''
    const confirmPassword =
      typeof body.confirmPassword === 'string' ? body.confirmPassword : ''

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { error: 'La confirmación de la nueva contraseña no coincide.' },
        { status: 400 }
      )
    }

    const result = await ejecutarRecuperacionPassword({
      method,
      email,
      fullName: typeof body.fullName === 'string' ? body.fullName : undefined,
      code: typeof body.code === 'string' ? body.code : undefined,
      pin: typeof body.pin === 'string' ? body.pin : undefined,
      answer1: typeof body.answer1 === 'string' ? body.answer1 : undefined,
      answer2: typeof body.answer2 === 'string' ? body.answer2 : undefined,
      newPassword,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    })

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    return NextResponse.json({
      ok: true,
      remainingBackupCodes: result.remainingBackupCodes,
    })
  }

  return NextResponse.json({ error: 'Acción no válida' }, { status: 400 })
}
