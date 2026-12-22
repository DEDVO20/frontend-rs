// Geometría del radar: el primer eje arriba y los demás en el sentido del reloj.

export type Point = { x: number; y: number }

export function radarPoint(index: number, axes: number, value: number, radius: number, max = 5): Point {
  const angle = (index / axes) * 2 * Math.PI - Math.PI / 2
  const r = (value / max) * radius
  return { x: Math.cos(angle) * r, y: Math.sin(angle) * r }
}

export const toPoints = (points: Point[]) => points.map(p => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')

/** Divide una etiqueta en dos líneas equilibradas si no cabe en una. */
export function wrapLabel(text: string, max = 14): string[] {
  if (text.length <= max) return [text]
  const words = text.split(' ')
  let best = [text]
  let bestLen = text.length
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')]
    const len = Math.max(...lines.map(l => l.length))
    if (len < bestLen) { best = lines; bestLen = len }
  }
  return best
}
