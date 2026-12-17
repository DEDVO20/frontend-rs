import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts'
import { BarChart3 } from 'lucide-react'
import { api } from '@/lib/api'
import type { AxiosError } from 'axios'
import { cn } from '@/lib/utils'
import { queryKeys } from '@/lib/queryKeys'
import { TopBar } from '@/components/layout/TopBar'
import { PortalTopBar } from '@/components/layout/PortalTopBar'
import { ChartContainer } from '@/components/ui/ChartContainer'
import { PageLoader } from '@/components/ui/Spinner'
import { useAuthStore } from '@/stores/authStore'
import { useSiigoSyncStore } from '@/stores/siigoSyncStore'
import { useChartStyle, chartInputCls, SYNC_ROLES, type ChartStyle } from '@/features/charts/style'
import { usePeriodFilter, type PeriodFilter } from '@/features/charts/period'
import { PeriodFilterBar } from '@/features/charts/PeriodFilterBar'
import { ChartHeader, ChartTooltip, DataTable, StatTile, type TooltipRow } from '@/features/charts/shared'
import { fmtCompact, fmtMoney, fmtPeriod, fmtDay, pct } from '@/features/charts/format'
import {
  useExtendedReport, sourceLabel, lifecycleLabel, statusLabel, priorityLabel, type ExtendedReport, type ExtendedReportResponse,
} from '@/features/hubspot/extended'

type Tab = 'comercial' | 'servicio' | 'actividad' | 'contactos'

const TABS: { id: Tab; label: string }[] = [
  { id: 'comercial', label: 'Comercial' },
  { id: 'servicio', label: 'Servicio' },
  { id: 'actividad', label: 'Actividad' },
  { id: 'contactos', label: 'Contactos y leads' },
]

/** Pestañas visibles por ahora. Las demás siguen en el código: basta con agregarlas aquí para mostrarlas. */
const VISIBLE_TABS: Tab[] = ['contactos']
const SHOWN_TABS = TABS.filter(t => VISIBLE_TABS.includes(t.id))

/** Colores categóricos (mismos que las gráficas de CRM) */
const SERIES = {
  light: { won: '#2f8f83', lost: '#c4572e', open: '#3d6bc1', a: '#3d6bc1', b: '#a87d1e', c: '#5b3a8c', d: '#2f8f83', e: '#c4572e' },
  dark:  { won: '#4fb3a6', lost: '#e07a52', open: '#5c86d0', a: '#5c86d0', b: '#b98d2a', c: '#9a7bd0', d: '#4fb3a6', e: '#e07a52' },
}

const fmtCount = (n: number) => new Intl.NumberFormat('es-CO').format(Math.round(n || 0))

/**
 * Tablero CRM avanzado (HubSpot): negocios, tickets, actividad comercial y contactos.
 * Solo para empresas con el interruptor "CRM avanzado" activo en su conexión de HubSpot.
 */
