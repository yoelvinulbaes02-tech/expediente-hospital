import 'dotenv/config'
import { PrismaClient } from '@/generated/prisma'
import { PrismaNeon } from '@prisma/adapter-neon'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

function createOfflinePrismaProxy(): PrismaClient {
  const emptyModel = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'findMany' || prop === 'groupBy') return async () => []
        if (prop === 'count') return async () => 0
        if (prop === 'aggregate') return async () => ({ _sum: {}, _count: { _all: 0 }, _avg: {}, _min: {}, _max: {} })
        if (prop === 'findUnique' || prop === 'findFirst') return async () => null
        if (prop === 'create' || prop === 'update' || prop === 'upsert' || prop === 'delete') {
          return async () => ({})
        }
        if (prop === 'createMany' || prop === 'updateMany' || prop === 'deleteMany') {
          return async () => ({ count: 0 })
        }
        return async () => null
      },
    }
  )

  return new Proxy({} as PrismaClient, {
    get(_target, prop) {
      if (prop === '$transaction') {
        return async (ops: unknown) => {
          if (Array.isArray(ops)) return Promise.all(ops)
          if (typeof ops === 'function') return (ops as (tx: PrismaClient) => unknown)(createOfflinePrismaProxy())
          return []
        }
      }
      if (prop === '$connect' || prop === '$disconnect') return async () => {}
      if (prop === '$executeRaw' || prop === '$executeRawUnsafe') return async () => 0
      if (prop === '$queryRaw' || prop === '$queryRawUnsafe') return async () => []
      if (typeof prop === 'symbol') return undefined
      return emptyModel
    },
  })
}

const READ_OPERATIONS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
])

const RETRY_DELAYS_MS = [150, 450]

function esErrorTransitorioDb(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const errObj = error as { code?: unknown; message?: unknown; cause?: unknown }
  const code = typeof errObj.code === 'string' ? errObj.code.toUpperCase() : ''
  if (
    code === 'P1001' ||
    code === 'P1002' ||
    code === 'P1008' ||
    code === 'P1017' ||
    code === 'P2024' ||
    code === '57P01' ||
    code === '57P02' ||
    code === '57P03' ||
    code === 'ECONNRESET' ||
    code === 'ETIMEDOUT' ||
    code === 'EPIPE' ||
    code === 'ENOTFOUND'
  ) {
    return true
  }

  const msg = typeof errObj.message === 'string' ? errObj.message.toLowerCase() : ''
  if (
    msg.includes('connection terminated') ||
    msg.includes('terminating connection') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('epipe') ||
    msg.includes('enotfound') ||
    msg.includes('websocket') ||
    msg.includes('socket') ||
    msg.includes('timeout') ||
    msg.includes('fetch failed') ||
    msg.includes('could not connect') ||
    msg.includes("can't reach database server") ||
    msg.includes('server has closed the connection')
  ) {
    return true
  }

  if (errObj.cause && errObj.cause !== error) {
    return esErrorTransitorioDb(errObj.cause)
  }

  return false
}

function esperarMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    return createOfflinePrismaProxy()
  }
  const adapter = new PrismaNeon(
    {
      connectionString,
      connectionTimeoutMillis: 15000,
      idleTimeoutMillis: 20000,
      max: 10,
    },
    {
      onPoolError: (err) => {
        console.error('[NEXO NeonPool]', err?.message ?? err)
      },
      onConnectionError: (err) => {
        console.error('[NEXO NeonConn]', err?.message ?? err)
      },
    }
  )

  const baseClient = new PrismaClient({ adapter })

  const resilientClient = baseClient.$extends({
    query: {
      $allModels: {
        async $allOperations({ operation, args, query }) {
          if (!READ_OPERATIONS.has(operation)) {
            return query(args)
          }

          let ultimoError: unknown
          for (let intento = 0; intento <= RETRY_DELAYS_MS.length; intento++) {
            try {
              return await query(args)
            } catch (err) {
              ultimoError = err
              if (intento >= RETRY_DELAYS_MS.length || !esErrorTransitorioDb(err)) {
                throw err
              }
              await esperarMs(RETRY_DELAYS_MS[intento]!)
            }
          }
          throw ultimoError
        },
      },
    },
  })

  return resilientClient as unknown as PrismaClient
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}

