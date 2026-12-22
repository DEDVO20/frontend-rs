import { expect, it } from 'vitest'
import { radarPoint, wrapLabel } from './radar'

it('el primer eje apunta hacia arriba y la escala va de 0 a 5', () => {
  const top = radarPoint(0, 5, 5, 100)
  expect(top.x).toBeCloseTo(0)
  expect(top.y).toBeCloseTo(-100)
  expect(radarPoint(0, 5, 2.5, 100).y).toBeCloseTo(-50)
  expect(radarPoint(1, 5, 5, 100).x).toBeGreaterThan(0)
})

it('parte las etiquetas largas en dos líneas equilibradas', () => {
  expect(wrapLabel('Liquidez')).toEqual(['Liquidez'])
  expect(wrapLabel('Presupuesto y rentabilidad')).toEqual(['Presupuesto y', 'rentabilidad'])
})
