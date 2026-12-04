import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarPlus, ClipboardList, Palmtree } from 'lucide-react'
import { PageLoader } from '@/components/ui/Spinner'
import {
  TIME_OFF_LABELS, fmtDate, fmtDays, useTimeOff, useVacationBalances,
} from '@/features/hr/api'
import { TimeOffEmpty, TimeOffModal, TimeOffTable } from '@/features/hr/TimeOff'
import { EmptyState, HrPage, HrTabs, PButton, PCard, SelectInput, TextInput } from '@/features/hr/ui'
import { useTone } from '@/features/hr/tone'
import { HrScope, QueryError } from '@/features/hr/HrScope'
import { cn } from '@/lib/utils'

const VIEWS = [
  { id: 'registro', label: 'Registro', icon: ClipboardList },
  { id: 'saldos', label: 'Saldos de vacaciones', icon: Palmtree },
] as const

const Loading = () => <div className="py-10 flex justify-center"><PageLoader /></div>

/** Primer y último día del mes YYYY-MM. */
function monthRange(month: string) {
  const [y, m] = month.split('-').map(Number) as [number, number]
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` }
}

export function TimeOffPage() {
  const [view, setView] = useState<'registro' | 'saldos'>('registro')
  const [adding, setAdding] = useState(false)
  return (
    <HrPage title="Ausencias y vacaciones" subtitle="Gestión humana">
      <HrScope>
        <div className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex-1 min-w-[280px]"><HrTabs tabs={VIEWS} value={view} onChange={setView} /></div>
            <PButton icon={CalendarPlus} onClick={() => setAdding(true)}>Registrar ausencia</PButton>
          </div>
          {view === 'registro' ? <Register onAdd={() => setAdding(true)} /> : <Balances />}
        </div>
      </HrScope>
      {adding && <TimeOffModal onClose={() => setAdding(false)} />}
    </HrPage>
  )
}

function Register({ onAdd }: { onAdd: () => void }) {
  const t = useTone()
  const [type, setType] = useState('')
  const [month, setMonth] = useState('')
  const [status, setStatus] = useState('active')

  const params: Record<string, string> = { status }
  if (type) params.type = type
  if (month) Object.assign(params, monthRange(month))
  const { data: rows = [], isLoading, error } = useTimeOff(params)
  const filtered = !!type || !!month || status !== 'active'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <SelectInput value={type} onChange={e => setType(e.target.value)} className="w-auto min-w-[220px]" aria-label="Filtrar por tipo">
          <option value="">Todos los tipos</option>
          {Object.entries(TIME_OFF_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </SelectInput>
        <TextInput type="month" value={month} onChange={e => setMonth(e.target.value)} className="w-auto" aria-label="Filtrar por mes" />
        <SelectInput value={status} onChange={e => setStatus(e.target.value)} className="w-auto" aria-label="Filtrar por estado">
          <option value="active">Vigentes y pendientes</option>
          <option value="pending">Pendientes de aprobación</option>
          <option value="approved">Aprobadas</option>
          <option value="rejected">Rechazadas</option>
          <option value="cancelled">Anuladas</option>
          <option value="all">Todas</option>
        </SelectInput>
        {filtered && (
          <button onClick={() => { setType(''); setMonth(''); setStatus('active') }} className={cn('text-sm', t.link)}>Limpiar filtros</button>
        )}
      </div>
      {error ? <QueryError error={error} /> : (
        <PCard className="overflow-hidden">
          {isLoading ? <Loading /> : rows.length === 0
            ? (filtered
              ? <EmptyState icon={ClipboardList} title="Sin resultados" text="No hay ausencias con esos filtros." />
              : <TimeOffEmpty action={<PButton icon={CalendarPlus} onClick={onAdd}>Registrar ausencia</PButton>} />)
            : <>
              <TimeOffTable rows={rows} showEmployee />
              <p className={cn('px-4 py-3 text-xs border-t', t.faint, t.divider)}>{rows.length} registros</p>
            </>}
        </PCard>
      )}
    </div>
  )
}

function Balances() {
  const t = useTone()
  const { data: rows = [], isLoading, error } = useVacationBalances()
  if (error) return <QueryError error={error} />
  return (
    <PCard className="overflow-hidden">
      {isLoading ? <Loading /> : rows.length === 0 ? (
        <EmptyState icon={Palmtree} title="Sin colaboradores activos" text="Los saldos se calculan desde la fecha de ingreso de cada colaborador." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className={t.thead}>
                {['Colaborador', 'Ingreso', 'Causados', 'Disfrutados', 'Programados', 'Saldo'].map(h => <th key={h} className={t.th}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {[...rows].sort((a, b) => b.balance - a.balance).map(r => (
                <tr key={r.id} className={cn('border-b last:border-0', t.divider)}>
                  <td className="px-4 py-3">
                    <Link to={`/app/hr/employees/${r.id}`} className={cn('font-medium hover:underline', t.strong)}>{r.first_name} {r.last_name}</Link>
                    {r.position && <p className={cn('text-xs', t.faint)}>{r.position}</p>}
                  </td>
                  <td className={cn('px-4 py-3 whitespace-nowrap', t.muted)}>{fmtDate(r.hire_date)}</td>
                  <td className={cn('px-4 py-3 whitespace-nowrap', t.muted)}>{fmtDays(r.accrued)}</td>
                  <td className={cn('px-4 py-3 whitespace-nowrap', t.muted)}>{fmtDays(r.taken)}</td>
                  <td className={cn('px-4 py-3 whitespace-nowrap', t.muted)}>{fmtDays(r.scheduled)}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={cn('font-semibold', r.balance < 0 ? 'text-red-600' : t.strong)}>{fmtDays(r.balance)}</span>
                    {!!r.requested && <span className={cn('block text-xs', t.faint)}>{fmtDays(r.requested)} solicitadas</span>}
                    {r.pending_periods >= 2 && (
                      <span className={cn('ml-2 inline-flex px-2 py-0.5 text-xs font-medium rounded-full',
                        t.bo ? 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20' : 'bg-gold-500/15 text-navy-900 dark:text-cream-100')}>
                        {r.pending_periods} periodos
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={cn('px-4 py-3 text-xs border-t', t.faint, t.divider)}>
            15 días hábiles por año de servicio. Las licencias no remuneradas y ausencias injustificadas no causan vacaciones.
          </p>
        </div>
      )}
    </PCard>
  )
}
