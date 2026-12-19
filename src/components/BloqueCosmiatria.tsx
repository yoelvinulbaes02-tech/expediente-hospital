import { guardarReporteEstudio } from '@/app/dashboard/paciente/[id]/actions-clinicas'

type EstudioItem = {
  id: string
  studyType: string
  title: string
  studyDate: Date | null
  result: string
  createdBy: string
  createdAt: Date
}

const fmtFechaHora = (d: Date) =>
  new Date(d).toLocaleString('es-DO', {
    timeZone: 'America/Santo_Domingo',
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

const fmtSoloFecha = (d: Date | null) =>
  d
    ? new Date(d).toLocaleDateString('es-DO', {
        timeZone: 'America/Santo_Domingo',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    : 'Sin fecha'

function hoyISO(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santo_Domingo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '01'
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function BloqueCosmiatria({
  episodeId,
  estudios,
  nombres,
  puedeRegistrar,
}: {
  episodeId: string
  estudios: EstudioItem[]
  nombres: Record<string, string>
  puedeRegistrar: boolean
}) {
  const fototipoReciente =
    estudios.find((s) => s.studyType === 'Fototipo / Biotipo Cutáneo') ?? null
  const evaluacionReciente =
    estudios.find((s) => s.studyType === 'Evaluación Cutánea / Zonas') ?? null
  const protocolos = estudios.filter((s) => s.studyType === 'Protocolo / Sesión Aplicada')
  const registrosFoto = estudios.filter(
    (s) =>
      s.studyType === 'Fotografía Clínica' ||
      s.studyType === 'Dermatoscopía' ||
      s.studyType === 'Lámpara de Wood' ||
      s.studyType === 'Análisis Facial Digital'
  )

  return (
    <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-rose-200 dark:border-rose-800 mb-6 print:hidden space-y-4">
      <h2 className="text-base font-bold text-rose-900 dark:text-rose-200 border-b border-rose-100 dark:border-rose-800 pb-2">
        ✨ Evaluación Dermatocosmética, Fototipo, Protocolos y Registro Fotográfico
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* 1. FOTOTIPO / TIPO DE PIEL */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-rose-800 dark:text-rose-300">
              Fototipo / Tipo de Piel
            </h3>
            {fototipoReciente && (
              <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                {fmtSoloFecha(fototipoReciente.studyDate)}
              </span>
            )}
          </div>
          {fototipoReciente ? (
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {fototipoReciente.title}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line">
                {fototipoReciente.result}
              </p>
              <p className="text-[10px] text-slate-400">
                {nombres[fototipoReciente.createdBy] || fototipoReciente.createdBy} ·{' '}
                {fmtFechaHora(fototipoReciente.createdAt)}
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic">Sin fototipo Fitzpatrick registrado.</p>
          )}
          {puedeRegistrar && (
            <details className="pt-1">
              <summary className="list-none cursor-pointer text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:underline">
                + Actualizar fototipo
              </summary>
              <form action={guardarReporteEstudio} className="mt-2 space-y-2">
                <input type="hidden" name="episodeId" value={episodeId} />
                <input type="hidden" name="studyType" value="Fototipo / Biotipo Cutáneo" />
                <input type="hidden" name="studyDate" value={hoyISO()} />
                <input
                  name="title"
                  required
                  placeholder="Ej. Fototipo III · Piel mixta sensible"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <textarea
                  name="result"
                  required
                  rows={2}
                  placeholder="Sensibilidad, reactividad, tolerancia a ácidos, FPS..."
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <button className="w-full py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer">
                  Guardar fototipo
                </button>
              </form>
            </details>
          )}
        </div>

        {/* 2. EVALUACIÓN CUTÁNEA / ZONAS A TRATAR */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-rose-800 dark:text-rose-300">
              Evaluación / Zonas
            </h3>
            {evaluacionReciente && (
              <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                {fmtSoloFecha(evaluacionReciente.studyDate)}
              </span>
            )}
          </div>
          {evaluacionReciente ? (
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {evaluacionReciente.title}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line">
                {evaluacionReciente.result}
              </p>
              <p className="text-[10px] text-slate-400">
                {nombres[evaluacionReciente.createdBy] || evaluacionReciente.createdBy} ·{' '}
                {fmtFechaHora(evaluacionReciente.createdAt)}
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic">Sin evaluación de zonas registrada.</p>
          )}
          {puedeRegistrar && (
            <details className="pt-1">
              <summary className="list-none cursor-pointer text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:underline">
                + Registrar evaluación
              </summary>
              <form action={guardarReporteEstudio} className="mt-2 space-y-2">
                <input type="hidden" name="episodeId" value={episodeId} />
                <input type="hidden" name="studyType" value="Evaluación Cutánea / Zonas" />
                <input type="hidden" name="studyDate" value={hoyISO()} />
                <input
                  name="title"
                  required
                  placeholder="Ej. Mejillas, frente y surco nasogeniano"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <textarea
                  name="result"
                  required
                  rows={2}
                  placeholder="Discromías, acné, poros, flacidez, hidratación..."
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <button className="w-full py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer">
                  Guardar evaluación
                </button>
              </form>
            </details>
          )}
        </div>

        {/* 3. PROTOCOLOS Y SESIONES ACTIVAS */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-rose-800 dark:text-rose-300">
            Protocolos / Sesiones ({protocolos.length})
          </h3>
          {protocolos.length > 0 ? (
            <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
              {protocolos.slice(0, 3).map((s) => (
                <div
                  key={s.id}
                  className="rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5"
                >
                  <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                    {s.title} · {fmtSoloFecha(s.studyDate)}
                  </p>
                  <p className="text-[10px] text-slate-500 line-clamp-2">{s.result}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic">Sin sesiones de cabina registradas aún.</p>
          )}
          {puedeRegistrar && (
            <details className="pt-1">
              <summary className="list-none cursor-pointer text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:underline">
                + Registrar sesión
              </summary>
              <form action={guardarReporteEstudio} className="mt-2 space-y-2">
                <input type="hidden" name="episodeId" value={episodeId} />
                <input type="hidden" name="studyType" value="Protocolo / Sesión Aplicada" />
                <input type="hidden" name="studyDate" value={hoyISO()} />
                <input
                  name="title"
                  required
                  placeholder="Ej. Peeling mandélico — Sesión 2/4"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <textarea
                  name="result"
                  required
                  rows={2}
                  placeholder="Activos usados, tiempo, tolerancia y cuidados..."
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <button className="w-full py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer">
                  Guardar sesión
                </button>
              </form>
            </details>
          )}
        </div>

        {/* 4. REGISTRO FOTOGRÁFICO Y ESTUDIOS CUTÁNEOS */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-rose-800 dark:text-rose-300">
            Fotografía / Controles ({registrosFoto.length})
          </h3>
          {registrosFoto.length > 0 ? (
            <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
              {registrosFoto.slice(0, 3).map((s) => (
                <div
                  key={s.id}
                  className="rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5"
                >
                  <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                    {s.studyType}: {s.title}
                  </p>
                  <p className="text-[10px] text-slate-500 line-clamp-2">{s.result}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic">
              Sin fotografías clínicas ni análisis cutáneos.
            </p>
          )}
          {puedeRegistrar && (
            <details className="pt-1">
              <summary className="list-none cursor-pointer text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:underline">
                + Añadir control / estudio
              </summary>
              <form action={guardarReporteEstudio} className="mt-2 space-y-2">
                <input type="hidden" name="episodeId" value={episodeId} />
                <select
                  name="studyType"
                  defaultValue="Fotografía Clínica"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                >
                  <option value="Fotografía Clínica">Fotografía Clínica (Antes/Después)</option>
                  <option value="Dermatoscopía">Dermatoscopía</option>
                  <option value="Lámpara de Wood">Lámpara de Wood</option>
                  <option value="Análisis Facial Digital">Análisis Facial Digital</option>
                </select>
                <input type="hidden" name="studyDate" value={hoyISO()} />
                <input
                  name="title"
                  required
                  placeholder="Ej. Control frontal / lateral 30 días"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <textarea
                  name="result"
                  required
                  rows={2}
                  placeholder="Hallazgos, mejoría percibida, observaciones..."
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <button className="w-full py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer">
                  Guardar control
                </button>
              </form>
            </details>
          )}
        </div>
      </div>
    </div>
  )
}
