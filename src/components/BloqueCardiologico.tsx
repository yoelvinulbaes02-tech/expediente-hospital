import { ChevronDown, Droplets, HeartPulse, History, ShieldCheck, ShieldAlert } from 'lucide-react'
import {
  registrarTFG,
  guardarVirales,
  guardarTipificacion,
} from '@/app/dashboard/paciente/[id]/actions-clinicas'
import { etiquetaRolClinico } from '@/lib/consultas-auth'

type Serologia = {
  status: string
  details: string | null
  recordedBy: string
  updatedAt: Date
}

type FeviRecord = {
  id?: string
  value: number
  recordedBy: string
  createdAt: Date
}

type Tipificacion = {
  bloodType: string | null
  recordedBy: string | null
  updatedAt: Date | null
}

type HistorialCambioItem = {
  id: string
  actorName: string
  actorRole: string
  atIso: string
  que: string
  detalle: string
}

const fmtFechaHora = (d: Date | string) =>
  new Date(d).toLocaleString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

export function BloqueCardiologico({
  episodeId,
  virales,
  feviActual,
  historialFevi = [],
  tipificacion,
  nombres,
  roles,
  historialCambios = [],
  puedeRegistrar,
}: {
  episodeId: string
  virales: Serologia | null
  feviActual: FeviRecord | null
  historialFevi?: FeviRecord[]
  tipificacion: Tipificacion
  nombres: Record<string, string>
  roles: Record<string, string>
  historialCambios?: HistorialCambioItem[]
  puedeRegistrar: boolean
}) {
  const esViralNegativo = !virales || virales.status === 'negativo'
  const esViralPendiente = virales?.status === 'pendiente'

  return (
    <details className="group bg-white p-5 rounded-xl shadow-sm border border-slate-200 mb-6 print:hidden">
      <summary className="list-none cursor-pointer flex flex-wrap items-center justify-between gap-2 group-open:border-b group-open:pb-2.5 group-open:mb-4 [&::-webkit-details-marker]:hidden">
        <div className="flex items-center gap-2 min-w-0">
          <ChevronDown className="w-4 h-4 text-slate-500 transition-transform group-open:rotate-0 -rotate-90 shrink-0" />
          <HeartPulse className="w-4 h-4 text-rose-600 shrink-0" />
          <h2 className="text-base font-bold text-slate-800">
            Cardiología · FEVI (%), Marcadores Virales y Tipificación
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 tabular-nums">
          <span>
            FEVI: <strong className="text-slate-900">{feviActual ? `${feviActual.value}%` : 'Pendiente'}</strong>
          </span>
          <span>
            Virales:{' '}
            <strong className="text-slate-900">
              {esViralNegativo ? 'Negativo' : esViralPendiente ? 'Pendiente' : 'Reactivo'}
            </strong>
          </span>
          <span>
            Grupo: <strong className="text-slate-900">{tipificacion.bloodType || 'Pendiente'}</strong>
          </span>
          <span className="font-medium text-slate-500 group-open:hidden">Expandir</span>
        </div>
      </summary>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* 1. FEVI (%) CON HISTORIAL COMPLETO */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1 mb-1">
              <HeartPulse className="w-3.5 h-3.5 text-rose-600" />
              <span>Fracción de Eyección (FEVI)</span>
            </span>
            {feviActual ? (
              <div>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-black text-rose-800 tabular-nums">
                    {feviActual.value}%
                  </span>
                  <span className="text-xs font-medium text-slate-500">FEVI</span>
                </div>
                <div className="mt-2 pt-1.5 border-t border-slate-200 text-[11px] text-slate-500 tabular-nums">
                  <span>Registró: </span>
                  <strong className="text-slate-700">
                    {nombres[feviActual.recordedBy] ?? feviActual.recordedBy}
                  </strong>
                  {roles[feviActual.recordedBy] && (
                    <span className="ml-1 text-slate-600 font-semibold">
                      ({etiquetaRolClinico(roles[feviActual.recordedBy])})
                    </span>
                  )}
                  <span className="block text-[10px] text-slate-400 mt-0.5">
                    {fmtFechaHora(feviActual.createdAt)}
                  </span>
                </div>

                {historialFevi.length > 1 && (
                  <details className="mt-2 pt-1.5 border-t border-slate-200">
                    <summary className="text-[11px] font-bold text-rose-700 hover:text-rose-900 cursor-pointer select-none">
                      Historial FEVI ({historialFevi.length})
                    </summary>
                    <div className="mt-1.5 max-h-36 overflow-y-auto space-y-1 pr-1">
                      {historialFevi.map((item, idx) => (
                        <div
                          key={item.id ?? `${item.createdAt.toString()}-${idx}`}
                          className="bg-white border border-slate-200 rounded px-2 py-1 text-[11px] tabular-nums"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-rose-800">FEVI {item.value}%</span>
                            <span className="text-[10px] text-slate-400">
                              {fmtFechaHora(item.createdAt)}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-500 truncate">
                            {nombres[item.recordedBy] ?? item.recordedBy}
                            {roles[item.recordedBy]
                              ? ` (${etiquetaRolClinico(roles[item.recordedBy])})`
                              : ''}
                          </p>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">Sin FEVI registrada.</p>
            )}
          </div>

          {puedeRegistrar && (
            <details className="mt-2 pt-2 border-t border-slate-200">
              <summary className="text-xs font-medium text-blue-600 hover:text-blue-800 cursor-pointer">
                + Nueva FEVI (%)
              </summary>
              <form action={registrarTFG} className="flex gap-2 mt-2">
                <input type="hidden" name="episodeId" value={episodeId} />
                <input type="hidden" name="metricLabel" value="FEVI" />
                <input
                  name="gfr"
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  required
                  placeholder="Ej. 47"
                  className="flex-1 px-2 py-1.5 border rounded text-xs text-slate-900 bg-white tabular-nums"
                />
                <button className="bg-rose-700 text-white text-xs px-2.5 py-1.5 rounded font-medium hover:bg-rose-800 cursor-pointer">
                  Guardar
                </button>
              </form>
            </details>
          )}
        </div>

        {/* 2. MARCADORES VIRALES */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
              Marcadores Virales
            </span>
            {esViralNegativo ? (
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-emerald-800">Negativo / No Reactivo</p>
                  <p className="text-[11px] text-slate-500">VIH, Hepatitis B y C</p>
                </div>
              </div>
            ) : esViralPendiente ? (
              <div className="flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-amber-800">Pendiente</p>
                  <p className="text-xs text-amber-700">{virales?.details || 'Esperando resultados'}</p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-red-800">Reactivo</p>
                  <p className="text-xs text-red-700 font-semibold">{virales?.details}</p>
                </div>
              </div>
            )}

            {virales && (
              <div className="mt-2 pt-1.5 border-t border-slate-200 text-[11px] text-slate-500 tabular-nums">
                <span>Registró: </span>
                <strong className="text-slate-700">
                  {nombres[virales.recordedBy] ?? virales.recordedBy}
                </strong>
                {roles[virales.recordedBy] && (
                  <span className="ml-1 text-slate-600 font-semibold">
                    ({etiquetaRolClinico(roles[virales.recordedBy])})
                  </span>
                )}
                <span className="block text-[10px] text-slate-400 mt-0.5">
                  {fmtFechaHora(virales.updatedAt)}
                </span>
              </div>
            )}
          </div>

          {puedeRegistrar && (
            <details className="mt-2 pt-2 border-t border-slate-200">
              <summary className="text-xs font-medium text-blue-600 hover:text-blue-800 cursor-pointer">
                Actualizar
              </summary>
              <form action={guardarVirales} className="space-y-2 mt-2">
                <input type="hidden" name="episodeId" value={episodeId} />
                <select
                  name="status"
                  defaultValue={virales?.status ?? 'negativo'}
                  className="w-full px-2 py-1.5 border rounded text-xs bg-white text-slate-900"
                >
                  <option value="negativo">Negativo (No reactivo)</option>
                  <option value="positivo">Positivo / Reactivo</option>
                  <option value="pendiente">Pendiente</option>
                </select>
                <input
                  name="details"
                  defaultValue={virales?.details ?? ''}
                  placeholder="Detalle (ej. VHC +)"
                  className="w-full px-2 py-1.5 border rounded text-xs text-slate-900 bg-white"
                />
                <button className="w-full bg-slate-800 text-white text-xs py-1.5 rounded font-medium hover:bg-slate-900 cursor-pointer">
                  Guardar
                </button>
              </form>
            </details>
          )}
        </div>

        {/* 3. TIPIFICACIÓN */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1 mb-1">
              <Droplets className="w-3.5 h-3.5 text-rose-600" />
              <span>Tipificación (Grupo y Rh)</span>
            </span>
            {tipificacion.bloodType ? (
              <div>
                <span className="text-2xl font-black text-rose-700">{tipificacion.bloodType}</span>
                {tipificacion.recordedBy && (
                  <div className="mt-2 pt-1.5 border-t border-slate-200 text-[11px] text-slate-500 tabular-nums">
                    <span>Registró: </span>
                    <strong className="text-slate-700">
                      {nombres[tipificacion.recordedBy] ?? tipificacion.recordedBy}
                    </strong>
                    {roles[tipificacion.recordedBy] && (
                      <span className="ml-1 text-slate-600 font-semibold">
                        ({etiquetaRolClinico(roles[tipificacion.recordedBy])})
                      </span>
                    )}
                    {tipificacion.updatedAt && (
                      <span className="block text-[10px] text-slate-400 mt-0.5">
                        {fmtFechaHora(tipificacion.updatedAt)}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">Sin tipificación registrada.</p>
            )}
          </div>

          {puedeRegistrar && (
            <details className="mt-2 pt-2 border-t border-slate-200">
              <summary className="text-xs font-medium text-blue-600 hover:text-blue-800 cursor-pointer">
                {tipificacion.bloodType ? 'Actualizar' : '+ Registrar grupo'}
              </summary>
              <form action={guardarTipificacion} className="space-y-2 mt-2">
                <input type="hidden" name="episodeId" value={episodeId} />
                <select
                  name="bloodType"
                  required
                  defaultValue={tipificacion.bloodType ?? ''}
                  className="w-full px-2 py-1.5 border rounded text-xs bg-white text-slate-900"
                >
                  <option value="">Seleccione grupo...</option>
                  <option value="O+">O Positivo (O+)</option>
                  <option value="O-">O Negativo (O-)</option>
                  <option value="A+">A Positivo (A+)</option>
                  <option value="A-">A Negativo (A-)</option>
                  <option value="B+">B Positivo (B+)</option>
                  <option value="B-">B Negativo (B-)</option>
                  <option value="AB+">AB Positivo (AB+)</option>
                  <option value="AB-">AB Negativo (AB-)</option>
                </select>
                <button className="w-full bg-rose-700 text-white text-xs py-1.5 rounded font-medium hover:bg-rose-800 cursor-pointer">
                  Guardar Tipificación
                </button>
              </form>
            </details>
          )}
        </div>
      </div>

      {historialCambios.length > 0 && (
        <details className="group/hist mt-4 pt-3 border-t border-slate-200">
          <summary className="list-none cursor-pointer flex items-center justify-between gap-2 text-xs font-bold text-slate-700 hover:text-slate-900 [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-slate-500" />
              <span>Historial de modificaciones de Cardiología ({historialCambios.length})</span>
            </span>
            <span className="text-[11px] font-medium text-slate-500">Ver cambios</span>
          </summary>
          <div className="mt-2.5 max-h-60 overflow-y-auto divide-y divide-slate-200 border border-slate-200 rounded-lg bg-slate-50">
            {historialCambios.map((item) => (
              <div key={item.id} className="px-3 py-2 text-[11px] space-y-0.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600 tabular-nums">
                  <span>
                    <strong className="text-slate-800">{item.actorName}</strong> (
                    {etiquetaRolClinico(item.actorRole)})
                  </span>
                  <span className="text-[10px] text-slate-500">{fmtFechaHora(item.atIso)}</span>
                </div>
                <p className="font-semibold text-slate-800">{item.que}</p>
                {item.detalle && <p className="text-slate-600">{item.detalle}</p>}
              </div>
            ))}
          </div>
        </details>
      )}
    </details>
  )
}
