// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AutoSaveText } from './AutoSaveText'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { cleanup(); vi.useRealTimers() })

const input = () => screen.getByLabelText<HTMLInputElement>('Nota')
const type = (value: string) => fireEvent.change(input(), { target: { value } })
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const ui = (value: string, onSave: (t: string) => void, requiredMessage?: string) =>
  <AutoSaveText value={value} onSave={onSave} label="Nota" maxLength={100} requiredMessage={requiredMessage} />

it('guarda al dejar de escribir aunque no se salga del campo', () => {
  const onSave = vi.fn()
  render(ui('', onSave))
  type('ho'); wait(300); type('hola '); wait(699)
  expect(onSave).not.toHaveBeenCalled()
  wait(1)
  expect(onSave.mock.calls).toEqual([['hola']])
})

it('conserva el espacio final mientras se sigue escribiendo', () => {
  const onSave = vi.fn()
  const { rerender } = render(ui('', onSave))
  type('hola '); wait(700)
  rerender(ui('hola', onSave))
  expect(input().value).toBe('hola ')
})

it('si falla no reintenta en bucle, conserva el texto y reintenta al salir', () => {
  const onSave = vi.fn()
  const { rerender } = render(ui('', onSave))
  type('hola'); wait(700)
  rerender(ui('', () => onSave('bucle')))
  wait(5000)
  expect(onSave).toHaveBeenCalledTimes(1)
  expect(input().value).toBe('hola')
  fireEvent.blur(input())
  expect(onSave).toHaveBeenCalledTimes(2)
})

it('muestra el valor nuevo si cambia por fuera', () => {
  const onSave = vi.fn()
  const { rerender } = render(ui('a', onSave))
  type('b'); wait(700)
  rerender(ui('b', onSave))
  rerender(ui('restablecido', onSave))
  expect(input().value).toBe('restablecido')
})

it('no guarda vacío un campo obligatorio', () => {
  const onSave = vi.fn()
  render(ui('a', onSave, 'Falta'))
  type(' '); wait(700); fireEvent.blur(input())
  expect(onSave).not.toHaveBeenCalled()
  expect(screen.getByRole('alert').textContent).toBe('Falta')
})
