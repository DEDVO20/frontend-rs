import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import {
  Button as AriaButton,
  Calendar as AriaCalendar,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  CalendarHeading,
  CalendarMonthPicker,
  CalendarYearPicker,
  I18nProvider,
  type CalendarProps,
  type DateValue,
} from 'react-aria-components'
import { cn } from '@/lib/utils'

/**
 * Calendario de shadcn/ui (versión React Aria), con los colores de Finto.
 * https://ui.shadcn.com/docs/components/aria/calendar
 * Sirve en las dos pieles (back office y portal) y en modo oscuro.
 */

const navBtn = cn(
  'inline-flex size-(--cell-size) items-center justify-center rounded-md outline-none transition-colors select-none',
  'text-navy-900/70 hover:bg-navy-900/5 hover:text-navy-900 dark:text-cream-100/70 dark:hover:bg-white/10 dark:hover:text-cream-100',
  'data-[focus-visible]:ring-2 data-[focus-visible]:ring-brand-400 data-[disabled]:opacity-40 data-[disabled]:pointer-events-none',
)

const dropdownCls = cn(
  'h-7 rounded-md border-0 bg-transparent px-1.5 text-sm font-medium outline-none cursor-pointer',
  'text-navy-900 hover:bg-navy-900/5 dark:text-cream-100 dark:hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-brand-400',
  '[&>option]:bg-white [&>option]:text-navy-900 dark:[&>option]:bg-navy-900 dark:[&>option]:text-cream-100',
)

export type CalendarExtraProps = {
  /** `dropdown` muestra selectores de mes y año (útil para fechas lejanas, como la de nacimiento). */
  captionLayout?: 'label' | 'dropdown'
  className?: string
}

export function Calendar<T extends DateValue>({ captionLayout = 'label', className, ...props }: Omit<CalendarProps<T>, 'className'> & CalendarExtraProps) {
  return (
    <I18nProvider locale="es-CO">
      <AriaCalendar
        {...props}
        data-slot="calendar"
        className={cn('group/calendar w-fit p-3 [--cell-size:--spacing(9)]', className)}
      >
        <div className="relative flex flex-col gap-3">
          <header className="absolute inset-x-0 top-0 flex items-center justify-between">
            <AriaButton slot="previous" className={navBtn}><ChevronLeftIcon className="size-4" /></AriaButton>
            <AriaButton slot="next" className={navBtn}><ChevronRightIcon className="size-4" /></AriaButton>
          </header>
          <div className="flex h-(--cell-size) items-center justify-center gap-1 px-(--cell-size)">
            {captionLayout === 'dropdown' ? (
              <>
                <CalendarMonthPicker format="short">
                  {p => (
                    <select aria-label={p['aria-label']} value={String(p.value)} onChange={e => p.onChange(Number(e.target.value))} className={dropdownCls}>
                      {p.items.map(i => <option key={i.id} value={i.id}>{i.formatted}</option>)}
                    </select>
                  )}
                </CalendarMonthPicker>
                <CalendarYearPicker visibleYears={120}>
                  {p => (
                    <select aria-label={p['aria-label']} value={String(p.value)} onChange={e => p.onChange(Number(e.target.value))} className={dropdownCls}>
                      {p.items.map(i => <option key={i.id} value={i.id}>{i.formatted}</option>)}
                    </select>
                  )}
                </CalendarYearPicker>
              </>
            ) : (
              <CalendarHeading className="text-sm font-semibold first-letter:uppercase text-navy-900 dark:text-cream-100 select-none" />
            )}
          </div>
          <CalendarGrid className="w-full border-collapse" weekdayStyle="short">
            <CalendarGridHeader>
              {day => (
                <CalendarHeaderCell className="pb-1 text-[0.75rem] font-normal capitalize text-navy-900/45 dark:text-cream-100/45 select-none">
                  {day.replace('.', '')}
                </CalendarHeaderCell>
              )}
            </CalendarGridHeader>
            <CalendarGridBody>
              {date => (
                <CalendarCell
                  date={date}
                  className={({ isOutsideMonth }) => cn('group/day p-0 outline-none select-none', isOutsideMonth && 'invisible')}
                >
                  {({ isSelected, isToday, isDisabled, isUnavailable, isFocusVisible, formattedDate }) => (
                    <div
                      className={cn(
                        'mx-auto flex size-(--cell-size) items-center justify-center rounded-md text-sm transition-colors cursor-pointer',
                        'text-navy-900 dark:text-cream-100 hover:bg-navy-900/5 dark:hover:bg-white/10',
                        isToday && !isSelected && 'bg-navy-900/5 font-semibold text-brand-700 dark:bg-white/10 dark:text-brand-300',
                        isSelected && 'bg-brand-600 font-semibold text-white hover:bg-brand-600 dark:text-white dark:hover:bg-brand-600',
                        (isDisabled || isUnavailable) && 'cursor-default opacity-35 hover:bg-transparent dark:hover:bg-transparent',
                        isUnavailable && 'line-through',
                        isFocusVisible && 'ring-2 ring-brand-400 ring-offset-1 ring-offset-white dark:ring-offset-navy-900',
                      )}
                    >
                      {formattedDate}
                    </div>
                  )}
                </CalendarCell>
              )}
            </CalendarGridBody>
          </CalendarGrid>
        </div>
      </AriaCalendar>
    </I18nProvider>
  )
}
