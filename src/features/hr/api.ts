import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/authStore'
import { create } from 'zustand'
import type { AxiosRequestConfig } from 'axios'

// ── Empresa sobre la que se trabaja ──────────────────────────────────────────
// El cliente siempre opera sobre su empresa (el backend la toma de la sesión).
// El equipo Finto elige la empresa: se envía como ?company_id= en cada llamada.
export const HR_INTERNAL_ROLES = ['admin', 'rs_admin', 'rs_staff']
const STORAGE_KEY = 'hr-company'

export const useHrCompanyStore = create<{ companyId: string; setCompanyId: (id: string) => void }>()(set => ({
  companyId: (() => { try { return sessionStorage.getItem(STORAGE_KEY) ?? '' } catch { return '' } })(),
  setCompanyId: (companyId) => {
    try { sessionStorage.setItem(STORAGE_KEY, companyId) } catch { /* almacenamiento bloqueado */ }
    set({ companyId })
  },
}))

const isInternalRole = (role?: string) => HR_INTERNAL_ROLES.includes(role ?? '')

/** Empresa activa: la elegida (interno) o la de la sesión (cliente). `ready` = se puede consultar. */
export function useHrCompany() {
  const user = useAuthStore(s => s.user)
  const selected = useHrCompanyStore(s => s.companyId)
  const isInternal = isInternalRole(user?.role)
  const companyId = isInternal ? selected : (user?.companyId ?? '')
  return { companyId, isInternal, ready: !!companyId }
}

function withCompany(config?: AxiosRequestConfig): AxiosRequestConfig {
  const role = useAuthStore.getState().user?.role
  if (!isInternalRole(role)) return config ?? {}
  return { ...config, params: { ...config?.params, company_id: useHrCompanyStore.getState().companyId } }
}

/** Cliente HTTP de Gestión Humana: agrega la empresa elegida para el equipo interno. */
export const hrApi = {
  get: <T>(url: string, config?: AxiosRequestConfig) => api.get<T>(url, withCompany(config)),
  post: <T>(url: string, body?: unknown, config?: AxiosRequestConfig) => api.post<T>(url, body, withCompany(config)),
  patch: <T>(url: string, body?: unknown, config?: AxiosRequestConfig) => api.patch<T>(url, body, withCompany(config)),
  put: <T>(url: string, body?: unknown, config?: AxiosRequestConfig) => api.put<T>(url, body, withCompany(config)),
  delete: <T>(url: string, config?: AxiosRequestConfig) => api.delete<T>(url, withCompany(config)),
}

// ── Tipos ────────────────────────────────────────────────────────────────────
export type Ref = { id: string; name: string } | null

export interface Area { id: string; name: string; parent_id: string | null; active: boolean }
export interface Position {
  id: string; name: string; description: string; active: boolean
  area_id: string | null; area: Ref; reports_to_position_id: string | null
}

export interface Employee {
  id: string
  document_type: string
  document_number: string
  first_name: string
  last_name: string
  email: string | null
  phone: string | null
  birth_date: string | null
  address: string | null
  city: string | null
  area_id: string | null
  position_id: string | null
  manager_id: string | null
  area: Ref
  position: Ref
  manager: { id: string; first_name: string; last_name: string } | null
  hire_date: string
  contract_type: ContractType
  contract_end_date: string | null
  /** Ausente si el rol no tiene el módulo hr_salaries */
  salary?: number | string | null
  salary_type?: string
  work_schedule: string | null
  eps: string | null; afp: string | null; arl: string | null; ccf: string | null; cesantias: string | null
  emergency_contact_name: string | null
  emergency_contact_phone: string | null
  status: 'active' | 'inactive'
  termination_date: string | null
  termination_reason: string | null
  notes: string
  works_saturdays: boolean
  vacation_balance_adjustment: number | string
  direct_reports?: { id: string; first_name: string; last_name: string; position: { name: string } | null }[]
}

export interface HistoryRow {
  id: string; field: string; old_value: string | null; new_value: string | null
  effective_date: string; changed_at: string; changed_by: { full_name: string } | null
}

export interface EmployeeDoc {
  id: string; category: string; title: string; original_name: string | null
  mime_type: string | null; size_bytes: number | null; expires_at: string | null; created_at: string
  period?: string | null
  uploaded_by?: { full_name: string } | null
}

