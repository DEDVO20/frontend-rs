export type TriageAreaId = 'negocios' | 'financiera' | 'humana'
export type TriageAnswer = { kind: 'score'; score: number } | { kind: 'no_info' } | { kind: 'not_applicable' }
export type AnswerMap = Record<string, TriageAnswer>

export type FormDimension = { code: string; name: string; questions: { code: string; text: string }[] }
export type FormArea = { id: TriageAreaId; name: string; description: string; dimensions: FormDimension[] }

export type OpenTriage = {
  state: 'open'
  company_name: string
  contact_name: string | null
  /** Vencimiento del link; en el portal puede no haber */
  expires_at: string | null
  scale: { score: number; label: string }[]
  areas: FormArea[]
  answers: AnswerMap
}
export type SubmittedTriage = { state: 'submitted'; company_name: string; contact_name: string | null; submitted_at: string }
export type PublishedTriage = { state: 'published'; company_name: string; contact_name: string | null; published_at: string; map: HealthMapData }
export type PublicTriage = OpenTriage | SubmittedTriage | PublishedTriage

export type MaturityLevel = 'critico' | 'bajo' | 'en_desarrollo' | 'consolidado' | 'avanzado'
export const LEVEL_LABELS: Record<MaturityLevel, string> = {
  critico: 'Crítico', bajo: 'Bajo', en_desarrollo: 'En desarrollo', consolidado: 'Consolidado', avanzado: 'Avanzado',
}
export type MapDimension = {
  code: string; name: string; short: string
  status: 'scored' | 'no_data' | 'not_applicable'
  score: number | null; level: MaturityLevel | null
  coverage: number | null; low_coverage: boolean
}
export type MapArea = { id: TriageAreaId; name: string; score: number | null; level: MaturityLevel | null; dimensions: MapDimension[] }
export type Priority = { dimension: string; action: string }
export type HealthMapData = {
  score: number | null; level: MaturityLevel | null
  areas: MapArea[]; strengths: string[]; priorities: Priority[]
}

export type TriageStatus = 'draft' | 'in_progress' | 'submitted' | 'published' | 'cancelled'
export type TriageSummary = {
  id: string
  company_id: string | null
  lead_id: string | null
  company_name: string
  is_prospect: boolean
  contact_name: string | null
  contact_email: string | null
  contact_phone: string | null
  /** 'web': se registró desde la página pública /triage */
  source: 'finto' | 'web'
  status: TriageStatus
  answered: number
  total: number
  has_link: boolean
  link_expires_at: string | null
  link_sent_to: string | null
  link_sent_at: string | null
  submitted_at: string | null
  published_at: string | null
  score: number | null
  created_at: string
}

/** Lo que ve el cliente en la lista de su portal */
export type MyTriage = {
  id: string
  state: PublicTriage['state']
  answered: number
  total: number
  /** Solo después de publicar */
  score: number | null
  created_at: string
  submitted_at: string | null
  published_at: string | null
}

export type ReviewedAnswer = { original: TriageAnswer; reviewed: TriageAnswer | null; note: string }
export type TriageDetail = TriageSummary & {
  scale: { score: number; label: string }[]
  areas: (Omit<FormArea, 'dimensions'> & { dimensions: (FormDimension & { short: string; action: string })[] })[]
  answers: Record<string, ReviewedAnswer>
  /** null mientras el gerente responde */
  map: HealthMapData | null
  suggested_priorities: Priority[]
  custom_priorities: boolean
  controller_notes: string
}

export const fmtScore = (n: number) => n.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })

export const errorOf = (e: unknown, fallback: string) =>
  (e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback
