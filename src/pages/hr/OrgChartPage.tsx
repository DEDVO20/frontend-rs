import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Briefcase, Building2, ChevronDown, ChevronRight, Network, Pencil, Plus, Trash2 } from 'lucide-react'
import { PageLoader } from '@/components/ui/Spinner'
import {
  fullName, initials, useAreas, useHrMutation, useOrgChart, usePositions,
  type Area, type OrgNode, type Position, hrApi,
} from '@/features/hr/api'
import {
  Avatar, EmptyState, Field, HrPage, HrTabs, Modal, PButton, PCard, SelectInput, TextArea, TextInput
} from '@/features/hr/ui'
import { cn } from '@/lib/utils'
import { useTone } from '@/features/hr/tone'
import { HrScope, QueryError } from '@/features/hr/HrScope'
import { useConfirm } from '@/components/ui/ConfirmDialog'

type Tab = 'org' | 'areas' | 'positions'
const TABS = [
  { id: 'org', label: 'Organigrama', icon: Network },
  { id: 'areas', label: 'Áreas', icon: Building2 },
  { id: 'positions', label: 'Cargos', icon: Briefcase },
] as const

const Loading = () => <div className="py-10 flex justify-center"><PageLoader /></div>

export function OrgChartPage() {
  const [tab, setTab] = useState<Tab>('org')
  return (
    <HrPage title="Organigrama" subtitle="Áreas, cargos y jefes directos">
      <HrScope>
        <div className="space-y-5">
          <HrTabs tabs={TABS} value={tab} onChange={setTab} />
          {tab === 'org' && <OrgTree />}
          {tab === 'areas' && <AreasTab />}
          {tab === 'positions' && <PositionsTab />}
        </div>
      </HrScope>
    </HrPage>
  )
}

// ── Organigrama ──────────────────────────────────────────────────────────────

type TreeNode = OrgNode & { children: TreeNode[] }

function buildTree(nodes: OrgNode[]): TreeNode[] {
  const byId = new Map<string, TreeNode>(nodes.map(n => [n.id, { ...n, children: [] }]))
  const roots: TreeNode[] = []
  for (const n of byId.values()) {
    const parent = n.manager_id ? byId.get(n.manager_id) : undefined
    if (parent) parent.children.push(n)
    else roots.push(n)
  }
  return roots
}

