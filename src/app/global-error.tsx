'use client'

import { useEffect } from 'react'
import { AlertTriangle, RefreshCw, LogOut } from 'lucide-react'

const STORAGE_GLOBAL_RELOAD_KEY = 'nexo_global_reload_ts'
const STORAGE_GLOBAL_RETRY_KEY = 'nexo_global_manual_retry_ts'
const COOLDOWN_MS = 25_000

function esErrorGlobalRecuperable(error: unknown): boolean {
  if (typeof error === 'object' && error !== null && 'digest' in error && typeof (error as { digest?: unknown }).digest === 'string') {
    return true
  }
  const msg =
    error instanceof Error
      ? `${error.name} ${error.message}`.toLowerCase()
      : typeof error === 'string'
        ? error.toLowerCase()
        : ''
  return (
    msg.includes('chunkloaderror') ||
    msg.includes('loading chunk') ||
    msg.includes('dynamically imported module') ||
    msg.includes('failed to find server action') ||
    msg.includes("reading 'call'") ||
    msg.includes('server components render') ||
    msg.includes('unexpected response') ||
    msg.includes('failed to fetch') ||
    msg.includes('load failed') ||
    msg.includes('hydration')
  )
}

export default function GlobalError({
  error,
  retry,
  reset,
}: {
  error: unknown
  retry?: () => void
  reset?: () => void
}) {
  useEffect(() => {
    console.error('[NEXO GlobalError]', error)
    if (!esErrorGlobalRecuperable(error)) return
    try {
      const ultimo = Number(window.sessionStorage.getItem(STORAGE_GLOBAL_RELOAD_KEY) ?? '0')
      const ahora = Date.now()
      if (!ultimo || ahora - ultimo > COOLDOWN_MS) {
        window.sessionStorage.setItem(STORAGE_GLOBAL_RELOAD_KEY, String(ahora))
        window.location.reload()
      }
    } catch {
      // Ignorar si sessionStorage no está disponible
    }
  }, [error])

  const handleReintentar = () => {
    const ahora = Date.now()
    let reintentoReciente = false
    try {
      const prev = Number(window.sessionStorage.getItem(STORAGE_GLOBAL_RETRY_KEY) ?? '0')
      reintentoReciente = Boolean(prev && ahora - prev < 10_000)
      window.sessionStorage.setItem(STORAGE_GLOBAL_RETRY_KEY, String(ahora))
    } catch {
      // Ignorar si sessionStorage no está disponible
    }

    if (reintentoReciente) {
      window.location.reload()
      return
    }

    if (typeof retry === 'function') {
      retry()
      return
    }
    if (typeof reset === 'function') {
      reset()
      return
    }
    window.location.reload()
  }

  return (
    <html lang="es">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#f4f5f8',
          fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
          padding: '16px',
          color: '#1d1520',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '420px',
            backgroundColor: '#ffffff',
            border: '1px solid #e2dfe6',
            borderRadius: '16px',
            padding: '28px',
            boxShadow: '0 10px 25px rgba(89, 37, 52, 0.08)',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              width: '48px',
              height: '48px',
              margin: '0 auto 16px',
              borderRadius: '9999px',
              backgroundColor: '#f6e8ea',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#592534',
            }}
          >
            <AlertTriangle size={24} />
          </div>

          <h2 style={{ margin: '0 0 8px', fontSize: '18px', fontWeight: 700, color: '#592534' }}>
            Se produjo un error inesperado en NEXO
          </h2>
          <p style={{ margin: '0 0 20px', fontSize: '13px', color: '#685e72', lineHeight: 1.5 }}>
            Si tu navegador conservaba una sesión anterior desactualizada, puedes reiniciar la sesión
            limpia con un clic sin perder los datos guardados en el servidor.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button
              type="button"
              onClick={handleReintentar}
              style={{
                width: '100%',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                backgroundColor: '#287d7d',
                color: '#ffffff',
                border: 'none',
                borderRadius: '12px',
                padding: '10px 16px',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <RefreshCw size={16} />
              Reintentar carga
            </button>

            <form action="/api/auth/limpiar-sesion" method="POST" style={{ margin: 0 }}>
              <button
                type="submit"
                style={{
                  width: '100%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  backgroundColor: '#f4f5f8',
                  color: '#592534',
                  border: '1px solid #cecad5',
                  borderRadius: '12px',
                  padding: '10px 16px',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <LogOut size={16} />
                Reiniciar sesión limpia
              </button>
            </form>
          </div>
        </div>
      </body>
    </html>
  )
}
