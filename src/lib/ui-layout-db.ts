import { unstable_noStore as noStore } from 'next/cache'
import { prisma } from '@/lib/prisma'
import {
  sanitizarUiLayoutStore,
  type UiLayoutStore,
} from '@/lib/ui-layout-config'

const UI_LAYOUT_KEY = 'ui_layout_config'
const CACHE_TTL_MS = 5000

const globalForLayout = globalThis as unknown as {
  __nexoUiLayoutCache?: {
    store: UiLayoutStore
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

export async function obtenerUiLayoutPlataforma(): Promise<UiLayoutStore> {
  if (!process.env.DATABASE_URL) {
    return { byInterface: {} }
  }

  noStore()

  const cached = globalForLayout.__nexoUiLayoutCache
  if (cached && cached.expiresAt > Date.now()) {
    return cached.store
  }

  try {
    const queryPromise = prisma.$queryRaw<
      Array<{ value: unknown; updatedAt: Date | null; updatedBy: string | null }>
    >`
      SELECT "value", "updatedAt", "updatedBy"
      FROM "PlatformConfig"
      WHERE "key" = ${UI_LAYOUT_KEY}
      LIMIT 1
    `

    const timeoutPromise = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), 1500)
    )

    const rows = await Promise.race([queryPromise, timeoutPromise])
    if (rows === null) {
      return cached?.store ?? { byInterface: {} }
    }

    if (rows.length === 0) {
      const empty: UiLayoutStore = { byInterface: {} }
      globalForLayout.__nexoUiLayoutCache = {
        store: empty,
        expiresAt: Date.now() + CACHE_TTL_MS,
      }
      return empty
    }

    const row = rows[0]
    const parsed =
      typeof row.value === 'string'
        ? (JSON.parse(row.value) as Record<string, unknown>)
        : ((row.value ?? {}) as Record<string, unknown>)

    const store = sanitizarUiLayoutStore({
      ...parsed,
      updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : parsed.updatedAt,
      updatedBy: row.updatedBy ?? parsed.updatedBy,
    })

    globalForLayout.__nexoUiLayoutCache = {
      store,
      expiresAt: Date.now() + CACHE_TTL_MS,
    }
    return store
  } catch {
    return cached?.store ?? { byInterface: {} }
  }
}

export async function guardarUiLayoutInterfazEnDb(
  interfaceKey: string,
  layoutConfig: unknown,
  updatedBy: string
): Promise<UiLayoutStore> {
  const actual = await obtenerUiLayoutPlataforma()
  const nowIso = new Date().toISOString()
  const nextByInterface = { ...actual.byInterface }

  if (layoutConfig === null) {
    delete nextByInterface[interfaceKey]
  } else {
    nextByInterface[interfaceKey] = {
      ...(layoutConfig as Record<string, unknown>),
      updatedAt: nowIso,
      updatedBy,
    } as UiLayoutStore['byInterface'][string]
  }

  const clean = sanitizarUiLayoutStore({
    byInterface: nextByInterface,
    updatedAt: nowIso,
    updatedBy,
  })

  await asegurarTablaPlatformConfig()
  const jsonPayload = JSON.stringify(clean)

  await prisma.$executeRaw`
    INSERT INTO "PlatformConfig" ("key", "value", "updatedAt", "updatedBy")
    VALUES (${UI_LAYOUT_KEY}, ${jsonPayload}::jsonb, NOW(), ${updatedBy})
    ON CONFLICT ("key") DO UPDATE
    SET "value" = EXCLUDED."value",
        "updatedAt" = NOW(),
        "updatedBy" = EXCLUDED."updatedBy"
  `

  globalForLayout.__nexoUiLayoutCache = {
    store: clean,
    expiresAt: Date.now() + CACHE_TTL_MS,
  }

  return clean
}
