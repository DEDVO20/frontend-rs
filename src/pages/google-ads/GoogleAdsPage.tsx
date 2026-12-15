import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Bar, CartesianGrid, ComposedChart, Line, Tooltip, XAxis, YAxis } from 'recharts'
import {
  AlertTriangle, ArrowDownRight, ArrowUpRight, BarChart3, Bot, Building2, CheckCircle2, ChevronRight, CircleDollarSign,
  Clock, FileText, History, Info, KeyRound, Lightbulb, Link2, MessageCircle, MousePointerClick, Percent,
  Phone, Play, Settings2, Sparkles, Target, TrendingUp, XCircle,
} from 'lucide-react'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { queryKeys } from '@/lib/queryKeys'
import { useAuthStore } from '@/stores/authStore'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { ChartContainer } from '@/components/ui/ChartContainer'
import { SearchSelect } from '@/components/ui/SearchSelect'
import { TopBar } from '@/components/layout/TopBar'
import { PortalTopBar } from '@/components/layout/PortalTopBar'
import { GoogleAdsConnectionPanel } from './GoogleAdsConnectionPanel'
import { GoogleAdsAppPanel } from './GoogleAdsAppPanel'
import {
  fmtCustomerId, fmtDate, fmtDateTime, HEALTH_COLOR, HEALTH_LABEL, money,
  type Finding, type GoogleAdsConnection, type GoogleAdsOverview, type GoogleAdsReport, type Health, type Severity,
} from './googleAdsTypes'

const INTERNAL_ROLES = ['admin', 'rs_admin', 'rs_staff', 'contador']
const EDIT_ROLES = ['admin', 'rs_admin']

const COST_COLOR = '#cbd5e1'
const CONV_COLOR = '#0F6E56'

