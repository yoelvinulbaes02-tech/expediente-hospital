import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import { Prisma } from '@/generated/prisma'
import { prisma } from '@/lib/prisma'
import { logAudit } from '@/lib/audit'
import { SESSION_WINDOW_MS } from '@/lib/session-control'

export const PRESET_SECURITY_QUESTIONS = [
  '¿En qué ciudad nació tu madre o padre?',
  '¿Cuál fue el nombre de tu primera mascota?',
  '¿Cuál era el nombre de tu escuela primaria?',
  '¿Cuál es tu comida favorita de la infancia?',
  '¿En qué hospital o universidad hiciste tu primera rotación?',
  '¿Cuál es el segundo apellido de tu abuela materna?',
] as const

const RECOVERY_KEY_PREFIX = 'user-recovery:'
const RECOVERY_WINDOW_MS = 15 * 60 * 1000
const MAX_RECOVERY_FAILURES_PER_WINDOW = 5
const BACKUP_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export type StoredBackupCode = {
  hash: string
  usedAt: string | null
}

export type StoredSecurityQuestion = {
  prompt: string
  answerHash: string
}

export type StoredUserRecoveryConfig = {
  version: 1
  backupCodes: StoredBackupCode[]
  backupGeneratedAt: string | null
  pinHash: string | null
  pinUpdatedAt: string | null
  securityQuestions: StoredSecurityQuestion[]
  questionsUpdatedAt: string | null
  onboardingPasswordUpdated: boolean
}

export type EstadoRecuperacionUsuario = {
  backupCodesRemaining: number
  backupCodesTotal: number
  backupGeneratedAt: string | null
  hasPin: boolean
  pinUpdatedAt: string | null
  hasSecurityQuestions: boolean
  questionPrompts: string[]
  questionsUpdatedAt: string | null
  configuredMethodsCount: number
  onboardingPasswordUpdated: boolean
}

export type RecoveryMethod = 'backup_code' | 'pin' | 'questions'

function buildConfigKey(userId: string): string {
  return `${RECOVERY_KEY_PREFIX}${userId}`
}

function createEmptyConfig(): StoredUserRecoveryConfig {
  return {
    version: 1,
    backupCodes: [],
    backupGeneratedAt: null,
    pinHash: null,
    pinUpdatedAt: null,
    securityQuestions: [],
    questionsUpdatedAt: null,
    onboardingPasswordUpdated: false,
  }
}

function parseStoredConfig(raw: unknown): StoredUserRecoveryConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createEmptyConfig()
  }
  const obj = raw as Record<string, unknown>

  const backupCodes: StoredBackupCode[] = Array.isArray(obj.backupCodes)
    ? obj.backupCodes
        .filter(
          (item): item is { hash: string; usedAt?: unknown } =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as { hash?: unknown }).hash === 'string' &&
            (item as { hash: string }).hash.length > 0
        )
        .map((item) => ({
          hash: item.hash,
          usedAt: typeof item.usedAt === 'string' ? item.usedAt : null,
        }))
    : []

  const securityQuestions: StoredSecurityQuestion[] = Array.isArray(obj.securityQuestions)
    ? obj.securityQuestions
        .filter(
          (item): item is { prompt: string; answerHash: string } =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as { prompt?: unknown }).prompt === 'string' &&
            typeof (item as { answerHash?: unknown }).answerHash === 'string' &&
            (item as { prompt: string }).prompt.trim().length > 0 &&
            (item as { answerHash: string }).answerHash.length > 0
        )
        .slice(0, 2)
        .map((item) => ({
          prompt: item.prompt.trim(),
          answerHash: item.answerHash,
        }))
    : []

  return {
    version: 1,
    backupCodes,
    backupGeneratedAt: typeof obj.backupGeneratedAt === 'string' ? obj.backupGeneratedAt : null,
    pinHash: typeof obj.pinHash === 'string' && obj.pinHash.length > 0 ? obj.pinHash : null,
    pinUpdatedAt: typeof obj.pinUpdatedAt === 'string' ? obj.pinUpdatedAt : null,
    securityQuestions,
    questionsUpdatedAt: typeof obj.questionsUpdatedAt === 'string' ? obj.questionsUpdatedAt : null,
    onboardingPasswordUpdated: obj.onboardingPasswordUpdated === true,
  }
}

