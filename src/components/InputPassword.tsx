'use client'

import type { ChangeEventHandler, HTMLAttributes } from 'react'
import { useState } from 'react'

export function InputPassword({
  name,
  required = false,
  minLength,
  maxLength,
  placeholder = '••••••••',
  className = '',
  defaultValue,
  value,
  onChange,
  autoComplete,
  inputMode,
}: {
  name: string
  required?: boolean
  minLength?: number
  maxLength?: number
  placeholder?: string
  className?: string
  defaultValue?: string
  value?: string
  onChange?: ChangeEventHandler<HTMLInputElement>
  autoComplete?: string
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode']
}) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="relative">
      <input
        name={name}
        type={visible ? 'text' : 'password'}
        required={required}
        minLength={minLength}
        maxLength={maxLength}
        placeholder={placeholder}
        defaultValue={value === undefined ? defaultValue : undefined}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        inputMode={inputMode}
        className={`pr-10 ${className}`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Ocultar contraseña' : 'Ver contraseña'}
        title={visible ? 'Ocultar contraseña' : 'Ver contraseña'}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 text-base leading-none p-1 cursor-pointer select-none"
      >
        {visible ? '🙈' : '👁️'}
      </button>
    </div>
  )
}
