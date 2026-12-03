import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity, AlertTriangle, Cake, CalendarClock, CalendarX, Coins, Palmtree, TrendingUp, Users, type LucideIcon } from 'lucide-react'
import { ChartContainer } from '@/components/ui/ChartContainer'
import { PageLoader } from '@/components/ui/Spinner'
import { ChartTooltip, useChartStyle, type ChartStyle } from '@/features/charts'
import { CONTRACT_LABELS, TIME_OFF_LABELS, fmtDate, fmtDays, useHrDashboard, type HrDashboard } from '@/features/hr/api'
import { EmptyState, PButton } from '@/features/hr/ui'
import { ProgressBar } from '@/features/hr/Onboarding'
import { cn } from '@/lib/utils'

const compact = new Intl.NumberFormat('es-CO', { notation: 'compact', maximumFractionDigits: 1 })
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const fmtMonth = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(2, 4)}`
const int = (n: number) => String(Math.round(n))

function Kpi({ icon: Icon, label, value, hint, style }: { icon: LucideIcon; label: string; value: string; hint?: string; style: ChartStyle }) {
  return (
    <div className={cn(style.cardCls, 'flex items-center gap-4')}>
      {style.isInternal
        ? <div className="w-10 h-10 shrink-0 rounded-lg bg-primary-50 flex items-center justify-center"><Icon className="w-5 h-5 text-primary-600" /></div>
        : <Icon className="w-8 h-8 shrink-0 text-gold-500" strokeWidth={1.5} />}
      <div className="min-w-0">
        <p className={cn(style.isInternal ? 'text-xs font-medium' : 'text-sm font-semibold', style.isInternal ? style.mutedCls : style.titleCls)}>{label}</p>
        <p className={cn('leading-tight truncate', style.isInternal ? 'text-2xl font-semibold' : 'text-3xl font-bold font-display', style.titleCls)}>{value}</p>
        {hint && <p className={cn('text-xs', style.mutedCls)}>{hint}</p>}
      </div>
    </div>
  )
}

function Title({ children, sub, style }: { children: React.ReactNode; sub?: string; style: ChartStyle }) {
  return (
    <div className="mb-4">
      <h3 className={cn(style.isInternal ? 'text-sm font-semibold' : 'text-xl font-bold font-display', style.titleCls)}>{children}</h3>
      {sub && <p className={cn('text-xs mt-0.5', style.mutedCls)}>{sub}</p>}
    </div>
  )
}

/** Pestaña «Gestión de Personal» del dashboard del cliente (módulo hr). */
export function GestionPersonalTab() {
  const style = useChartStyle()
  const { colors, isDark, isInternal, cardCls, mutedCls, titleCls } = style
  const { data, isLoading, error } = useHrDashboard()

  if (isLoading) return <PageLoader />
  if (error || !data) return <div className={cardCls}><p className={mutedCls}>No se pudo cargar el dashboard de personal.</p></div>

  const { totals } = data
  if (totals.active === 0 && totals.inactive === 0) {
    return (
      <div className={cardCls}>
        <EmptyState icon={Users} title="Aún no hay colaboradores registrados"
          text="Crea las fichas de tu equipo para ver aquí indicadores de personal, contratos por vencer y cumpleaños."
          action={<Link to="/app/hr/employees"><PButton>Registrar colaboradores</PButton></Link>} />
      </div>
    )
  }

  const areaHeight = Math.max(160, data.by_area.length * 38)
  const movement = data.movement.map(m => ({ ...m, label: fmtMonth(m.month) }))
  const contracts = data.by_contract.map(c => ({ ...c, label: CONTRACT_LABELS[c.label] ?? c.label }))

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Kpi style={style} icon={Users} label="Colaboradores activos" value={int(totals.active)} hint={totals.inactive ? `${totals.inactive} retirados` : undefined} />
        {totals.avg_salary !== null
          ? <Kpi style={style} icon={Coins} label="Salario promedio" value={`$${compact.format(totals.avg_salary)}`} hint={totals.monthly_payroll ? `Nómina base: $${compact.format(totals.monthly_payroll)}/mes` : undefined} />
          : <Kpi style={style} icon={Coins} label="Salario promedio" value="—" hint="Sin permiso para ver salarios" />}
        <Kpi style={style} icon={CalendarClock} label="Antigüedad promedio" value={`${totals.avg_tenure_years.toLocaleString('es-CO')} años`} />
        <Kpi style={style} icon={TrendingUp} label="Ingresos (12 meses)" value={int(totals.hires_last_12m)} hint={`${totals.exits_last_12m} retiros en el mismo periodo`} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className={cardCls}>
          <Title style={style} sub="Colaboradores activos por área">Colaboradores por área</Title>
          <ChartContainer width="100%" height={areaHeight}>
            <BarChart data={data.by_area} layout="vertical" margin={{ left: 8, right: 24 }}>
              <CartesianGrid horizontal={false} stroke={colors.grid} />
              <XAxis type="number" allowDecimals={false} tick={{ fill: colors.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="label" width={150} tick={{ fill: colors.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: colors.grid }} content={<ChartTooltip isDark={isDark} isInternal={isInternal} labelKey="label"
                rows={[{ key: 'value', label: 'Colaboradores', color: colors.facturado, fmt: int }]} />} />
              <Bar dataKey="value" fill={colors.facturado} radius={[0, 6, 6, 0]} barSize={20} label={{ position: 'right', fill: colors.axis, fontSize: 12 }} />
            </BarChart>
          </ChartContainer>
        </div>

        <div className={cardCls}>
          <Title style={style} sub="Ingresos y retiros por mes, últimos 12 meses">Movimiento de personal</Title>
          <ChartContainer width="100%" height={Math.max(areaHeight, 240)}>
            <BarChart data={movement} margin={{ left: -16, right: 8 }}>
              <CartesianGrid vertical={false} stroke={colors.grid} />
              <XAxis dataKey="label" tick={{ fill: colors.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: colors.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: colors.grid }} content={<ChartTooltip isDark={isDark} isInternal={isInternal} labelKey="label" rows={[
                { key: 'ingresos', label: 'Ingresos', color: colors.facturado, fmt: int },
                { key: 'retiros', label: 'Retiros', color: colors.recaudo, fmt: int },
              ]} />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="ingresos" name="Ingresos" fill={colors.facturado} radius={[4, 4, 0, 0]} />
              <Bar dataKey="retiros" name="Retiros" fill={colors.recaudo} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className={cardCls}>
          <Title style={style} sub="Colaboradores activos">Tipos de contrato</Title>
          <ChartContainer width="100%" height={Math.max(140, contracts.length * 38)}>
            <BarChart data={contracts} layout="vertical" margin={{ left: 8, right: 24 }}>
              <XAxis type="number" hide allowDecimals={false} />
              <YAxis type="category" dataKey="label" width={150} tick={{ fill: colors.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: colors.grid }} content={<ChartTooltip isDark={isDark} isInternal={isInternal} labelKey="label"
                rows={[{ key: 'value', label: 'Colaboradores', color: colors.recaudo, fmt: int }]} />} />
              <Bar dataKey="value" fill={colors.recaudo} radius={[0, 6, 6, 0]} barSize={18} label={{ position: 'right', fill: colors.axis, fontSize: 12 }} />
            </BarChart>
          </ChartContainer>
        </div>

        <div className={cardCls}>
          <Title style={style} sub="Próximos 60 días · preaviso legal de 30 días">Contratos por vencer</Title>
          {data.expiring_contracts.length === 0 ? <p className={cn('text-sm', mutedCls)}>Ningún contrato vence en los próximos 60 días.</p> : (
            <ul className="space-y-3">
              {data.expiring_contracts.map(c => {
                const overdueNotice = c.notice_due < new Date().toISOString().slice(0, 10)
                return (
                  <li key={c.id} className="flex items-start gap-3">
                    <AlertTriangle className={cn('w-5 h-5 shrink-0 mt-0.5', overdueNotice ? 'text-red-500' : isInternal ? 'text-amber-500' : 'text-gold-500')} />
                    <div className="min-w-0">
                      <Link to={`/app/hr/employees/${c.id}`} className={cn('text-sm font-semibold hover:underline', titleCls)}>{c.name}</Link>
                      <p className={cn('text-xs', mutedCls)}>
                        {c.position ? `${c.position} · ` : ''}vence {fmtDate(c.contract_end_date)}
                      </p>
                      <p className={cn('text-xs', overdueNotice ? 'text-red-500 font-semibold' : mutedCls)}>
                        {overdueNotice ? 'Ya pasó la fecha de preaviso' : `Preaviso hasta ${fmtDate(c.notice_due)}`}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className={cardCls}>
          <Title style={style} sub="Colaboradores activos">Cumpleaños del mes</Title>
          {data.birthdays.length === 0 ? <p className={cn('text-sm', mutedCls)}>Nadie cumple años este mes (o falta la fecha de nacimiento).</p> : (
            <ul className="space-y-2.5">
              {data.birthdays.map(b => (
                <li key={b.id} className="flex items-center gap-3">
                  <Cake className={cn('w-5 h-5', isInternal ? 'text-primary-500' : 'text-gold-500')} strokeWidth={1.5} />
                  <Link to={`/app/hr/employees/${b.id}`} className={cn('flex-1 text-sm hover:underline', titleCls)}>{b.name}</Link>
                  <span className={cn('text-sm font-semibold', mutedCls)}>{b.day} {MONTHS[new Date().getMonth()]}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {!!data.onboarding?.length && (
        <div className={cardCls}>
          <Title style={style} sub="Checklist de ingreso · alerta si falta poco para la fecha límite">Vinculaciones en curso</Title>
          <ul className="grid md:grid-cols-2 gap-x-8 gap-y-4">
            {data.onboarding.map(o => (
              <li key={o.id} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <Link to={`/app/hr/employees/${o.id}`} className={cn('text-sm font-semibold hover:underline', titleCls)}>{o.name}</Link>
                  <span className={cn('text-xs', o.alert ? 'text-red-500 font-semibold' : mutedCls)}>
                    {o.percent}% · límite {fmtDate(o.due_date)}
                  </span>
                </div>
                <ProgressBar percent={o.percent} alert={o.alert} />
                {o.pending_review > 0 && <p className={cn('text-xs', mutedCls)}>{o.pending_review} documento(s) por revisar</p>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <Absences data={data.absences} style={style} />
    </div>
  )
}

/** Ausentismo (sin vacaciones), ausentes hoy, próximas vacaciones y saldos acumulados. */
function Absences({ data, style }: { data: HrDashboard['absences'] | undefined; style: ChartStyle }) {
  if (!data) return null
  const { colors, isDark, isInternal, cardCls, mutedCls, titleCls } = style
  const byMonth = data.by_month.map(m => ({ ...m, label: fmtMonth(m.month) }))
  const byType = data.by_type.map(t => ({ ...t, label: TIME_OFF_LABELS[t.label as keyof typeof TIME_OFF_LABELS] ?? t.label }))
  const iconCls = cn('w-5 h-5 shrink-0', isInternal ? 'text-primary-500' : 'text-gold-500')
  const empty = (text: string) => <p className={cn('text-sm', mutedCls)}>{text}</p>
  const person = (id: string, name: string) => <Link to={`/app/hr/employees/${id}`} className={cn('text-sm font-semibold hover:underline', titleCls)}>{name}</Link>

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Kpi style={style} icon={Activity} label="Tasa de ausentismo" value={`${data.absenteeism_rate.toLocaleString('es-CO')} %`} hint="Últimos 12 meses, sin vacaciones" />
        <Kpi style={style} icon={CalendarX} label="Días perdidos (12 meses)" value={int(data.lost_days_12m)} hint="Incapacidades, licencias y permisos" />
        <Kpi style={style} icon={Users} label="Ausentes hoy" value={int(data.out_today.length)} />
        <Kpi style={style} icon={Palmtree} label="Vacaciones próximas" value={int(data.upcoming_vacations.length)} hint="Inician en los próximos 30 días" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className={cardCls}>
          <Title style={style} sub="Días calendario de ausencia por mes (sin vacaciones)">Ausentismo mensual</Title>
          <ChartContainer width="100%" height={240}>
            <BarChart data={byMonth} margin={{ left: -16, right: 8 }}>
              <CartesianGrid vertical={false} stroke={colors.grid} />
              <XAxis dataKey="label" tick={{ fill: colors.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: colors.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: colors.grid }} content={<ChartTooltip isDark={isDark} isInternal={isInternal} labelKey="label"
                rows={[{ key: 'days', label: 'Días', color: colors.recaudo, fmt: int }]} />} />
              <Bar dataKey="days" fill={colors.recaudo} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
        </div>
        <div className={cardCls}>
          <Title style={style} sub="Días calendario, últimos 12 meses">Ausencias por tipo</Title>
          {byType.length === 0 ? empty('Sin ausencias registradas en los últimos 12 meses.') : (
            <ChartContainer width="100%" height={Math.max(160, byType.length * 38)}>
              <BarChart data={byType} layout="vertical" margin={{ left: 8, right: 24 }}>
                <XAxis type="number" hide allowDecimals={false} />
                <YAxis type="category" dataKey="label" width={210} tick={{ fill: colors.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: colors.grid }} content={<ChartTooltip isDark={isDark} isInternal={isInternal} labelKey="label"
                  rows={[{ key: 'value', label: 'Días', color: colors.facturado, fmt: int }]} />} />
                <Bar dataKey="value" fill={colors.facturado} radius={[0, 6, 6, 0]} barSize={18} label={{ position: 'right', fill: colors.axis, fontSize: 12 }} />
              </BarChart>
            </ChartContainer>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className={cardCls}>
          <Title style={style} sub="Ausencias vigentes hoy">Ausentes hoy</Title>
          {data.out_today.length === 0 ? empty('Todo el equipo está disponible hoy.') : (
            <ul className="space-y-3">
              {data.out_today.map(o => (
                <li key={`${o.id}-${o.type}`} className="flex items-start gap-3">
                  <CalendarX className={cn(iconCls, 'mt-0.5')} strokeWidth={1.5} />
                  <div className="min-w-0">
                    {person(o.id, o.name)}
                    <p className={cn('text-xs', mutedCls)}>{TIME_OFF_LABELS[o.type]} · regresa después del {fmtDate(o.end_date)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className={cardCls}>
          <Title style={style} sub="Próximos 30 días">Vacaciones programadas</Title>
          {data.upcoming_vacations.length === 0 ? empty('No hay vacaciones programadas en los próximos 30 días.') : (
            <ul className="space-y-3">
              {data.upcoming_vacations.map(v => (
                <li key={`${v.id}-${v.start_date}`} className="flex items-start gap-3">
                  <Palmtree className={cn(iconCls, 'mt-0.5')} strokeWidth={1.5} />
                  <div className="min-w-0">
                    {person(v.id, v.name)}
                    <p className={cn('text-xs', mutedCls)}>{fmtDate(v.start_date)} – {fmtDate(v.end_date)} · {fmtDays(v.business_days)} hábiles</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className={cardCls}>
          <Title style={style} sub="Dos periodos o más sin disfrutar">Vacaciones acumuladas</Title>
          {data.high_vacation_balances.length === 0 ? empty('Nadie tiene más de dos periodos de vacaciones pendientes.') : (
            <ul className="space-y-3">
              {data.high_vacation_balances.map(h => (
                <li key={h.id} className="flex items-start gap-3">
                  <AlertTriangle className={cn('w-5 h-5 shrink-0 mt-0.5', isInternal ? 'text-amber-500' : 'text-gold-500')} />
                  <div className="min-w-0 flex-1">
                    {person(h.id, h.name)}
                    {h.position && <p className={cn('text-xs', mutedCls)}>{h.position}</p>}
                  </div>
                  <span className={cn('text-sm font-semibold whitespace-nowrap', titleCls)}>{fmtDays(h.balance)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <p className={cn('text-xs', mutedCls)}>
        <Link to="/app/hr/time-off" className="hover:underline">Ver el registro de ausencias y los saldos de vacaciones →</Link>
      </p>
    </>
  )
}
