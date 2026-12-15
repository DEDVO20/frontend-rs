import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Bar, CartesianGrid, ComposedChart, Legend, Line, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Bot, History, KeyRound, Megaphone, Play, Settings2 } from 'lucide-react'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { queryKeys } from '@/lib/queryKeys'
import { useAuthStore } from '@/stores/authStore'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { ChartContainer } from '@/components/ui/ChartContainer'
import { SearchSelect } from '@/components/ui/SearchSelect'
import { PageLoader } from '@/components/ui/Spinner'
import { GoogleAdsConnectionPanel } from './GoogleAdsConnectionPanel'
import { GoogleAdsAppPanel } from './GoogleAdsAppPanel'
import {
  fmtDate, fmtDateTime, HEALTH_COLOR, HEALTH_LABEL, money, SEVERITY_COLOR,
  type GoogleAdsConnection, type GoogleAdsOverview, type GoogleAdsReport, type Health,
} from './googleAdsTypes'

const INTERNAL_ROLES = ['admin', 'rs_admin', 'rs_staff', 'contador']
const EDIT_ROLES = ['admin', 'rs_admin']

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

  const report = selectedReport ?? overview?.latest ?? null
  const lastRun = overview?.reports[0]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2"><Megaphone className="w-6 h-6 text-primary-600" /> Campañas Google Ads</h1>
          <p className="text-sm text-slate-500">Monitoreo diario con diagnóstico inteligente (Campaign Compass).</p>
        </div>
        {isInternal && (
          <div className="flex items-end gap-2 w-full sm:w-auto">
          {canEdit && (
            <Button variant={showApp ? 'primary' : 'secondary'} onClick={() => setShowApp(v => !v)}>
              <KeyRound className="w-4 h-4" /> App de Google
            </Button>
          )}
          <div className="w-full sm:w-80">
            <SearchSelect
              label="Empresa"
              value={companyId}
              onChange={v => { setParams(v ? { companyId: v } : {}); setSelectedReportId(null) }}
              options={companyOptions}
              placeholder="Elige una empresa"
            />
          </div>
          </div>
        )}
      </div>

      {showApp && canEdit && (
        <Card><CardBody className="py-6"><GoogleAdsAppPanel canEdit={canEdit} /></CardBody></Card>
      )}

      {isInternal && !companyId ? (
        <Card><CardBody className="py-10 text-center text-sm text-slate-500">Elige una empresa para ver su informe de Google Ads.</CardBody></Card>
      ) : isLoading ? (
        <PageLoader />
      ) : (
        <>
          {isInternal && (
            <div className="flex gap-1 border-b border-slate-200">
              {([['report', 'Informe', Bot], ['config', 'Configuración', Settings2]] as const).map(([key, label, Icon]) => (
                <button
                  key={key}
                  onClick={() => setTab(key)}
                  className={cn('flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 -mb-px',
                    tab === key ? 'border-primary-600 text-primary-700' : 'border-transparent text-slate-500 hover:text-slate-700')}
                >
                  <Icon className="w-4 h-4" /> {label}
                </button>
              ))}
            </div>
          )}

          {tab === 'config' && isInternal ? (
            <Card><CardBody className="py-6">
              <GoogleAdsConnectionPanel companyId={companyId} conn={overview?.connection ?? null} canEdit={canEdit} />
            </CardBody></Card>
          ) : !overview?.connection ? (
            <Card><CardBody className="py-10 text-center text-sm text-slate-500">
              {isInternal ? 'Esta empresa aún no tiene Google Ads conectado. Configúralo en la pestaña Configuración.' : 'Tu empresa aún no tiene Google Ads conectado.'}
            </CardBody></Card>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                {report?.severity && <Badge label={HEALTH_LABEL[report.severity]} color={HEALTH_COLOR[report.severity]} />}
                {report && <span className="text-slate-500">Semana {fmtDate(report.period_start)} – {fmtDate(report.period_end)} · generado {fmtDateTime(report.finished_at ?? report.started_at)}</span>}
                {report?.summary?.in_learning && <Badge label="Aprendizaje Smart Bidding" color="blue" />}
                {selectedReport && <button className="text-primary-600 hover:underline" onClick={() => setSelectedReportId(null)}>Volver al más reciente</button>}
                {isInternal && (
                  <div className="ml-auto flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-slate-600">
                      <input type="checkbox" className="rounded" checked={notify} onChange={e => setNotify(e.target.checked)} /> Enviar notificaciones
                    </label>
                    <Button size="sm" onClick={() => runMut.mutate()} loading={runMut.isPending || overview.isRunning} disabled={!overview.connection.active}>
                      <Play className="w-4 h-4" /> {overview.isRunning ? 'Analizando…' : 'Ejecutar ahora'}
                    </Button>
                  </div>
                )}
              </div>

              {lastRun?.status === 'failed' && !selectedReport && (
                <div className="flex items-start gap-2 px-4 py-3 rounded-xl border border-red-200 bg-red-50 text-sm text-red-800">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>El último análisis ({fmtDateTime(lastRun.started_at)}) falló: {lastRun.error_message}</span>
                </div>
              )}

              {!report ? (
                <Card><CardBody className="py-10 text-center text-sm text-slate-500">
                  Aún no hay informes. {isInternal ? 'Usa “Ejecutar ahora” o espera el análisis diario de las 7:30 a. m.' : 'El primero llegará con el análisis diario.'}
                </CardBody></Card>
              ) : (
                <ReportView report={report} daily={daily?.data ?? []} />
              )}

              <HistoryCard reports={overview.reports} selectedId={report?.id ?? null} onSelect={id => setSelectedReportId(id === overview.latest?.id ? null : id)} />
            </>
          )}
        </>
      )}
    </div>
  )
}

