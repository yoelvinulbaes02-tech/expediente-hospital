import crypto from 'crypto'
import NextAuth from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import Google from 'next-auth/providers/google'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { logAudit } from '@/lib/audit'
import {
  estaSesionRevocada,
  generarNonceSesion,
  registrarNuevaSesionYEviccionarExceso,
} from '@/lib/session-control'
import {
  HEMODIALISIS_DEMO_ADMIN_EMAIL,
  HEMODIALISIS_DEMO_DOCTOR_EMAIL,
  HEMODIALISIS_DEMO_PASSWORD,
  asegurarResidenciaHemodialisisDemo,
} from '@/lib/hemodialisis-bootstrap'
import {
  CARDIOLOGIA_DEMO_ADMIN_EMAIL,
  CARDIOLOGIA_DEMO_DOCTOR_EMAIL,
  CARDIOLOGIA_DEMO_PASSWORD,
  asegurarResidenciaCardiologiaDemo,
} from '@/lib/cardiologia-bootstrap'
import {
  MODELO_DEMO_EMAIL,
  MODELO_DEMO_PASSWORD,
  asegurarModeloPresentacionDemo,
} from '@/lib/modelo-demo-bootstrap'

const VENTANA_BLOQUEO_MS = 15 * 60 * 1000
const MAX_INTENTOS_POR_IP = 20
const MAX_INTENTOS_POR_CUENTA = 6

const intentosPorIp = new Map<string, number[]>()

const MAX_IPS_EN_MEMORIA = 2000

function registrarIntentoIp(ip: string): boolean {
  if (!ip) return true
  const ahora = Date.now()
  if (intentosPorIp.size > 500) {
    for (const [k, tiempos] of intentosPorIp.entries()) {
      const vigentes = tiempos.filter((t) => ahora - t < VENTANA_BLOQUEO_MS)
      if (vigentes.length === 0) {
        intentosPorIp.delete(k)
      } else {
        intentosPorIp.set(k, vigentes)
      }
    }
    while (intentosPorIp.size >= MAX_IPS_EN_MEMORIA) {
      const primeraClave = intentosPorIp.keys().next().value
      if (!primeraClave) break
      intentosPorIp.delete(primeraClave)
    }
  }
  const recientes = (intentosPorIp.get(ip) ?? []).filter((t) => ahora - t < VENTANA_BLOQUEO_MS)
  if (recientes.length >= MAX_INTENTOS_POR_IP) {
    intentosPorIp.set(ip, recientes)
    return false
  }
  recientes.push(ahora)
  intentosPorIp.set(ip, recientes)
  return true
}

function obtenerIpCliente(req?: Request): string | undefined {
  const xff = req?.headers?.get('x-forwarded-for')
  const realIp = req?.headers?.get('x-real-ip')
  const raw = xff?.split(',')[0]?.trim() || realIp?.trim()
  return raw ? raw.slice(0, 64) : undefined
}

function obtenerUserAgent(req?: Request): string | undefined {
  const ua = req?.headers?.get('user-agent')?.trim()
  return ua ? ua.slice(0, 255) : undefined
}

const globalForAuthSecret = globalThis as typeof globalThis & {
  __nexoDevAuthSecret?: string
}

