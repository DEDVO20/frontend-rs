import { useEffect, useRef, useState } from 'react'
import { AlertCircle, ArrowLeft, ArrowRight, Check, CheckCircle2, Cloud, Loader2, Send } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import { createAutosave, type SaveState } from './autosave'
import { errorOf, type AnswerMap, type FormArea, type FormDimension, type OpenTriage, type TriageAnswer, type TriageAreaId } from './types'

// Cuestionario del triage: una dimensión por pantalla, con autoguardado.
// Paso 0 = presentación · 1..n = dimensiones · n+1 = revisión y envío.

const AREA_BAR: Record<TriageAreaId, string> = {
  negocios: 'bg-brand-500', financiera: 'bg-gold-500', humana: 'bg-navy-900',
}
const AREA_TEXT: Record<TriageAreaId, string> = {
  negocios: 'text-brand-600', financiera: 'text-gold-700', humana: 'text-navy-900',
}
const EXTRA: { kind: 'no_info' | 'not_applicable'; label: string }[] = [
  { kind: 'no_info', label: 'No tengo información / No puedo demostrarlo' },
  { kind: 'not_applicable', label: 'No aplica' },
]

const pendingIn = (d: FormDimension, answers: AnswerMap) => d.questions.filter(q => !answers[q.code]).length

type Props = {
  triage: OpenTriage
  save: (answers: AnswerMap) => Promise<unknown>
  submit: () => Promise<unknown>
  /** Dentro del portal del cliente, no desde el link privado */
  portal?: boolean
}

export function TriageForm({ triage, save, submit, portal }: Props) {
  const steps = triage.areas.flatMap(area => area.dimensions.map(dim => ({ area, dim })))
  const review = steps.length + 1

  const [answers, setAnswers] = useState<AnswerMap>(triage.answers)
  // Al retomar se abre la primera dimensión incompleta
  const [step, setStep] = useState(() => {
    if (!Object.keys(triage.answers).length) return 0
    const next = steps.findIndex(s => pendingIn(s.dim, triage.answers) > 0)
    return next === -1 ? review : next + 1
  })
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [saveError, setSaveError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const topRef = useRef<HTMLDivElement>(null)

  const [queue] = useState(() => createAutosave(save, (state, error) => {
    setSaveState(state)
    setSaveError(state === 'error' ? errorOf(error, 'Sin conexión: tus últimas respuestas aún no se guardan.') : '')
  }))

  useEffect(() => {
    // En el celular, cambiar de app puede cerrar la página: se guarda antes
    const onHide = () => { if (document.visibilityState === 'hidden') void queue.flush() }
    const onOnline = () => { void queue.flush() }
    const onLeave = (e: BeforeUnloadEvent) => { if (queue.isDirty()) e.preventDefault() }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('online', onOnline)
    window.addEventListener('beforeunload', onLeave)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('beforeunload', onLeave)
      void queue.flush()
    }
  }, [queue])

  const go = (to: number) => {
    void queue.flush()
    setStep(to)
    // En el portal el que se desplaza es el contenedor, no la ventana
    topRef.current?.scrollIntoView({ block: 'start' })
    topRef.current?.focus({ preventScroll: true })
  }
  const answer = (code: string, value: TriageAnswer) => {
    setAnswers(a => ({ ...a, [code]: value }))
    queue.set(code, value)
  }
  const send = async () => {
    setSubmitting(true)
    setSubmitError('')
    try {
      if (await queue.flush()) await submit()
      else setSubmitError('Hay respuestas sin guardar. Revisa tu conexión e intenta de nuevo.')
    } catch (e) {
      setSubmitError(errorOf(e, 'No se pudo enviar. Intenta de nuevo.'))
    } finally { setSubmitting(false) }
  }

  const total = steps.reduce((n, s) => n + s.dim.questions.length, 0)
  const answered = total - steps.reduce((n, s) => n + pendingIn(s.dim, answers), 0)
  const current = steps[step - 1]

  return (
    <div ref={topRef} tabIndex={-1} className="relative space-y-5 outline-none">
      {step > 0 && (
        <div className="sticky top-0 z-10 -mx-4 px-4 py-3 bg-slate-50/95 backdrop-blur border-b border-slate-200">
          <div className="flex items-center justify-between gap-3 text-xs text-slate-500 mb-1.5">
            <span>{answered} de {total} respondidas</span>
            <SaveStatus state={saveState} />
          </div>
          <div className="h-2 rounded-full bg-slate-200 overflow-hidden" role="progressbar" aria-label="Avance del cuestionario"
            aria-valuemin={0} aria-valuemax={total} aria-valuenow={answered}>
            <div className="h-full rounded-full bg-primary-500 transition-all" style={{ width: `${(answered / total) * 100}%` }} />
          </div>
        </div>
      )}

      {saveError && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span className="flex-1 min-w-[180px]">{saveError}</span>
          <button type="button" onClick={() => void queue.flush()} className="font-semibold underline">Reintentar</button>
        </div>
      )}

      {step === 0 && <Intro triage={triage} total={total} portal={portal} onStart={() => go(1)} />}

      {current && <>
        <DimensionStep key={current.dim.code} area={current.area} dim={current.dim} number={step} count={steps.length}
          scale={triage.scale} answers={answers} onAnswer={answer} />
        <div className="flex justify-between gap-3">
          <Button variant="secondary" size="lg" onClick={() => go(step - 1)}><ArrowLeft className="w-4 h-4" />Anterior</Button>
          <Button size="lg" onClick={() => go(step + 1)}>{step === steps.length ? 'Revisar' : 'Siguiente'}<ArrowRight className="w-4 h-4" /></Button>
        </div>
      </>}

      {step === review && <>
        <Review areas={triage.areas} answers={answers} missing={total - answered} submitting={submitting} error={submitError}
          onOpen={code => go(steps.findIndex(s => s.dim.code === code) + 1)} onSubmit={() => void send()} />
        <Button variant="secondary" size="lg" disabled={submitting} onClick={() => go(step - 1)}><ArrowLeft className="w-4 h-4" />Anterior</Button>
      </>}
    </div>
  )
}

