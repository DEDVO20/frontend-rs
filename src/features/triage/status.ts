import type { TriageStatus } from './types'

export const TRIAGE_STATUS: Record<TriageStatus, { label: string; color: 'gray' | 'blue' | 'yellow' | 'green' | 'red' }> = {
  draft:       { label: 'Sin iniciar', color: 'gray' },
  in_progress: { label: 'En curso',    color: 'blue' },
  submitted:   { label: 'Por revisar', color: 'yellow' },
  published:   { label: 'Publicado',   color: 'green' },
  cancelled:   { label: 'Cancelado',   color: 'red' },
}