/** Estilos por salud (ok / atención / crítico) */
const HEALTH_STYLE: Record<Health, { dot: string; soft: string; text: string; border: string; icon: typeof CheckCircle2 }> = {
  ok:        { dot: 'bg-emerald-500', soft: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', icon: CheckCircle2 },
  attention: { dot: 'bg-amber-500',   soft: 'bg-amber-50',   text: 'text-amber-700',   border: 'border-amber-200',   icon: AlertTriangle },
  critical:  { dot: 'bg-red-500',     soft: 'bg-red-50',     text: 'text-red-700',     border: 'border-red-200',     icon: XCircle },
}
const DX_HEALTH: Record<'ok' | 'atencion' | 'critico', Health> = { ok: 'ok', atencion: 'attention', critico: 'critical' }
const SEVERITY_STYLE: Record<Severity, { icon: typeof Info; tone: string; label: string }> = {
  critical:  { icon: XCircle,       tone: 'text-red-600 bg-red-50',       label: 'Crítico' },
  attention: { icon: AlertTriangle, tone: 'text-amber-600 bg-amber-50',   label: 'Atención' },
  info:      { icon: Info,          tone: 'text-blue-600 bg-blue-50',     label: 'Info' },
}
const SEVERITY_ORDER: Record<Severity, number> = { critical: 0, attention: 1, info: 2 }

/**
 * Campañas Google Ads (Campaign Compass): el informe diario de cada empresa con
 * diagnóstico IA, tendencia de 30 días, hallazgos, campañas e historial.
 */
export function GoogleAdsPage() {
  const role = useAuthStore(s => s.user?.role ?? '')
  const isInternal = INTERNAL_ROLES.includes(role)
  const canEdit = EDIT_ROLES.includes(role)
  const [params, setParams] = useSearchParams()
  const companyId = params.get('companyId') ?? ''
  const [tab, setTab] = useState<'report' | 'config'>(() => params.get('tab') === 'config' ? 'config' : 'report')
  const [showApp, setShowApp] = useState(false)
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null)

  const { data: companiesData } = useQuery({
    queryKey: ['companies-list'],
    queryFn: async () => (await api.get('/api/companies?limit=100')).data,
    enabled: isInternal,
    staleTime: 120_000,
  })
  const { data: connections = [] } = useQuery<GoogleAdsConnection[]>({
    queryKey: queryKeys.googleAdsConnections,
    queryFn: async () => (await api.get('/api/google-ads/connections')).data,
    enabled: isInternal,
  })
  const companyOptions = useMemo(() => {
    const companies: any[] = companiesData?.data ?? (Array.isArray(companiesData) ? companiesData : [])
    const connected = new Set(connections.map(c => c.company_id))
    return companies
      .map(c => ({ value: c.id as string, label: `${c.name}${connected.has(c.id) ? ' · Google Ads' : ''}` }))
      .sort((a, b) => Number(connected.has(b.value)) - Number(connected.has(a.value)) || a.label.localeCompare(b.label, 'es'))
  }, [companiesData, connections])

  const scope = isInternal ? companyId : 'own'
  const { data: overview, isLoading } = useQuery<GoogleAdsOverview>({
    queryKey: [...queryKeys.googleAds, 'overview', scope],
    queryFn: async () => (await api.get('/api/google-ads/overview', { params: isInternal ? { companyId } : {} })).data,
    enabled: !isInternal || Boolean(companyId),
    // Mientras corre un análisis se consulta seguido para mostrar el resultado al terminar
    refetchInterval: q => (q.state.data?.isRunning ? 4000 : false),
  })

  const { data: daily } = useQuery<{ data: Record<string, any>[] }>({
    queryKey: [...queryKeys.googleAds, 'daily', scope],
    queryFn: async () => (await api.get('/api/google-ads/daily', { params: isInternal ? { companyId } : {} })).data,
    enabled: Boolean(overview?.connection),
  })

  const { data: selectedReport } = useQuery<GoogleAdsReport>({
    queryKey: [...queryKeys.googleAds, 'report', selectedReportId],
    queryFn: async () => (await api.get(`/api/google-ads/reports/${selectedReportId}`, { params: isInternal ? { companyId } : {} })).data,
    enabled: Boolean(selectedReportId),
  })

  const qc = useQueryClient()
  const [notify, setNotify] = useState(false)
  const runMut = useMutation({
    mutationFn: async () => (await api.post('/api/google-ads/run', { companyId, notify })).data,
    onSuccess: () => {
      toast.info('Análisis de Google Ads iniciado. Tarda unos segundos.')
      setSelectedReportId(null)
      qc.invalidateQueries({ queryKey: queryKeys.googleAds })
    },
    onError: (err: any) => toast.error(err.response?.data?.error ?? 'No se pudo iniciar el análisis'),
  })

  const conn = overview?.connection ?? null
  const report = selectedReport ?? overview?.latest ?? null
  const lastRun = overview?.reports[0]
  const goConfig = () => setTab('config')

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {isInternal ? (
        <TopBar title="Campañas Google Ads" subtitle="Monitoreo diario con diagnóstico inteligente" />
      ) : (
        <PortalTopBar title="Campañas Google Ads" subtitle="El rendimiento de tus campañas, revisado cada mañana" companyName={conn?.label ?? 'Mi empresa'} />
      )}

      <div className="flex-1 overflow-y-auto">
      <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-5 md:space-y-6">
      {isInternal && (
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="w-full sm:w-80">
            <SearchSelect
              label="Empresa"
              value={companyId}
              onChange={v => { setParams(v ? { companyId: v } : {}); setSelectedReportId(null); setTab('report') }}
              options={companyOptions}
              placeholder="Elige una empresa"
            />
          </div>
          {canEdit && (
            <Button className="sm:ml-auto" variant={showApp ? 'primary' : 'secondary'} onClick={() => setShowApp(v => !v)} title="Credenciales de la app de Google (una sola vez para todas las empresas)">
              <KeyRound className="w-4 h-4" /> App de Google
            </Button>
          )}
        </div>
      )}

      {showApp && canEdit && (
        <Card><CardBody className="p-4 sm:p-6"><GoogleAdsAppPanel canEdit={canEdit} /></CardBody></Card>
      )}

      {isInternal && !companyId ? (
        <EmptyState
          icon={Building2}
          title="Elige una empresa"
          text={`Selecciona arriba la empresa cuyo informe de Google Ads quieres ver. ${connections.length ? `${connections.length} empresa(s) conectada(s).` : 'Aún no hay empresas conectadas.'}`}
        />
      ) : isLoading ? (
        <ReportSkeleton />
      ) : (
        <>
          {/* Cuenta + pestañas */}
          {conn && <AccountStrip conn={conn} />}

          {isInternal && (
            <div className="flex sm:inline-flex w-full sm:w-auto p-1 rounded-xl bg-slate-100 gap-1">
              {([['report', 'Informe', BarChart3], ['config', 'Configuración', Settings2]] as const).map(([key, label, Icon]) => (
                <button
                  key={key}
                  onClick={() => setTab(key)}
                  className={cn('flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-1.5 text-sm font-medium rounded-lg transition-colors',
                    tab === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700')}
                >
                  <Icon className="w-4 h-4" /> {label}
                </button>
              ))}
            </div>
          )}

          {tab === 'config' && isInternal ? (
            <GoogleAdsConnectionPanel companyId={companyId} conn={conn} canEdit={canEdit} />
          ) : !conn?.customer_id ? (
            <EmptyState
              icon={Link2}
              title={conn ? 'Falta elegir la cuenta de Google Ads' : 'Google Ads sin conectar'}
              text={isInternal
                ? 'Conecta la cuenta de Google Ads de esta empresa para empezar a recibir el informe diario.'
                : 'Tu empresa aún no tiene Google Ads conectado. Escríbenos para activarlo.'}
              action={isInternal && canEdit ? <Button onClick={goConfig}><Settings2 className="w-4 h-4" /> Ir a Configuración</Button> : undefined}
            />
          ) : (
            <>
              {/* Barra del informe */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                {report && (
                  <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                      <Clock className="w-4 h-4 text-slate-400" /> Semana del {fmtDate(report.period_start)} al {fmtDate(report.period_end)}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span>generado {fmtDateTime(report.finished_at ?? report.started_at)}</span>
                    {report.summary?.in_learning && <Badge label="Aprendizaje Smart Bidding" color="blue" />}
                    {selectedReport && (
                      <button className="text-primary-600 font-medium hover:underline" onClick={() => setSelectedReportId(null)}>
                        Volver al más reciente
                      </button>
                    )}
                  </div>
                )}
                {isInternal && (
                  <div className="w-full sm:w-auto sm:ml-auto flex items-center justify-between sm:justify-end gap-3">
                    <label className="flex items-center gap-1.5 text-sm text-slate-600 select-none">
                      <input type="checkbox" className="rounded" checked={notify} onChange={e => setNotify(e.target.checked)} /> Enviar notificaciones
                    </label>
                    <Button size="sm" onClick={() => runMut.mutate()} loading={runMut.isPending || overview?.isRunning} disabled={!conn.active}>
                      <Play className="w-4 h-4" /> {overview?.isRunning ? 'Analizando…' : 'Ejecutar ahora'}
                    </Button>
                  </div>
                )}
              </div>

              {lastRun?.status === 'failed' && !selectedReport && (
                <div className="flex items-start gap-3 px-4 py-3 rounded-xl border border-red-200 bg-red-50 text-sm text-red-800">
                  <XCircle className="w-5 h-5 shrink-0 text-red-500" />
                  <div>
                    <p className="font-semibold">El último análisis falló · {fmtDateTime(lastRun.started_at)}</p>
                    <p className="text-red-700 mt-0.5 break-words">{lastRun.error_message}</p>
                  </div>
                </div>
              )}

              {overview?.isRunning && !report && <ReportSkeleton />}

              {!report ? (
                !overview?.isRunning && (
                  <EmptyState
                    icon={Sparkles}
                    title="Aún no hay informes"
                    text={isInternal ? 'Pulsa “Ejecutar ahora” o espera el análisis automático de las 7:30 a. m.' : 'El primer informe llegará con el análisis diario de las 7:30 a. m.'}
                  />
                )
              ) : (
                <ReportView report={report} daily={daily?.data ?? []} />
              )}

              <HistoryCard reports={overview?.reports ?? []} selectedId={report?.id ?? null} onSelect={id => setSelectedReportId(id === overview?.latest?.id ? null : id)} />
            </>
          )}
        </>
      )}
      </div>
      </div>
    </div>
  )
}

// ── Piezas de la página ─────────────────────────────────────────────────────────

function EmptyState({ icon: Icon, title, text, action }: { icon: typeof Info; title: string; text: string; action?: React.ReactNode }) {
  return (
    <Card>
      <CardBody className="py-14 flex flex-col items-center text-center gap-3">
        <div className="w-12 h-12 rounded-full bg-primary-50 flex items-center justify-center">
          <Icon className="w-6 h-6 text-primary-600" />
        </div>
        <div>
          <p className="font-semibold text-slate-800">{title}</p>
          <p className="text-sm text-slate-500 max-w-md mt-1">{text}</p>
        </div>
        {action}
      </CardBody>
    </Card>
  )
}

function ReportSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-label="Cargando informe">
      <div className="h-36 rounded-xl bg-slate-100" />
      <div className="grid gap-3 md:gap-4 grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-28 rounded-xl bg-slate-100" />)}
      </div>
      <div className="grid gap-5 md:gap-6 xl:grid-cols-3">
        <div className="h-80 rounded-xl bg-slate-100 xl:col-span-2" />
        <div className="h-80 rounded-xl bg-slate-100" />
      </div>
    </div>
  )
}

/** Cuenta conectada, estado de la última prueba y próxima ejecución */
function AccountStrip({ conn }: { conn: GoogleAdsConnection }) {
  const tested = conn.last_test_ok
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-4 py-3 rounded-xl border border-slate-200 bg-white text-sm">
      <span className="flex flex-wrap items-center gap-x-2 font-medium text-slate-800">
        <span className={cn('w-2 h-2 rounded-full', !conn.active ? 'bg-slate-300' : tested === false ? 'bg-red-500' : tested ? 'bg-emerald-500' : 'bg-amber-400')} />
        <span className="whitespace-nowrap">{conn.customer_id ? `Cuenta ${fmtCustomerId(conn.customer_id)}` : 'Cuenta sin elegir'}</span>
        {conn.login_customer_id && <span className="font-normal text-slate-400 whitespace-nowrap">vía MCC {fmtCustomerId(conn.login_customer_id)}</span>}
      </span>
      {conn.oauth_email && <span className="text-slate-500 truncate max-w-full">Autorizada por {conn.oauth_email}</span>}
      <span className="text-slate-500">
        {!conn.active ? 'Inactiva' : tested === false ? 'Última prueba fallida' : tested ? 'Conexión verificada' : 'Sin probar'}
      </span>
      {conn.active && <span className="sm:ml-auto text-slate-400 flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Análisis diario 7:30 a. m.</span>}
    </div>
  )
}