export interface PayslipRow {
  id: string; first_name: string; last_name: string; document_type: string; document_number: string
  status: 'active' | 'inactive'; position: { name: string } | null
  payslip: { id: string; title: string; original_name: string | null; size_bytes: number | null; created_at: string } | null
}

// ── Vinculación ──────────────────────────────────────────────────────────────
export type OnboardingItemStatus = 'pending' | 'submitted' | 'approved' | 'rejected' | 'done'

export interface TemplateItem {
  id: string; title: string; description: string; kind: 'document' | 'task'
  category: string | null; required: boolean; sort: number; active: boolean
}

export interface OnboardingItem {
  id: string; title: string; description: string; kind: 'profile' | 'document' | 'task'
  category: string | null; required: boolean; sort: number; status: OnboardingItemStatus
  document_id: string | null; rejection_reason: string | null; submitted_at: string | null; reviewed_at: string | null
}

export interface OnboardingProgress { done: number; total: number; percent: number; pending_review: number }

export interface Onboarding {
  id: string; employee_id: string; status: 'in_progress' | 'completed' | 'cancelled'; due_date: string
  token_expires_at: string | null; link_sent_to: string | null; link_sent_at: string | null
  created_at: string; completed_at: string | null; cancelled_at: string | null
  has_link: boolean; can_copy_link?: boolean; progress: OnboardingProgress; items: OnboardingItem[]
}

export interface OnboardingRow {
  id: string; employee_id: string; status: Onboarding['status']; due_date: string; created_at: string
  completed_at: string | null; token_expires_at: string | null; link_sent_at: string | null
  employee: { id: string; first_name: string; last_name: string; hire_date: string; position: { name: string } | null } | null
  progress: OnboardingProgress
}

// ── Selección ────────────────────────────────────────────────────────────────
export type Stage = 'applied' | 'screening' | 'interview' | 'test' | 'offer' | 'hired' | 'rejected'
export const STAGES: Stage[] = ['applied', 'screening', 'interview', 'test', 'offer', 'hired', 'rejected']
export const STAGE_LABELS: Record<Stage, string> = {
  applied: 'Postulados', screening: 'Preselección', interview: 'Entrevista', test: 'Pruebas',
  offer: 'Oferta', hired: 'Contratado', rejected: 'Descartado',
}
export type VacancyStatus = 'draft' | 'open' | 'paused' | 'closed'
export const VACANCY_STATUS_LABELS: Record<VacancyStatus, string> = {
  draft: 'Borrador', open: 'Publicada', paused: 'Pausada', closed: 'Cerrada',
}
export const MODALITY_LABELS: Record<string, string> = { presencial: 'Presencial', remoto: 'Remoto', hibrido: 'Híbrido' }

export interface Vacancy {
  id: string; title: string; description: string; requirements: string; city: string | null
  position_id: string | null; area_id: string | null; position: Ref; area: Ref
  modality: string; contract_type: ContractType; openings: number
  salary_min: number | string | null; salary_max: number | string | null; show_salary: boolean
  status: VacancyStatus; closes_at: string | null; public_slug: string; created_at: string
  funnel?: { by_stage: Record<Stage, number>; total: number; active: number; hired: number }
}
export interface Candidate {
  id: string; vacancy_id: string; first_name: string; last_name: string; email: string; phone: string | null
  document_type: string | null; document_number: string | null; city: string | null; linkedin_url: string | null
  expected_salary: number | string | null; message: string; cv_name: string | null; has_cv: boolean
  stage: Stage; sort: number; rating: number | null; rejection_reason: string | null; source: 'link' | 'manual'
  consent_at: string | null; employee_id: string | null; stage_changed_at: string; created_at: string
}
export interface CandidateEvent {
  id: string; kind: 'note' | 'stage' | 'created' | 'hired'; from_stage: Stage | null; to_stage: Stage | null
  body: string; created_at: string; author: { full_name: string | null } | null
}
export interface CandidateDetail extends Candidate { events: CandidateEvent[] }

/** Resumen corto de la oferta (lista y encabezado del tablero). */
export const vacancyMeta = (v: Vacancy) =>
  [v.position?.name, v.area?.name, v.city, MODALITY_LABELS[v.modality], CONTRACT_LABELS[v.contract_type]].filter(Boolean).join(' · ')

/** Link público de la vacante (página /empleo/:slug). */
export const jobUrl = (slug: string) => `${window.location.origin}/empleo/${slug}`

