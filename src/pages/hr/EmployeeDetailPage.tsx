import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Award, CalendarPlus, Download, FileText, History, Pencil, Trash2, Upload, UserX, UserCheck } from 'lucide-react'
import { toast } from 'sonner'
import { PageLoader } from '@/components/ui/Spinner'
import {
  CONTRACT_LABELS, DOC_CATEGORY_LABELS, HISTORY_FIELD_LABELS, SALARY_TYPE_LABELS,
  apiError, fmtDate, fmtMoney, fullName, initials, tenure,
  useAreas, useEmployee, useEmployeeDocs, useEmployees, useHistory, useHrMutation, usePositions,
  useCanSeeSalary, useHrCompany, type Employee, type HistoryRow, hrApi, useTimeOff, useVacation, fmtDays, fmtPeriod,
} from '@/features/hr/api'
import { TimeOffEmpty, TimeOffModal, TimeOffTable, VacationSummary } from '@/features/hr/TimeOff'
import { EmployeeFormModal } from '@/features/hr/EmployeeFormModal'
import { CertificateModal } from '@/features/hr/CertificateModal'
import { OnboardingPanel } from '@/features/hr/Onboarding'
import {
  Avatar, EmptyState, Field, HrPage, HrTabs, Modal, PButton, PCard, SelectInput, StatusBadge, TextInput
} from '@/features/hr/ui'
import { cn } from '@/lib/utils'
import { useTone } from '@/features/hr/tone'
import { HrScope } from '@/features/hr/HrScope'
import { useConfirm } from '@/components/ui/ConfirmDialog'

type Tab = 'resumen' | 'vinculacion' | 'ausencias' | 'documentos' | 'historial'
const TABS = [
  { id: 'resumen', label: 'Resumen' },
  { id: 'vinculacion', label: 'Vinculación' },
  { id: 'ausencias', label: 'Ausencias' },
  { id: 'documentos', label: 'Documentos' },
  { id: 'historial', label: 'Historial' },
] as const

const Loading = () => <div className="py-10 flex justify-center"><PageLoader /></div>

function age(birth: string) {
  const t = new Date().toISOString().slice(0, 10)
  let y = Number(t.slice(0, 4)) - Number(birth.slice(0, 4))
  if (t.slice(5) < birth.slice(5, 10)) y--
  return y
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  const t = useTone()
  return (
    <div className={cn('grid grid-cols-[minmax(140px,220px)_1fr] gap-4 py-2.5 border-b last:border-0', t.divider)}>
      <dt className={cn('text-sm', t.bo ? 'text-slate-500' : cn('font-semibold', t.strong))}>{label}</dt>
      <dd className={cn('text-sm', t.bo ? 'text-slate-900' : t.strong)}>{children || '—'}</dd>
    </div>
  )
}

function Info({ label, value }: { label: string; value?: React.ReactNode }) {
  const t = useTone()
  return (
    <div>
      <p className={cn('text-xs', t.bo ? 'text-slate-400' : cn('font-semibold', t.strong))}>{label}</p>
      <p className={cn('text-sm mt-0.5 break-words', value ? (t.bo ? 'text-slate-800' : 'text-brand-600 dark:text-brand-300') : t.faint)}>{value || '—'}</p>
    </div>
  )
}

function SubTitle({ children, className }: { children: React.ReactNode; className?: string }) {
  const t = useTone()
  return <p className={cn(t.bo ? 'text-sm font-semibold text-slate-900' : cn('text-sm font-bold', t.strong), className)}>{children}</p>
}

export function EmployeeDetailPage() {
  const { ready } = useHrCompany()
  if (!ready) return <HrPage title="Colaborador" subtitle="Gestión humana"><HrScope>{null}</HrScope></HrPage>
  return <EmployeeDetail />
}

