// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { PeriodFilterBar } from './PeriodFilterBar'
import { usePeriodFilter, presetDates } from './period'
import type { ChartStyle } from './style'

afterEach(cleanup)

const style: ChartStyle = {
  colors: { facturado: '', notas: '', recaudo: '', grid: '', axis: '' },
  isDark: false,
  isInternal: true,
  cardCls: '',
  titleCls: '',
  mutedCls: '',
}

function setup() {
  const hook = renderHook(() => usePeriodFilter())
  const view = render(<PeriodFilterBar filter={hook.result.current} style={style} />)
  const rerender = () => view.rerender(<PeriodFilterBar filter={hook.result.current} style={style} />)
  const choose = (value: string) => {
    act(() => { fireEvent.change(screen.getByLabelText('Periodo'), { target: { value } }) })
    rerender()
  }
  return { hook, choose }
}

it('muestra un solo selector de periodo, sin la fila de botones', () => {
  setup()
  expect(screen.getByLabelText('Periodo')).toBeTruthy()
  expect(screen.queryAllByRole('button')).toHaveLength(0)
  expect(screen.queryByLabelText('Año')).toBeNull()
})

it('al elegir un año ofrece solo el actual y los 4 anteriores', () => {
  const { hook, choose } = setup()
  choose('year')
  const year = new Date().getFullYear()
  const options = [...(screen.getByLabelText('Año') as HTMLSelectElement).options].map(o => Number(o.value))
  expect(options).toEqual([year, year - 1, year - 2, year - 3, year - 4])
  expect(hook.result.current.dateParams.startDate).toBe(`${year}-01-01`)
})

it('un año anterior cubre el año completo', () => {
  expect(presetDates('year', '2024-06', '', '')).toEqual({ start: '2024-01-01', end: '2024-12-31' })
})
