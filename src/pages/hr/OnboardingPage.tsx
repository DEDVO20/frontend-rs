import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardCheck, ListChecks, Pencil, Plus, Trash2 } from 'lucide-react'
import { PageLoader } from '@/components/ui/Spinner'
import {
  DOC_CATEGORY_LABELS, fmtDate, fullName, hrApi, onboardingAlert, useHrMutation, useOnboardingTemplate, useOnboardings,
  type TemplateItem,
} from '@/features/hr/api'
import { ProgressBar } from '@/features/hr/Onboarding'
import { EmptyState, Field, HrPage, HrTabs, Modal, PButton, PCard, SelectInput, TextArea, TextInput } from '@/features/hr/ui'
import { useTone } from '@/features/hr/tone'
import { HrScope, QueryError } from '@/features/hr/HrScope'
import { cn } from '@/lib/utils'
import { useConfirm } from '@/components/ui/ConfirmDialog'

const VIEWS = [
  { id: 'procesos', label: 'Procesos', icon: ClipboardCheck },
  { id: 'plantilla', label: 'Plantilla', icon: ListChecks },
] as const

const Loading = () => <div className="py-10 flex justify-center"><PageLoader /></div>

export function OnboardingPage() {
  const [view, setView] = useState<'procesos' | 'plantilla'>('procesos')
  return (
    <HrPage title="Vinculación" subtitle="Gestión humana">
      <HrScope>
        <div className="space-y-5">
          <HrTabs tabs={VIEWS} value={view} onChange={setView} />
          {view === 'procesos' ? <Processes /> : <Template />}
        </div>
      </HrScope>
    </HrPage>
  )
}