function Delta({ value, inverse }: { value: number | null | undefined; inverse?: boolean }) {
  if (value === null || value === undefined) return <span className="text-[11px] text-slate-400">sin semana anterior</span>
  const neutral = value === 0
  const good = inverse ? value <= 0 : value >= 0
  const Icon = value >= 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cn('self-start inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold',
      neutral ? 'bg-slate-100 text-slate-500' : good ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700')}>
      {!neutral && <Icon className="w-3 h-3" />}{value > 0 ? '+' : ''}{value}%
    </span>
  )
}

function KpiTile({ icon: Icon, tone, label, value, delta, inverse, sub }: {
  icon: typeof Info; tone: string; label: string; value: string; delta: number | null | undefined; inverse?: boolean; sub: string
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4 flex flex-col gap-2 min-w-0">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">{label}</span>
        <span className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0', tone)}><Icon className="w-4 h-4" /></span>
      </div>
      <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums leading-none truncate" title={value}>{value}</p>
      <Delta value={delta} inverse={inverse} />
      <p className="text-[11px] text-slate-400 leading-snug">{sub}</p>
    </div>
  )
}

function DiagnosisCard({ report }: { report: GoogleAdsReport }) {
  const dx = report.diagnosis
  const health: Health = dx ? DX_HEALTH[dx.estado] : (report.severity ?? 'ok')
  const st = HEALTH_STYLE[health]
  const StatusIcon = st.icon
  const counts = report.summary.health

  return (
    <div className={cn('rounded-xl border bg-white overflow-hidden', st.border)}>
      <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-2 px-4 sm:px-5 py-3 border-b', st.soft, st.border)}>
        <StatusIcon className={cn('w-5 h-5', st.text)} />
        <span className={cn('font-semibold', st.text)}>{HEALTH_LABEL[health]}</span>
        <span className="flex items-center gap-1.5 text-xs text-slate-500"><Bot className="w-3.5 h-3.5" /> Diagnóstico IA</span>
        {counts && (
          <span className="w-full sm:w-auto sm:ml-auto flex flex-wrap items-center gap-3 text-xs text-slate-600">
            {(['critical', 'attention', 'ok'] as const).map(h => (
              <span key={h} className="flex items-center gap-1"><span className={cn('w-2 h-2 rounded-full', HEALTH_STYLE[h].dot)} />{counts[h] ?? 0} {HEALTH_LABEL[h].toLowerCase()}</span>
            ))}
          </span>
        )}
      </div>
      <div className="p-4 sm:p-5 space-y-4 text-sm text-slate-700">
        {dx ? (
          <>
            <div>
              <p className="text-base sm:text-lg font-semibold text-slate-900 leading-snug">{dx.titular}</p>
              <p className="mt-1.5 leading-relaxed">{dx.resumen}</p>
            </div>
            <div className={cn('grid gap-3', dx.alertas.length > 0 && 'md:grid-cols-2')}>
              {dx.alertas.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-4">
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-700 mb-2"><AlertTriangle className="w-3.5 h-3.5" /> Alertas</p>
                  <ul className="space-y-1.5 text-amber-900">
                    {dx.alertas.map((a, i) => <li key={i} className="flex gap-2"><span className="mt-1.5 w-1 h-1 rounded-full bg-amber-500 shrink-0" />{a}</li>)}
                  </ul>
                </div>
              )}
              <div className="rounded-lg border border-primary-200 bg-primary-50/60 p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary-700 mb-2"><Lightbulb className="w-3.5 h-3.5" /> Acción recomendada</p>
                <p className="text-slate-800">{dx.accion}</p>
              </div>
            </div>
            {dx.contexto && <p className="text-xs text-slate-500 leading-relaxed">{dx.contexto}</p>}
          </>
        ) : (
          <p className="text-slate-500">
            {report.diagnosis_error ? `Diagnóstico no disponible: ${report.diagnosis_error}` : 'El diagnóstico IA está desactivado. Las métricas y hallazgos de abajo se calcularon igual.'}
          </p>
        )}
      </div>
    </div>
  )
}

