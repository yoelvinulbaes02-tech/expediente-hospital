'use client'

import { useState } from 'react'
import { Building2, Layers } from 'lucide-react'
import { InputPassword } from '@/components/InputPassword'
import { crearResidenciaConAdmin } from '@/app/dashboard/plataforma/actions'

export function SuperAdminCrearResidenciaForm({
  defaultTarget = 'NORMAL',
  modeloEmail,
  compact = false,
}: {
  defaultTarget?: 'NORMAL' | 'MODELO'
  modeloEmail?: string | null
  compact?: boolean
}) {
  const [targetGroup, setTargetGroup] = useState<'NORMAL' | 'MODELO'>(defaultTarget)
  const esModelo = targetGroup === 'MODELO'

  return (
    <form action={crearResidenciaConAdmin} className="space-y-4">
      <input type="hidden" name="targetGroup" value={targetGroup} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setTargetGroup('NORMAL')}
          className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
            !esModelo
              ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100'
              : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Building2 className="w-4 h-4 mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
          <div>
            <p className="text-xs font-bold">Residencia Normal Independiente</p>
            <p className="text-[11px] opacity-80">
              Con su propio administrador inicial, contraseña y modalidad de cobro.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTargetGroup('MODELO')}
          className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
            esModelo
              ? 'border-sky-500 bg-sky-50/80 dark:bg-sky-950/40 text-sky-950 dark:text-sky-100'
              : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Layers className="w-4 h-4 mt-0.5 shrink-0 text-sky-600 dark:text-sky-400" />
          <div>
            <p className="text-xs font-bold">Dentro del Modelo de Presentación</p>
            <p className="text-[11px] opacity-80">
              Solo visible en el Modelo Único; adopta automáticamente su credencial.
            </p>
          </div>
        </button>
      </div>

      {esModelo && (
        <div className="px-3.5 py-2.5 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30 text-xs text-sky-900 dark:text-sky-200">
          Esta interfaz quedará <strong>exclusivamente dentro del Modelo Único de Presentación</strong> y adoptará automáticamente la credencial única{' '}
          <strong className="font-mono">{modeloEmail || 'del Modelo Único'}</strong> (no requiere crear usuario aparte ni cobrar suscripción).
        </div>
      )}

      <div className={`grid grid-cols-1 ${compact ? 'md:grid-cols-3' : 'md:grid-cols-3'} gap-4`}>
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            {esModelo ? 'Nombre de la Interfaz en el Modelo *' : 'Nombre de la Residencia / Clínica *'}
          </label>
          <input
            name="name"
            required
            placeholder={esModelo ? 'Ej. Pediatría Hospitalaria Demo' : 'Ej. Consulta Externa Medicina Interna'}
            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Especialidad *
          </label>
          <input
            name="specialty"
            required
            placeholder="Ej. Consulta Externa, Nefrología, Ortopedia..."
            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Interfaz Asignada *
          </label>
          <select
            name="interfaceMode"
            defaultValue="CONSULTAS"
            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold"
          >
            <option value="CONSULTAS">Consulta de Nefrología (Ambulatorio)</option>
            <option value="CONSULTAS_MEDICINA_INTERNA">Consulta de Medicina Interna (Ambulatorio)</option>
            <option value="CONSULTAS_UNICO">Consulta Único (Personalizable · 1 usuario)</option>
            <option value="CONSULTAS_NEUROLOGIA">Consulta de Neurología (Ambulatorio)</option>
            <option value="CONSULTAS_COSMIATRIA">Consulta de Medicina Estética (Estética / Piel)</option>
            <option value="PSIQUIATRIA">Psiquiatría (Consulta Individual)</option>
            <option value="HOSPITALIZACION">Interfaz de Hospitalización / Nefrología</option>
            <option value="HOSP_NEUROLOGIA">Interfaz de Neurología (Hospitalización)</option>
            <option value="HOSP_COSMIATRIA">Interfaz de Medicina Estética (Clínica / Cabina)</option>
            <option value="MEDICINA_INTERNA">Interfaz de Medicina Interna (Hospitalización)</option>
            <option value="CIRUGIA">Interfaz de Cirugía (Quirúrgico y Curas)</option>
            <option value="ORTOPEDIA">Interfaz de Ortopedia y Traumatología</option>
            <option value="EMERGENCIA">Interfaz de Emergencia (Trauma Shock / Observación)</option>
            <option value="HEMATOLOGIA">Interfaz de Hematología (Sala y Pase)</option>
            <option value="HEMODIALISIS">Interfaz de Hemodiálisis (Unidad Ambulatoria)</option>
            <option value="CARDIOLOGIA">Interfaz de Cardiología (Sala, UCI y Pase)</option>
          </select>
        </div>

        {esModelo ? (
          <>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Etiqueta corta en selector (opcional)
              </label>
              <input
                name="demoShortLabel"
                placeholder="Ej. Pediatría"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Descripción breve en tarjeta de presentación (opcional)
              </label>
              <input
                name="demoDescription"
                placeholder="Ej. Sala pediátrica, evolución diaria e interconsultas"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Modalidad del Plan (referencia)
              </label>
              <select
                name="planModalidad"
                defaultValue="GRUPAL"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold"
              >
                <option value="GRUPAL">🏢 Grupal (Múltiples usuarios)</option>
                <option value="INDIVIDUAL">👤 Individual (Paga cada usuario)</option>
                <option value="UNICO">⭐ Único (1 usuario · uso personal)</option>
              </select>
            </div>

            <div className="md:col-span-2 flex items-end justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold cursor-pointer"
              >
                + Crear Interfaz dentro del Modelo
              </button>
            </div>
          </>
        ) : (
          <>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Modalidad de Cobro *
              </label>
              <select
                name="planModalidad"
                defaultValue="GRUPAL"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold"
              >
                <option value="GRUPAL">🏢 Grupal (Paga la residencia)</option>
                <option value="INDIVIDUAL">👤 Individual (Paga cada usuario)</option>
                <option value="UNICO">⭐ Único (1 usuario · uso personal)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nombre del Plan
              </label>
              <input
                name="planName"
                defaultValue="Plan Residencia Mensual"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  USD Grupal
                </label>
                <input
                  name="monthlyPriceUsd"
                  type="number"
                  defaultValue={49}
                  min={0}
                  className="w-full px-2 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  USD Ind.
                </label>
                <input
                  name="individualPriceUsd"
                  type="number"
                  defaultValue={15}
                  min={0}
                  className="w-full px-2 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Máx. users
                </label>
                <input
                  name="maxActiveUsers"
                  type="number"
                  defaultValue={25}
                  min={1}
                  className="w-full px-2 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Días
                </label>
                <input
                  name="diasVigencia"
                  type="number"
                  defaultValue={30}
                  min={1}
                  className="w-full px-2 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Estado inicial
              </label>
              <select
                name="planStatus"
                defaultValue="ACTIVE"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                <option value="ACTIVE">Activa (Pagada)</option>
                <option value="TRIAL">Período de prueba (15 días)</option>
              </select>
            </div>

            <div className="md:col-span-3 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/50 dark:bg-teal-950/20 p-3.5 grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer md:col-span-2">
                <input
                  type="checkbox"
                  name="groupPricingEnabled"
                  value="true"
                  className="w-4 h-4 rounded"
                />
                <span>
                  Cobro grupal dinámico (sube automáticamente si se agregan más usuarios activos)
                </span>
              </label>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Usuarios incluidos en tarifa base
                </label>
                <input
                  name="groupIncludedUsers"
                  type="number"
                  min={0}
                  defaultValue={10}
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  USD extra por usuario adicional
                </label>
                <input
                  name="groupPricePerUserUsd"
                  type="number"
                  step="0.01"
                  min={0}
                  defaultValue={5}
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                />
              </div>
            </div>

            <div className="md:col-span-3 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/25 p-3.5 space-y-1">
              <label className="inline-flex items-start gap-2.5 text-xs font-bold text-indigo-950 dark:text-indigo-100 cursor-pointer">
                <input
                  type="checkbox"
                  name="requireOnboardingBilling"
                  value="true"
                  className="w-4 h-4 rounded mt-0.5 shrink-0"
                />
                <span>
                  Exigir elección de plan y registro de tarjeta / PayPal ($1.00 USD pago por registro) en el primer inicio de sesión
                </span>
              </label>
              <p className="text-[11px] text-indigo-800/90 dark:text-indigo-300 pl-6">
                Opcional · Aplica para modalidades <strong>Grupal</strong>, <strong>Individual</strong> y <strong>Único</strong> (ideal para consultas nuevas). Al entrar por primera vez, el usuario deberá cambiar su contraseña, elegir plan (<strong>1 mes, 3 meses, 6 meses o 1 año</strong>), registrar tarjeta o PayPal con cargo automático de <strong>$1.00 USD</strong> (&quot;Pago por registro&quot;) e iniciar <strong>15 días gratis</strong> antes del cobro automático. No podrá entrar al panel hasta completarlo.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nombre del Admin Inicial *
              </label>
              <input
                name="adminName"
                required
                placeholder="Ej. Dra. Carla Jiménez"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Correo del Admin Inicial *
              </label>
              <input
                name="adminEmail"
                type="email"
                required
                placeholder="jefe.consulta@hospital.com"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Contraseña temporal *
              </label>
              <InputPassword
                name="adminPassword"
                required
                minLength={8}
                placeholder="Mín. 8 caracteres (letras y números)"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>

            <div className="md:col-span-3 flex items-end justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold cursor-pointer"
              >
                + Crear Residencia y Usuario Admin
              </button>
            </div>
          </>
        )}
      </div>
    </form>
  )
}
