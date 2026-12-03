export type Health = 'ok' | 'attention' | 'critical'
export type Severity = 'info' | 'attention' | 'critical'

export interface Thresholds {
  ctr_min: number
  cpa_target: number | null
  cpa_max: number
  daily_budget: number | null
  overspend_pct: number
  conversions_min: number
  calls_min: number
  whatsapp_min: number
  drop_pct: number
  adgroup_wasted_clicks: number
  adgroup_ctr_min: number
}

export interface GoogleAdsConnection {
  id: string
  company_id: string
  label: string
  customer_id: string
  login_customer_id: string | null
  active: boolean
  thresholds: Thresholds
  business_context: string
  learning_until: string | null
  notify_mode: 'always' | 'issues' | 'never'
  notify_emails: string[]
  notify_whatsapp: string[]
  last_test_at: string | null
  last_test_ok: boolean | null
  last_test_message: string | null
  has_own_token: boolean
  uses_platform_token: boolean
  platform_ready: boolean
  diagnosis_enabled: boolean
}

export interface Totals {
  impressions: number
  clicks: number
  cost: number
  conversions: number
  conversions_value: number
  ctr: number
  cpc: number
  cpa: number
}

export interface Finding {
  severity: Severity
  scope: string
  entity: string
  code: string
  message: string
  recommendation?: string
}

export interface Diagnosis {
  estado: 'ok' | 'atencion' | 'critico'
  titular: string
  resumen: string
  alertas: string[]
  accion: string
  contexto: string
}

export interface ReportSummary {
  current: Totals
  previous: Totals
  change: Record<'clicks' | 'cost' | 'conversions' | 'cpa' | 'ctr', number | null>
  avg_daily_cost: number
  daily_budget: number | null
  campaigns: number
  health: Record<Health, number>
  conversions: { whatsapp: number; llamadas: number; formularios: number; otros: number; total: number; value: number; actions: { name: string; bucket: string; conversions: number }[] }
  in_learning?: boolean
  currency?: string
  account_name?: string | null
}

export interface GoogleAdsReport {
  id: string
  connection_id: string
  started_at: string
  finished_at: string | null
  status: 'running' | 'completed' | 'failed'
  period_start: string | null
  period_end: string | null
  severity: Health | null
  summary: ReportSummary
  campaigns?: (Totals & { campaign_id: string; name: string; status: string; daily_budget: number | null; previous: Totals; cost_yesterday: number; health: Health; findings: Finding[] })[]
  ad_groups?: (Totals & { entity_id: string; campaign_name: string; name: string; health: Health; findings: Finding[] })[]
  findings?: Finding[]
  diagnosis: Diagnosis | null
  diagnosis_error: string | null
  notified: Record<string, string>
  error_message: string | null
}

export interface GoogleAdsOverview {
  connection: GoogleAdsConnection | null
  notConnected: boolean
  isRunning: boolean
  latest: GoogleAdsReport | null
  reports: GoogleAdsReport[]
}

export const HEALTH_LABEL: Record<Health, string> = { ok: 'En orden', attention: 'Atención', critical: 'Crítico' }
export const HEALTH_COLOR: Record<Health, 'green' | 'yellow' | 'red'> = { ok: 'green', attention: 'yellow', critical: 'red' }
export const SEVERITY_COLOR: Record<Severity, 'blue' | 'yellow' | 'red'> = { info: 'blue', attention: 'yellow', critical: 'red' }

export const money = (n: number | null | undefined) => `$${Math.round(Number(n ?? 0)).toLocaleString('es-CO')}`
export const fmtDateTime = (d: string | null) => (d ? new Date(d).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : '—')
export const fmtDate = (d: string | null) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) : '—')
