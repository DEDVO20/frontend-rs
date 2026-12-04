import { useRef, useState, type ChangeEvent, type ChangeEventHandler } from 'react'
import { parseDate, today, getLocalTimeZone, type CalendarDate } from '@internationalized/date'
import { Button as AriaButton, Dialog, DialogTrigger, Popover } from 'react-aria-components'
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { Calendar } from '@/components/ui/calendar'
import { cn } from '@/lib/utils'

/**
 * Selector de fecha con el calendario de shadcn/ui (React Aria): botón + popover.
 * Reemplaza a `<input type="date">` sin cambiar el código que lo usa: recibe y
 * entrega la fecha como texto `AAAA-MM-DD` por `value` / `onChange(e.target.value)`.
 */

type BaseProps = {
  value?: string | null
  onChange?: ChangeEventHandler<HTMLInputElement>
  min?: string
  max?: string
  disabled?: boolean
  required?: boolean
  id?: string
  name?: string
  placeholder?: string
  className?: string
  title?: string
  'aria-label'?: string
}

// Estilo por defecto del disparador cuando no llega uno propio (parecido a los inputs del back office)
const DEFAULT_TRIGGER = 'w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900'

const popoverCls = cn(
  'z-[70] rounded-xl bg-white shadow-xl ring-1 ring-navy-900/10 outline-none',
  'dark:bg-navy-900 dark:ring-white/10',
)

const footerBtn = 'rounded-md px-2 py-1 text-xs font-semibold outline-none transition-colors text-brand-700 hover:bg-brand-500/10 dark:text-brand-300 focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-40'

// El popover se monta fuera del árbol: copia el tema (claro/oscuro) del lugar donde está el campo
const themeOf = (el: Element | null) => el?.closest('[data-theme]')?.getAttribute('data-theme') ?? 'light'

const safeParse = (v?: string | null): CalendarDate | null => {
  if (!v) return null
  try { return parseDate(v.slice(0, 10)) } catch { return null }
}

// Evento mínimo compatible con los manejadores de `<input>` (solo usan target.value)
const fakeEvent = (value: string) => ({ target: { value }, currentTarget: { value } }) as unknown as ChangeEvent<HTMLInputElement>

/** Campo oculto que mantiene la validación nativa de `required` en formularios. */
function RequiredProxy({ value, required, name }: { value: string; required?: boolean; name?: string }) {
  if (!required && !name) return null
  return <input tabIndex={-1} aria-hidden name={name} required={required} value={value} onChange={() => {}} className="sr-only" />
}

export function DateInput({ value, onChange, min, max, disabled, required, id, name, placeholder = 'Selecciona una fecha', className, ...rest }: BaseProps) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [theme, setTheme] = useState('light')
  const date = safeParse(value)
  const minValue = safeParse(min) ?? undefined
  const maxValue = safeParse(max) ?? undefined

  const emit = (v: string) => onChange?.(fakeEvent(v))
  const todayDate = today(getLocalTimeZone())
  const todayAllowed = (!minValue || todayDate.compare(minValue) >= 0) && (!maxValue || todayDate.compare(maxValue) <= 0)

  return (
    <>
      <DialogTrigger isOpen={open} onOpenChange={o => { if (o) setTheme(themeOf(triggerRef.current)); setOpen(o) }}>
        <AriaButton
          ref={triggerRef}
          id={id}
          isDisabled={disabled}
          aria-label={rest['aria-label']}
          data-empty={!date || undefined}
          className={cn(className ?? DEFAULT_TRIGGER,
            'inline-flex items-center justify-between gap-2 text-left cursor-pointer data-[disabled]:cursor-not-allowed data-[disabled]:opacity-60')}
        >
          <span title={rest.title} className={cn('truncate', !date && 'opacity-55')}>
            {date ? date.toDate(getLocalTimeZone()).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : placeholder}
          </span>
          <CalendarIcon className="size-4 shrink-0 opacity-50" />
        </AriaButton>
        <Popover triggerRef={triggerRef} placement="bottom start" offset={6} className={popoverCls} data-theme={theme}>
          <Dialog aria-label={rest['aria-label'] ?? 'Elegir fecha'} className="outline-none">
            <Calendar
              value={date}
              minValue={minValue}
              maxValue={maxValue}
              captionLayout="dropdown"
              onChange={d => { emit(d.toString()); setOpen(false) }}
            />
            <div className="flex items-center justify-between border-t border-navy-900/10 dark:border-white/10 px-3 py-2">
              <button type="button" className={footerBtn} disabled={!todayAllowed} onClick={() => { emit(todayDate.toString()); setOpen(false) }}>Hoy</button>
              {!required && date && (
                <button type="button" className={footerBtn} onClick={() => { emit(''); setOpen(false) }}>Borrar</button>
              )}
            </div>
          </Dialog>
        </Popover>
      </DialogTrigger>
      <RequiredProxy value={value ?? ''} required={required} name={name} />
    </>
  )
}