function SaveStatus({ state }: { state: SaveState }) {
  return (
    <span aria-live="polite" className="inline-flex items-center gap-1">
      {state === 'saving' && <><Loader2 className="w-3.5 h-3.5 animate-spin" />Guardando…</>}
      {state === 'saved' && <><Cloud className="w-3.5 h-3.5 text-emerald-600" />Guardado</>}
      {state === 'error' && <span className="text-red-600">Sin guardar</span>}
    </span>
  )
}

function Intro({ triage, total, portal, onStart }: { triage: OpenTriage; total: number; portal?: boolean; onStart: () => void }) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
      <div className="space-y-2">
        <h1 className="text-2xl font-display font-bold text-navy-900">Diagnóstico empresarial</h1>
        <p className="text-sm text-slate-600">
          {triage.contact_name ? `Hola, ${triage.contact_name}. ` : ''}Indica qué tan de acuerdo estás con {total} afirmaciones
          sobre <strong>{triage.company_name}</strong>. Con tus respuestas, Finto prepara su Mapa de Salud Empresarial.
        </p>
      </div>
      <ul className="space-y-3">
        {triage.areas.map(a => (
          <li key={a.id} className="flex gap-3">
            <span className={cn('w-1 rounded-full shrink-0', AREA_BAR[a.id])} aria-hidden />
            <div>
              <p className="text-sm font-semibold text-slate-900">{a.name}</p>
              <p className="text-xs text-slate-500">{a.description}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
        Si no tienes el dato, elige <strong>No tengo información</strong>; si la afirmación no corresponde a tu empresa,
        elige <strong>No aplica</strong>. Tus respuestas se guardan solas y puedes continuar después {portal ? 'desde esta misma sección' : 'con este mismo enlace'}.
      </p>
      <Button size="lg" className="w-full sm:w-auto" onClick={onStart}>Comenzar<ArrowRight className="w-4 h-4" /></Button>
    </section>
  )
}

function DimensionStep({ area, dim, number, count, scale, answers, onAnswer }: {
  area: FormArea; dim: FormDimension; number: number; count: number
  scale: OpenTriage['scale']; answers: AnswerMap; onAnswer: (code: string, a: TriageAnswer) => void
}) {
  return (
    <section className="space-y-4">
      <div>
        <p className={cn('text-xs font-bold uppercase tracking-wider', AREA_TEXT[area.id])}>{area.name} · {number} de {count}</p>
        <h1 className="text-xl font-display font-bold text-navy-900 mt-1">{dim.name}</h1>
      </div>
      {dim.questions.map((q, i) => {
        const value = answers[q.code]
        const selected = value?.kind === 'score' ? scale.find(s => s.score === value.score) : undefined
        return (
          <fieldset key={q.code} className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
            <legend className="sr-only">{q.text}</legend>
            <p aria-hidden className="flex gap-2 text-sm sm:text-base text-slate-900">
              <span className="text-slate-400 font-semibold">{i + 1}.</span>{q.text}
            </p>
            <div className="grid grid-cols-5 gap-2 mt-4">
              {scale.map(s => (
                <Option key={s.score} name={q.code} checked={selected?.score === s.score} label={s.label}
                  onSelect={() => onAnswer(q.code, { kind: 'score', score: s.score })} className="flex-col py-2.5 px-1 text-center">
                  <span aria-hidden className="text-lg font-bold leading-none">{s.score}</span>
                  <span aria-hidden className="hidden sm:block text-[11px] leading-tight mt-1.5">{s.label}</span>
                </Option>
              ))}
            </div>
            {/* En pantallas angostas las etiquetas no caben en los botones */}
            <div aria-hidden className="sm:hidden flex justify-between gap-2 text-[11px] text-slate-500 mt-1.5 min-h-4">
              {selected
                ? <span className="w-full text-center font-medium text-primary-700">{selected.label}</span>
                : <><span>{scale[0]?.label}</span><span className="text-right">{scale.at(-1)?.label}</span></>}
            </div>
            <div className="flex flex-col sm:flex-row gap-2 mt-3">
              {EXTRA.map(o => (
                <Option key={o.kind} name={q.code} checked={value?.kind === o.kind} label={o.label}
                  onSelect={() => onAnswer(q.code, { kind: o.kind })} className="px-3 py-2 text-xs">
                  <span aria-hidden>{o.label}</span>
                </Option>
              ))}
            </div>
          </fieldset>
        )
      })}
    </section>
  )
}

function Option({ name, checked, label, onSelect, className, children }: {
  name: string; checked: boolean; label: string; onSelect: () => void; className: string; children: React.ReactNode
}) {
  return (
    <label className={cn(
      'relative flex items-center justify-center rounded-xl border cursor-pointer transition-colors',
      'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-500 has-[:focus-visible]:ring-offset-1',
      checked ? 'bg-primary-600 border-primary-600 text-white' : 'bg-white border-slate-200 text-slate-600 hover:border-primary-300 hover:bg-primary-50',
      className,
    )}>
      <input type="radio" name={name} checked={checked} onChange={onSelect} aria-label={label} className="absolute inset-0 opacity-0 cursor-pointer" />
      {children}
    </label>
  )
}

function Review({ areas, answers, missing, submitting, error, onOpen, onSubmit }: {
  areas: FormArea[]; answers: AnswerMap; missing: number; submitting: boolean; error: string
  onOpen: (code: string) => void; onSubmit: () => void
}) {
  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-xl font-display font-bold text-navy-900">Revisa y envía</h1>
        <p className="text-sm text-slate-600 mt-1">
          {missing
            ? `Te ${missing === 1 ? 'falta 1 afirmación' : `faltan ${missing} afirmaciones`} por responder. Toca una sección para completarla.`
            : 'Respondiste todo. Puedes volver a cualquier sección antes de enviar.'}
        </p>
      </div>
      {areas.map(a => (
        <div key={a.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className={cn('h-1', AREA_BAR[a.id])} aria-hidden />
          <h2 className="px-5 pt-4 pb-2 text-sm font-semibold text-slate-900">{a.name}</h2>
          <ul>
            {a.dimensions.map(d => {
              const left = pendingIn(d, answers)
              return (
                <li key={d.code} className="border-t border-slate-100">
                  <button type="button" onClick={() => onOpen(d.code)} className="w-full flex items-center justify-between gap-3 px-5 py-3 text-left hover:bg-slate-50">
                    <span className="text-sm text-slate-700">{d.name}</span>
                    {left
                      ? <span className="shrink-0 text-xs font-semibold text-amber-700">{left === 1 ? 'Falta 1' : `Faltan ${left}`}</span>
                      : <span className="shrink-0 inline-flex items-center gap-1 text-xs text-emerald-600"><Check className="w-3.5 h-3.5" />Completa</span>}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <p className="text-sm text-slate-600">Después de enviar no podrás cambiar tus respuestas.</p>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <Button size="lg" className="w-full sm:w-auto" disabled={missing > 0} loading={submitting} onClick={onSubmit}>
          {!submitting && <Send className="w-4 h-4" />}Enviar respuestas
        </Button>
      </div>
    </section>
  )
}

export function TriageSubmitted({ companyName, portal }: { companyName: string; portal?: boolean }) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-10 text-center space-y-3">
      <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
      <h1 className="text-xl font-display font-bold text-navy-900">Recibimos tus respuestas</h1>
      <p className="text-sm text-slate-600 max-w-md mx-auto">
        El equipo de Finto las revisará y te compartirá el Mapa de Salud Empresarial de <strong>{companyName}</strong>. {portal ? 'Lo verás en esta misma sección.' : 'Ya puedes cerrar esta página.'}
      </p>
    </section>
  )
}
