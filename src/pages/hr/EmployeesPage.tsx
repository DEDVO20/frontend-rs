import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BarChart3, List, Plus, Search, Users } from 'lucide-react'
import { PageLoader } from '@/components/ui/Spinner'
import { CONTRACT_LABELS, fmtDate, fullName, initials, useAreas, useEmployees } from '@/features/hr/api'
import { GestionPersonalTab } from '@/pages/client/PeopleDashboard'
import { EmployeeFormModal } from '@/features/hr/EmployeeFormModal'
import { Avatar, EmptyState, HrPage, HrTabs, PButton, PCard, SelectInput, StatusBadge, TextInput
} from '@/features/hr/ui'
import { cn } from '@/lib/utils'
import { useTone } from '@/features/hr/tone'
import { HrScope, QueryError } from '@/features/hr/HrScope'

const VIEWS = [
  { id: 'list', label: 'Listado', icon: List },
  { id: 'stats', label: 'Indicadores', icon: BarChart3 },
] as const

export function EmployeesPage() {
  const navigate = useNavigate()
  const t = useTone()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('active')
  const [areaId, setAreaId] = useState('')
  const [showForm, setShowForm] = useState(false)
  // El cliente ve los indicadores en su Dashboard; el equipo Finto, aquí
  const [view, setView] = useState<'list' | 'stats'>('list')
  const { data: areas = [] } = useAreas()

  const params: Record<string, string> = { status, limit: '200' }
  if (search.trim()) params.search = search.trim()
  if (areaId) params.area_id = areaId
  const { data, isLoading, error } = useEmployees(params)
  const rows = data?.data ?? []
  const filtered = !!search || !!areaId || status !== 'active'

  return (
    <HrPage title="Colaboradores" subtitle="Gestión humana">
      <HrScope>
        <div className="space-y-5">
          {t.bo && <HrTabs tabs={VIEWS} value={view} onChange={setView} />}

          {view === 'stats' ? <GestionPersonalTab /> : <>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className={cn('absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4', t.faint)} />
                <TextInput value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por nombre, documento o correo..." className={t.bo ? 'pl-9' : 'pl-10'} />
              </div>
              <SelectInput value={areaId} onChange={e => setAreaId(e.target.value)} className="w-auto min-w-[180px]" aria-label="Filtrar por área">
                <option value="">Todas las áreas</option>
                {areas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </SelectInput>
              <SelectInput value={status} onChange={e => setStatus(e.target.value)} className="w-auto" aria-label="Filtrar por estado">
                <option value="active">Activos</option>
                <option value="inactive">Retirados</option>
                <option value="all">Todos</option>
              </SelectInput>
              <PButton icon={Plus} onClick={() => setShowForm(true)}>Nuevo colaborador</PButton>
            </div>

            {error ? <QueryError error={error} /> : (
              <PCard className="overflow-hidden">
                {isLoading ? <div className="py-10 flex justify-center"><PageLoader /></div> : rows.length === 0 ? (
                  <EmptyState
                    icon={Users}
                    title={filtered ? 'Sin resultados' : 'Aún no hay colaboradores'}
                    text={filtered
                      ? 'Prueba con otros filtros.'
                      : 'Crea la ficha del primer colaborador. Si quieres, primero define áreas y cargos en el organigrama.'}
                    action={!filtered && (
                      <div className="flex justify-center gap-3">
                        <PButton icon={Plus} onClick={() => setShowForm(true)}>Nuevo colaborador</PButton>
                        <Link to="/app/hr/org-chart"><PButton variant="secondary">Definir áreas y cargos</PButton></Link>
                      </div>
                    )}
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className={t.thead}>
                          {['Colaborador', 'Cargo', 'Área', 'Jefe directo', 'Contrato', 'Ingreso', 'Estado'].map(h => (
                            <th key={h} className={t.th}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map(e => (
                          <tr key={e.id}
                            onClick={() => navigate(`/app/hr/employees/${e.id}`)}
                            className={cn('border-b last:border-0 cursor-pointer transition-colors', t.divider, t.rowHover)}>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <Avatar text={initials(e)} size="sm" />
                                <div className="min-w-0">
                                  <Link to={`/app/hr/employees/${e.id}`} onClick={ev => ev.stopPropagation()}
                                    className={cn('font-medium hover:underline', t.strong)}>{fullName(e)}</Link>
                                  <p className={cn('text-xs', t.faint)}>{e.document_type} {e.document_number}</p>
                                </div>
                              </div>
                            </td>
                            <td className={cn('px-4 py-3', t.body)}>{e.position?.name ?? '—'}</td>
                            <td className={cn('px-4 py-3', t.muted)}>{e.area?.name ?? '—'}</td>
                            <td className={cn('px-4 py-3', t.muted)}>{e.manager ? fullName(e.manager) : '—'}</td>
                            <td className={cn('px-4 py-3', t.muted)}>
                              {CONTRACT_LABELS[e.contract_type]}
                              {e.contract_end_date && <span className="block text-xs">hasta {fmtDate(e.contract_end_date)}</span>}
                            </td>
                            <td className={cn('px-4 py-3 whitespace-nowrap', t.muted)}>{fmtDate(e.hire_date)}</td>
                            <td className="px-4 py-3"><StatusBadge status={e.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className={cn('px-4 py-3 text-xs border-t', t.faint, t.divider)}>{data?.meta.total ?? rows.length} colaboradores</p>
                  </div>
                )}
              </PCard>
            )}
          </>}
        </div>
      </HrScope>

      {showForm && <EmployeeFormModal onClose={() => setShowForm(false)} onSaved={e => navigate(`/app/hr/employees/${e.id}`)} />}
    </HrPage>
  )
}
