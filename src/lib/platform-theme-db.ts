import { unstable_noStore as noStore } from 'next/cache'
import { prisma } from '@/lib/prisma'
import {
  DEFAULT_PLATFORM_THEME,
  sanitizarTemaPlataforma,
  type PlatformThemeConfig,
} from '@/lib/platform-theme'

const GLOBAL_THEME_KEY = 'global_theme'
const CACHE_TTL_MS = 5000

const globalForTheme = globalThis as unknown as {
  __nexoPlatformThemeCache?: {
    theme: PlatformThemeConfig
    expiresAt: number
  }
}

async function asegurarTablaPlatformConfig(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "PlatformConfig" (
      "key" TEXT PRIMARY KEY,
      "value" JSONB NOT NULL,
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedBy" TEXT
    )
  `)
}

export async function obtenerTemaPlataforma(): Promise<PlatformThemeConfig> {
  if (!process.env.DATABASE_URL) {
    return DEFAULT_PLATFORM_THEME
  }

  noStore()

  const cached = globalForTheme.__nexoPlatformThemeCache
  if (cached && cached.expiresAt > Date.now()) {
    return cached.theme
  }

  try {
    const queryPromise = prisma.$queryRaw<
      Array<{ value: unknown; updatedAt: Date | null; updatedBy: string | null }>
    >`
      SELECT "value", "updatedAt", "updatedBy"
      FROM "PlatformConfig"
      WHERE "key" = ${GLOBAL_THEME_KEY}
      LIMIT 1
    `

    const timeoutPromise = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), 1500)
    )

    const rows = await Promise.race([queryPromise, timeoutPromise])

    if (rows === null) {
      return cached?.theme ?? DEFAULT_PLATFORM_THEME
    }

    if (rows.length === 0) {
      globalForTheme.__nexoPlatformThemeCache = {
        theme: DEFAULT_PLATFORM_THEME,
        expiresAt: Date.now() + CACHE_TTL_MS,
      }
      return DEFAULT_PLATFORM_THEME
    }

    const row = rows[0]
    const parsed =
      typeof row.value === 'string'
        ? (JSON.parse(row.value) as Record<string, unknown>)
        : ((row.value ?? {}) as Record<string, unknown>)

    const theme = sanitizarTemaPlataforma({
      ...parsed,
      updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : parsed.updatedAt,
      updatedBy: row.updatedBy ?? parsed.updatedBy,
    })

    globalForTheme.__nexoPlatformThemeCache = {
      theme,
      expiresAt: Date.now() + CACHE_TTL_MS,
    }
    return theme
  } catch {
    return cached?.theme ?? DEFAULT_PLATFORM_THEME
  }
}

export async function guardarTemaPlataformaEnDb(
  themeInput: unknown,
  updatedBy: string
): Promise<PlatformThemeConfig> {
  const clean = sanitizarTemaPlataforma({
    ...(themeInput && typeof themeInput === 'object' ? themeInput : {}),
    updatedBy,
    updatedAt: new Date().toISOString(),
  })

  await asegurarTablaPlatformConfig()
  const jsonPayload = JSON.stringify(clean)

  await prisma.$executeRaw`
    INSERT INTO "PlatformConfig" ("key", "value", "updatedAt", "updatedBy")
    VALUES (${GLOBAL_THEME_KEY}, ${jsonPayload}::jsonb, NOW(), ${updatedBy})
    ON CONFLICT ("key") DO UPDATE
    SET "value" = EXCLUDED."value",
        "updatedAt" = NOW(),
        "updatedBy" = EXCLUDED."updatedBy"
  `

  globalForTheme.__nexoPlatformThemeCache = {
    theme: clean,
    expiresAt: Date.now() + CACHE_TTL_MS,
  }

  return clean
}
