// Exportación CSV en el navegador.

/** Caracteres con los que Excel / Sheets / LibreOffice inician una fórmula. */
const FORMULA_START = /^[=+\-@\t\r]/

/**
 * Celda de texto: neutraliza fórmulas (CSV injection: `=HYPERLINK(...)`,
 * `=cmd|...`) anteponiendo `'`, y la entrecomilla escapando comillas.
 * Usar solo en columnas de texto: en las numéricas un `-` es un negativo.
 */
export function csvText(value: unknown): string {
  let s = String(value ?? '')
  if (FORMULA_START.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

/** Celda numérica: solo números finitos (un texto aquí podría ser una fórmula). */
export function csvNumber(value: unknown): string {
  const n = Number(value ?? 0)
  return Number.isFinite(n) ? String(n) : '0'
}

/**
 * Descarga un CSV (separador `;`, BOM UTF-8 para que Excel respete tildes).
 * Usa Blob en vez de `data:` + encodeURI: este último no codifica `#` y el
 * archivo quedaba cortado en el primer `#` del contenido.
 */
export function downloadCsv(filename: string, header: string[], rows: string[][]) {
  const content = '﻿' + [header.map(csvText).join(';'), ...rows.map(r => r.join(';'))].join('\r\n')
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
