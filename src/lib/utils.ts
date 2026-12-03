import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number, currency = 'COP') {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount)
}

export function formatDate(date: string | Date) {
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(new Date(date))
}

export function formatRelativeTime(date: string | Date) {
  const diff = Date.now() - new Date(date).getTime()
  const mins  = Math.floor(diff / 60000)
  if (mins < 1)   return 'ahora'
  if (mins < 60)  return `hace ${mins}m`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `hace ${hours}h`
  return formatDate(date)
}

/**
 * Quita de la barra de direcciones el query string y el hash (tokens de un solo
 * uso de invitación / recuperación) sin recargar ni navegar. Así no quedan en el
 * historial, en marcadores ni en capturas de pantalla.
 */
export function stripUrlSecrets() {
  if (window.location.search || window.location.hash) {
    window.history.replaceState(window.history.state, '', window.location.pathname)
  }
}

/** Devuelve la URL solo si es http(s); si no, undefined (no se renderiza el enlace). */
export function safeHttpUrl(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  try {
    const url = new URL(value)  // solo URLs absolutas
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined
  } catch {
    return undefined
  }
}