export function CrmAdvancedPage() {
  const style = useChartStyle()
  const { isInternal } = style
  const [companyId, setCompanyId] = useState('')
  const period = usePeriodFilter()

  const { data: companies = [] } = useQuery({
    queryKey: [...queryKeys.hubspotExtended, 'companies'],
    queryFn: async () => (await api.get<{ id: string; name: string }[]>('/api/hubspot/extended/companies')).data,
    enabled: isInternal,
    staleTime: 120_000,
  })
  // Internos: la primera empresa con el tablero activo, si aún no eligieron
  const scopeCompany = isInternal ? (companyId || companies[0]?.id || '') : ''
  const params = { ...period.dateParams, ...(scopeCompany ? { companyId: scopeCompany } : {}) }
  const { data, isLoading } = useExtendedReport(params, !isInternal || Boolean(scopeCompany))

  const companySelect = (
    <select
      value={scopeCompany}
      onChange={e => setCompanyId(e.target.value)}
      aria-label="Empresa"
      className={cn(chartInputCls(true), 'min-w-[220px]')}
    >
      {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
  )

  const companyName = data?.connection?.label ?? companies.find(c => c.id === scopeCompany)?.name ?? 'Mi empresa'

  return (
    <div
      className="flex flex-col h-full overflow-hidden"
      {...(isInternal ? { 'data-theme': 'light', style: { colorScheme: 'light' } } : {})}
    >
      {isInternal ? (
        <TopBar title="CRM avanzado" subtitle="Contactos y leads de HubSpot" />
      ) : (
        <PortalTopBar title="CRM avanzado" subtitle="Tu operación comercial en HubSpot, en un solo lugar" companyName={companyName} />
      )}

      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5">
        {/* El periodo solo se muestra cuando hay tablero que filtrar; el selector de empresa, siempre (internos) */}
        {isInternal && companies.length > 0 && !data?.enabled && (
          <div className="flex justify-end">{companySelect}</div>
        )}
        {data?.enabled && (
          <PeriodFilterBar filter={period} style={style}>
            {isInternal && companies.length > 0 && <div className="ml-auto">{companySelect}</div>}
          </PeriodFilterBar>
        )}

        {isInternal && !companies.length ? (
          <Empty style={style} title="Ninguna empresa tiene el CRM avanzado activo"
            text="Actívalo en Empresas → Siigo → HubSpot, en la empresa que corresponda, y sincroniza." />
        ) : isLoading || !data ? <PageLoader /> : data.notConnected ? (
          <Empty style={style} title="HubSpot no está conectado"
            text={isInternal ? 'Conecta el HubSpot de esta empresa en Empresas → Siigo.' : 'Tu empresa aún no tiene HubSpot conectado. Pídeselo a tu asesor de Finto.'} />
        ) : !data.enabled ? (
          <Empty style={style} title="El CRM avanzado no está activo para esta empresa"
            text="Se activa en Empresas → Siigo → HubSpot." />
        ) : (
          <CrmAdvancedView data={data} companyId={scopeCompany} style={style} />
        )}
      </div>
    </div>
  )
}

/** Barra de sincronización, pestañas y gráficas del CRM avanzado (página propia y dashboard del cliente) */
function CrmAdvancedView({ data, companyId, style }: { data: ExtendedReportResponse; companyId: string; style: ChartStyle }) {
  const [tab, setTab] = useState<Tab>(SHOWN_TABS[0]!.id)
  const { isInternal } = style
  return (
    <>
      <SyncBar data={data} companyId={companyId} style={style} />
      {SHOWN_TABS.length > 1 && <div className={cn('flex flex-wrap items-center gap-2 border-b pb-1', isInternal ? 'border-slate-200' : 'border-navy-900/10 dark:border-white/10')}>
        {SHOWN_TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'px-4 py-2 rounded-xl text-sm font-semibold transition-colors',
              tab === t.id
                ? 'bg-primary-600 text-white shadow-sm'
                : isInternal ? 'text-slate-600 hover:bg-slate-100' : 'text-navy-900/70 hover:bg-navy-900/5 dark:text-cream-100/70 dark:hover:bg-white/5',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>}
      {data.report && (
        tab === 'comercial' ? <Commercial r={data.report} style={style} />
          : tab === 'servicio' ? <Service r={data.report} style={style} />
            : tab === 'actividad' ? <Activity r={data.report} style={style} />
              : <Contacts r={data.report} style={style} />
      )}
    </>
  )
}

/**
 * Sección «CRM avanzado» del dashboard del cliente (pestaña Gestión de negocios).
 * No muestra nada si la empresa no tiene el tablero activo.
 */
export function CrmAdvancedDashboardSection({ params, style, period }: {
  params: Record<string, string>
  style: ChartStyle
  /** Muestra el filtro de periodo encima (cuando el dashboard no tiene otro: empresa sin Siigo) */
  period?: PeriodFilter
}) {
  const { data } = useExtendedReport(params)
  if (!data?.enabled) return null
  return (
    <>
      {period && <PeriodFilterBar filter={period} style={style} />}
      <h2 className={cn('text-xl font-bold font-display pt-2', style.titleCls)}>CRM avanzado</h2>
      <CrmAdvancedView data={data} companyId="" style={style} />
    </>
  )
}

// ── Piezas comunes ───────────────────────────────────────────────────────────

function Empty({ style, title, text }: { style: ChartStyle; title: string; text: string }) {
  return (
    <div className={cn(style.cardCls, 'py-12 text-center space-y-2')}>
      <BarChart3 className={cn('w-10 h-10 mx-auto', style.mutedCls)} />
      <p className={cn('font-semibold', style.titleCls)}>{title}</p>
      <p className={cn('text-xs', style.mutedCls)}>{text}</p>
    </div>
  )
}

function SyncBar({ data, companyId, style }: { data: ExtendedReportResponse; companyId: string; style: ChartStyle }) {
  const role = useAuthStore(s => s.user?.role ?? '')
  const canSync = SYNC_ROLES.includes(role)
  const qc = useQueryClient()
  const startWatching = useSiigoSyncStore(s => s.start)
  const syncMut = useMutation({
    mutationFn: async () => (await api.post('/api/hubspot/sync', { companyId })).data,
    onSuccess: (res) => {
      startWatching('hubspot', res.connectionId, res.label ?? 'HubSpot')
      toast.info('Sincronización de HubSpot iniciada en segundo plano. Te avisaremos cuando termine.')
      qc.invalidateQueries({ queryKey: queryKeys.hubspotExtended })
    },
    onError: (err: AxiosError<{ error?: string }>) => toast.error(err.response?.data?.error ?? 'No se pudo iniciar la sincronización de HubSpot'),
  })

  const last = data.lastSync
  // Tipos con error en la última sync (p. ej. al token le falta un permiso)
  const errors = Object.entries(last?.details ?? {})
    .filter(([k, v]) => k.startsWith('CRM avanzado · ') && String(v).startsWith('ERROR'))
    .map(([k, v]) => `${k.replace('CRM avanzado · ', '')}: ${String(v).replace(/^ERROR:\s*/, '')}`)

  return (
    <div className={cn(style.cardCls, 'flex flex-wrap items-center justify-between gap-3 py-3')}>
      <div className={cn('text-xs space-y-1', style.mutedCls)}>
        <p>
          {last
            ? `Última actualización desde HubSpot · ${new Date(last.started_at).toLocaleString('es-CO')}${last.status === 'failed' ? ' · fallida' : ''}`
            : 'Los datos de HubSpot aún no se han sincronizado.'}
        </p>
        {last?.status === 'failed' && <p className="text-red-600">{last.error_message}</p>}
        {canSync && errors.length > 0 && (
          <details>
            <summary className="cursor-pointer text-amber-600">{errors.length} módulo(s) no se pudieron leer</summary>
            <ul className="mt-1 list-disc pl-4">{errors.map(e => <li key={e}>{e}</li>)}</ul>
          </details>
        )}
      </div>
      {canSync && (
        <button
          onClick={() => syncMut.mutate()}
          disabled={data.isSyncRunning || syncMut.isPending}
          className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-60"
        >
          {data.isSyncRunning || syncMut.isPending ? 'Sincronizando…' : 'Actualizar desde HubSpot'}
        </button>
      )}
    </div>
  )
}

function Card({ title, subtitle, style, children, table }: {
  title: string; subtitle: string; style: ChartStyle; children: React.ReactNode; table?: { headers: string[]; rows: string[][] }
}) {
  return (
    <section className={style.cardCls}>
      <ChartHeader title={title} subtitle={subtitle} titleCls={style.titleCls} mutedCls={style.mutedCls} />
      {children}
      {table && <DataTable headers={table.headers} rows={table.rows} mutedCls={style.mutedCls} isInternal={style.isInternal} />}
    </section>
  )
}

function NoData({ style }: { style: ChartStyle }) {
  return <p className={cn('text-xs py-10 text-center', style.mutedCls)}>Sin datos en el periodo.</p>
}

/** Barras horizontales (listas ordenadas: etapas, motivos, fuentes…) */
function HBars({ rows, series, style, height }: {
  rows: Record<string, string | number>[]
  series: { key: string; label: string; color: string; fmt?: (n: number) => string }[]
  style: ChartStyle
  height?: number
}) {
  if (!rows.length) return <NoData style={style} />
  const axis = { tick: { fill: style.colors.axis, fontSize: 11 }, tickLine: false, axisLine: false }
  const stacked = series.length > 1
  return (
    <div style={{ height: height ?? Math.max(160, rows.length * 34 + 40) }}>
      <ChartContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
          <CartesianGrid horizontal={false} stroke={style.colors.grid} />
          <XAxis type="number" {...axis} tickFormatter={series[0]?.fmt === fmtMoney ? fmtCompact : fmtCount} />
          <YAxis type="category" dataKey="name" {...axis} width={150}
            tickFormatter={(v: string) => (v.length > 22 ? `${v.slice(0, 21)}…` : v)} />
          <Tooltip cursor={{ fill: style.colors.grid }}
            content={<ChartTooltip isDark={style.isDark} isInternal={style.isInternal} labelKey="name"
              rows={series.map(s => ({ key: s.key, label: s.label, color: s.color, fmt: s.fmt ?? fmtCount }))} />} />
          {stacked && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }}
            formatter={(v: string) => <span style={{ color: style.colors.axis }}>{v}</span>} />}
          {series.map((s, i) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} stackId={stacked ? 's' : undefined} maxBarSize={22}
              radius={i === series.length - 1 ? [0, 4, 4, 0] : undefined} />
          ))}
        </BarChart>
      </ChartContainer>
    </div>
  )
}