export const copyJobLink = async (v: Vacancy) => {
  try {
    await navigator.clipboard.writeText(jobUrl(v.public_slug))
    toast.success(v.status === 'open' ? 'Link copiado' : 'Link copiado. Publica la vacante para que reciba postulaciones.')
  } catch { toast.error('No se pudo copiar; ábrelo y copia la dirección') }
}


// ── SG-SST ───────────────────────────────────────────────────────────────────
export const TRAINING_CATEGORY_LABELS: Record<string, string> = {
  induccion: 'Inducción', reinduccion: 'Reinducción', sst: 'Seguridad y salud', emergencias: 'Emergencias',
  riesgo_especifico: 'Riesgo específico', comites: 'Comités', otro: 'Otro',
}
export type CommitteeKind = 'copasst' | 'vigia' | 'convivencia' | 'brigada'
export const COMMITTEE_LABELS: Record<CommitteeKind, string> = {
  copasst: 'COPASST', vigia: 'Vigía SST', convivencia: 'Comité de Convivencia Laboral', brigada: 'Brigada de emergencias',
}
export const COMMITTEE_HINTS: Record<CommitteeKind, string> = {
  copasst: 'Empresas con 10 o más trabajadores. Paritario, periodo de 2 años, reunión mensual.',
  vigia: 'Empresas con menos de 10 trabajadores. Periodo de 2 años.',
  convivencia: 'Previene el acoso laboral. Paritario, periodo de 2 años, reunión trimestral.',
  brigada: 'Personas entrenadas para atender emergencias.',
}
export const BIPARTITE: CommitteeKind[] = ['copasst', 'convivencia']
export const MEMBER_ROLE_LABELS: Record<string, string> = {
  presidente: 'Presidente', secretario: 'Secretario', miembro: 'Miembro', vigia: 'Vigía', lider: 'Líder', brigadista: 'Brigadista',
}
export const INCIDENT_KIND_LABELS: Record<string, string> = { accidente: 'Accidente de trabajo', incidente: 'Incidente', enfermedad_laboral: 'Enfermedad laboral' }
export const SEVERITY_LABELS: Record<string, string> = { leve: 'Leve', grave: 'Grave', mortal: 'Mortal' }

export type SstAlert = { level: 'danger' | 'warning'; message: string; due?: string; source?: string; link?: string }
type EmpRef = { id: string; first_name: string; last_name: string; status: string; position: { name: string } | null } | null

export interface Training {
  id: string; title: string; category: string; scheduled_date: string; duration_hours: number | string
  facilitator: string | null; status: 'scheduled' | 'done' | 'cancelled'; notes: string
  has_evidence: boolean; evidence_name: string | null; invited: number; attended: number
}
export interface TrainingDetail extends Omit<Training, 'invited' | 'attended'> {
  attendees: { employee_id: string; attended: boolean | null; employee: EmpRef }[]
}
export interface Committee {
  id: string; kind: CommitteeKind; label: string; period_start: string; period_end: string | null; active: boolean; notes: string
  members: { id: string; employee_id: string; role: string; representation: 'empleador' | 'trabajadores' | null; seat: 'principal' | 'suplente'; employee: EmpRef }[]
  meetings_count: number; last_meeting: string | null; next_meeting_due: string | null; suggested_seats: number | null; alerts: SstAlert[]
}
export interface Meeting { id: string; meeting_date: string; kind: 'ordinaria' | 'extraordinaria'; summary: string; has_minutes: boolean; minutes_name: string | null }
export interface Incident {
  id: string; employee_id: string | null; employee: EmpRef; kind: string; occurred_on: string; place: string | null; description: string
  severity: string | null; lost_days: number; arl_reported_on: string | null; arl_report_number: string | null
  investigation_done_on: string | null; root_causes: string; actions: string; status: 'open' | 'closed'
  has_evidence: boolean; evidence_name: string | null; arl_due: string | null; investigation_due: string; alerts: SstAlert[]
}
export interface SstSummary {
  year: number; active_employees: number; open_incidents: number
  indicators: {
    by_month: { month: string; workers: number; accidents: number; lost_days: number; frequency: number; severity: number }[]
    accidents_12m: number; lost_days_12m: number; incidents_12m: number; diseases_12m: number; mortal_proportion: number; avg_workers: number
  }
  trainings: { planned: number; done: number; hours: number; trained_employees: number; coverage: number; upcoming: number }
  committees: { id: string; kind: CommitteeKind; label: string; members: number; period_end: string | null; last_meeting: string | null; next_meeting_due: string | null }[]
  missing_induction: { id: string; name: string; hire_date: string }[]
  alerts: SstAlert[]
}