function EmployeeDetail() {
  const t = useTone()
  const { id = '' } = useParams()
  const { data: emp, isLoading, error } = useEmployee(id)
  const [tab, setTab] = useState<Tab>('resumen')
  const [editing, setEditing] = useState(false)
  const [terminating, setTerminating] = useState(false)
  const canSeeSalary = useCanSeeSalary()

  const reactivate = useHrMutation(async () => hrApi.post(`/api/hr/employees/${id}/reactivate`), 'Colaborador reactivado')
  const back = (
    <Link to="/app/hr/employees" className={cn('inline-flex items-center gap-1 text-sm font-medium hover:underline', t.muted)}>
      <ArrowLeft className="w-4 h-4" />Colaboradores
    </Link>
  )

  if (isLoading) return <HrPage title="Colaborador" subtitle="Gestión humana"><Loading /></HrPage>
  if (error || !emp) {
    return (
      <HrPage title="Colaborador" subtitle="Gestión humana">
        <PCard><EmptyState icon={UserX} title="No encontrado" text={apiError(error, 'El colaborador no existe o no tienes acceso.')}
          action={<Link to="/app/hr/employees"><PButton variant="secondary" icon={ArrowLeft}>Volver</PButton></Link>} /></PCard>
      </HrPage>
    )
  }

  return (
    <HrPage title={fullName(emp)} subtitle="Ficha del colaborador" right={back}>
      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-5 items-start">
        {/* Panel izquierdo */}
        <PCard className="p-6 space-y-5">
          <div className="flex flex-col items-center text-center gap-2">
            <Avatar text={initials(emp)} size="lg" />
            <p className={cn('leading-tight', t.bo ? 'text-lg font-bold text-slate-900' : 'font-display text-xl font-bold text-brand-700 dark:text-brand-200')}>{fullName(emp)}</p>
            <p className={cn('text-sm', t.muted)}>{emp.position?.name ?? 'Sin cargo'}</p>
            <StatusBadge status={emp.status} />
            <PButton variant="secondary" icon={Pencil} onClick={() => setEditing(true)} className="mt-2">Editar ficha</PButton>
          </div>
          <div className={cn('space-y-4 pt-4 border-t', t.divider)}>
            <SubTitle>Información general</SubTitle>
            <Info label="Documento" value={`${emp.document_type} ${emp.document_number}`} />
            <Info label="Correo" value={emp.email && <a href={`mailto:${emp.email}`} className="hover:underline">{emp.email}</a>} />
            <Info label="Teléfono" value={emp.phone} />
            <Info label="Cumpleaños" value={emp.birth_date && `${fmtDate(emp.birth_date)} (${age(emp.birth_date)} años)`} />
            <Info label="Ciudad" value={emp.city} />
            <Info label="Dirección" value={emp.address} />
          </div>
        </PCard>

        {/* Panel derecho */}
        <PCard className="p-6 min-w-0">
          <div className={cn('flex flex-wrap items-end justify-between gap-3 mb-5', t.bo && 'border-b border-slate-200')}>
            <div className={cn(t.bo && '-mb-px [&>div]:border-b-0')}>
              <HrTabs tabs={TABS} value={tab} onChange={setTab} />
            </div>
            <div className={cn(t.bo && 'pb-2')}>
              {emp.status === 'active'
                ? <PButton variant="danger" icon={UserX} onClick={() => setTerminating(true)}>Terminar contrato</PButton>
                : <PButton variant="secondary" icon={UserCheck} loading={reactivate.isPending} onClick={() => reactivate.mutate(undefined)}>Reactivar</PButton>}
            </div>
          </div>

          {tab === 'resumen' && <Summary emp={emp} canSeeSalary={canSeeSalary} />}
          {tab === 'vinculacion' && <OnboardingPanel emp={emp} />}
          {tab === 'ausencias' && <Absences emp={emp} />}
          {tab === 'documentos' && <Documents emp={emp} />}
          {tab === 'historial' && <HistoryTab employeeId={emp.id} />}
        </PCard>
      </div>

      {editing && <EmployeeFormModal employee={emp} onClose={() => setEditing(false)} />}
      {terminating && <TerminateModal emp={emp} onClose={() => setTerminating(false)} />}
    </HrPage>
  )
}