/** Serie en el tiempo (columnas por mes o semana) */
function TimeBars({ rows, xKey, xFmt, series, style, line }: {
  rows: Record<string, string | number>[]
  xKey: string
  xFmt: (v: string) => string
  series: { key: string; label: string; color: string }[]
  style: ChartStyle
  line?: boolean
}) {
  if (!rows.length) return <NoData style={style} />
  const axis = { tick: { fill: style.colors.axis, fontSize: 11 }, tickLine: false, axisLine: false }
  const data = rows.map(r => ({ ...r, label: xFmt(String(r[xKey])) }))
  const tooltipRows: TooltipRow[] = series.map(s => ({ key: s.key, label: s.label, color: s.color, fmt: fmtCount }))
  const common = (
    <>
      <CartesianGrid vertical={false} stroke={style.colors.grid} />
      <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={16} />
      <YAxis {...axis} tickFormatter={fmtCount} width={40} allowDecimals={false} />
      <Tooltip cursor={{ fill: style.colors.grid }}
        content={<ChartTooltip isDark={style.isDark} isInternal={style.isInternal} labelKey="label" rows={tooltipRows} />} />
      <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }}
        formatter={(v: string) => <span style={{ color: style.colors.axis }}>{v}</span>} />
    </>
  )
  return (
    <div className="h-72">
      <ChartContainer width="100%" height="100%">
        {line ? (
          <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
            {common}
            {series.map(s => <Line key={s.key} type="linear" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2} dot={data.length < 3 ? { r: 3 } : false} />)}
          </LineChart>
        ) : (
          <BarChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
            {common}
            {series.map(s => <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} maxBarSize={28} radius={[4, 4, 0, 0]} />)}
          </BarChart>
        )}
      </ChartContainer>
    </div>
  )
}