export interface CertificateSettings {
  cert_signer_name: string | null; cert_signer_title: string | null
  cert_signer_phone: string | null; cert_signer_email: string | null
}

export interface OrgNode {
  id: string; first_name: string; last_name: string; manager_id: string | null; area: Ref; position: Ref
}

export interface HrDashboard {
  totals: {
    active: number; inactive: number; avg_salary: number | null; monthly_payroll: number | null
    avg_tenure_years: number; hires_last_12m: number; exits_last_12m: number
  }
  by_area: { label: string; value: number }[]
  by_contract: { label: string; value: number }[]
  movement: { month: string; ingresos: number; retiros: number }[]
  expiring_contracts: { id: string; name: string; position: string | null; contract_end_date: string; notice_due: string }[]
  birthdays: { id: string; name: string; day: number }[]
  absences: {
    lost_days_12m: number
    absenteeism_rate: number
    by_type: { label: string; value: number }[]
    by_month: { month: string; days: number }[]
    out_today: { id: string; name: string; type: TimeOffType; end_date: string }[]
    upcoming_vacations: { id: string; name: string; start_date: string; end_date: string; business_days: number }[]
    high_vacation_balances: { id: string; name: string; position: string | null; balance: number }[]
  }
  onboarding?: ({ id: string; name: string; due_date: string; alert: boolean } & OnboardingProgress)[]
}

// ── Vacaciones y ausencias ───────────────────────────────────────────────────
export type TimeOffType =
  | 'vacaciones' | 'incapacidad_general' | 'incapacidad_laboral' | 'licencia_maternidad' | 'licencia_paternidad'
  | 'licencia_luto' | 'calamidad_domestica' | 'licencia_remunerada' | 'licencia_no_remunerada' | 'permiso'
  | 'ausencia_injustificada'

export const TIME_OFF_LABELS: Record<TimeOffType, string> = {
  vacaciones: 'Vacaciones',
  incapacidad_general: 'Incapacidad (enfermedad general)',
  incapacidad_laboral: 'Incapacidad (accidente o enfermedad laboral)',
  licencia_maternidad: 'Licencia de maternidad',
  licencia_paternidad: 'Licencia de paternidad',
  licencia_luto: 'Licencia de luto',
  calamidad_domestica: 'Calamidad doméstica',
  licencia_remunerada: 'Licencia remunerada',
  licencia_no_remunerada: 'Licencia no remunerada',
  permiso: 'Permiso',
  ausencia_injustificada: 'Ausencia injustificada',
}

/** Duración legal de referencia que se muestra al registrar. */
export const TIME_OFF_HINTS: Partial<Record<TimeOffType, string>> = {
  vacaciones: '15 días hábiles por cada año de servicio.',
  incapacidad_general: 'Los 2 primeros días los paga el empleador; desde el 3.º, la EPS. Adjunta el certificado.',
  incapacidad_laboral: 'La paga la ARL desde el primer día. Adjunta el certificado.',
  licencia_maternidad: '18 semanas (Ley 2114 de 2021).',
  licencia_paternidad: '2 semanas (Ley 2114 de 2021).',
  licencia_luto: '5 días hábiles (Ley 1280 de 2009).',
  licencia_no_remunerada: 'No cuenta como tiempo de servicio para vacaciones.',
  ausencia_injustificada: 'No cuenta como tiempo de servicio para vacaciones.',
}

export interface TimeOff {
  id: string; employee_id: string; type: TimeOffType
  start_date: string; end_date: string; calendar_days: number; business_days: number | string
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'; notes: string
  approver_employee_id?: string | null
  approver?: { id: string; first_name: string; last_name: string; email: string | null } | null
  approval_sent_to?: string | null; approval_sent_at?: string | null; approval_token_expires_at?: string | null
  decided_at?: string | null; decided_by_name?: string | null; decision_note?: string | null
  support_name: string | null; support_mime: string | null; support_size: number | null
  created_at: string; cancelled_at: string | null; cancel_reason: string | null
  employee: { id: string; first_name: string; last_name: string } | null
  created_by: { full_name: string } | null
}