function Summary({ emp, canSeeSalary }: { emp: Employee; canSeeSalary: boolean }) {
  const t = useTone()
  return (
    <div className="space-y-6">
      {emp.status === 'inactive' && (
        <div className={cn('px-4 py-3 text-sm', t.bo ? 'rounded-xl border border-red-200 bg-red-50 text-red-700' : 'rounded-xl bg-red-500/10 text-red-700 dark:text-red-300')}>
          Retirado el {fmtDate(emp.termination_date)}{emp.termination_reason ? ` — ${emp.termination_reason}` : ''}
        </div>
      )}
      <dl>
        <Row label="Cargo">{emp.position?.name}</Row>
        <Row label="Área">{emp.area?.name}</Row>
        <Row label="Jefe directo">{emp.manager && <Link to={`/app/hr/employees/${emp.manager.id}`} className={t.link}>{fullName(emp.manager)}</Link>}</Row>
        <Row label="Fecha de ingreso">{`${fmtDate(emp.hire_date)} (${tenure(emp.hire_date, emp.termination_date ?? undefined)})`}</Row>
        <Row label="Tipo de contrato">{CONTRACT_LABELS[emp.contract_type]}</Row>
        {emp.contract_end_date && <Row label="Fin de contrato">{fmtDate(emp.contract_end_date)}</Row>}
        {canSeeSalary && <Row label="Salario">{emp.salary != null ? `${fmtMoney(emp.salary)} · ${SALARY_TYPE_LABELS[emp.salary_type ?? ''] ?? ''}` : ''}</Row>}
        <Row label="Jornada">{emp.work_schedule}</Row>
      </dl>

      {!!emp.direct_reports?.length && (
        <div>
          <SubTitle className="mb-2">Le reportan ({emp.direct_reports.length})</SubTitle>
          <div className="flex flex-wrap gap-2">
            {emp.direct_reports.map(r => (
              <Link key={r.id} to={`/app/hr/employees/${r.id}`}
                className={cn('inline-flex items-center gap-2 rounded-full pl-1 pr-3 py-1',
                  t.bo ? 'border border-slate-200 hover:bg-slate-50' : 'ring-1 ring-navy-900/10 dark:ring-white/10 hover:bg-sand-300/30 dark:hover:bg-navy-800')}>
                <Avatar text={initials(r)} size="sm" />
                <span className={cn('text-sm', t.strong)}>{fullName(r)}</span>
                {r.position && <span className={cn('text-xs', t.faint)}>{r.position.name}</span>}
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-6">
        <div>
          <SubTitle className="mb-1">Seguridad social</SubTitle>
          <dl>
            <Row label="EPS">{emp.eps}</Row>
            <Row label="Pensiones">{emp.afp}</Row>
            <Row label="ARL">{emp.arl}</Row>
            <Row label="Caja de compensación">{emp.ccf}</Row>
            <Row label="Cesantías">{emp.cesantias}</Row>
          </dl>
        </div>
        <div>
          <SubTitle className="mb-1">Contacto de emergencia</SubTitle>
          <dl>
            <Row label="Nombre">{emp.emergency_contact_name}</Row>
            <Row label="Teléfono">{emp.emergency_contact_phone}</Row>
          </dl>
          {emp.notes && <>
            <SubTitle className="mt-4 mb-1">Notas</SubTitle>
            <p className={cn('text-sm whitespace-pre-wrap', t.muted)}>{emp.notes}</p>
          </>}
        </div>
      </div>
    </div>
  )
}

function Absences({ emp }: { emp: Employee }) {
  const [adding, setAdding] = useState(false)
  const { data: balance } = useVacation(emp.id)
  const { data: rows = [], isLoading } = useTimeOff({ employee_id: emp.id, status: 'all' })
  const add = emp.status === 'active' && <PButton icon={CalendarPlus} onClick={() => setAdding(true)}>Registrar ausencia</PButton>
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between gap-3 mb-3">
          <SubTitle>Vacaciones</SubTitle>
          {add}
        </div>
        {balance ? <VacationSummary balance={balance} /> : <Loading />}
      </div>
      <div>
        <SubTitle className="mb-2">Historial de ausencias</SubTitle>
        {isLoading ? <Loading /> : rows.length === 0 ? <TimeOffEmpty /> : <TimeOffTable rows={rows} />}
      </div>
      {adding && <TimeOffModal employeeId={emp.id} onClose={() => setAdding(false)} />}
    </div>
  )
}

function Documents({ emp }: { emp: Employee }) {
  const confirm = useConfirm()
  const employeeId = emp.id
  const t = useTone()
  const { data: docs = [], isLoading } = useEmployeeDocs(employeeId)
  const [uploading, setUploading] = useState(false)
  const [certifying, setCertifying] = useState(false)

  const remove = useHrMutation(async (docId: string) => hrApi.delete(`/api/hr/employees/${employeeId}/documents/${docId}`), 'Documento eliminado')

  const download = async (docId: string) => {
    try {
      const { data } = await hrApi.get<{ url: string }>(`/api/hr/employees/${employeeId}/documents/${docId}/download`)
      window.open(data.url, '_blank', 'noopener')
    } catch (e) { toast.error(apiError(e, 'No se pudo descargar')) }
  }

  const today = new Date().toISOString().slice(0, 10)

  return (
    <div>
      <div className="flex flex-wrap justify-end gap-2 mb-4">
        <PButton variant="secondary" icon={Award} onClick={() => setCertifying(true)}>Certificado laboral</PButton>
        <PButton icon={Upload} onClick={() => setUploading(true)}>Subir documento</PButton>
      </div>
      {isLoading ? <Loading /> : docs.length === 0 ? (
        <EmptyState icon={FileText} title="Sin documentos" text="Sube el contrato, la hoja de vida, afiliaciones, exámenes y demás soportes del colaborador." />
      ) : (
        <ul className={cn('divide-y', t.divideY)}>
          {docs.map(d => {
            const expired = d.expires_at && d.expires_at < today
            return (
              <li key={d.id} className="flex items-center gap-3 py-3">
                <div className={cn('w-9 h-9 shrink-0 rounded-lg flex items-center justify-center', t.bo ? 'bg-slate-100' : '')}>
                  <FileText className={cn(t.bo ? 'w-5 h-5 text-slate-500' : 'w-8 h-8 text-gold-500')} strokeWidth={1.5} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className={cn('text-sm font-medium truncate', t.strong)}>{d.title}</p>
                  <p className={cn('text-xs', t.faint)}>
                    {DOC_CATEGORY_LABELS[d.category] ?? d.category}{d.period ? ` de ${fmtPeriod(d.period)}` : ''} · {fmtDate(d.created_at)}
                    {d.expires_at && <span className={cn(expired && 'text-red-500 font-semibold')}> · {expired ? 'Venció' : 'Vence'} {fmtDate(d.expires_at)}</span>}
                  </p>
                </div>
                <button onClick={() => download(d.id)} className={t.iconBtn} title="Descargar" aria-label={`Descargar ${d.title}`}>
                  <Download className="w-4 h-4" />
                </button>
                <button
                  onClick={() => confirm({ title: `¿Eliminar "${d.title}"?`, description: 'No se puede deshacer.', confirmLabel: 'Eliminar', onConfirm: () => remove.mutate(d.id) })}
                  className={t.dangerBtn} title="Eliminar" aria-label={`Eliminar ${d.title}`}>
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {uploading && <UploadDocModal employeeId={employeeId} onClose={() => setUploading(false)} />}
      {certifying && <CertificateModal emp={emp} onClose={() => setCertifying(false)} />}
    </div>
  )
}

function UploadDocModal({ employeeId, onClose }: { employeeId: string; onClose: () => void }) {
  const t = useTone()
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('contrato')
  const [expiresAt, setExpiresAt] = useState('')
  const [period, setPeriod] = useState('')
  const isPayslip = category === 'desprendible'

  const upload = useHrMutation(async () => {
    const fd = new FormData()
    fd.append('file', file!)
    fd.append('title', title.trim() || (isPayslip && period ? `Desprendible de nómina ${fmtPeriod(period)}` : DOC_CATEGORY_LABELS[category]) || 'Documento')
    fd.append('category', category)
    if (expiresAt) fd.append('expires_at', expiresAt)
    if (isPayslip && period) fd.append('period', period)
    return hrApi.post(`/api/hr/employees/${employeeId}/documents`, fd)
  }, 'Documento subido')

  return (
    <Modal title="Subir documento" onClose={onClose} footer={<>
      <PButton variant="secondary" onClick={onClose}>Cancelar</PButton>
      <PButton disabled={!file || (isPayslip && !period)} loading={upload.isPending} onClick={() => upload.mutate(undefined, { onSuccess: onClose })}>Subir</PButton>
    </>}>
      <div className="space-y-4">
        <Field label="Tipo de documento">
          <SelectInput value={category} onChange={e => setCategory(e.target.value)}>
            {Object.entries(DOC_CATEGORY_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </SelectInput>
        </Field>
        <Field label="Título" hint="Si lo dejas vacío se usa el tipo de documento.">
          <TextInput value={title} onChange={e => setTitle(e.target.value)} placeholder={DOC_CATEGORY_LABELS[category]} />
        </Field>
        {isPayslip ? (
          <Field label="Mes de nómina" hint="Si ya hay un desprendible de ese mes, se reemplaza.">
            <TextInput type="month" value={period} onChange={e => setPeriod(e.target.value)} />
          </Field>
        ) : (
          <Field label="Fecha de vencimiento (opcional)" hint="Útil para exámenes médicos, certificaciones o contratos.">
            <TextInput type="date" value={expiresAt} onChange={e => setExpiresAt(e.target.value)} />
          </Field>
        )}
        <Field label="Archivo" hint="PDF, imagen o Word, hasta 10 MB.">
          <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,.doc,.docx"
            onChange={e => setFile(e.target.files?.[0] ?? null)}
            className={cn('text-sm file:mr-3 file:px-4 file:py-2 file:border-0 file:font-medium',
              t.bo ? 'text-slate-700 file:rounded-lg file:bg-primary-600 file:text-white'
                : 'text-navy-900 dark:text-cream-100 file:rounded-xl file:bg-navy-900 file:text-cream-100 file:font-semibold')} />
        </Field>
      </div>
    </Modal>
  )
}

function HistoryTab({ employeeId }: { employeeId: string }) {
  const t = useTone()
  const { data: rows = [], isLoading } = useHistory(employeeId)
  const { data: areas = [] } = useAreas()
  const { data: positions = [] } = usePositions()
  const { data: people } = useEmployees({ status: 'all', limit: '200' })

  const display = (r: HistoryRow, v: string | null) => {
    if (v === null) return '—'
    switch (r.field) {
      case 'position_id': return positions.find(p => p.id === v)?.name ?? 'Cargo eliminado'
      case 'area_id': return areas.find(a => a.id === v)?.name ?? 'Área eliminada'
      case 'manager_id': { const m = people?.data.find(p => p.id === v); return m ? fullName(m) : 'Otro colaborador' }
      case 'contract_type': return CONTRACT_LABELS[v] ?? v
      case 'salary_type': return SALARY_TYPE_LABELS[v] ?? v
      case 'salary': return fmtMoney(v)
      case 'contract_end_date': return fmtDate(v)
      case 'status': return v === 'active' ? 'Activo' : 'Retirado'
      case 'works_saturdays': return v === 'true' ? 'Sí' : 'No'
      case 'vacation_balance_adjustment': return fmtDays(v)
      default: return v
    }
  }

  if (isLoading) return <Loading />
  if (!rows.length) return <EmptyState icon={History} title="Sin cambios registrados" text="Aquí aparecen los cambios de cargo, área, jefe, contrato y salario." />

  return (
    <ol className={cn('relative border-l ml-2 space-y-5', t.bo ? 'border-slate-200' : 'border-navy-900/10 dark:border-white/10')}>
      {rows.map(r => (
        <li key={r.id} className="ml-5">
          <span className={cn('absolute -left-1.5 mt-1.5 w-3 h-3 rounded-full ring-4',
            t.bo ? 'bg-primary-500 ring-white' : 'bg-gold-500 ring-cream-100 dark:ring-navy-900')} />
          <p className={cn('text-sm', t.strong)}>
            <span className="font-semibold">{HISTORY_FIELD_LABELS[r.field] ?? r.field}:</span>{' '}
            {r.old_value === null && r.field === 'status' ? 'Ingreso' : <>{display(r, r.old_value)} → {display(r, r.new_value)}</>}
          </p>
          <p className={cn('text-xs mt-0.5', t.faint)}>
            Rige desde {fmtDate(r.effective_date)}{r.changed_by?.full_name ? ` · por ${r.changed_by.full_name}` : ''}
          </p>
        </li>
      ))}
    </ol>
  )
}

function TerminateModal({ emp, onClose }: { emp: Employee; onClose: () => void }) {
  const t = useTone()
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [reason, setReason] = useState('')
  const terminate = useHrMutation(
    async () => hrApi.post(`/api/hr/employees/${emp.id}/terminate`, { termination_date: date, termination_reason: reason }),
    'Contrato terminado',
  )
  return (
    <Modal title={`Terminar contrato — ${fullName(emp)}`} onClose={onClose} footer={<>
      <PButton variant="secondary" onClick={onClose}>Cancelar</PButton>
      <PButton variant="danger" disabled={reason.trim().length < 3 || !date} loading={terminate.isPending}
        onClick={() => terminate.mutate(undefined, { onSuccess: onClose })}>Terminar contrato</PButton>
    </>}>
      <div className="space-y-4">
        <p className={cn('text-sm', t.muted)}>
          El colaborador queda como retirado y se conserva su ficha con documentos e historial.
          {emp.direct_reports?.length ? ` Sus ${emp.direct_reports.length} reportes directos quedarán sin jefe asignado.` : ''}
        </p>
        <Field label="Fecha de retiro"><TextInput type="date" value={date} min={emp.hire_date} onChange={e => setDate(e.target.value)} /></Field>
        <Field label="Motivo">
          <SelectInput value={reason} onChange={e => setReason(e.target.value)}>
            <option value="">Selecciona un motivo</option>
            {['Renuncia voluntaria', 'Terminación con justa causa', 'Terminación sin justa causa', 'Vencimiento del contrato',
              'Mutuo acuerdo', 'Terminación de obra o labor', 'Periodo de prueba', 'Pensión', 'Otro'].map(r => <option key={r} value={r}>{r}</option>)}
          </SelectInput>
        </Field>
      </div>
    </Modal>
  )
}