function Tiles({ items, style }: { items: { label: string; value: string; title?: string }[]; style: ChartStyle }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {items.map(t => <StatTile key={t.label} {...t} cardCls={style.cardCls} titleCls={style.titleCls} mutedCls={style.mutedCls} />)}
    </div>
  )
}

const usePalette = (style: ChartStyle) => (style.isDark ? SERIES.dark : SERIES.light)

// ── Comercial ────────────────────────────────────────────────────────────────

function Commercial({ r, style }: { r: ExtendedReport; style: ChartStyle }) {
  const c = usePalette(style)
  const d = r.deals
  const s = d.summary
  const closeRate = s.won + s.lost > 0 ? pct(s.won, s.won + s.lost) : '—'
  const owners = d.byOwner.map(o => ({ ...o, name: o.owner }))
  const ramos = d.byRamo.map(x => ({ ...x, name: x.ramo }))
  const sources = d.bySource.map(x => ({ ...x, name: sourceLabel(x.source) }))
  const reasons = d.lostReasons.map(x => ({ ...x, name: x.reason }))
  const stages = d.byStage.map(x => ({ ...x, name: x.stage }))
  const onlyNoRamo = ramos.length === 1 && ramos[0]!.ramo === 'Sin ramo'

  return (
    <div className="space-y-5">
      <Tiles style={style} items={[
        { label: 'Negocios abiertos', value: fmtCount(s.open), title: `Valor en curso: ${fmtMoney(s.amountOpen)}` },
        { label: 'Valor en curso', value: fmtCompact(s.amountOpen), title: fmtMoney(s.amountOpen) },
        { label: 'Valor ganado', value: fmtCompact(s.amountWon), title: `${fmtMoney(s.amountWon)} en ${s.won} negocios` },
        { label: 'Tasa de cierre', value: closeRate, title: `${s.won} ganados de ${s.won + s.lost} cerrados` },
      ]} />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        <Card style={style} title="Embudo abierto por etapa" subtitle="Negocios abiertos y su valor, en el orden del embudo"
          table={{ headers: ['Etapa', 'Negocios', 'Valor'], rows: stages.map(x => [x.name, fmtCount(x.deals), fmtMoney(x.amount)]) }}>
          <HBars rows={stages} style={style} series={[{ key: 'amount', label: 'Valor', color: c.open, fmt: fmtMoney }]} />
        </Card>
        <Card style={style} title="Ganados y perdidos por mes" subtitle="Negocios cerrados según su fecha de cierre"
          table={{ headers: ['Mes', 'Ganados', 'Perdidos', 'Valor ganado'], rows: d.monthly.map(m => [fmtPeriod(m.period), fmtCount(m.won), fmtCount(m.lost), fmtMoney(m.amountWon)]) }}>
          <TimeBars rows={d.monthly} xKey="period" xFmt={fmtPeriod} style={style}
            series={[{ key: 'won', label: 'Ganados', color: c.won }, { key: 'lost', label: 'Perdidos', color: c.lost }]} />
        </Card>
        <Card style={style} title="Resultados por asesor" subtitle="Negocios abiertos, ganados y perdidos de cada propietario"
          table={{ headers: ['Asesor', 'Abiertos', 'Ganados', 'Perdidos', 'Valor ganado'], rows: owners.map(o => [o.owner, fmtCount(o.open), fmtCount(o.won), fmtCount(o.lost), fmtMoney(o.amountWon)]) }}>
          <HBars rows={owners} style={style} series={[
            { key: 'won', label: 'Ganados', color: c.won },
            { key: 'lost', label: 'Perdidos', color: c.lost },
            { key: 'open', label: 'Abiertos', color: c.open },
          ]} />
        </Card>
        <Card style={style} title="Motivos de pérdida" subtitle="Los 10 motivos más frecuentes de negocios perdidos"
          table={{ headers: ['Motivo', 'Negocios'], rows: reasons.map(x => [x.name, fmtCount(x.deals)]) }}>
          <HBars rows={reasons} style={style} series={[{ key: 'deals', label: 'Negocios', color: c.lost }]} />
        </Card>
        <Card style={style} title="Ventas por ramo" subtitle={onlyNoRamo ? 'Los negocios no tienen la propiedad «ramo» (o «linea_negocio») diligenciada en HubSpot' : 'Valor ganado por ramo o línea de negocio'}
          table={{ headers: ['Ramo', 'Negocios', 'Ganados', 'Valor ganado'], rows: ramos.map(x => [x.name, fmtCount(x.deals), fmtCount(x.won), fmtMoney(x.amountWon)]) }}>
          <HBars rows={ramos} style={style} series={[{ key: 'amountWon', label: 'Valor ganado', color: c.b, fmt: fmtMoney }]} />
        </Card>
        <Card style={style} title="Origen de los negocios" subtitle="Fuente original del negocio en HubSpot"
          table={{
            headers: ['Fuente', 'Negocios', 'Ganados'],
            rows: [...sources.map(x => [x.name, fmtCount(x.deals), fmtCount(x.won)]),
              ...d.byCampaign.map(x => [`Campaña: ${x.campaign}`, fmtCount(x.deals), fmtCount(x.won)])],
          }}>
          <HBars rows={sources} style={style} series={[
            { key: 'won', label: 'Ganados', color: c.won },
            { key: 'deals', label: 'Negocios', color: c.open },
          ]} />
        </Card>
      </div>
    </div>
  )
}