export interface VacationBalance {
  service_days: number; suspended_days: number; accrued: number; adjustment: number
  taken: number; scheduled: number; balance: number; pending_periods: number
  /** Vacaciones solicitadas pendientes de aprobación */
  requested?: number
}

export interface VacationBalanceRow extends VacationBalance {
  id: string; first_name: string; last_name: string; hire_date: string; position: string | null; area: string | null
}

export interface TimeOffPreview {
  calendar_days: number; business_days: number; works_saturdays: boolean
  holidays: { date: string; name: string }[]
}

export const fmtDays = (n: number | string) => {
  const v = Math.round(Number(n) * 100) / 100
  return `${v.toLocaleString('es-CO')} ${Math.abs(v) === 1 ? 'día' : 'días'}`
}

// ── Catálogos ────────────────────────────────────────────────────────────────
export type ContractType = 'indefinido' | 'fijo' | 'obra_labor' | 'aprendizaje' | 'prestacion_servicios'

export const CONTRACT_LABELS: Record<string, string> = {
  indefinido: 'Término indefinido',
  fijo: 'Término fijo',
  obra_labor: 'Obra o labor',
  aprendizaje: 'Aprendizaje',
  prestacion_servicios: 'Prestación de servicios',
}

export const SALARY_TYPE_LABELS: Record<string, string> = {
  ordinario: 'Ordinario',
  integral: 'Integral',
  honorarios: 'Honorarios',
  apoyo_sostenimiento: 'Apoyo de sostenimiento',
}

export const DOC_TYPES = ['CC', 'CE', 'PA', 'PPT', 'TI', 'NIT'] as const

export const DOC_CATEGORY_LABELS: Record<string, string> = {
  contrato: 'Contrato',
  hoja_vida: 'Hoja de vida',
  identificacion: 'Identificación',
  seguridad_social: 'Seguridad social',
  afiliacion: 'Afiliación',
  examen_medico: 'Examen médico',
  certificado: 'Certificado',
  desprendible: 'Desprendible de nómina',
  otro: 'Otro',
}

export const HISTORY_FIELD_LABELS: Record<string, string> = {
  position_id: 'Cargo', area_id: 'Área', manager_id: 'Jefe directo', contract_type: 'Tipo de contrato',
  contract_end_date: 'Fin de contrato', salary: 'Salario', salary_type: 'Tipo de salario', status: 'Estado',
  works_saturdays: 'Trabaja sábados', vacation_balance_adjustment: 'Ajuste de vacaciones',
}

// ── Formato ──────────────────────────────────────────────────────────────────
const money = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })
export const fmtMoney = (n: number | string | null | undefined) =>
  n === null || n === undefined || n === '' ? '—' : money.format(Number(n))

export const fmtDate = (d: string | null | undefined) => {
  if (!d) return '—'
  const [y, m, day] = d.slice(0, 10).split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, day).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
}

export const fullName = (e: { first_name: string; last_name: string } | null | undefined) =>
  e ? `${e.first_name} ${e.last_name}` : '—'

export const initials = (e: { first_name: string; last_name: string }) =>
  `${e.first_name[0] ?? ''}${e.last_name[0] ?? ''}`.toUpperCase()

/** Antigüedad legible desde la fecha de ingreso ("2 años, 3 meses"). */
export function tenure(from: string, to = new Date().toISOString().slice(0, 10)) {
  const [fy, fm, fd] = from.split('-').map(Number) as [number, number, number]
  const [ty, tm, td] = to.split('-').map(Number) as [number, number, number]
  let months = (ty - fy) * 12 + (tm - fm) - (td < fd ? 1 : 0)
  if (months < 0) return 'Ingreso futuro'
  const years = Math.floor(months / 12)
  months %= 12
  const parts = []
  if (years) parts.push(`${years} ${years === 1 ? 'año' : 'años'}`)
  if (months || !years) parts.push(`${months} ${months === 1 ? 'mes' : 'meses'}`)
  return parts.join(', ')
}