export function normalizePersonName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function normalizeSecurityAnswer(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function normalizeRecoveryCode(value: string): string {
  const clean = value.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (clean.length === 10 && clean.startsWith('NX')) {
    return `NX-${clean.slice(2, 6)}-${clean.slice(6, 10)}`
  }
  if (clean.length === 8) {
    return `NX-${clean.slice(0, 4)}-${clean.slice(4, 8)}`
  }
  return value.trim().toUpperCase()
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) {
    return 'La nueva contraseña debe tener al menos 8 caracteres, incluyendo letras y números.'
  }
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return 'La nueva contraseña debe incluir al menos una letra y un número.'
  }
  if (password.length > 128) {
    return 'La nueva contraseña no puede exceder 128 caracteres.'
  }
  return null
}

export function validateRecoveryPin(pin: string): string | null {
  const trimmed = pin.trim()
  if (!/^\d{6,8}$/.test(trimmed)) {
    return 'El PIN de recuperación debe tener entre 6 y 8 dígitos numéricos.'
  }
  if (/^(\d)\1+$/.test(trimmed)) {
    return 'El PIN no puede estar compuesto por el mismo dígito repetido.'
  }
  const sequentialAsc = '0123456789'
  const sequentialDesc = '9876543210'
  if (sequentialAsc.includes(trimmed) || sequentialDesc.includes(trimmed)) {
    return 'El PIN no puede ser una secuencia numérica simple (ej. 123456).'
  }
  return null
}

function generateSingleBackupCode(): string {
  const bytes = crypto.randomBytes(8)
  let chars = ''
  for (let i = 0; i < 8; i++) {
    chars += BACKUP_CODE_ALPHABET[bytes[i] % BACKUP_CODE_ALPHABET.length]
  }
  return `NX-${chars.slice(0, 4)}-${chars.slice(4, 8)}`
}

export function toEstadoRecuperacion(config: StoredUserRecoveryConfig): EstadoRecuperacionUsuario {
  const backupCodesTotal = config.backupCodes.length
  const backupCodesRemaining = config.backupCodes.filter((c) => !c.usedAt).length
  const hasPin = Boolean(config.pinHash)
  const hasSecurityQuestions = config.securityQuestions.length === 2

  const configuredMethodsCount =
    (backupCodesRemaining > 0 ? 1 : 0) + (hasPin ? 1 : 0) + (hasSecurityQuestions ? 1 : 0)

  return {
    backupCodesRemaining,
    backupCodesTotal,
    backupGeneratedAt: config.backupGeneratedAt,
    hasPin,
    pinUpdatedAt: config.pinUpdatedAt,
    hasSecurityQuestions,
    questionPrompts: config.securityQuestions.map((q) => q.prompt),
    questionsUpdatedAt: config.questionsUpdatedAt,
    configuredMethodsCount,
    onboardingPasswordUpdated: config.onboardingPasswordUpdated,
  }
}

async function loadUserRecoveryConfig(userId: string): Promise<StoredUserRecoveryConfig> {
  const row = await prisma.platformConfig.findUnique({
    where: { key: buildConfigKey(userId) },
    select: { value: true },
  })
  return parseStoredConfig(row?.value)
}

async function saveUserRecoveryConfig(
  userId: string,
  config: StoredUserRecoveryConfig,
  txClient?: Prisma.TransactionClient
): Promise<void> {
  const db = txClient ?? prisma
  await db.platformConfig.upsert({
    where: { key: buildConfigKey(userId) },
    create: {
      key: buildConfigKey(userId),
      value: config as unknown as Prisma.InputJsonValue,
      updatedBy: userId,
    },
    update: {
      value: config as unknown as Prisma.InputJsonValue,
      updatedBy: userId,
    },
  })
}

export async function obtenerEstadoRecuperacionUsuario(
  userId: string
): Promise<EstadoRecuperacionUsuario> {
  const config = await loadUserRecoveryConfig(userId)
  return toEstadoRecuperacion(config)
}

export async function marcarPasswordOnboardingUsuario(
  userId: string,
  completado: boolean
): Promise<void> {
  const current = await loadUserRecoveryConfig(userId)
  if (current.onboardingPasswordUpdated === completado) return
  await saveUserRecoveryConfig(userId, {
    ...current,
    onboardingPasswordUpdated: completado,
  })
}