// ── Servicio (tickets) ───────────────────────────────────────────────────────

function Service({ r, style }: { r: ExtendedReport; style: ChartStyle }) {
  const c = usePalette(style)
  const t = r.tickets
  if (!t.summary.total && !r.counts.tickets) {
    return <Empty style={style} title="No hay tickets" text="La cuenta de HubSpot no tiene tickets o al token le falta el permiso tickets." />
  }
  const avg = t.summary.avgHoursToClose
  const priorities = t.byPriority.map(x => ({ ...x, name: priorityLabel(x.priority) }))
  const categories = t.byCategory.map(x => ({ ...x, name: x.category }))
  const stages = t.byStage.map(x => ({ ...x, name: x.stage }))
  return (
    <div className="space-y-5">
      <Tiles style={style} items={[
        { label: 'Tickets en el periodo', value: fmtCount(t.summary.total) },
        { label: 'Abiertos', value: fmtCount(t.summary.open) },
        { label: 'Cerrados', value: fmtCount(t.summary.closed) },
        { label: 'Tiempo promedio de cierre', value: avg === null ? '—' : avg >= 48 ? `${Math.round(avg / 24)} días` : `${Math.round(avg)} h` },
      ]} />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        <Card style={style} title="Tickets creados y cerrados por mes" subtitle="Entrada y salida de casos"
          table={{ headers: ['Mes', 'Creados', 'Cerrados'], rows: t.monthly.map(m => [fmtPeriod(m.period), fmtCount(m.created), fmtCount(m.closed)]) }}>
          <TimeBars rows={t.monthly} xKey="period" xFmt={fmtPeriod} style={style}
            series={[{ key: 'created', label: 'Creados', color: c.open }, { key: 'closed', label: 'Cerrados', color: c.won }]} />
        </Card>
        <Card style={style} title="Por prioridad" subtitle="Tickets abiertos y cerrados según su prioridad"
          table={{ headers: ['Prioridad', 'Abiertos', 'Cerrados'], rows: priorities.map(x => [x.name, fmtCount(x.open), fmtCount(x.closed)]) }}>
          <HBars rows={priorities} style={style} series={[{ key: 'open', label: 'Abiertos', color: c.lost }, { key: 'closed', label: 'Cerrados', color: c.won }]} />
        </Card>
        <Card style={style} title="Abiertos por etapa" subtitle="Dónde están hoy los tickets sin cerrar"
          table={{ headers: ['Etapa', 'Tickets'], rows: stages.map(x => [x.name, fmtCount(x.tickets)]) }}>
          <HBars rows={stages} style={style} series={[{ key: 'tickets', label: 'Tickets', color: c.open }]} />
        </Card>
        <Card style={style} title="Por categoría" subtitle="Las 10 categorías con más tickets"
          table={{ headers: ['Categoría', 'Tickets'], rows: categories.map(x => [x.name, fmtCount(x.tickets)]) }}>
          <HBars rows={categories} style={style} series={[{ key: 'tickets', label: 'Tickets', color: c.c }]} />
        </Card>
      </div>
    </div>
  )
}

