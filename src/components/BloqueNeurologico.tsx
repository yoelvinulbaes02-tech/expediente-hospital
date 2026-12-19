import {
  guardarReporteEstudio,
  guardarTipificacion,
} from '@/app/dashboard/paciente/[id]/actions-clinicas'

type EstudioItem = {
  id: string
  studyType: string
  title: string
  studyDate: Date | null
  result: string
  createdBy: string
  createdAt: Date
}

type Tipificacion = {
  bloodType: string | null
  recordedBy: string | null
  updatedAt: Date | null
}

const ETIQUETA_ROL: Record<string, string> = {
  ADMIN: 'Admin',
  DOCTOR: 'Médico',
  RESIDENT: 'Residente',
  NURSE: 'Enf.',
  LAB: 'Laboratorio',
  READONLY: 'Lectura',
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

export function BloqueNeurologico({
  episodeId,
  estudios,
  tipificacion,
  nombres,
  roles,
  puedeRegistrar,
  pacienteResumen,
}: {
  episodeId: string
  estudios: EstudioItem[]
  tipificacion: Tipificacion
  nombres: Record<string, string>
  roles: Record<string, string>
  puedeRegistrar: boolean
  pacienteResumen?: {
    nombre: string
    edad: number | null
    cedula: string | null
    fecha: string
  }
}) {
  const recetas = estudios.filter((s) =>
    s.studyType.toLowerCase().includes('receta')
  )
  const fichasNeurologicas = estudios.filter(
    (s) => s.studyType === 'Ficha Neurológica'
  )
  const glasgowReciente =
    estudios.find((s) => s.studyType === 'Escala de Glasgow / Conciencia') ?? null
  const focalidadReciente =
    estudios.find((s) => s.studyType === 'Focalidad / Déficit Neurológico') ?? null
  const estudiosNeuro = estudios.filter(
    (s) =>
      s.studyType !== 'Receta Neurológica' &&
      s.studyType !== 'Ficha Neurológica' &&
      s.studyType !== 'Escala de Glasgow / Conciencia' &&
      s.studyType !== 'Focalidad / Déficit Neurológico'
  )

  const edadTexto =
    pacienteResumen?.edad !== null && pacienteResumen?.edad !== undefined
      ? `${pacienteResumen.edad} A.`
      : ''
  const plantillaDefaultTexto = [
    `Nombre: ${pacienteResumen?.nombre ?? ''}        Edad: ${edadTexto}`,
    `Cedula: ${pacienteResumen?.cedula ?? ''}`,
    `Fecha: ${pacienteResumen?.fecha ?? fmtSoloFecha(new Date())}`,
    'No. Autorización: ',
    '',
    'Dominancia: diestra.',
    'Ocupación: ',
    'Nacionalidad: dominicana.',
    '',
    'Antecedentes PP: negados.',
    'Antecedentes Medicamentosos: negados.',
    'Antecedentes Familiares: negados.',
    'Antecedentes Qx: negados.',
    'Alergias: negados.',
    'Transfusiones: negados.',
    'Antecedentes Traumaticos: negados.',
    'Toxicos: negados.',
    '',
    'HEA:',
    '',
    '',
    'Revisión por sistemas:',
    'Negados.',
    '',
    'Examen neurológico: fisiologico.',
    '',
    'Dx: ',
    '',
    'Plan: ',
  ].join('\n')

  return (
    <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-indigo-200 dark:border-indigo-800 mb-6 print:hidden space-y-5">
      <h2 className="text-base font-bold text-indigo-900 dark:text-indigo-200 border-b border-indigo-100 dark:border-indigo-800 pb-2">
        🧠 Valoración Neurológica, Neuroimagen, Tipificación y Recetas
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* 1. ESCALA DE GLASGOW / CONCIENCIA */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-300">
              Glasgow / Conciencia
            </h3>
            {glasgowReciente && (
              <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                {fmtSoloFecha(glasgowReciente.studyDate)}
              </span>
            )}
          </div>
          {glasgowReciente ? (
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {glasgowReciente.title}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line">
                {glasgowReciente.result}
              </p>
              <p className="text-[10px] text-slate-400">
                {nombres[glasgowReciente.createdBy] || glasgowReciente.createdBy}
                {roles[glasgowReciente.createdBy]
                  ? ` (${ETIQUETA_ROL[roles[glasgowReciente.createdBy]] || roles[glasgowReciente.createdBy]})`
                  : ''}{' '}
                · {fmtFechaHora(glasgowReciente.createdAt)}
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic">Sin puntaje Glasgow registrado.</p>
          )}
          {puedeRegistrar && (
            <details className="pt-1">
              <summary className="list-none cursor-pointer text-[11px] font-bold text-indigo-700 dark:text-indigo-300 hover:underline">
                + Actualizar Glasgow
              </summary>
              <form action={guardarReporteEstudio} className="mt-2 space-y-2">
                <input type="hidden" name="episodeId" value={episodeId} />
                <input type="hidden" name="studyType" value="Escala de Glasgow / Conciencia" />
                <input type="hidden" name="studyDate" value={hoyISO()} />
                <input
                  name="title"
                  required
                  placeholder="Ej. GCS 15/15 (O4 V5 M6)"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <textarea
                  name="result"
                  required
                  rows={2}
                  placeholder="Alerta, orientado, pupilas isocóricas reactivas..."
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <button className="w-full py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer">
                  Guardar valoración
                </button>
              </form>
            </details>
          )}
        </div>

        {/* 2. FOCALIDAD / DÉFICIT NEUROLÓGICO */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-300">
              Focalidad / Déficit
            </h3>
            {focalidadReciente && (
              <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                {fmtSoloFecha(focalidadReciente.studyDate)}
              </span>
            )}
          </div>
          {focalidadReciente ? (
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {focalidadReciente.title}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line">
                {focalidadReciente.result}
              </p>
              <p className="text-[10px] text-slate-400">
                {nombres[focalidadReciente.createdBy] || focalidadReciente.createdBy} ·{' '}
                {fmtFechaHora(focalidadReciente.createdAt)}
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic">Sin déficit focal registrado.</p>
          )}
          {puedeRegistrar && (
            <details className="pt-1">
              <summary className="list-none cursor-pointer text-[11px] font-bold text-indigo-700 dark:text-indigo-300 hover:underline">
                + Registrar focalidad / NIHSS
              </summary>
              <form action={guardarReporteEstudio} className="mt-2 space-y-2">
                <input type="hidden" name="episodeId" value={episodeId} />
                <input type="hidden" name="studyType" value="Focalidad / Déficit Neurológico" />
                <input type="hidden" name="studyDate" value={hoyISO()} />
                <input
                  name="title"
                  required
                  placeholder="Ej. Hemiparesia derecha 3/5 · NIHSS 6"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <textarea
                  name="result"
                  required
                  rows={2}
                  placeholder="Pares craneales, lenguaje, sensibilidad, reflejos..."
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <button className="w-full py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer">
                  Guardar focalidad
                </button>
              </form>
            </details>
          )}
        </div>

        {/* 3. NEUROIMAGEN / NEUROFISIOLOGÍA */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-300">
            Neuroimagen / EEG ({estudiosNeuro.length})
          </h3>
          {estudiosNeuro.length > 0 ? (
            <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
              {estudiosNeuro.slice(0, 3).map((s) => (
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
              Sin TAC, RMN, EEG o EMG registrados aún.
            </p>
          )}
          {puedeRegistrar && (
            <details className="pt-1">
              <summary className="list-none cursor-pointer text-[11px] font-bold text-indigo-700 dark:text-indigo-300 hover:underline">
                + Añadir estudio neurológico
              </summary>
              <form action={guardarReporteEstudio} className="mt-2 space-y-2">
                <input type="hidden" name="episodeId" value={episodeId} />
                <select
                  name="studyType"
                  defaultValue="RMN Cerebral"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                >
                  <option value="RMN Cerebral">RMN Cerebral</option>
                  <option value="TAC Craneal Simple">TAC Craneal Simple</option>
                  <option value="Angio-RMN / Angio-TAC">Angio-RMN / Angio-TAC</option>
                  <option value="Electroencefalograma (EEG)">Electroencefalograma (EEG)</option>
                  <option value="Electromiografía / VCN">Electromiografía / VCN</option>
                  <option value="Doppler Transcraneal / Carotídeo">
                    Doppler Transcraneal / Carotídeo
                  </option>
                  <option value="Punción Lumbar / LCR">Punción Lumbar / LCR</option>
                </select>
                <input type="hidden" name="studyDate" value={hoyISO()} />
                <input
                  name="title"
                  required
                  placeholder="Nombre o región del estudio..."
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <textarea
                  name="result"
                  required
                  rows={2}
                  placeholder="Hallazgos / conclusión..."
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <button className="w-full py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer">
                  Guardar estudio
                </button>
              </form>
            </details>
          )}
        </div>

        {/* 4. TIPIFICACIÓN SANGUÍNEA */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-300">
            Tipificación (Grupo y Rh)
          </h3>
          <p className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {tipificacion.bloodType || 'Sin registrar'}
          </p>
          {tipificacion.recordedBy && tipificacion.updatedAt && (
            <p className="text-[10px] text-slate-400">
              {nombres[tipificacion.recordedBy] || tipificacion.recordedBy} ·{' '}
              {fmtFechaHora(tipificacion.updatedAt)}
            </p>
          )}
          {puedeRegistrar && (
            <form action={guardarTipificacion} className="flex gap-1.5 pt-1">
              <input type="hidden" name="episodeId" value={episodeId} />
              <select
                name="bloodType"
                defaultValue={tipificacion.bloodType || ''}
                className="flex-1 px-2 py-1 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                <option value="">Seleccionar...</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
              </select>
              <button className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer">
                Guardar
              </button>
            </form>
          )}
        </div>
      </div>

      {/* ACÁPITE DE RECETAS NEUROLÓGICAS */}
      <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/20 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-200">
            💊 Recetas / Prescripción Neurológica ({recetas.length})
          </h3>
        </div>

        {recetas.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 italic">
            Sin recetas neurológicas registradas para este paciente.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {recetas.map((rx) => (
              <div
                key={rx.id}
                className="rounded-lg bg-white dark:bg-slate-800 border border-indigo-200/80 dark:border-indigo-800 p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-xs text-slate-900 dark:text-white">{rx.title}</strong>
                  <span className="text-[10px] font-semibold text-indigo-700 dark:text-indigo-300 tabular-nums">
                    {fmtSoloFecha(rx.studyDate)}
                  </span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-line">
                  {rx.result}
                </p>
                <p className="text-[10px] text-slate-400">
                  {nombres[rx.createdBy] || rx.createdBy} · {fmtFechaHora(rx.createdAt)}
                </p>
              </div>
            ))}
          </div>
        )}

        {puedeRegistrar && (
          <details className="pt-1">
            <summary className="list-none cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold">
              + Emitir receta neurológica
            </summary>
            <form action={guardarReporteEstudio} className="mt-3 space-y-2.5 max-w-2xl">
              <input type="hidden" name="episodeId" value={episodeId} />
              <input type="hidden" name="studyType" value="Receta Neurológica" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Medicamento(s) / Encabezado de receta *
                  </label>
                  <input
                    name="title"
                    required
                    placeholder="Ej. Levetiracetam 500 mg + Sumatriptán 50 mg"
                    className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Fecha
                  </label>
                  <input
                    type="date"
                    name="studyDate"
                    defaultValue={hoyISO()}
                    className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Dosis, vía, frecuencia, duración y cantidad *
                </label>
                <textarea
                  name="result"
                  required
                  rows={3}
                  placeholder="1. Levetiracetam 500 mg VO c/12h por 30 días — Cant: 60 tabletas&#10;2. Indicaciones de alarma y control en consulta externa"
                  className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <button className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer">
                Guardar receta
              </button>
            </form>
          </details>
        )}
      </div>

      {/* ACÁPITE DE PLANTILLA NEUROLÓGICA COMPLETA (INGRESO / NOTA) */}
      <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-slate-50/70 dark:bg-slate-900/40 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-200">
            📋 Ficha / Plantilla Neurológica Completa ({fichasNeurologicas.length})
          </h3>
        </div>

        {fichasNeurologicas.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 italic">
            Sin fichas neurológicas registradas aún. Abre el formulario abajo para completar la plantilla pre-llenada.
          </p>
        ) : (
          <div className="space-y-2.5">
            {fichasNeurologicas.map((ficha) => (
              <div
                key={ficha.id}
                className="rounded-lg bg-white dark:bg-slate-800 border border-indigo-200/80 dark:border-indigo-800 p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-xs text-slate-900 dark:text-white">{ficha.title}</strong>
                  <span className="text-[10px] font-semibold text-indigo-700 dark:text-indigo-300 tabular-nums">
                    {fmtSoloFecha(ficha.studyDate)}
                  </span>
                </div>
                <pre className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap font-sans leading-relaxed">
                  {ficha.result}
                </pre>
                <p className="text-[10px] text-slate-400">
                  {nombres[ficha.createdBy] || ficha.createdBy} · {fmtFechaHora(ficha.createdAt)}
                </p>
              </div>
            ))}
          </div>
        )}

        {puedeRegistrar && (
          <details className="pt-1">
            <summary className="list-none cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold">
              + Nueva Ficha Neurológica (Plantilla)
            </summary>
            <form action={guardarReporteEstudio} className="mt-3 space-y-2.5 max-w-3xl">
              <input type="hidden" name="episodeId" value={episodeId} />
              <input type="hidden" name="studyType" value="Ficha Neurológica" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Título de la nota / ingreso *
                  </label>
                  <input
                    name="title"
                    required
                    defaultValue="Evaluación Neurológica Inicial"
                    className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Fecha
                  </label>
                  <input
                    type="date"
                    name="studyDate"
                    defaultValue={hoyISO()}
                    className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Plantilla Neurológica (Pre-llenada con datos del paciente) *
                </label>
                <textarea
                  name="result"
                  required
                  rows={22}
                  defaultValue={plantillaDefaultTexto}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-mono leading-relaxed bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <button className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer">
                Guardar Ficha Neurológica
              </button>
            </form>
          </details>
        )}
      </div>
    </div>
  )
}
