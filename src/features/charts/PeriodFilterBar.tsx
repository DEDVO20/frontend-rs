import { CalendarRange, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fmtPeriod } from './format'
import { MONTH_NAMES, toYmd, type PeriodFilter, type Preset } from './period'
import { type ChartStyle, chartInputCls } from './style'
import { DateInput } from '@/components/ui/date-input'

/** Años que se ofrecen al elegir un año o un mes (el actual y los 4 anteriores); para fechas más antiguas, el rango */
const YEARS_BACK = 5

/** Opciones del selector de periodo. Las que terminan en «…» muestran un control extra */
const OPTIONS: { id: Preset; label: string }[] = [
  { id: 'month-current', label: 'Este mes' },
  { id: 'month-previous', label: 'Mes anterior' },
  { id: '3m', label: 'Últimos 3 meses' },
  { id: '12m', label: 'Últimos 12 meses' },
  { id: 'year', label: 'Un año…' },
  { id: 'month', label: 'Un mes…' },
  { id: 'range', label: 'Rango de fechas…' },
  { id: 'all', label: 'Todo el histórico' },
]

/**
 * Filtro de periodo sobre las gráficas, en una sola línea: un selector con los atajos y, si hace
 * falta, el año, el mes o las fechas; al lado, el periodo aplicado en texto. `children` va a la derecha.
 */
export function PeriodFilterBar({ filter, style, children }: { filter: PeriodFilter; style: ChartStyle; children?: React.ReactNode }) {
  const { isInternal, cardCls, mutedCls } = style
  const now = new Date()
  const year = now.getFullYear()
  const inputCls = chartInputCls(isInternal)
  const years = Array.from({ length: YEARS_BACK }, (_, i) => year - i)

  const [pickYear, pickMonth] = filter.monthPick.split('-').map(Number) as [number, number]
  const maxMonth = pickYear === year ? now.getMonth() + 1 : 12
  const today = toYmd(now)
  // Presets antiguos (año actual / anterior) se muestran como «Un año…»
  const selected: Preset = filter.preset === 'year-current' || filter.preset === 'year-previous' ? 'year' : filter.preset

  const setYear = (y: number) => {
    // Si el mes aún no ha llegado en el año elegido, se usa el último mes disponible
    const m = y === year ? Math.min(pickMonth, now.getMonth() + 1) : pickMonth
    filter.setMonthPick(`${y}-${String(m).padStart(2, '0')}`)
  }
  const yearSelect = (
    <select aria-label="Año" value={pickYear} onChange={e => setYear(Number(e.target.value))} className={inputCls}>
      {/* Si el año guardado quedó fuera de la lista, se conserva como opción */}
      {!years.includes(pickYear) && <option value={pickYear}>{pickYear}</option>}
      {years.map(y => <option key={y} value={y}>{y}</option>)}
    </select>
  )

  return (
    <div className={cn(cardCls, 'py-3 flex flex-wrap items-center gap-2')}>
      <CalendarRange className={cn('w-4 h-4 shrink-0', mutedCls)} aria-hidden />
      <select
        aria-label="Periodo"
        value={selected}
        onChange={e => {
          const p = e.target.value as Preset
          // «Un año…» arranca en el año en curso
          if (p === 'year' && selected !== 'year') filter.setMonthPick(`${year}-${String(now.getMonth() + 1).padStart(2, '0')}`)
          filter.setPreset(p)
        }}
        className={cn(inputCls, 'font-semibold')}
      >
        {OPTIONS.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>

      {selected === 'year' && yearSelect}

      {selected === 'month' && (
        <>
          <select
            aria-label="Mes"
            value={pickMonth}
            onChange={e => filter.setMonthPick(`${pickYear}-${String(e.target.value).padStart(2, '0')}`)}
            className={inputCls}
          >
            {MONTH_NAMES.map((n, i) => <option key={n} value={i + 1} disabled={i + 1 > maxMonth}>{n}</option>)}
          </select>
          {yearSelect}
        </>
      )}

      {selected === 'range' && (
        <>
          <DateInput id="period-from" aria-label="Desde" value={filter.dateFrom} max={filter.dateTo || today}
            onChange={e => filter.setDateFrom(e.target.value)} className={inputCls} />
          <span className={cn('text-xs', mutedCls)} aria-hidden>–</span>
          <DateInput id="period-to" aria-label="Hasta" value={filter.dateTo} min={filter.dateFrom || undefined}
            onChange={e => filter.setDateTo(e.target.value)} className={inputCls} />
          {filter.invalid && <span className="text-xs font-semibold text-red-500">«Desde» debe ser anterior a «Hasta»</span>}
        </>
      )}

      {/* Periodo aplicado: solo cuando el atajo no lo dice por sí solo */}
      {selected !== 'range' && selected !== 'all' && (
        <span className={cn('text-xs', mutedCls)}>{filter.label}</span>
      )}

      {filter.month && (
        <button
          onClick={() => filter.setMonth(null)}
          title="Quitar el mes seleccionado"
          className="inline-flex items-center gap-1 px-3 py-1 rounded-xl text-xs font-semibold bg-primary-50 text-primary-700 ring-1 ring-primary-600/20 hover:bg-primary-100"
        >
          Detalle de {fmtPeriod(filter.month)} <X className="w-3 h-3" />
        </button>
      )}

      {children}
    </div>
  )
}