/** Años para el selector de mes: de 60 atrás a 10 adelante (respetando min/max), incluido el que se ve */
const yearOptions = (shown: number, min?: string, max?: string) => {
  const now = new Date().getFullYear()
  const from = Math.min(shown, Math.max(now - 60, min ? Number(min.slice(0, 4)) : -Infinity))
  const to = Math.max(shown, Math.min(now + 10, max ? Number(max.slice(0, 4)) : Infinity))
  return Array.from({ length: to - from + 1 }, (_, i) => to - i)
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic']

/**
 * Selector de mes (reemplaza a `<input type="month">`): `value` / `onChange` con texto `AAAA-MM`.
 */
export function MonthInput({ value, onChange, min, max, disabled, required, id, name, placeholder = 'Selecciona un mes', className, ...rest }: BaseProps) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [theme, setTheme] = useState('light')
  const current = /^\d{4}-\d{2}/.test(value ?? '') ? { y: Number(value!.slice(0, 4)), m: Number(value!.slice(5, 7)) } : null
  const [year, setYear] = useState(current?.y ?? new Date().getFullYear())
  const key = (y: number, m: number) => `${y}-${String(m).padStart(2, '0')}`
  const allowed = (k: string) => (!min || k >= min.slice(0, 7)) && (!max || k <= max.slice(0, 7))

  const pick = (k: string) => { onChange?.(fakeEvent(k)); setOpen(false) }
  const label = current ? `${MONTHS[current.m - 1]} ${current.y}` : placeholder

  return (
    <>
      <DialogTrigger isOpen={open} onOpenChange={o => {
        if (o) { setTheme(themeOf(triggerRef.current)); setYear(current?.y ?? new Date().getFullYear()) }
        setOpen(o)
      }}>
        <AriaButton
          ref={triggerRef}
          id={id}
          isDisabled={disabled}
          aria-label={rest['aria-label']}
          className={cn(className ?? DEFAULT_TRIGGER,
            'inline-flex items-center justify-between gap-2 text-left cursor-pointer data-[disabled]:cursor-not-allowed data-[disabled]:opacity-60')}
        >
          <span title={rest.title} className={cn('truncate capitalize', !current && 'opacity-55 normal-case')}>{label}</span>
          <CalendarIcon className="size-4 shrink-0 opacity-50" />
        </AriaButton>
        <Popover triggerRef={triggerRef} placement="bottom start" offset={6} className={popoverCls} data-theme={theme}>
          <Dialog aria-label={rest['aria-label'] ?? 'Elegir mes'} className="w-64 p-3 outline-none">
            <div className="mb-2 flex items-center justify-between">
              <button type="button" aria-label="Año anterior" onClick={() => setYear(y => y - 1)}
                className="inline-flex size-8 items-center justify-center rounded-md text-navy-900/70 hover:bg-navy-900/5 dark:text-cream-100/70 dark:hover:bg-white/10">
                <ChevronLeftIcon className="size-4" />
              </button>
              <select aria-label="Año" value={year} onChange={e => setYear(Number(e.target.value))}
                className="h-8 rounded-md border-0 bg-transparent px-1.5 text-sm font-semibold text-navy-900 outline-none cursor-pointer hover:bg-navy-900/5 focus-visible:ring-2 focus-visible:ring-brand-400 dark:text-cream-100 dark:hover:bg-white/10 [&>option]:bg-white [&>option]:text-navy-900 dark:[&>option]:bg-navy-900 dark:[&>option]:text-cream-100">
                {yearOptions(year, min, max).map(y => <option key={y} value={y}>{y}</option>)}
              </select>
              <button type="button" aria-label="Año siguiente" onClick={() => setYear(y => y + 1)}
                className="inline-flex size-8 items-center justify-center rounded-md text-navy-900/70 hover:bg-navy-900/5 dark:text-cream-100/70 dark:hover:bg-white/10">
                <ChevronRightIcon className="size-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {MONTHS.map((m, i) => {
                const k = key(year, i + 1)
                const selected = value?.slice(0, 7) === k
                const now = k === key(new Date().getFullYear(), new Date().getMonth() + 1)
                return (
                  <button key={m} type="button" disabled={!allowed(k)} onClick={() => pick(k)}
                    className={cn('h-9 rounded-md text-sm capitalize transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand-400',
                      'text-navy-900 hover:bg-navy-900/5 dark:text-cream-100 dark:hover:bg-white/10 disabled:opacity-35 disabled:hover:bg-transparent',
                      now && !selected && 'bg-navy-900/5 font-semibold text-brand-700 dark:bg-white/10 dark:text-brand-300',
                      selected && 'bg-brand-600 font-semibold text-white hover:bg-brand-600 dark:text-white dark:hover:bg-brand-600')}>
                    {m}
                  </button>
                )
              })}
            </div>
            {!required && current && (
              <div className="mt-2 flex justify-end border-t border-navy-900/10 dark:border-white/10 pt-2">
                <button type="button" className={footerBtn} onClick={() => pick('')}>Borrar</button>
              </div>
            )}
          </Dialog>
        </Popover>
      </DialogTrigger>
      <RequiredProxy value={value ?? ''} required={required} name={name} />
    </>
  )
}