async function completarOnboardingSiCorresponde(
  userId: string,
  config: StoredUserRecoveryConfig
): Promise<{ configFinal: StoredUserRecoveryConfig; onboardingCompleted: boolean }> {
  if (!config.onboardingPasswordUpdated) {
    return { configFinal: config, onboardingCompleted: false }
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { mustChangePassword: true },
  })

  if (!user?.mustChangePassword) {
    const cleaned = { ...config, onboardingPasswordUpdated: false }
    await saveUserRecoveryConfig(userId, cleaned)
    return { configFinal: cleaned, onboardingCompleted: false }
  }

  await prisma.user.update({
    where: { id: userId },
    data: { mustChangePassword: false },
  })

  const cleaned = { ...config, onboardingPasswordUpdated: false }
  await saveUserRecoveryConfig(userId, cleaned)
  return { configFinal: cleaned, onboardingCompleted: true }
}

export async function generarCodigosRespaldoUsuario({
  userId,
  actorRole,
  ipAddress,
  userAgent,
}: {
  userId: string
  actorRole: string
  ipAddress?: string
  userAgent?: string
}): Promise<{
  codes: string[]
  estado: EstadoRecuperacionUsuario
  onboardingCompleted: boolean
}> {
  const plainCodes = Array.from({ length: 6 }, () => generateSingleBackupCode())
  const hashedCodes: StoredBackupCode[] = await Promise.all(
    plainCodes.map(async (code) => ({
      hash: await bcrypt.hash(normalizeRecoveryCode(code), 11),
      usedAt: null,
    }))
  )

  const current = await loadUserRecoveryConfig(userId)
  const updated: StoredUserRecoveryConfig = {
    ...current,
    backupCodes: hashedCodes,
    backupGeneratedAt: new Date().toISOString(),
  }

  await saveUserRecoveryConfig(userId, updated)
  const { configFinal, onboardingCompleted } = await completarOnboardingSiCorresponde(
    userId,
    updated
  )

  await logAudit({
    actorId: userId,
    actorRole,
    action: 'recovery_config_updated',
    entity: 'auth_recovery',
    entityId: userId,
    newValue: {
      method: 'backup_code',
      totalGenerated: hashedCodes.length,
      onboardingCompleted,
    },
    reason: 'Generación personal de códigos de respaldo de un solo uso',
    ipAddress,
    userAgent,
  })

  return {
    codes: plainCodes,
    estado: toEstadoRecuperacion(configFinal),
    onboardingCompleted,
  }
}

export async function guardarPinRecuperacionUsuario({
  userId,
  actorRole,
  pin,
  ipAddress,
  userAgent,
}: {
  userId: string
  actorRole: string
  pin: string
  ipAddress?: string
  userAgent?: string
}): Promise<{ estado: EstadoRecuperacionUsuario; onboardingCompleted: boolean }> {
  const pinHash = await bcrypt.hash(pin.trim(), 12)
  const current = await loadUserRecoveryConfig(userId)
  const updated: StoredUserRecoveryConfig = {
    ...current,
    pinHash,
    pinUpdatedAt: new Date().toISOString(),
  }

  await saveUserRecoveryConfig(userId, updated)
  const { configFinal, onboardingCompleted } = await completarOnboardingSiCorresponde(
    userId,
    updated
  )

  await logAudit({
    actorId: userId,
    actorRole,
    action: 'recovery_config_updated',
    entity: 'auth_recovery',
    entityId: userId,
    newValue: { method: 'pin', configured: true, onboardingCompleted },
    reason: 'Configuración personal de PIN de recuperación independiente',
    ipAddress,
    userAgent,
  })

  return {
    estado: toEstadoRecuperacion(configFinal),
    onboardingCompleted,
  }
}