export const apiError = (e: unknown, fallback = 'No se pudo completar la acción') =>
  (e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback

// ── Consultas ────────────────────────────────────────────────────────────────
export const hrKeys = {
  all: ['hr'] as const,
  areas: ['hr', 'areas'] as const,
  positions: ['hr', 'positions'] as const,
  employees: (params: Record<string, string>) => ['hr', 'employees', params] as const,
  employee: (id: string) => ['hr', 'employee', id] as const,
  history: (id: string) => ['hr', 'history', id] as const,
  documents: (id: string) => ['hr', 'documents', id] as const,
  org: ['hr', 'org'] as const,
  dashboard: ['hr', 'dashboard'] as const,
  timeOff: (params: Record<string, string>) => ['hr', 'time-off', params] as const,
  vacation: (id: string) => ['hr', 'vacation', id] as const,
  balances: ['hr', 'vacation-balances'] as const,
  payslips: (period: string) => ['hr', 'payslips', period] as const,
  certSettings: ['hr', 'cert-settings'] as const,
  template: ['hr', 'onboarding-template'] as const,
  onboardings: (status: string) => ['hr', 'onboardings', status] as const,
  onboarding: (employeeId: string) => ['hr', 'onboarding', employeeId] as const,
  vacancies: (status: string) => ['hr', 'vacancies', status] as const,
  vacancy: (id: string) => ['hr', 'vacancy', id] as const,
  candidates: (vacancyId: string) => ['hr', 'candidates', vacancyId] as const,
  candidate: (id: string) => ['hr', 'candidate', id] as const,
  sstSummary: ['hr', 'sst-summary'] as const,
  trainings: (year: string) => ['hr', 'sst-trainings', year] as const,
  training: (id: string) => ['hr', 'sst-training', id] as const,
  committees: (status: string) => ['hr', 'sst-committees', status] as const,
  meetings: (committeeId: string) => ['hr', 'sst-meetings', committeeId] as const,
  incidents: (year: string) => ['hr', 'sst-incidents', year] as const,
}

/** useQuery con la empresa activa en la llave y sin consultar hasta conocerla. */
function useHrQuery<T>(key: readonly unknown[], url: string, extra?: { enabled?: boolean; staleTime?: number }) {
  const { companyId, ready } = useHrCompany()
  return useQuery({
    queryKey: [...key, companyId],
    queryFn: async () => (await hrApi.get<T>(url)).data,
    enabled: ready && (extra?.enabled ?? true),
    staleTime: extra?.staleTime ?? 30_000,
  })
}

export const useAreas = () => useHrQuery<Area[]>(hrKeys.areas, '/api/hr/areas', { staleTime: 60_000 })
export const usePositions = () => useHrQuery<Position[]>(hrKeys.positions, '/api/hr/positions', { staleTime: 60_000 })
export const useEmployees = (params: Record<string, string>) =>
  useHrQuery<{ data: Employee[]; meta: { total: number } }>(hrKeys.employees(params), `/api/hr/employees?${new URLSearchParams(params)}`)
export const useEmployee = (id: string) => useHrQuery<Employee>(hrKeys.employee(id), `/api/hr/employees/${id}`)
export const useHistory = (id: string) => useHrQuery<HistoryRow[]>(hrKeys.history(id), `/api/hr/employees/${id}/history`)
export const useEmployeeDocs = (id: string) => useHrQuery<EmployeeDoc[]>(hrKeys.documents(id), `/api/hr/employees/${id}/documents`)
export const useOrgChart = () => useHrQuery<OrgNode[]>(hrKeys.org, '/api/hr/org-chart', { staleTime: 60_000 })
export const useHrDashboard = (enabled = true) =>
  useHrQuery<HrDashboard>(hrKeys.dashboard, '/api/hr/dashboard', { enabled, staleTime: 60_000 })

export const useTimeOff = (params: Record<string, string>) =>
  useHrQuery<TimeOff[]>(hrKeys.timeOff(params), `/api/hr/time-off?${new URLSearchParams(params)}`)
export const useVacation = (id: string) => useHrQuery<VacationBalance>(hrKeys.vacation(id), `/api/hr/employees/${id}/vacation`)
export const useVacationBalances = () => useHrQuery<VacationBalanceRow[]>(hrKeys.balances, '/api/hr/vacation-balances')
export const useTimeOffPreview = (employeeId: string, start: string, end: string) => {
  const params = new URLSearchParams({ employee_id: employeeId, start_date: start, end_date: end })
  return useHrQuery<TimeOffPreview>(['hr', 'time-off-preview', employeeId, start, end], `/api/hr/time-off/preview?${params}`,
    { enabled: !!employeeId && !!start && !!end && end >= start, staleTime: 300_000 })
}

export const usePayslips = (period: string) =>
  useHrQuery<PayslipRow[]>(hrKeys.payslips(period), `/api/hr/payslips?period=${period}`, { enabled: /^\d{4}-\d{2}$/.test(period) })
export const useCertSettings = () => useHrQuery<CertificateSettings>(hrKeys.certSettings, '/api/hr/certificates/settings', { staleTime: 300_000 })

export const useOnboardingTemplate = () => useHrQuery<TemplateItem[]>(hrKeys.template, '/api/hr/onboarding-template', { staleTime: 60_000 })
export const useOnboardings = (status: 'in_progress' | 'all') =>
  useHrQuery<OnboardingRow[]>(hrKeys.onboardings(status), `/api/hr/onboardings?status=${status}`)
export const useEmployeeOnboarding = (employeeId: string) =>
  useHrQuery<Onboarding | null>(hrKeys.onboarding(employeeId), `/api/hr/employees/${employeeId}/onboarding`)

export const useVacancies = (status: 'active' | 'all') =>
  useHrQuery<Vacancy[]>(hrKeys.vacancies(status), `/api/hr/vacancies?status=${status}`)
export const useVacancy = (id: string) => useHrQuery<Vacancy>(hrKeys.vacancy(id), `/api/hr/vacancies/${id}`)
export const useCandidates = (vacancyId: string) =>
  useHrQuery<Candidate[]>(hrKeys.candidates(vacancyId), `/api/hr/vacancies/${vacancyId}/candidates`)
export const useCandidate = (id: string) => useHrQuery<CandidateDetail>(hrKeys.candidate(id), `/api/hr/candidates/${id}`)

export const useSstSummary = () => useHrQuery<SstSummary>(hrKeys.sstSummary, '/api/hr/sst/summary')
export const useTrainings = (year: string) =>
  useHrQuery<Training[]>(hrKeys.trainings(year), `/api/hr/sst/trainings${year ? `?year=${year}` : ''}`)
export const useTraining = (id: string) => useHrQuery<TrainingDetail>(hrKeys.training(id), `/api/hr/sst/trainings/${id}`)
export const useCommittees = (status: 'active' | 'all') =>
  useHrQuery<Committee[]>(hrKeys.committees(status), `/api/hr/sst/committees?status=${status}`)
export const useMeetings = (committeeId: string) =>
  useHrQuery<Meeting[]>(hrKeys.meetings(committeeId), `/api/hr/sst/committees/${committeeId}/meetings`)
export const useIncidents = (year: string) =>
  useHrQuery<Incident[]>(hrKeys.incidents(year), `/api/hr/sst/incidents${year ? `?year=${year}` : ''}`)

/** Abre un archivo con enlace firmado; si el navegador bloquea la ventana, ofrece abrirlo desde un aviso. */
export async function openSignedFile(path: string, label = 'Abrir archivo') {
  try {
    const { data } = await hrApi.get<{ url: string }>(path)
    const w = window.open(data.url, '_blank', 'noopener')
    if (!w) toast('La ventana emergente fue bloqueada', { action: { label, onClick: () => window.open(data.url, '_blank', 'noopener') } })
  } catch (e) { toast.error(apiError(e, 'No se pudo abrir el archivo')) }
}

/** ¿Alertar una vinculación? Incompleta y a 7 días o menos de la fecha límite. */
export function onboardingAlert(percent: number, due: string) {
  const limit = new Date()
  limit.setDate(limit.getDate() + 7)
  return percent < 100 && due <= limit.toISOString().slice(0, 10)
}

const MONTH_NAMES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
/** "2026-11" → "noviembre 2026" */
export const fmtPeriod = (p: string) => `${MONTH_NAMES[Number(p.slice(5, 7)) - 1] ?? ''} ${p.slice(0, 4)}`

/** Mutación que invalida todo lo de Gestión Humana y muestra el resultado. */
export function useHrMutation<TVars, TData = unknown>(fn: (v: TVars) => Promise<TData>, success?: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: hrKeys.all })
      if (success) toast.success(success)
    },
    onError: (e) => toast.error(apiError(e)),
  })
}

/** ¿El usuario ve salarios? (módulo hr_salaries; admin lo ve todo). El backend lo vuelve a validar. */
export function useCanSeeSalary() {
  const user = useAuthStore(s => s.user)
  return user?.role === 'admin' || !!user?.modules?.includes('hr_salaries')
}
