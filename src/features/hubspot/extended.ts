import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'
import { useAuthStore } from '@/stores/authStore'
import { INTERNAL_ROLES } from '@/features/charts/style'

/** Tablero CRM avanzado (HubSpot): negocios, tickets, actividad y contactos de una empresa */

export interface ExtendedReport {
  counts: Record<string, number>
  deals: {
    summary: { total: number; open: number; won: number; lost: number; amountOpen: number; amountWon: number; amountLost: number }
    byStage: { stage: string; order: number; deals: number; amount: number }[]
    byOwner: { owner: string; open: number; won: number; lost: number; amountWon: number }[]
    lostReasons: { reason: string; deals: number }[]
    byRamo: { ramo: string; deals: number; won: number; amountWon: number }[]
    bySource: { source: string; deals: number; won: number }[]
    byCampaign: { campaign: string; deals: number; won: number }[]
    monthly: { period: string; won: number; lost: number; amountWon: number }[]
  }
  tickets: {
    summary: { total: number; open: number; closed: number; avgHoursToClose: number | null }
    byPriority: { priority: string; open: number; closed: number }[]
    byCategory: { category: string; tickets: number }[]
    byStage: { stage: string; order: number; tickets: number }[]
    monthly: { period: string; created: number; closed: number }[]
  }
  activity: {
    byOwner: { owner: string; calls: number; meetings: number; tasks: number; emails: number; notes: number; total: number }[]
    weekly: { week: string; calls: number; meetings: number; tasks: number; emails: number; notes: number }[]
    tasksByStatus: { status: string; tasks: number }[]
  }
  contacts: {
    total: number
    companies: number
    leads: number
    byLifecycle: { stage: string; contacts: number }[]
    bySource: { source: string; contacts: number }[]
    byLeadStatus: { status: string; records: number }[]
    monthly: { period: string; contacts: number; leads: number }[]
  }
}

export interface ExtendedReportResponse {
  enabled: boolean
  notConnected: boolean
  connection: { id: string; label: string } | null
  isSyncRunning: boolean
  lastSync: {
    status: 'running' | 'completed' | 'failed'
    started_at: string
    deals_count: number
    details: Record<string, string | number>
    error_message?: string | null
  } | null
  report: ExtendedReport | null
}

export function useExtendedReport(params: Record<string, string>, enabled = true) {
  return useQuery({
    queryKey: [...queryKeys.hubspotExtended, params],
    queryFn: async () => (await api.get<ExtendedReportResponse>('/api/hubspot/extended/report', { params })).data,
    enabled,
    // Al cambiar el periodo se conserva el tablero (y su filtro) mientras llega el nuevo
    placeholderData: keepPreviousData,
  })
}

/** ¿El cliente tiene el tablero CRM avanzado? (para el menú del portal) */
export function useCrmAdvancedEnabled() {
  const user = useAuthStore(s => s.user)
  const isClient = !!user && !INTERNAL_ROLES.includes(user.role)
  const { data } = useQuery({
    queryKey: [...queryKeys.hubspotExtended, 'enabled', user?.companyId],
    queryFn: async () => (await api.get<{ enabled: boolean }>('/api/hubspot/extended/enabled')).data.enabled,
    enabled: isClient && !!user?.companyId && !!user?.modules?.includes('siigo'),
    staleTime: 10 * 60_000,
  })
  return Boolean(data)
}

// ── Etiquetas en español de los valores internos de HubSpot ──────────────────

const SOURCES: Record<string, string> = {
  ORGANIC_SEARCH: 'Búsqueda orgánica',
  PAID_SEARCH: 'Búsqueda pagada',
  EMAIL_MARKETING: 'Email marketing',
  SOCIAL_MEDIA: 'Redes sociales',
  PAID_SOCIAL: 'Redes pagadas',
  REFERRALS: 'Referidos',
  OTHER_CAMPAIGNS: 'Otras campañas',
  DIRECT_TRAFFIC: 'Tráfico directo',
  OFFLINE: 'Fuentes offline',
  AI_REFERRALS: 'Referidos de IA',
  UNKNOWN: 'Sin fuente',
}

const LIFECYCLE: Record<string, string> = {
  subscriber: 'Suscriptor',
  lead: 'Lead',
  marketingqualifiedlead: 'Lead calificado (marketing)',
  salesqualifiedlead: 'Lead calificado (ventas)',
  opportunity: 'Oportunidad',
  customer: 'Cliente',
  evangelist: 'Promotor',
  other: 'Otro',
  sin_etapa: 'Sin etapa',
}

const STATUSES: Record<string, string> = {
  NEW: 'Nuevo',
  OPEN: 'Abierto',
  IN_PROGRESS: 'En curso',
  OPEN_DEAL: 'Negocio abierto',
  UNQUALIFIED: 'No calificado',
  ATTEMPTED_TO_CONTACT: 'Intento de contacto',
  CONNECTED: 'Conectado',
  BAD_TIMING: 'Mal momento',
  NOT_STARTED: 'Sin empezar',
  WAITING: 'En espera',
  COMPLETED: 'Completada',
  DEFERRED: 'Aplazada',
  SIN_ESTADO: 'Sin estado',
}

const PRIORITIES: Record<string, string> = {
  HIGH: 'Alta', MEDIUM: 'Media', LOW: 'Baja', URGENT: 'Urgente', SIN_PRIORIDAD: 'Sin prioridad',
}

/** Valor legible: el del diccionario o el valor original con mayúscula inicial */
const humanize = (dict: Record<string, string>) => (v: string) => {
  const known = dict[v] ?? dict[v.toUpperCase()] ?? dict[v.toLowerCase()]
  if (known) return known
  const s = v.replace(/_/g, ' ').toLowerCase()
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export const sourceLabel = humanize(SOURCES)
export const lifecycleLabel = humanize(LIFECYCLE)
export const statusLabel = humanize(STATUSES)
export const priorityLabel = humanize(PRIORITIES)
