'use client'

import { useEffect, useState } from 'react'

export function ThemeToggle({ showLabel = false }: { showLabel?: boolean }) {
  const [isDark, setIsDark] = useState(false)

  // Al cargar y ante cambios externos, sincronizar con la clase 'dark' del HTML
  useEffect(() => {
    const sync = () => {
      setIsDark(document.documentElement.classList.contains('dark'))
    }
    const timer = setTimeout(sync, 0)
    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })
    return () => {
      clearTimeout(timer)
      observer.disconnect()
    }
  }, [])

  const toggleTheme = () => {
    if (isDark) {
      document.documentElement.classList.remove('dark')
      setIsDark(false)
    } else {
      document.documentElement.classList.add('dark')
      setIsDark(true)
    }
  }

  return (
    <button
      type="button"
      data-winter-toggle="true"
      onClick={toggleTheme}
      className={
        showLabel
          ? 'h-10 px-3 flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold border bg-white/95 hover:bg-slate-100 border-slate-200 text-slate-800 dark:bg-slate-800/95 dark:hover:bg-slate-700 dark:border-slate-600 dark:text-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0'
          : 'w-10 h-10 flex items-center justify-center rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 transition-colors cursor-pointer'
      }
      title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
    >
      {isDark ? <span className="text-lg leading-none">☀️</span> : <span className="text-lg leading-none">🌙</span>}
      {showLabel && <span>{isDark ? 'Modo claro' : 'Modo oscuro'}</span>}
    </button>
  )
}