// ── Actividad comercial ──────────────────────────────────────────────────────

function Activity({ r, style }: { r: ExtendedReport; style: ChartStyle }) {
  const c = usePalette(style)
  const a = r.activity
  const series = [
    { key: 'calls', label: 'Llamadas', color: c.a },
    { key: 'meetings', label: 'Reuniones', color: c.b },
    { key: 'tasks', label: 'Tareas', color: c.c },
    { key: 'emails', label: 'Correos', color: c.d },
    { key: 'notes', label: 'Notas', color: c.e },
  ]
  const totals = useMemo(() => {
    const out: Record<string, number> = { calls: 0, meetings: 0, tasks: 0, emails: 0, notes: 0 }
    for (const o of a.byOwner) for (const k of Object.keys(out)) out[k]! += Number((o as unknown as Record<string, number>)[k] ?? 0)
    return out
  }, [a.byOwner])
  const owners = a.byOwner.map(o => ({ ...o, name: o.owner }))
  const tasks = a.tasksByStatus.map(x => ({ ...x, name: statusLabel(x.status) }))

  return (
    <div className="space-y-5">
      <Tiles style={style} items={[
        { label: 'Llamadas', value: fmtCount(totals.calls!) },
        { label: 'Reuniones', value: fmtCount(totals.meetings!) },
        { label: 'Tareas', value: fmtCount(totals.tasks!) },
        { label: 'Correos registrados', value: fmtCount(totals.emails!) },
      ]} />
      <Card style={style} title="Actividad por semana" subtitle="Llamadas, reuniones, tareas, correos y notas registrados en HubSpot"
        table={{ headers: ['Semana', ...series.map(s => s.label)], rows: a.weekly.map(w => [fmtDay(w.week), ...series.map(s => fmtCount((w as unknown as Record<string, number>)[s.key] ?? 0))]) }}>
        <TimeBars rows={a.weekly} xKey="week" xFmt={fmtDay} style={style} series={series} line />
      </Card>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        <Card style={style} title="Actividad por asesor" subtitle="Registros de cada propietario en el periodo"
          table={{ headers: ['Asesor', ...series.map(s => s.label), 'Total'], rows: owners.map(o => [o.owner, ...series.map(s => fmtCount((o as unknown as Record<string, number>)[s.key] ?? 0)), fmtCount(o.total)]) }}>
          <HBars rows={owners} style={style} series={series} />
        </Card>
        <Card style={style} title="Tareas por estado" subtitle="Seguimiento de las tareas del periodo"
          table={{ headers: ['Estado', 'Tareas'], rows: tasks.map(x => [x.name, fmtCount(x.tasks)]) }}>
          <HBars rows={tasks} style={style} series={[{ key: 'tasks', label: 'Tareas', color: c.c }]} />
        </Card>
      </div>
    </div>
  )
}