function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-slate-800 mb-1">{fmtDate(String(label))}</p>
      <p className="flex items-center gap-2 text-slate-600"><span className="w-2 h-2 rounded-sm" style={{ background: COST_COLOR }} /> Gasto <b className="ml-auto text-slate-900">{money(row.cost)}</b></p>
      <p className="flex items-center gap-2 text-slate-600"><span className="w-2 h-2 rounded-full" style={{ background: CONV_COLOR }} /> Conversiones <b className="ml-auto text-slate-900">{row.conversions ?? 0}</b></p>
      {row.clicks !== undefined && <p className="flex items-center gap-2 text-slate-500 mt-0.5">Clics <span className="ml-auto">{Number(row.clicks).toLocaleString('es-CO')}</span></p>}
    </div>
  )
}

function SectionCard({ title, icon: Icon, right, children, className }: { title: string; icon?: typeof Info; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-xl border border-slate-200 bg-white', className)}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-4 sm:px-5 py-3.5 border-b border-slate-100">
        {Icon && <Icon className="w-4 h-4 text-slate-400" />}
        <h2 className="font-semibold text-slate-800">{title}</h2>
        {right && <div className="ml-auto">{right}</div>}
      </div>
      {children}
    </div>
  )
}

function ReportView({ report, daily }: { report: GoogleAdsReport; daily: Record<string, any>[] }) {
  const s = report.summary
  const totals30 = useMemo(() => daily.reduce((acc, d) => ({ cost: acc.cost + Number(d.cost ?? 0), conv: acc.conv + Number(d.conversions ?? 0) }), { cost: 0, conv: 0 }), [daily])
  const findings = useMemo(() => [...(report.findings ?? [])].sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]), [report.findings])
  const budgetPct = s.daily_budget ? Math.round((s.avg_daily_cost / s.daily_budget) * 100) : null

  const convTypes = [
    { label: 'WhatsApp',    value: s.conversions.whatsapp,    icon: MessageCircle, color: 'bg-emerald-500' },
    { label: 'Llamadas',    value: s.conversions.llamadas,    icon: Phone,         color: 'bg-blue-500' },
    { label: 'Formularios', value: s.conversions.formularios, icon: FileText,      color: 'bg-violet-500' },
    { label: 'Otras',       value: s.conversions.otros,       icon: Target,        color: 'bg-slate-400' },
  ]

  return (
    <div className="space-y-6">
      <DiagnosisCard report={report} />

      <div className="grid gap-3 md:gap-4 grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        <KpiTile icon={CircleDollarSign} tone="bg-slate-100 text-slate-600" label="Gasto (7 d)" value={money(s.current.cost)} delta={s.change.cost} inverse
          sub={budgetPct !== null ? `${money(s.avg_daily_cost)}/día · ${budgetPct}% del presupuesto` : `${money(s.avg_daily_cost)}/día`} />
        <KpiTile icon={MousePointerClick} tone="bg-blue-50 text-blue-600" label="Clics" value={s.current.clicks.toLocaleString('es-CO')} delta={s.change.clicks} sub={`CPC ${money(s.current.cpc)}`} />
        <KpiTile icon={Percent} tone="bg-violet-50 text-violet-600" label="CTR" value={`${s.current.ctr}%`} delta={s.change.ctr} sub={`${s.current.impressions.toLocaleString('es-CO')} impr.`} />
        <KpiTile icon={Target} tone="bg-emerald-50 text-emerald-600" label="Conversiones" value={String(s.current.conversions)} delta={s.change.conversions} sub={`${s.campaigns} campaña(s)`} />
        <KpiTile icon={TrendingUp} tone="bg-amber-50 text-amber-600" label="Costo por conv." value={s.current.conversions ? money(s.current.cpa) : '—'} delta={s.change.cpa} inverse sub="CPA" />
      </div>

      <div className="grid gap-5 md:gap-6 xl:grid-cols-3">
        <SectionCard
          title="Últimos 30 días"
          icon={BarChart3}
          className="xl:col-span-2"
          right={daily.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: COST_COLOR }} /> Gasto {money(totals30.cost)}</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-0.5 rounded" style={{ background: CONV_COLOR }} /> Conversiones {Math.round(totals30.conv * 10) / 10}</span>
            </div>
          )}
        >
          <div className="p-2 sm:p-4">
            {daily.length === 0 ? <p className="py-16 text-center text-sm text-slate-500">Sin datos guardados todavía.</p> : (
              <div className="h-60 sm:h-72">
                <ChartContainer width="100%" height="100%">
                  <ComposedChart data={daily} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="date" tickFormatter={d => fmtDate(d)} tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false} minTickGap={24} />
                    <YAxis yAxisId="cost" tickFormatter={v => `$${Math.round(v / 1000)}k`} tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false} width={44} />
                    <YAxis yAxisId="conv" orientation="right" allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false} width={28} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f8fafc' }} />
                    <Bar yAxisId="cost" dataKey="cost" name="Gasto" fill={COST_COLOR} radius={[3, 3, 0, 0]} maxBarSize={18} />
                    <Line yAxisId="conv" type="monotone" dataKey="conversions" name="Conversiones" stroke={CONV_COLOR} strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                  </ComposedChart>
                </ChartContainer>
              </div>
            )}
          </div>
        </SectionCard>

        <SectionCard title="Conversiones" icon={Target} right={<span className="text-xs text-slate-500 whitespace-nowrap">{s.conversions.total} · 7 días</span>}>
          <div className="p-4 sm:p-5 space-y-4 text-sm">
            {s.conversions.total > 0 && (
              <div className="flex h-2.5 rounded-full overflow-hidden bg-slate-100">
                {convTypes.filter(t => t.value > 0).map(t => (
                  <div key={t.label} className={t.color} style={{ width: `${(t.value / s.conversions.total) * 100}%` }} title={`${t.label}: ${t.value}`} />
                ))}
              </div>
            )}
            <div className="space-y-2.5">
              {convTypes.map(t => {
                const pct = s.conversions.total ? Math.round((t.value / s.conversions.total) * 100) : 0
                return (
                  <div key={t.label} className="flex items-center gap-3">
                    <span className={cn('w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0', t.color)}><t.icon className="w-3.5 h-3.5" /></span>
                    <span className="text-slate-600 flex-1">{t.label}</span>
                    <span className="font-semibold tabular-nums text-slate-900">{t.value}</span>
                    <span className="w-10 text-right text-xs text-slate-400 tabular-nums">{pct}%</span>
                  </div>
                )
              })}
            </div>
            {s.conversions.actions.length > 0 && (
              <div className="pt-3 border-t border-slate-100">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">Acciones de conversión</p>
                <div className="space-y-1 text-xs text-slate-600">
                  {s.conversions.actions.slice(0, 6).map(a => (
                    <div key={a.name} className="flex justify-between gap-2"><span className="truncate" title={a.name}>{a.name}</span><span className="tabular-nums font-medium">{a.conversions}</span></div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </SectionCard>
      </div>

      {findings.length > 0 && <FindingsCard findings={findings} />}

      <MetricsTable
        title="Campañas"
        rows={(report.campaigns ?? []).map(c => ({ ...c, key: c.campaign_id, sub: c.status === 'ENABLED' ? (c.daily_budget ? `Presupuesto ${money(c.daily_budget)}/día` : '') : c.status === 'PAUSED' ? 'Pausada' : c.status }))}
      />
      <MetricsTable
        title="Grupos de anuncios"
        rows={(report.ad_groups ?? []).map(g => ({ ...g, key: g.entity_id, sub: g.campaign_name }))}
      />
    </div>
  )
}

function FindingsCard({ findings }: { findings: Finding[] }) {
  const counts = findings.reduce((acc, f) => ({ ...acc, [f.severity]: (acc[f.severity] ?? 0) + 1 }), {} as Partial<Record<Severity, number>>)
  return (
    <SectionCard
      title="Hallazgos"
      icon={AlertTriangle}
      right={
        <span className="flex items-center gap-2">
          {(['critical', 'attention', 'info'] as const).filter(k => counts[k]).map(k => (
            <Badge key={k} label={`${counts[k]} ${SEVERITY_STYLE[k].label.toLowerCase()}`} color={k === 'critical' ? 'red' : k === 'attention' ? 'yellow' : 'blue'} />
          ))}
        </span>
      }
    >
      <div className="divide-y divide-slate-100">
        {findings.map((f, i) => {
          const st = SEVERITY_STYLE[f.severity]
          return (
            <div key={i} className="flex items-start gap-3 px-4 sm:px-5 py-3 text-sm">
              <span className={cn('w-7 h-7 rounded-lg flex items-center justify-center shrink-0', st.tone)}><st.icon className="w-4 h-4" /></span>
              <div className="min-w-0">
                <p className="text-slate-700"><span className="font-semibold text-slate-900">{f.entity}</span> · {f.message}</p>
                {f.recommendation && (
                  <p className="flex items-start gap-1 text-xs text-slate-500 mt-1"><ChevronRight className="w-3.5 h-3.5 shrink-0 mt-px" />{f.recommendation}</p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </SectionCard>
  )
}

type MetricRow = { key: string; name: string; sub?: string; health: Health; impressions: number; clicks: number; ctr: number; conversions: number; cpa: number; cost: number }

function MetricsTable({ title, rows }: { title: string; rows: MetricRow[] }) {
  const [sortKey, setSortKey] = useState<'cost' | 'conversions' | 'clicks' | 'ctr' | 'cpa' | 'impressions'>('cost')
  const sorted = useMemo(() => [...rows].sort((a, b) => Number(b[sortKey]) - Number(a[sortKey])), [rows, sortKey])
  const total = useMemo(() => {
    const t = rows.reduce((acc, r) => ({ impressions: acc.impressions + r.impressions, clicks: acc.clicks + r.clicks, conversions: acc.conversions + r.conversions, cost: acc.cost + r.cost }), { impressions: 0, clicks: 0, conversions: 0, cost: 0 })
    return { ...t, ctr: t.impressions ? Math.round((t.clicks / t.impressions) * 10000) / 100 : 0, cpa: t.conversions ? t.cost / t.conversions : 0 }
  }, [rows])
  if (!rows.length) return null

  const cols: { key: typeof sortKey; label: string }[] = [
    { key: 'impressions', label: 'Impr.' }, { key: 'clicks', label: 'Clics' }, { key: 'ctr', label: 'CTR' },
    { key: 'conversions', label: 'Conv.' }, { key: 'cpa', label: 'CPA' }, { key: 'cost', label: 'Gasto' },
  ]
  const cell = (r: Pick<MetricRow, 'impressions' | 'clicks' | 'ctr' | 'conversions' | 'cpa' | 'cost'>, k: typeof sortKey) =>
    k === 'impressions' || k === 'clicks' ? r[k].toLocaleString('es-CO')
      : k === 'ctr' ? `${r.ctr}%`
        : k === 'conversions' ? String(Math.round(r.conversions * 100) / 100)
          : k === 'cpa' ? (r.conversions ? money(r.cpa) : '—')
            : money(r.cost)

  return (
    <SectionCard title={title} right={<span className="text-xs text-slate-400">{rows.length} · últimos 7 días</span>}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
              <th className="px-4 sm:px-5 py-2.5 text-left font-semibold">Nombre</th>
              {cols.map(c => (
                <th key={c.key} className="px-4 py-2.5 text-right font-semibold">
                  <button onClick={() => setSortKey(c.key)} className={cn('hover:text-slate-700', sortKey === c.key && 'text-slate-800')}>
                    {c.label}{sortKey === c.key ? ' ↓' : ''}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {sorted.map(r => (
              <tr key={r.key} className="hover:bg-slate-50/70">
                <td className="px-4 sm:px-5 py-2.5">
                  <div className="flex items-start gap-2.5">
                    <span className={cn('mt-1.5 w-2 h-2 rounded-full shrink-0', HEALTH_STYLE[r.health].dot)} title={HEALTH_LABEL[r.health]} />
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800 truncate max-w-xs" title={r.name}>{r.name}</p>
                      {r.sub && <p className="text-xs text-slate-400 truncate max-w-xs">{r.sub}</p>}
                    </div>
                  </div>
                </td>
                {cols.map(c => (
                  <td key={c.key} className={cn('px-4 py-2.5 text-right tabular-nums', c.key === sortKey ? 'text-slate-900 font-medium' : 'text-slate-600')}>{cell(r, c.key)}</td>
                ))}
              </tr>
            ))}
          </tbody>
          {rows.length > 1 && (
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50/60 font-semibold text-slate-800">
                <td className="px-4 sm:px-5 py-2.5">Total</td>
                {cols.map(c => <td key={c.key} className="px-4 py-2.5 text-right tabular-nums">{cell(total, c.key)}</td>)}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </SectionCard>
  )
}

function HistoryCard({ reports, selectedId, onSelect }: { reports: GoogleAdsReport[]; selectedId: string | null; onSelect: (id: string) => void }) {
  if (!reports.length) return null
  return (
    <SectionCard title="Historial" icon={History} right={<span className="text-xs text-slate-400">Pulsa un informe para verlo</span>}>
      <div className="divide-y divide-slate-50">
        {reports.map(r => {
          const health: Health | null = r.status === 'completed' ? r.severity : null
          return (
            <button
              key={r.id}
              disabled={r.status !== 'completed'}
              onClick={() => onSelect(r.id)}
              className={cn('w-full flex items-center gap-3 px-4 sm:px-5 py-2.5 text-left text-sm transition-colors hover:bg-slate-50 disabled:cursor-default disabled:hover:bg-transparent',
                selectedId === r.id && 'bg-primary-50/70 hover:bg-primary-50')}
            >
              <span className={cn('w-2 h-2 rounded-full shrink-0',
                health ? HEALTH_STYLE[health].dot : r.status === 'running' ? 'bg-blue-500 animate-pulse' : 'bg-red-500')} />
              <span className="sm:w-44 shrink-0 text-slate-500 tabular-nums text-xs sm:text-sm">{fmtDateTime(r.started_at)}</span>
              {health
                ? <Badge label={HEALTH_LABEL[health]} color={HEALTH_COLOR[health]} />
                : <Badge label={r.status === 'running' ? 'En curso' : 'Falló'} color={r.status === 'running' ? 'blue' : 'red'} />}
              <span className="hidden sm:block truncate text-slate-700 flex-1">{r.diagnosis?.titular ?? r.error_message ?? (r.summary?.current ? `${money(r.summary.current.cost)} · ${r.summary.current.conversions} conv.` : '')}</span>
              {r.status === 'completed' && <ChevronRight className="ml-auto sm:ml-0 w-4 h-4 text-slate-300 shrink-0" />}
            </button>
          )
        })}
      </div>
    </SectionCard>
  )
}