function Delta({ value, inverse }: { value: number | null | undefined; inverse?: boolean }) {
  if (value === null || value === undefined) return <span className="text-xs text-slate-400">sin comparación</span>
  const good = inverse ? value <= 0 : value >= 0
  const Icon = value >= 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cn('inline-flex items-center text-xs font-medium', good ? 'text-emerald-600' : 'text-red-600')}>
      <Icon className="w-3.5 h-3.5" /> {value > 0 ? '+' : ''}{value}% vs. semana anterior
    </span>
  )
}

function ReportView({ report, daily }: { report: GoogleAdsReport; daily: Record<string, any>[] }) {
  const s = report.summary
  const dx = report.diagnosis
  const kpis = [
    { label: 'Gasto', value: money(s.current.cost), delta: s.change.cost, inverse: true, sub: `${money(s.avg_daily_cost)}/día${s.daily_budget ? ` · presupuesto ${money(s.daily_budget)}` : ''}` },
    { label: 'Clics', value: s.current.clicks.toLocaleString('es-CO'), delta: s.change.clicks, sub: `CPC ${money(s.current.cpc)}` },
    { label: 'CTR', value: `${s.current.ctr}%`, delta: s.change.ctr, sub: `${s.current.impressions.toLocaleString('es-CO')} impresiones` },
    { label: 'Conversiones', value: String(s.current.conversions), delta: s.change.conversions, sub: `${s.campaigns} campaña(s)` },
    { label: 'CPA', value: money(s.current.cpa), delta: s.change.cpa, inverse: true, sub: 'costo por conversión' },
  ]

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><h2 className="font-semibold text-slate-800 flex items-center gap-2"><Bot className="w-4 h-4 text-primary-600" /> Diagnóstico IA</h2></CardHeader>
        <CardBody className="space-y-3 text-sm text-slate-700">
          {dx ? (
            <>
              <p className="text-base font-semibold text-slate-900">{dx.titular}</p>
              <p>{dx.resumen}</p>
              {dx.alertas.length > 0 && (
                <ul className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
                  {dx.alertas.map((a, i) => <li key={i}>• {a}</li>)}
                </ul>
              )}
              <p className="rounded-lg border border-primary-200 bg-primary-50 px-4 py-3"><b>Acción recomendada:</b> {dx.accion}</p>
              {dx.contexto && <p className="text-slate-500">{dx.contexto}</p>}
            </>
          ) : (
            <p className="text-slate-500">{report.diagnosis_error ? `Diagnóstico no disponible: ${report.diagnosis_error}` : 'Diagnóstico IA desactivado.'}</p>
          )}
        </CardBody>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map(k => (
          <Card key={k.label}><CardBody className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{k.label}</p>
            <p className="text-2xl font-bold text-slate-900">{k.value}</p>
            <Delta value={k.delta} inverse={k.inverse} />
            <p className="text-xs text-slate-400">{k.sub}</p>
          </CardBody></Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><h2 className="font-semibold text-slate-800">Últimos 30 días</h2></CardHeader>
          <CardBody>
            {daily.length === 0 ? <p className="text-sm text-slate-500">Sin datos guardados.</p> : (
              <div className="h-72">
                <ChartContainer width="100%" height="100%">
                  <ComposedChart data={daily} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="date" tickFormatter={d => fmtDate(d)} tick={{ fontSize: 11 }} minTickGap={16} />
                    <YAxis yAxisId="cost" tickFormatter={v => `$${Math.round(v / 1000)}k`} tick={{ fontSize: 11 }} width={48} />
                    <YAxis yAxisId="conv" orientation="right" allowDecimals={false} tick={{ fontSize: 11 }} width={32} />
                    <Tooltip formatter={(v: any, name: any) => (name === 'Gasto' ? money(v) : v)} labelFormatter={d => fmtDate(String(d))} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar yAxisId="cost" dataKey="cost" name="Gasto" fill="#94a3b8" radius={[3, 3, 0, 0]} />
                    <Line yAxisId="conv" type="monotone" dataKey="conversions" name="Conversiones" stroke="#0F6E56" strokeWidth={2} dot={false} />
                  </ComposedChart>
                </ChartContainer>
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader><h2 className="font-semibold text-slate-800">Conversiones por tipo</h2></CardHeader>
          <CardBody className="space-y-3 text-sm">
            {([['WhatsApp', s.conversions.whatsapp], ['Llamadas', s.conversions.llamadas], ['Formularios', s.conversions.formularios], ['Otras', s.conversions.otros]] as const).map(([label, v]) => (
              <div key={label}>
                <div className="flex justify-between"><span className="text-slate-600">{label}</span><span className="font-semibold">{v}</span></div>
                <div className="h-1.5 mt-1 rounded bg-slate-100"><div className="h-1.5 rounded bg-primary-600" style={{ width: `${s.conversions.total ? (v / s.conversions.total) * 100 : 0}%` }} /></div>
              </div>
            ))}
            {s.conversions.actions.length > 0 && (
              <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 space-y-1">
                {s.conversions.actions.slice(0, 6).map(a => <div key={a.name} className="flex justify-between gap-2"><span className="truncate">{a.name}</span><span>{a.conversions}</span></div>)}
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {(report.findings?.length ?? 0) > 0 && (
        <Card>
          <CardHeader><h2 className="font-semibold text-slate-800">Hallazgos</h2></CardHeader>
          <CardBody className="divide-y divide-slate-100">
            {report.findings!.map((f, i) => (
              <div key={i} className="py-2.5 flex items-start gap-3 text-sm">
                <Badge label={f.severity === 'info' ? 'Info' : HEALTH_LABEL[f.severity]} color={SEVERITY_COLOR[f.severity]} className="shrink-0 mt-0.5" />
                <div>
                  <p><b className="text-slate-800">{f.entity}:</b> <span className="text-slate-700">{f.message}</span></p>
                  {f.recommendation && <p className="text-xs text-slate-500 mt-0.5">→ {f.recommendation}</p>}
                </div>
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      <MetricsTable
        title="Campañas"
        rows={(report.campaigns ?? []).map(c => ({ ...c, key: c.campaign_id, sub: c.status === 'ENABLED' ? '' : c.status }))}
      />
      <MetricsTable
        title="Grupos de anuncios"
        rows={(report.ad_groups ?? []).map(g => ({ ...g, key: g.entity_id, sub: g.campaign_name }))}
      />
    </div>
  )
}

function MetricsTable({ title, rows }: { title: string; rows: { key: string; name: string; sub?: string; health: Health; impressions: number; clicks: number; ctr: number; conversions: number; cpa: number; cost: number }[] }) {
  if (!rows.length) return null
  return (
    <Card>
      <CardHeader><h2 className="font-semibold text-slate-800">{title}</h2></CardHeader>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2 text-left">Nombre</th>
              <th className="px-4 py-2 text-left">Estado</th>
              <th className="px-4 py-2 text-right">Impr.</th>
              <th className="px-4 py-2 text-right">Clics</th>
              <th className="px-4 py-2 text-right">CTR</th>
              <th className="px-4 py-2 text-right">Conv.</th>
              <th className="px-4 py-2 text-right">CPA</th>
              <th className="px-4 py-2 text-right">Gasto</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map(r => (
              <tr key={r.key}>
                <td className="px-4 py-2"><p className="font-medium text-slate-800">{r.name}</p>{r.sub && <p className="text-xs text-slate-400">{r.sub}</p>}</td>
                <td className="px-4 py-2"><Badge label={HEALTH_LABEL[r.health]} color={HEALTH_COLOR[r.health]} /></td>
                <td className="px-4 py-2 text-right tabular-nums">{r.impressions.toLocaleString('es-CO')}</td>
                <td className="px-4 py-2 text-right tabular-nums">{r.clicks.toLocaleString('es-CO')}</td>
                <td className="px-4 py-2 text-right tabular-nums">{r.ctr}%</td>
                <td className="px-4 py-2 text-right tabular-nums">{r.conversions}</td>
                <td className="px-4 py-2 text-right tabular-nums">{r.conversions ? money(r.cpa) : '—'}</td>
                <td className="px-4 py-2 text-right tabular-nums">{money(r.cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

function HistoryCard({ reports, selectedId, onSelect }: { reports: GoogleAdsReport[]; selectedId: string | null; onSelect: (id: string) => void }) {
  if (!reports.length) return null
  return (
    <Card>
      <CardHeader><h2 className="font-semibold text-slate-800 flex items-center gap-2"><History className="w-4 h-4" /> Historial</h2></CardHeader>
      <div className="divide-y divide-slate-100">
        {reports.map(r => (
          <button
            key={r.id}
            disabled={r.status !== 'completed'}
            onClick={() => onSelect(r.id)}
            className={cn('w-full flex items-center gap-3 px-6 py-2.5 text-left text-sm hover:bg-slate-50 disabled:cursor-default disabled:hover:bg-transparent',
              selectedId === r.id && 'bg-primary-50')}
          >
            <span className="w-40 shrink-0 text-slate-500">{fmtDateTime(r.started_at)}</span>
            {r.status === 'completed' && r.severity
              ? <Badge label={HEALTH_LABEL[r.severity]} color={HEALTH_COLOR[r.severity]} />
              : <Badge label={r.status === 'running' ? 'En curso' : 'Falló'} color={r.status === 'running' ? 'blue' : 'red'} />}
            <span className="truncate text-slate-700">{r.diagnosis?.titular ?? r.error_message ?? (r.summary?.current ? `${money(r.summary.current.cost)} · ${r.summary.current.conversions} conv.` : '')}</span>
          </button>
        ))}
      </div>
    </Card>
  )
}
