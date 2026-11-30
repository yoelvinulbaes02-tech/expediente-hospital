import { NextRequest, NextResponse } from 'next/server'
import { obtenerSesionSegura } from '@/auth'
import { registrarCierreSesionNonce } from '@/lib/session-control'

export const dynamic = 'force-dynamic'

const COOKIES_SESION_CONOCIDAS = [
  'authjs.session-token',
  '__Secure-authjs.session-token',
  '__Host-authjs.session-token',
  'authjs.callback-url',
  '__Secure-authjs.callback-url',
  '__Host-authjs.callback-url',
  'authjs.csrf-token',
  '__Secure-authjs.csrf-token',
  '__Host-authjs.csrf-token',
  'authjs.pkce.code_verifier',
  'authjs.state',
  'next-auth.session-token',
  '__Secure-next-auth.session-token',
  '__Host-next-auth.session-token',
  'next-auth.callback-url',
  '__Secure-next-auth.callback-url',
  '__Host-next-auth.callback-url',
  'next-auth.csrf-token',
  '__Secure-next-auth.csrf-token',
  '__Host-next-auth.csrf-token',
]

function esCookieDeAutenticacion(nombre: string): boolean {
  return (
    nombre.startsWith('authjs.') ||
    nombre.startsWith('__Secure-authjs.') ||
    nombre.startsWith('__Host-authjs.') ||
    nombre.startsWith('next-auth.') ||
    nombre.startsWith('__Secure-next-auth.') ||
    nombre.startsWith('__Host-next-auth.')
  )
}

function obtenerHostPermitido(req: NextRequest): Set<string> {
  const permitidos = new Set<string>()
  const reqHost = req.headers.get('host')?.split(',')[0]?.trim().toLowerCase()
  if (reqHost && /^[a-z0-9.-]+(:\d+)?$/i.test(reqHost)) {
    permitidos.add(reqHost)
  }
  if (req.nextUrl.host) {
    permitidos.add(req.nextUrl.host.toLowerCase())
  }
  for (const envUrl of [process.env.AUTH_URL, process.env.NEXTAUTH_URL]) {
    if (!envUrl) continue
    try {
      const parsed = new URL(envUrl)
      if (parsed.host) permitidos.add(parsed.host.toLowerCase())
    } catch {
      // Ignorar URLs de entorno malformadas
    }
  }
  return permitidos
}

function construirUrlLogin(req: NextRequest): URL {
  const motivo = req.nextUrl.searchParams.get('motivo')
  const suffix = motivo === 'limite_sesiones' ? '/login?reset=1&motivo=limite_sesiones' : '/login?reset=1'
  const forwardedHost = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim().toLowerCase()
  const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase()
  const hostsPermitidos = obtenerHostPermitido(req)

  if (
    forwardedHost &&
    /^[a-z0-9.-]+(:\d+)?$/i.test(forwardedHost) &&
    hostsPermitidos.has(forwardedHost)
  ) {
    const proto =
      req.nextUrl.protocol === 'https:' || forwardedProto === 'https'
        ? 'https'
        : forwardedProto === 'http'
          ? 'http'
          : 'https'
    return new URL(suffix, `${proto}://${forwardedHost}`)
  }
  return new URL(suffix, req.nextUrl.origin)
}

function limpiarYRedirigir(req: NextRequest): NextResponse {
  const destino = construirUrlLogin(req)
  const esHttps =
    destino.protocol === 'https:' ||
    req.nextUrl.protocol === 'https:' ||
    req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase() === 'https'

  const response = NextResponse.redirect(destino, { status: 307 })
  response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
  response.headers.set('Pragma', 'no-cache')

  const nombresAConsiderar = new Set<string>()

  for (const cookie of req.cookies.getAll()) {
    if (esCookieDeAutenticacion(cookie.name)) {
      nombresAConsiderar.add(cookie.name)
    }
  }

  for (const base of COOKIES_SESION_CONOCIDAS) {
    nombresAConsiderar.add(base)
    if (base.endsWith('session-token')) {
      for (let i = 0; i <= 9; i++) {
        nombresAConsiderar.add(`${base}.${i}`)
      }
    }
  }

  for (const nombre of nombresAConsiderar) {
    const requiereSecure =
      esHttps || nombre.startsWith('__Secure-') || nombre.startsWith('__Host-')

    response.cookies.set({
      name: nombre,
      value: '',
      path: '/',
      maxAge: 0,
      expires: new Date(0),
      httpOnly: true,
      sameSite: 'lax',
      secure: requiereSecure,
    })
  }

  return response
}

async function liberarSlotSiAplica() {
  try {
    const sesion = await obtenerSesionSegura()
    if (sesion?.user?.id && sesion.sessionNonce) {
      await registrarCierreSesionNonce({
        actorId: sesion.user.id,
        actorRole: String(sesion.user.role ?? 'READONLY'),
        sessionNonce: sesion.sessionNonce,
      })
    }
  } catch {
    // No bloquear limpieza de cookies si la sesión ya es ilegible
  }
}

export async function GET(req: NextRequest) {
  await liberarSlotSiAplica()
  return limpiarYRedirigir(req)
}

export async function POST(req: NextRequest) {
  await liberarSlotSiAplica()
  return limpiarYRedirigir(req)
}