// ── Contactos y leads ────────────────────────────────────────────────────────

function Contacts({ r, style }: { r: ExtendedReport; style: ChartStyle }) {
  const c = usePalette(style)
  const k = r.contacts
  const lifecycle = k.byLifecycle.map(x => ({ ...x, name: lifecycleLabel(x.stage) }))
  const sources = k.bySource.map(x => ({ ...x, name: sourceLabel(x.source) }))
  const statuses = k.byLeadStatus.map(x => ({ ...x, name: statusLabel(x.status) }))
  return (
    <div className="space-y-5">
      <Tiles style={style} items={[
        { label: 'Contactos nuevos', value: fmtCount(k.total) },
        { label: 'Empresas nuevas', value: fmtCount(k.companies) },
        { label: 'Leads nuevos', value: fmtCount(k.leads) },
        { label: 'Clientes', value: fmtCount(k.byLifecycle.find(x => x.stage === 'customer')?.contacts ?? 0), title: 'Contactos nuevos en etapa Cliente' },
      ]} />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        <Card style={style} title="Contactos y leads nuevos por mes" subtitle="Según su fecha de creación en HubSpot"
          table={{ headers: ['Mes', 'Contactos', 'Leads'], rows: k.monthly.map(m => [fmtPeriod(m.period), fmtCount(m.contacts), fmtCount(m.leads)]) }}>
          <TimeBars rows={k.monthly} xKey="period" xFmt={fmtPeriod} style={style}
            series={[{ key: 'contacts', label: 'Contactos', color: c.a }, { key: 'leads', label: 'Leads', color: c.b }]} />
        </Card>
        <Card style={style} title="Por etapa del ciclo de vida" subtitle="En qué etapa están los contactos del periodo"
          table={{ headers: ['Etapa', 'Contactos'], rows: lifecycle.map(x => [x.name, fmtCount(x.contacts)]) }}>
          <HBars rows={lifecycle} style={style} series={[{ key: 'contacts', label: 'Contactos', color: c.open }]} />
        </Card>
        <Card style={style} title="Fuente de los contactos" subtitle="Por dónde llegaron (fuente original)"
          table={{ headers: ['Fuente', 'Contactos'], rows: sources.map(x => [x.name, fmtCount(x.contacts)]) }}>
          <HBars rows={sources} style={style} series={[{ key: 'contacts', label: 'Contactos', color: c.d }]} />
        </Card>
        <Card style={style} title="Estado del lead" subtitle="Contactos y leads según su estado de seguimiento"
          table={{ headers: ['Estado', 'Registros'], rows: statuses.map(x => [x.name, fmtCount(x.records)]) }}>
          <HBars rows={statuses} style={style} series={[{ key: 'records', label: 'Registros', color: c.c }]} />
        </Card>
      </div>
    </div>
  )
}