function Processes() {
  const t = useTone()
  const [status, setStatus] = useState<'in_progress' | 'all'>('in_progress')
  const { data: rows = [], isLoading, error } = useOnboardings(status)
  if (error) return <QueryError error={error} />
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SelectInput value={status} onChange={e => setStatus(e.target.value as 'in_progress' | 'all')} className="w-auto" aria-label="Filtrar procesos">
          <option value="in_progress">En curso</option>
          <option value="all">Todos</option>
        </SelectInput>
        <p className={cn('text-sm', t.muted)}>Para iniciar una, abre la ficha del colaborador → pestaña Vinculación.</p>
      </div>
      <PCard className="overflow-hidden">
        {isLoading ? <Loading /> : rows.length === 0 ? (
          <EmptyState icon={ClipboardCheck} title={status === 'in_progress' ? 'Sin vinculaciones en curso' : 'Sin vinculaciones'}
            text="Desde la ficha de cada nuevo colaborador puedes iniciar su checklist de ingreso y enviarle el link para que suba sus documentos."
            action={<Link to="/app/hr/employees"><PButton variant="secondary">Ir a colaboradores</PButton></Link>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className={t.thead}>{['Colaborador', 'Fecha límite', 'Avance', 'Por revisar', 'Estado'].map(h => <th key={h} className={t.th}>{h}</th>)}</tr></thead>
              <tbody>
                {rows.map(r => {
                  const open = r.status === 'in_progress'
                  const alert = open && onboardingAlert(r.progress.percent, r.due_date)
                  return (
                    <tr key={r.id} className={cn('border-b last:border-0', t.divider)}>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {r.employee ? <Link to={`/app/hr/employees/${r.employee.id}`} className={cn('font-medium hover:underline', t.strong)}>{fullName(r.employee)}</Link> : '—'}
                        <p className={cn('text-xs', t.faint)}>{r.employee?.position?.name ?? 'Sin cargo'}</p>
                      </td>
                      <td className={cn('px-4 py-3 whitespace-nowrap', alert ? 'text-red-600 font-semibold' : t.muted)}>{fmtDate(r.due_date)}</td>
                      <td className="px-4 py-3 min-w-[180px]">
                        <div className="flex items-center gap-3">
                          <ProgressBar percent={r.progress.percent} alert={alert} className="flex-1" />
                          <span className={cn('text-xs font-semibold w-9 text-right', t.strong)}>{r.progress.percent}%</span>
                        </div>
                      </td>
                      <td className={cn('px-4 py-3', r.progress.pending_review ? t.accent : t.faint)}>{r.progress.pending_review || '—'}</td>
                      <td className={cn('px-4 py-3 whitespace-nowrap', t.muted)}>
                        {open ? (alert ? <span className="text-red-600 font-medium">En riesgo</span> : 'En curso') : r.status === 'completed' ? 'Completada' : 'Cancelada'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </PCard>
    </div>
  )
}

function Template() {
  const confirm = useConfirm()
  const t = useTone()
  const { data: items = [], isLoading, error } = useOnboardingTemplate()
  const [editing, setEditing] = useState<TemplateItem | 'new' | null>(null)
  const toggle = useHrMutation(async (i: TemplateItem) => hrApi.patch(`/api/hr/onboarding-template/${i.id}`, { active: !i.active }))
  const remove = useHrMutation(async (id: string) => hrApi.delete(`/api/hr/onboarding-template/${id}`), 'Ítem eliminado')
  if (error) return <QueryError error={error} />

  const group = (kind: 'document' | 'task', title: string, hint: string) => (
    <PCard className="overflow-hidden">
      <div className={cn('px-4 py-3 border-b', t.divider)}>
        <p className={cn('text-sm font-semibold', t.strong)}>{title}</p>
        <p className={cn('text-xs', t.faint)}>{hint}</p>
      </div>
      <ul>
        {items.filter(i => i.kind === kind).map(i => (
          <li key={i.id} className={cn('flex items-center gap-3 px-4 py-3 border-b last:border-0', t.divider, !i.active && 'opacity-50')}>
            <div className="flex-1 min-w-0">
              <p className={cn('text-sm font-medium', t.strong)}>{i.title}{!i.required && <span className={cn('text-xs font-normal', t.faint)}> (opcional)</span>}</p>
              <p className={cn('text-xs truncate', t.faint)}>{[i.category && DOC_CATEGORY_LABELS[i.category], i.description].filter(Boolean).join(' · ')}</p>
            </div>
            <label className={cn('flex items-center gap-1.5 text-xs', t.muted)}>
              <input type="checkbox" checked={i.active} onChange={() => toggle.mutate(i)} />Activo
            </label>
            <button onClick={() => setEditing(i)} className={t.iconBtn} title="Editar" aria-label={`Editar ${i.title}`}><Pencil className="w-4 h-4" /></button>
            <button onClick={() => confirm({ title: `¿Eliminar "${i.title}" de la plantilla?`, description: 'Los procesos ya iniciados no cambian.', confirmLabel: 'Eliminar', onConfirm: () => remove.mutate(i.id) })}
              className={t.dangerBtn} title="Eliminar" aria-label={`Eliminar ${i.title}`}><Trash2 className="w-4 h-4" /></button>
          </li>
        ))}
      </ul>
    </PCard>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={cn('text-sm', t.muted)}>Lista base de cada vinculación. Al iniciar un proceso puedes desmarcar lo que no aplique.</p>
        <PButton icon={Plus} onClick={() => setEditing('new')}>Agregar ítem</PButton>
      </div>
      {isLoading ? <Loading /> : (
        <div className="grid xl:grid-cols-2 gap-5 items-start">
          {group('document', 'Documentos del colaborador', 'Los sube él mismo desde el link privado.')}
          {group('task', 'Tareas de la empresa', 'Las marca RR. HH. cuando estén hechas.')}
        </div>
      )}
      {editing && <TemplateItemModal item={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function TemplateItemModal({ item, onClose }: { item: TemplateItem | null; onClose: () => void }) {
  const t = useTone()
  const [title, setTitle] = useState(item?.title ?? '')
  const [description, setDescription] = useState(item?.description ?? '')
  const [kind, setKind] = useState<'document' | 'task'>(item?.kind ?? 'document')
  const [category, setCategory] = useState(item?.category ?? 'otro')
  const [required, setRequired] = useState(item?.required ?? true)
  const save = useHrMutation(async () => {
    const body = { title, description, required, category: kind === 'document' ? category : null }
    return item
      ? hrApi.patch(`/api/hr/onboarding-template/${item.id}`, body)
      : hrApi.post('/api/hr/onboarding-template', { ...body, kind })
  }, item ? 'Ítem actualizado' : 'Ítem agregado')

  return (
    <Modal title={item ? 'Editar ítem' : 'Agregar ítem'} onClose={onClose} footer={<>
      <PButton variant="secondary" onClick={onClose}>Cancelar</PButton>
      <PButton disabled={!title.trim()} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Guardar</PButton>
    </>}>
      <div className="space-y-4">
        {!item && (
          <Field label="Tipo">
            <SelectInput value={kind} onChange={e => setKind(e.target.value as 'document' | 'task')}>
              <option value="document">Documento que sube el colaborador</option>
              <option value="task">Tarea de la empresa</option>
            </SelectInput>
          </Field>
        )}
        <Field label="Nombre"><TextInput value={title} onChange={e => setTitle(e.target.value)} placeholder={kind === 'document' ? 'Ej. Libreta militar' : 'Ej. Crear usuario en el ERP'} /></Field>
        {kind === 'document' && (
          <Field label="Se guarda en los documentos como">
            <SelectInput value={category} onChange={e => setCategory(e.target.value)}>
              {Object.entries(DOC_CATEGORY_LABELS).filter(([k]) => k !== 'desprendible').map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </SelectInput>
          </Field>
        )}
        <Field label="Instrucciones (opcional)"><TextArea rows={2} value={description} onChange={e => setDescription(e.target.value)} /></Field>
        <label className={cn('flex items-center gap-2 text-sm', t.strong)}>
          <input type="checkbox" checked={required} onChange={e => setRequired(e.target.checked)} />Obligatorio (cuenta para el % de avance)
        </label>
      </div>
    </Modal>
  )
}