function OrgTree() {
  const t = useTone()
  const { data = [], isLoading, error } = useOrgChart()
  const [areaFilter, setAreaFilter] = useState('')
  const areas = useMemo(() => [...new Map(data.filter(n => n.area).map(n => [n.area!.id, n.area!])).values()], [data])
  const tree = useMemo(() => buildTree(areaFilter ? data.filter(n => n.area?.id === areaFilter) : data), [data, areaFilter])

  if (isLoading) return <Loading />
  if (error) return <QueryError error={error} />
  if (!data.length) {
    return <PCard><EmptyState icon={Network} title="El organigrama está vacío"
      text="Se arma solo a partir del jefe directo de cada colaborador activo."
      action={<Link to="/app/hr/employees"><PButton>Ir a colaboradores</PButton></Link>} /></PCard>
  }

  return (
    <PCard className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <p className={cn('text-sm', t.muted)}>{data.length} colaboradores activos · {tree.length} sin jefe directo asignado (raíz)</p>
        <SelectInput value={areaFilter} onChange={e => setAreaFilter(e.target.value)} className="w-auto min-w-[200px]" aria-label="Filtrar por área">
          <option value="">Toda la empresa</option>
          {areas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </SelectInput>
      </div>
      <div className="overflow-x-auto pb-4">
        <div className="flex gap-8 justify-center min-w-max px-4">
          {tree.map(n => <OrgBranch key={n.id} node={n} />)}
        </div>
      </div>
    </PCard>
  )
}

function OrgBranch({ node }: { node: TreeNode }) {
  const t = useTone()
  const [open, setOpen] = useState(true)
  const hasChildren = node.children.length > 0
  const line = t.bo ? 'bg-slate-300' : 'bg-navy-900/20 dark:bg-white/20'
  return (
    <div className="flex flex-col items-center">
      <div className={cn('relative w-44 px-3 py-4 text-center',
        t.bo ? 'bg-white border border-slate-200 rounded-xl shadow-sm' : 'rounded-2xl bg-white dark:bg-navy-800 ring-1 ring-navy-900/10 dark:ring-white/10 shadow-sm')}>
        <div className="flex justify-center mb-2"><Avatar text={initials(node)} /></div>
        <Link to={`/app/hr/employees/${node.id}`} className={cn('block text-sm font-semibold leading-tight hover:underline', t.strong)}>{fullName(node)}</Link>
        <p className={cn('text-xs font-medium mt-1 leading-tight', t.bo ? 'text-primary-600' : 'text-brand-600 dark:text-brand-300')}>{node.position?.name ?? 'Sin cargo'}</p>
        <p className={cn('text-[11px] mt-0.5', t.faint)}>{node.area?.name ?? ''}</p>
        {hasChildren && (
          <button onClick={() => setOpen(o => !o)} aria-label={open ? 'Contraer' : 'Expandir'}
            className={cn('absolute -bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-0.5 rounded-full text-[10px] font-bold px-2 py-0.5',
              t.bo ? 'bg-primary-600 text-white' : 'bg-navy-900 text-cream-100 dark:bg-brand-600')}>
            {open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}{node.children.length}
          </button>
        )}
      </div>
      {hasChildren && open && (
        <>
          <div className={cn('w-px h-6', line)} />
          <div className="flex gap-6">
            {node.children.map((c, i) => (
              <div key={c.id} className="relative flex flex-col items-center pt-6">
                {/* Línea horizontal entre hermanos + conector vertical */}
                {node.children.length > 1 && (
                  <div className={cn('absolute top-0 h-px', line,
                    i === 0 ? 'left-1/2 right-[-12px]' : i === node.children.length - 1 ? 'left-[-12px] right-1/2' : 'left-[-12px] right-[-12px]')} />
                )}
                <div className={cn('absolute top-0 left-1/2 w-px h-6', line)} />
                <OrgBranch node={c} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// ── Áreas ────────────────────────────────────────────────────────────────────

function AreasTab() {
  const confirm = useConfirm()
  const t = useTone()
  const { data: areas = [], isLoading, error } = useAreas()
  const { data: people = [] } = useOrgChart()
  const [name, setName] = useState('')
  const [editing, setEditing] = useState<Area | null>(null)

  const count = (id: string) => people.filter(p => p.area?.id === id).length
  const create = useHrMutation(async () => hrApi.post('/api/hr/areas', { name }), 'Área creada')
  const toggle = useHrMutation(async (a: Area) => hrApi.patch(`/api/hr/areas/${a.id}`, { active: !a.active }))
  const remove = useHrMutation(async (id: string) => hrApi.delete(`/api/hr/areas/${id}`), 'Área eliminada')

  if (isLoading) return <Loading />
  if (error) return <QueryError error={error} />
  return (
    <PCard className="p-5 space-y-4">
      <form className="flex gap-3" onSubmit={e => { e.preventDefault(); if (name.trim()) create.mutate(undefined, { onSuccess: () => setName('') }) }}>
        <TextInput value={name} onChange={e => setName(e.target.value)} placeholder="Nueva área (ej. Comercial, Operaciones)" />
        <PButton type="submit" icon={Plus} loading={create.isPending} disabled={!name.trim()}>Agregar</PButton>
      </form>
      {!areas.length ? <EmptyState icon={Building2} title="Sin áreas" text="Las áreas agrupan cargos y colaboradores, y alimentan los indicadores." /> : (
        <ul className={cn('divide-y', t.divideY)}>
          {areas.map(a => (
            <li key={a.id} className="flex items-center gap-3 py-3">
              <Building2 className={cn('w-5 h-5', t.icon)} strokeWidth={1.5} />
              <div className="flex-1 min-w-0">
                <p className={cn('text-sm font-medium', t.strong, !a.active && 'line-through opacity-60')}>{a.name}</p>
                <p className={cn('text-xs', t.faint)}>
                  {count(a.id)} colaboradores{a.parent_id ? ` · depende de ${areas.find(x => x.id === a.parent_id)?.name ?? '—'}` : ''}
                </p>
              </div>
              <PButton variant="ghost" onClick={() => toggle.mutate(a)}>{a.active ? 'Desactivar' : 'Activar'}</PButton>
              <button onClick={() => setEditing(a)} className={t.iconBtn} aria-label={`Editar ${a.name}`} title="Editar"><Pencil className="w-4 h-4" /></button>
              <button onClick={() => confirm({ title: `¿Eliminar el área "${a.name}"?`, confirmLabel: 'Eliminar', onConfirm: () => remove.mutate(a.id) })}
                className={t.dangerBtn} aria-label={`Eliminar ${a.name}`} title="Eliminar"><Trash2 className="w-4 h-4" /></button>
            </li>
          ))}
        </ul>
      )}
      {editing && <AreaModal area={editing} areas={areas} onClose={() => setEditing(null)} />}
    </PCard>
  )
}

function AreaModal({ area, areas, onClose }: { area: Area; areas: Area[]; onClose: () => void }) {
  const [name, setName] = useState(area.name)
  const [parent, setParent] = useState(area.parent_id ?? '')
  const save = useHrMutation(async () => hrApi.patch(`/api/hr/areas/${area.id}`, { name, parent_id: parent || null }), 'Área actualizada')
  return (
    <Modal title="Editar área" onClose={onClose} footer={<>
      <PButton variant="secondary" onClick={onClose}>Cancelar</PButton>
      <PButton loading={save.isPending} disabled={!name.trim()} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Guardar</PButton>
    </>}>
      <div className="space-y-4">
        <Field label="Nombre"><TextInput value={name} onChange={e => setName(e.target.value)} /></Field>
        <Field label="Depende de (opcional)">
          <SelectInput value={parent} onChange={e => setParent(e.target.value)}>
            <option value="">Ninguna</option>
            {areas.filter(a => a.id !== area.id).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </SelectInput>
        </Field>
      </div>
    </Modal>
  )
}

// ── Cargos ───────────────────────────────────────────────────────────────────

function PositionsTab() {
  const confirm = useConfirm()
  const t = useTone()
  const { data: positions = [], isLoading, error } = usePositions()
  const { data: people = [] } = useOrgChart()
  const [editing, setEditing] = useState<Position | 'new' | null>(null)
  const remove = useHrMutation(async (id: string) => hrApi.delete(`/api/hr/positions/${id}`), 'Cargo eliminado')
  const count = (id: string) => people.filter(p => p.position?.id === id).length

  if (isLoading) return <Loading />
  if (error) return <QueryError error={error} />
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><PButton icon={Plus} onClick={() => setEditing('new')}>Nuevo cargo</PButton></div>
      <PCard className="overflow-hidden">
        {!positions.length ? <EmptyState icon={Briefcase} title="Sin cargos" text="Define los cargos de la empresa y a qué área pertenecen." /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className={t.thead}>
                  {['Cargo', 'Área', 'Reporta a', 'Ocupantes'].map(h => <th key={h} className={t.th}>{h}</th>)}
                  <th className={cn(t.th, 'text-right')}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {positions.map(p => (
                  <tr key={p.id} className={cn('border-b last:border-0', t.divider, t.rowHover)}>
                    <td className={cn('px-4 py-3 font-medium', t.strong, !p.active && 'line-through opacity-60')}>{p.name}</td>
                    <td className={cn('px-4 py-3', t.muted)}>{p.area?.name ?? '—'}</td>
                    <td className={cn('px-4 py-3', t.muted)}>{positions.find(x => x.id === p.reports_to_position_id)?.name ?? '—'}</td>
                    <td className={cn('px-4 py-3', t.muted)}>{count(p.id)}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button onClick={() => setEditing(p)} className={t.iconBtn} aria-label={`Editar ${p.name}`} title="Editar"><Pencil className="w-4 h-4" /></button>
                      <button onClick={() => confirm({ title: `¿Eliminar el cargo "${p.name}"?`, confirmLabel: 'Eliminar', onConfirm: () => remove.mutate(p.id) })}
                        className={t.dangerBtn} aria-label={`Eliminar ${p.name}`} title="Eliminar"><Trash2 className="w-4 h-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PCard>
      {editing && <PositionModal position={editing === 'new' ? null : editing} positions={positions} onClose={() => setEditing(null)} />}
    </div>
  )
}

function PositionModal({ position, positions, onClose }: { position: Position | null; positions: Position[]; onClose: () => void }) {
  const t = useTone()
  const { data: areas = [] } = useAreas()
  const [name, setName] = useState(position?.name ?? '')
  const [areaId, setAreaId] = useState(position?.area_id ?? '')
  const [reportsTo, setReportsTo] = useState(position?.reports_to_position_id ?? '')
  const [description, setDescription] = useState(position?.description ?? '')
  const [active, setActive] = useState(position?.active ?? true)

  const save = useHrMutation(async () => {
    const body = { name, area_id: areaId || null, reports_to_position_id: reportsTo || null, description }
    return position
      ? hrApi.patch(`/api/hr/positions/${position.id}`, { ...body, active })
      : hrApi.post('/api/hr/positions', body)
  }, position ? 'Cargo actualizado' : 'Cargo creado')

  return (
    <Modal title={position ? 'Editar cargo' : 'Nuevo cargo'} onClose={onClose} footer={<>
      <PButton variant="secondary" onClick={onClose}>Cancelar</PButton>
      <PButton loading={save.isPending} disabled={!name.trim()} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Guardar</PButton>
    </>}>
      <div className="space-y-4">
        <Field label="Nombre del cargo"><TextInput value={name} onChange={e => setName(e.target.value)} placeholder="Ej. Auxiliar administrativo" /></Field>
        <Field label="Área">
          <SelectInput value={areaId} onChange={e => setAreaId(e.target.value)}>
            <option value="">Sin área</option>
            {areas.filter(a => a.active || a.id === areaId).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </SelectInput>
        </Field>
        <Field label="Reporta al cargo">
          <SelectInput value={reportsTo} onChange={e => setReportsTo(e.target.value)}>
            <option value="">Ninguno</option>
            {positions.filter(p => p.id !== position?.id).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </SelectInput>
        </Field>
        <Field label="Descripción / funciones">
          <TextArea value={description} onChange={e => setDescription(e.target.value)} rows={3} />
        </Field>
        {position && (
          <label className={cn('flex items-center gap-2 text-sm', t.body)}>
            <input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} /> Cargo activo
          </label>
        )}
      </div>
    </Modal>
  )
}