function obtenerAuthSecret(): string | undefined {
  const envSecret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET
  if (envSecret) return envSecret
  if (process.env.NODE_ENV !== 'production') {
    if (!globalForAuthSecret.__nexoDevAuthSecret) {
      globalForAuthSecret.__nexoDevAuthSecret = crypto.randomBytes(32).toString('hex')
    }
    return globalForAuthSecret.__nexoDevAuthSecret
  }
  return undefined
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: obtenerAuthSecret(),
  session: {
    strategy: 'jwt',
    maxAge: 12 * 60 * 60, // 12 horas (duración máxima de turno clínico)
    updateAge: 15 * 60,
  },
  pages: { signIn: '/login' },
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
    Credentials({
      name: 'Credenciales',
      credentials: {
        email: { label: 'Correo', type: 'email' },
        password: { label: 'Contraseña', type: 'password' },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) return null

        const ipAddress = obtenerIpCliente(req)
        const userAgent = obtenerUserAgent(req)

        if (ipAddress && !registrarIntentoIp(ipAddress)) {
          return null
        }

        const emailInput = String(credentials.email).trim().toLowerCase()
        let user = await prisma.user.findFirst({
          where: { email: { equals: emailInput, mode: 'insensitive' } },
        })

        if (
          !user &&
          HEMODIALISIS_DEMO_PASSWORD &&
          (emailInput === HEMODIALISIS_DEMO_ADMIN_EMAIL ||
            emailInput === HEMODIALISIS_DEMO_DOCTOR_EMAIL)
        ) {
          const inicializado = await asegurarResidenciaHemodialisisDemo()
          if (inicializado) {
            user = await prisma.user.findFirst({
              where: { email: { equals: emailInput, mode: 'insensitive' } },
            })
          }
        }

        if (
          !user &&
          CARDIOLOGIA_DEMO_PASSWORD &&
          (emailInput === CARDIOLOGIA_DEMO_ADMIN_EMAIL ||
            emailInput === CARDIOLOGIA_DEMO_DOCTOR_EMAIL)
        ) {
          const inicializado = await asegurarResidenciaCardiologiaDemo()
          if (inicializado) {
            user = await prisma.user.findFirst({
              where: { email: { equals: emailInput, mode: 'insensitive' } },
            })
          }
        }

        if (
          !user &&
          MODELO_DEMO_EMAIL &&
          MODELO_DEMO_PASSWORD &&
          emailInput === MODELO_DEMO_EMAIL
        ) {
          const inicializado = await asegurarModeloPresentacionDemo()
          if (inicializado) {
            user = await prisma.user.findFirst({
              where: { email: { equals: emailInput, mode: 'insensitive' } },
            })
          }
        }

        if (!user || !user.isActive) return null

        // Bloqueo temporal por intentos fallidos recientes (se reinicia tras 15 min o cambio de clave)
        const desde = new Date(
          Math.max(Date.now() - VENTANA_BLOQUEO_MS, user.updatedAt.getTime())
        )
        const fallosRecientes = await prisma.auditLog.count({
          where: {
            actorId: user.id,
            action: 'login_failed',
            entity: 'auth',
            serverTs: { gte: desde },
          },
        })
        if (fallosRecientes >= MAX_INTENTOS_POR_CUENTA) {
          return null
        }

        const valid = await bcrypt.compare(
          credentials.password as string,
          user.passwordHash
        )

        if (!valid) {
          await logAudit({
            actorId: user.id,
            actorRole: user.role,
            action: 'login_failed',
            entity: 'auth',
            reason: 'Intento de inicio de sesión con contraseña incorrecta',
            ipAddress,
            userAgent,
          })
          return null
        }

        const sessionNonce = generarNonceSesion()
        const sessionStartedAt = Date.now()

        await registrarNuevaSesionYEviccionarExceso({
          actorId: user.id,
          actorRole: user.role,
          ipAddress,
          userAgent,
          sessionNonce,
        })

        return {
          id: user.id,
          email: user.email,
          name: user.fullName,
          role: user.role,
          residencyId: user.residencyId ?? null,
          sessionNonce,
          sessionStartedAt,
        }
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider === 'google') {
        const email = String(profile?.email ?? user?.email ?? '').trim().toLowerCase()
        if (!email || !email.endsWith('@pacientes.com')) {
          return false
        }
        const dbUser = await prisma.user.findFirst({
          where: { email: { equals: email, mode: 'insensitive' }, isActive: true },
          select: { id: true, fullName: true, role: true, residencyId: true },
        })
        if (!dbUser) {
          return false
        }
        const sessionNonce = generarNonceSesion()
        const sessionStartedAt = Date.now()
        user.id = dbUser.id
        user.name = dbUser.fullName
        user.role = dbUser.role
        user.residencyId = dbUser.residencyId ?? null
        user.sessionNonce = sessionNonce
        user.sessionStartedAt = sessionStartedAt

        await registrarNuevaSesionYEviccionarExceso({
          actorId: dbUser.id,
          actorRole: String(dbUser.role),
          sessionNonce,
        })
      }
      return true
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id!
        token.role = String(user.role ?? 'READONLY')
        token.residencyId = user.residencyId ?? null
        token.sessionNonce = user.sessionNonce
        token.sessionStartedAt = user.sessionStartedAt ?? Date.now()
        token.revokedReason = null
        return token
      }

      if (token?.id) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { id: String(token.id) },
            select: { isActive: true, role: true, residencyId: true },
          })
          if (!dbUser || !dbUser.isActive) {
            token.role = 'REVOKED'
            token.residencyId = null
            token.revokedReason = 'inactive'
          } else if (token.sessionNonce) {
            const estadoNonce = await estaSesionRevocada({
              actorId: String(token.id),
              sessionNonce: String(token.sessionNonce),
              sessionStartedAt: token.sessionStartedAt ?? null,
            })
            if (estadoNonce.revocada) {
              token.role = 'REVOKED'
              token.residencyId = null
              token.revokedReason = estadoNonce.motivo ?? 'evicted'
            } else {
              token.role = String(dbUser.role)
              token.residencyId = dbUser.residencyId ?? null
              token.revokedReason = null
            }
          } else {
            token.role = String(dbUser.role)
            token.residencyId = dbUser.residencyId ?? null
          }
        } catch (err) {
          console.error('[auth] Error transitorio consultando usuario en jwt():', err)
        }
      }

      return token
    },
    async session({ session, token }) {
      if (!token?.id || token.role === 'REVOKED') {
        // Invalidar datos de sesión si el usuario fue desactivado o superó el límite de sesiones
        return {
          expires: session.expires,
          revokedReason: token?.revokedReason ?? 'revoked',
        } as typeof session
      }
      if (session.user) {
        session.user.id = token.id as string
        session.user.role = token.role as string
        session.user.residencyId = (token.residencyId as string | null) ?? null
      }
      session.sessionNonce = token.sessionNonce ?? null
      session.revokedReason = null
      return session
    },
  },
})

export async function obtenerSesionSegura() {
  try {
    const session = await auth()
    if (!session?.user?.id) return null
    return session
  } catch (err) {
    console.error('[auth] Sesión inválida, expirada o corrupta:', err)
    return null
  }
}