export async function guardarPreguntasSeguridadUsuario({
  userId,
  actorRole,
  questions,
  ipAddress,
  userAgent,
}: {
  userId: string
  actorRole: string
  questions: Array<{ prompt: string; answer: string }>
  ipAddress?: string
  userAgent?: string
}): Promise<{ estado: EstadoRecuperacionUsuario; onboardingCompleted: boolean }> {
  const hashedQuestions: StoredSecurityQuestion[] = await Promise.all(
    questions.slice(0, 2).map(async (q) => ({
      prompt: q.prompt.trim(),
      answerHash: await bcrypt.hash(normalizeSecurityAnswer(q.answer), 12),
    }))
  )

  const current = await loadUserRecoveryConfig(userId)
  const updated: StoredUserRecoveryConfig = {
    ...current,
    securityQuestions: hashedQuestions,
    questionsUpdatedAt: new Date().toISOString(),
  }

  await saveUserRecoveryConfig(userId, updated)
  const { configFinal, onboardingCompleted } = await completarOnboardingSiCorresponde(
    userId,
    updated
  )

  await logAudit({
    actorId: userId,
    actorRole,
    action: 'recovery_config_updated',
    entity: 'auth_recovery',
    entityId: userId,
    newValue: { method: 'questions', count: hashedQuestions.length, onboardingCompleted },
    reason: 'Configuración personal de preguntas de seguridad independientes',
    ipAddress,
    userAgent,
  })

  return {
    estado: toEstadoRecuperacion(configFinal),
    onboardingCompleted,
  }
}

async function estaCuentaBloqueadaParaRecuperacion(
  userId: string,
  userUpdatedAt: Date
): Promise<boolean> {
  const desde = new Date(
    Math.max(Date.now() - RECOVERY_WINDOW_MS, userUpdatedAt.getTime())
  )
  const fallosRecientes = await prisma.auditLog.count({
    where: {
      actorId: userId,
      entity: 'auth_recovery',
      action: 'recovery_failed',
      serverTs: { gte: desde },
    },
  })
  return fallosRecientes >= MAX_RECOVERY_FAILURES_PER_WINDOW
}

async function registrarFalloRecuperacion({
  userId,
  userRole,
  method,
  reason,
  ipAddress,
  userAgent,
}: {
  userId: string
  userRole: string
  method: RecoveryMethod | 'lookup_questions'
  reason: string
  ipAddress?: string
  userAgent?: string
}) {
  await logAudit({
    actorId: userId,
    actorRole: userRole,
    action: 'recovery_failed',
    entity: 'auth_recovery',
    entityId: userId,
    newValue: { method },
    reason,
    ipAddress,
    userAgent,
  }).catch((err) => {
    console.error('[account-recovery] Error registrando fallo:', err)
  })
}

async function evictActiveSessionsForUser({
  actorId,
  actorRole,
  ipAddress,
  userAgent,
}: {
  actorId: string
  actorRole: string
  ipAddress?: string
  userAgent?: string
}) {
  const desde = new Date(Date.now() - SESSION_WINDOW_MS)
  const eventos = await prisma.auditLog
    .findMany({
      where: {
        actorId,
        entity: 'auth',
        action: { in: ['login', 'session_evicted', 'logout'] },
        serverTs: { gte: desde },
      },
      orderBy: { serverTs: 'desc' },
      take: 60,
      select: { action: true, newValue: true },
    })
    .catch(() => [])

  const revocados = new Set<string>()
  for (const ev of eventos) {
    if (!ev.newValue || typeof ev.newValue !== 'object' || Array.isArray(ev.newValue)) continue
    const val = ev.newValue as Record<string, unknown>
    if (ev.action === 'session_evicted' && typeof val.evictedNonce === 'string') {
      revocados.add(val.evictedNonce)
    } else if (ev.action === 'logout' && typeof val.logoutNonce === 'string') {
      revocados.add(val.logoutNonce)
    }
  }

  const porRevocar = new Set<string>()
  for (const ev of eventos) {
    if (ev.action !== 'login') continue
    if (!ev.newValue || typeof ev.newValue !== 'object' || Array.isArray(ev.newValue)) continue
    const val = ev.newValue as Record<string, unknown>
    const nonce = typeof val.sessionNonce === 'string' ? val.sessionNonce : ''
    if (nonce && !revocados.has(nonce)) {
      porRevocar.add(nonce)
    }
  }

  for (const nonce of porRevocar) {
    await logAudit({
      actorId,
      actorRole,
      action: 'session_evicted',
      entity: 'auth',
      newValue: {
        evictedNonce: nonce,
        motivoSistema: 'password_recovered',
      },
      reason: 'Sesión revocada tras restablecimiento independiente de contraseña',
      ipAddress,
      userAgent,
    }).catch(() => undefined)
  }
}

