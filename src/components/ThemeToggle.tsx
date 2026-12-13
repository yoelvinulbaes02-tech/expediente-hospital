'use client'

import { useEffect, useState } from 'react'

export function ThemeToggle() {
  const [isDark, setIsDark] = useState(false)

  // Al cargar, revisamos si el HTML ya tiene la clase 'dark'
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsDark(document.documentElement.classList.contains('dark'))
    }, 0)
    return () => clearTimeout(timer)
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
      onClick={toggleTheme}
      className="w-10 h-10 flex items-center justify-center rounded-lg bg-[#E4F2F2] hover:bg-[#D1E9E9] dark:bg-[#2C7A7B]/40 dark:hover:bg-[#2C7A7B]/60 border border-[#B4DADA] dark:border-[#3E9B9C] text-[#287D7D] dark:text-[#67C3C1] transition-colors cursor-pointer"
      title="Cambiar tema"
    >
      {isDark ? <span className="text-xl">☀️</span> : <span className="text-xl">🌙</span>}
    </button>
  )
}