export async function consultarPreguntasParaRecuperacion({
  email,
  fullName,
  ipAddress,
  userAgent,
}: {
  email: string
  fullName: string
  ipAddress?: string
  userAgent?: string
}): Promise<{ ok: true; prompts: [string, string] } | { ok: false; error: string }> {
  const genericError =
    'No fue posible validar la identidad o el método de preguntas de seguridad no está configurado en esta cuenta.'

  const emailClean = email.trim().toLowerCase()
  const nameNorm = normalizePersonName(fullName)
  if (!emailClean || !nameNorm) {
    return { ok: false, error: genericError }
  }

  const user = await prisma.user.findFirst({
    where: { email: { equals: emailClean, mode: 'insensitive' }, isActive: true },
    select: { id: true, fullName: true, role: true, updatedAt: true },
  })

  if (!user) {
    return { ok: false, error: genericError }
  }

  if (await estaCuentaBloqueadaParaRecuperacion(user.id, user.updatedAt)) {
    return {
      ok: false,
      error:
        'Se alcanzó el límite temporal de intentos de recuperación. Espera 15 minutos antes de volver a intentarlo.',
    }
  }

  if (normalizePersonName(user.fullName) !== nameNorm) {
    await registrarFalloRecuperacion({
      userId: user.id,
      userRole: String(user.role),
      method: 'lookup_questions',
      reason: 'Nombre completo no coincide al consultar preguntas de seguridad',
      ipAddress,
      userAgent,
    })
    return { ok: false, error: genericError }
  }

  const config = await loadUserRecoveryConfig(user.id)
  if (config.securityQuestions.length !== 2) {
    return { ok: false, error: genericError }
  }

  return {
    ok: true,
    prompts: [config.securityQuestions[0].prompt, config.securityQuestions[1].prompt],
  }
}

export async function ejecutarRecuperacionPassword({
  method,
  email,
  fullName,
  code,
  pin,
  answer1,
  answer2,
  newPassword,
  ipAddress,
  userAgent,
}: {
  method: RecoveryMethod
  email: string
  fullName?: string
  code?: string
  pin?: string
  answer1?: string
  answer2?: string
  newPassword: string
  ipAddress?: string
  userAgent?: string
}): Promise<{ ok: true; remainingBackupCodes?: number } | { ok: false; error: string }> {
  const genericFailure =
    'Los datos proporcionados no pudieron validarse o este método de recuperación no está configurado para la cuenta.'

  const emailClean = email.trim().toLowerCase()
  if (!emailClean) {
    return { ok: false, error: genericFailure }
  }

  const passwordError = validatePasswordStrength(newPassword)
  if (passwordError) {
    return { ok: false, error: passwordError }
  }

  const user = await prisma.user.findFirst({
    where: { email: { equals: emailClean, mode: 'insensitive' }, isActive: true },
    select: {
      id: true,
      fullName: true,
      role: true,
      passwordHash: true,
      updatedAt: true,
    },
  })

  if (!user) {
    return { ok: false, error: genericFailure }
  }

  if (await estaCuentaBloqueadaParaRecuperacion(user.id, user.updatedAt)) {
    return {
      ok: false,
      error:
        'Se alcanzó el límite temporal de intentos de recuperación para esta cuenta. Inténtalo nuevamente en 15 minutos.',
    }
  }

  const misMatchSamePassword = await bcrypt.compare(newPassword, user.passwordHash)
  if (misMatchSamePassword) {
    return {
      ok: false,
      error: 'La nueva contraseña debe ser diferente a la contraseña actual de tu cuenta.',
    }
  }

  const newPasswordHash = await bcrypt.hash(newPassword, 12)
  let remainingBackupCodes: number | undefined

  if (method === 'backup_code') {
    const normalizedCode = normalizeRecoveryCode(code ?? '')
    if (!normalizedCode || normalizedCode.length < 8) {
      return { ok: false, error: genericFailure }
    }

    const txResult = await prisma.$transaction(async (tx) => {
      if (typeof (tx as { $executeRaw?: unknown }).$executeRaw === 'function') {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${buildConfigKey(user.id)}))`
      }

      const row = await tx.platformConfig.findUnique({
        where: { key: buildConfigKey(user.id) },
        select: { value: true },
      })
      const config = parseStoredConfig(row?.value)
      if (config.backupCodes.length === 0) {
        return { matched: false as const, remaining: 0 }
      }

      let matchedIndex = -1
      for (let i = 0; i < config.backupCodes.length; i++) {
        const entry = config.backupCodes[i]
        if (entry.usedAt) continue
        const ok = await bcrypt.compare(normalizedCode, entry.hash)
        if (ok) {
          matchedIndex = i
          break
        }
      }

      if (matchedIndex === -1) {
        return {
          matched: false as const,
          remaining: config.backupCodes.filter((c) => !c.usedAt).length,
        }
      }

      const nextCodes = config.backupCodes.map((entry, idx) =>
        idx === matchedIndex ? { ...entry, usedAt: new Date().toISOString() } : entry
      )
      const nextConfig: StoredUserRecoveryConfig = {
        ...config,
        backupCodes: nextCodes,
      }

      await saveUserRecoveryConfig(user.id, nextConfig, tx)
      await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash: newPasswordHash,
          mustChangePassword: false,
        },
      })

      return {
        matched: true as const,
        remaining: nextCodes.filter((c) => !c.usedAt).length,
      }
    })

    if (!txResult.matched) {
      await registrarFalloRecuperacion({
        userId: user.id,
        userRole: String(user.role),
        method: 'backup_code',
        reason: 'Código de respaldo inválido o ya utilizado',
        ipAddress,
        userAgent,
      })
      return { ok: false, error: genericFailure }
    }

    remainingBackupCodes = txResult.remaining
  } else if (method === 'pin') {
    const nameNorm = normalizePersonName(fullName ?? '')
    const pinClean = (pin ?? '').trim()
    const config = await loadUserRecoveryConfig(user.id)

    if (
      !nameNorm ||
      normalizePersonName(user.fullName) !== nameNorm ||
      !/^\d{6,8}$/.test(pinClean) ||
      !config.pinHash
    ) {
      await registrarFalloRecuperacion({
        userId: user.id,
        userRole: String(user.role),
        method: 'pin',
        reason: 'Fallo de verificación de identidad o PIN de recuperación',
        ipAddress,
        userAgent,
      })
      return { ok: false, error: genericFailure }
    }

    const pinValid = await bcrypt.compare(pinClean, config.pinHash)
    if (!pinValid) {
      await registrarFalloRecuperacion({
        userId: user.id,
        userRole: String(user.role),
        method: 'pin',
        reason: 'PIN de recuperación incorrecto',
        ipAddress,
        userAgent,
      })
      return { ok: false, error: genericFailure }
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: newPasswordHash,
        mustChangePassword: false,
      },
    })
  } else if (method === 'questions') {
    const nameNorm = normalizePersonName(fullName ?? '')
    const ans1 = normalizeSecurityAnswer(answer1 ?? '')
    const ans2 = normalizeSecurityAnswer(answer2 ?? '')
    const config = await loadUserRecoveryConfig(user.id)

    if (
      !nameNorm ||
      normalizePersonName(user.fullName) !== nameNorm ||
      !ans1 ||
      !ans2 ||
      config.securityQuestions.length !== 2
    ) {
      await registrarFalloRecuperacion({
        userId: user.id,
        userRole: String(user.role),
        method: 'questions',
        reason: 'Fallo de verificación de identidad o preguntas no configuradas',
        ipAddress,
        userAgent,
      })
      return { ok: false, error: genericFailure }
    }

    const [ok1, ok2] = await Promise.all([
      bcrypt.compare(ans1, config.securityQuestions[0].answerHash),
      bcrypt.compare(ans2, config.securityQuestions[1].answerHash),
    ])

    if (!ok1 || !ok2) {
      await registrarFalloRecuperacion({
        userId: user.id,
        userRole: String(user.role),
        method: 'questions',
        reason: 'Respuestas a preguntas de seguridad incorrectas',
        ipAddress,
        userAgent,
      })
      return { ok: false, error: genericFailure }
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: newPasswordHash,
        mustChangePassword: false,
      },
    })
  } else {
    return { ok: false, error: genericFailure }
  }

  await evictActiveSessionsForUser({
    actorId: user.id,
    actorRole: String(user.role),
    ipAddress,
    userAgent,
  })

  await logAudit({
    actorId: user.id,
    actorRole: String(user.role),
    action: 'password_recovered',
    entity: 'auth_recovery',
    entityId: user.id,
    newValue: {
      method,
      remainingBackupCodes: remainingBackupCodes ?? null,
    },
    reason: `Restablecimiento autónomo de contraseña mediante método: ${method}`,
    ipAddress,
    userAgent,
  })

  return { ok: true, remainingBackupCodes }
}
