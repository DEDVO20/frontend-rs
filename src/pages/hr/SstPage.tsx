import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertOctagon, CalendarCheck, ClipboardList, Download, GraduationCap, LayoutDashboard, Pencil, Plus, Trash2, Users, XCircle,
} from 'lucide-react'
import { PageLoader } from '@/components/ui/Spinner'
import {
  COMMITTEE_LABELS, INCIDENT_KIND_LABELS, MEMBER_ROLE_LABELS, SEVERITY_LABELS, TRAINING_CATEGORY_LABELS,
  fmtDate, fmtPeriod, fullName, hrApi, openSignedFile, useCommittees, useHrMutation, useIncidents, useMeetings, useSstSummary, useTrainings,
  type Committee, type CommitteeKind, type Incident, type Training,
} from '@/features/hr/api'
import {
  AlertList, AttendanceModal, CommitteeModal, IncidentModal, MeetingModal, MemberModal, TrainingModal, UploadButton,
} from '@/features/hr/Sst'
import { EmptyState, HrPage, HrTabs, PButton, PCard, SectionTitle, SelectInput } from '@/features/hr/ui'
import { useTone } from '@/features/hr/tone'
import { HrScope, QueryError } from '@/features/hr/HrScope'
import { cn } from '@/lib/utils'
import { useConfirm } from '@/components/ui/ConfirmDialog'

type View = 'summary' | 'trainings' | 'committees' | 'incidents'
const VIEWS = [
  { id: 'summary', label: 'Resumen', icon: LayoutDashboard },
  { id: 'trainings', label: 'Capacitaciones', icon: GraduationCap },
  { id: 'committees', label: 'Comités', icon: Users },
  { id: 'incidents', label: 'Accidentes e incidentes', icon: AlertOctagon },
] as const

const Loading = () => <div className="py-10 flex justify-center"><PageLoader /></div>
const thisYear = String(new Date().getFullYear())
const todayIso = () => new Date().toISOString().slice(0, 10)
const YEARS = Array.from({ length: 4 }, (_, i) => String(Number(thisYear) - i))

function YearSelect({ value, onChange }: { value: string; onChange: (y: string) => void }) {
  return (
    <SelectInput value={value} onChange={e => onChange(e.target.value)} className="w-auto" aria-label="Año">
      {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
      <option value="">Todos los años</option>
    </SelectInput>
  )
}

export function SstPage() {
  const [view, setView] = useState<View>('summary')
  return (
    <HrPage title="SG-SST" subtitle="Seguridad y salud en el trabajo">
      <HrScope>
        <div className="space-y-5">
          <HrTabs tabs={VIEWS} value={view} onChange={setView} />
          {view === 'summary' && <Summary onOpen={v => setView(v as View)} />}
          {view === 'trainings' && <Trainings />}
          {view === 'committees' && <Committees />}
          {view === 'incidents' && <Incidents />}
        </div>
      </HrScope>
    </HrPage>
  )
}

// ── Resumen ──────────────────────────────────────────────────────────────────
function Kpi({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  const t = useTone()
  return (
    <PCard className="p-4">
      <p className={cn('text-xs', t.muted)}>{label}</p>
      <p className={cn('text-2xl font-bold mt-1', t.strong)}>{value}</p>
      {hint && <p className={cn('text-xs mt-0.5', t.faint)}>{hint}</p>}
    </PCard>
  )
}

function Summary({ onOpen }: { onOpen: (view: string) => void }) {
  const t = useTone()
  const { data, isLoading, error } = useSstSummary()
  if (error) return <QueryError error={error} />
  if (isLoading || !data) return <Loading />
  const ind = data.indicators
  const last6 = ind.by_month.slice(-6)

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi label="Accidentes de trabajo (12 meses)" value={ind.accidents_12m} hint={`${ind.lost_days_12m} días de incapacidad · ${ind.incidents_12m} incidentes`} />
        <Kpi label="Eventos abiertos" value={data.open_incidents} hint="Pendientes de reporte, investigación o cierre" />
        <Kpi label={`Cobertura de capacitación ${data.year}`} value={`${data.trainings.coverage}%`} hint={`${data.trainings.trained_employees} de ${data.active_employees} colaboradores activos`} />
        <Kpi label={`Capacitaciones ${data.year}`} value={`${data.trainings.done}/${data.trainings.planned}`} hint={`${data.trainings.hours} horas realizadas · ${data.trainings.upcoming} próximas`} />
      </div>

      <div className="grid lg:grid-cols-[1.2fr_1fr] gap-5 items-start">
        <PCard className="p-5">
          <SectionTitle>Pendientes y alertas</SectionTitle>
          <AlertList alerts={data.alerts} empty="Todo al día" onOpen={onOpen} />
        </PCard>
        <PCard className="p-5">
          <SectionTitle right={<button onClick={() => onOpen('committees')} className={cn('text-sm', t.link)}>Gestionar</button>}>Comités vigentes</SectionTitle>
          {data.committees.length === 0 ? <p className={cn('text-sm', t.muted)}>Aún no hay comités registrados.</p> : (
            <ul className={cn('divide-y', t.divideY)}>
              {data.committees.map(c => (
                <li key={c.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className={cn('text-sm font-medium', t.strong)}>{c.label}</p>
                    <p className={cn('text-xs', t.faint)}>{c.members} miembros{c.period_end ? ` · hasta el ${fmtDate(c.period_end)}` : ''}</p>
                  </div>
                  <span className={cn('text-xs text-right', c.next_meeting_due && c.next_meeting_due < todayIso() ? 'text-red-500 font-semibold' : t.muted)}>
                    {c.next_meeting_due ? `Próxima reunión: ${fmtDate(c.next_meeting_due)}` : c.last_meeting ? `Última reunión: ${fmtDate(c.last_meeting)}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </PCard>
      </div>

      <PCard className="overflow-hidden">
        <div className={cn('px-5 py-4 border-b', t.divider)}>
          <p className={cn('font-semibold', t.strong)}>Indicadores de accidentalidad</p>
          <p className={cn('text-xs', t.faint)}>Resolución 0312 de 2019 · Frecuencia = accidentes ÷ trabajadores × 100 · Severidad = días de incapacidad ÷ trabajadores × 100</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className={t.thead}>{['Mes', 'Trabajadores', 'Accidentes', 'Días de incapacidad', 'Frecuencia', 'Severidad'].map(h => <th key={h} className={t.th}>{h}</th>)}</tr></thead>
            <tbody>
              {last6.map(m => (
                <tr key={m.month} className={cn('border-b last:border-0', t.divider)}>
                  <td className={cn('px-4 py-2.5 capitalize', t.strong)}>{fmtPeriod(m.month)}</td>
                  <td className={cn('px-4 py-2.5', t.muted)}>{m.workers}</td>
                  <td className={cn('px-4 py-2.5', m.accidents ? 'text-red-600 font-semibold' : t.muted)}>{m.accidents}</td>
                  <td className={cn('px-4 py-2.5', t.muted)}>{m.lost_days}</td>
                  <td className={cn('px-4 py-2.5', t.strong)}>{m.frequency.toLocaleString('es-CO')}</td>
                  <td className={cn('px-4 py-2.5', t.strong)}>{m.severity.toLocaleString('es-CO')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={cn('px-5 py-3 text-xs border-t', t.divider, t.faint)}>
          Últimos 12 meses: proporción de accidentes mortales {ind.mortal_proportion}% · {ind.diseases_12m} enfermedad(es) laboral(es) · promedio de {ind.avg_workers.toLocaleString('es-CO')} trabajadores.
        </p>
      </PCard>

      {data.missing_induction.length > 0 && (
        <PCard className="p-5">
          <SectionTitle right={<button onClick={() => onOpen('trainings')} className={cn('text-sm', t.link)}>Programar inducción</button>}>Ingresos recientes sin inducción</SectionTitle>
          <ul className="flex flex-wrap gap-2">
            {data.missing_induction.map(e => (
              <li key={e.id}><Link to={`/app/hr/employees/${e.id}`} className={cn('inline-flex px-3 py-1 rounded-full text-xs', t.softBg, t.strong)}>{e.name} · ingresó el {fmtDate(e.hire_date)}</Link></li>
            ))}
          </ul>
        </PCard>
      )}
    </div>
  )
}

// ── Capacitaciones ───────────────────────────────────────────────────────────
const TRAINING_STATUS: Record<Training['status'], string> = { scheduled: 'Programada', done: 'Realizada', cancelled: 'Cancelada' }

function Trainings() {
  const confirm = useConfirm()
  const t = useTone()
  const [year, setYear] = useState(thisYear)
  const { data: rows = [], isLoading, error } = useTrainings(year)
  const [editing, setEditing] = useState<Training | 'new' | null>(null)
  const [attendance, setAttendance] = useState<string | null>(null)
  const patch = useHrMutation(async (v: { id: string; status: Training['status'] }) => hrApi.patch(`/api/hr/sst/trainings/${v.id}`, { status: v.status }), 'Capacitación actualizada')
  const remove = useHrMutation(async (id: string) => hrApi.delete(`/api/hr/sst/trainings/${id}`), 'Capacitación eliminada')
  if (error) return <QueryError error={error} />

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <YearSelect value={year} onChange={setYear} />
        <PButton icon={Plus} onClick={() => setEditing('new')}>Programar capacitación</PButton>
      </div>
      <PCard className="overflow-hidden">
        {isLoading ? <Loading /> : rows.length === 0 ? (
          <EmptyState icon={GraduationCap} title="Sin capacitaciones"
            text="Programa el plan de capacitación del año: inducción, emergencias, riesgos específicos. Registra la asistencia y guarda la lista firmada como evidencia."
            action={<PButton icon={Plus} onClick={() => setEditing('new')}>Programar capacitación</PButton>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className={t.thead}>{['Fecha', 'Tema', 'Duración', 'Asistencia', 'Estado', ''].map(h => <th key={h} className={t.th}>{h}</th>)}</tr></thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.id} className={cn('border-b last:border-0', t.divider, r.status === 'cancelled' && 'opacity-50')}>
                    <td className={cn('px-4 py-3 whitespace-nowrap', t.muted)}>{fmtDate(r.scheduled_date)}</td>
                    <td className="px-4 py-3 min-w-[200px]">
                      <p className={cn('font-medium', t.strong)}>{r.title}</p>
                      <p className={cn('text-xs', t.faint)}>{[TRAINING_CATEGORY_LABELS[r.category], r.facilitator].filter(Boolean).join(' · ')}</p>
                    </td>
                    <td className={cn('px-4 py-3 whitespace-nowrap', t.muted)}>{Number(r.duration_hours).toLocaleString('es-CO')} h</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <button onClick={() => setAttendance(r.id)} className={cn('text-sm', t.link)} disabled={r.status === 'cancelled'}>
                        {r.status === 'done' ? `${r.attended} de ${r.invited}` : `${r.invited} convocados`}
                      </button>
                    </td>
                    <td className={cn('px-4 py-3 whitespace-nowrap', r.status === 'done' ? 'text-emerald-600 dark:text-emerald-400' : t.muted)}>
                      {TRAINING_STATUS[r.status]}
                      {r.status === 'scheduled' && r.scheduled_date < todayIso() && <span className="block text-xs text-amber-600">Registra la asistencia</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {r.has_evidence && (
                          <button className={t.iconBtn} title={`Ver evidencia (${r.evidence_name ?? ''})`} aria-label={`Ver evidencia de ${r.title}`}
                            onClick={() => openSignedFile(`/api/hr/sst/trainings/${r.id}/evidence`, 'Abrir evidencia')}><Download className="w-4 h-4" /></button>
                        )}
                        {r.status !== 'cancelled' && <UploadButton url={`/api/hr/sst/trainings/${r.id}/evidence`} label={r.has_evidence ? 'Reemplazar' : 'Evidencia'} success="Evidencia guardada" />}
                        <button className={t.iconBtn} title="Editar" aria-label={`Editar ${r.title}`} onClick={() => setEditing(r)}><Pencil className="w-4 h-4" /></button>
                        {r.status === 'scheduled' && (
                          <button className={t.dangerBtn} title="Cancelar" aria-label={`Cancelar ${r.title}`}
                            onClick={() => confirm({ title: `¿Cancelar "${r.title}"?`, type: 'warning', confirmLabel: 'Cancelar actividad', cancelLabel: 'Volver', onConfirm: () => patch.mutate({ id: r.id, status: 'cancelled' }) })}><XCircle className="w-4 h-4" /></button>
                        )}
                        {r.status !== 'done' && (
                          <button className={t.dangerBtn} title="Eliminar" aria-label={`Eliminar ${r.title}`}
                            onClick={() => confirm({ title: `¿Eliminar "${r.title}"?`, confirmLabel: 'Eliminar', onConfirm: () => remove.mutate(r.id) })}><Trash2 className="w-4 h-4" /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PCard>
      {editing && <TrainingModal training={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {attendance && <AttendanceModal trainingId={attendance} onClose={() => setAttendance(null)} />}
    </div>
  )
}

// ── Comités ──────────────────────────────────────────────────────────────────
function Committees() {
  const t = useTone()
  const { data: rows = [], isLoading, error } = useCommittees('active')
  const { data: summary } = useSstSummary()
  const [creating, setCreating] = useState(false)
  if (error) return <QueryError error={error} />
  const recommended: CommitteeKind = (summary?.active_employees ?? 0) < 10 ? 'vigia' : 'copasst'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={cn('text-sm', t.muted)}>
          Con {summary?.active_employees ?? '…'} colaboradores activos corresponde <strong className={t.strong}>{COMMITTEE_LABELS[recommended]}</strong> y Comité de Convivencia Laboral.
        </p>
        <PButton icon={Plus} onClick={() => setCreating(true)}>Registrar comité</PButton>
      </div>
      {isLoading ? <Loading /> : rows.length === 0 ? (
        <PCard>
          <EmptyState icon={Users} title="Sin comités"
            text="Registra el COPASST (o Vigía SST), el Comité de Convivencia y la brigada de emergencias con sus miembros, y lleva el control de sus reuniones y actas."
            action={<PButton icon={Plus} onClick={() => setCreating(true)}>Registrar comité</PButton>} />
        </PCard>
      ) : (
        <div className="grid xl:grid-cols-2 gap-5 items-start">
          {rows.map(c => <CommitteeCard key={c.id} committee={c} />)}
        </div>
      )}
      {creating && <CommitteeModal existing={rows.map(c => c.kind)} recommended={recommended} onClose={() => setCreating(false)} />}
    </div>
  )
}

function CommitteeCard({ committee: c }: { committee: Committee }) {
  const confirm = useConfirm()
  const t = useTone()
  const [adding, setAdding] = useState(false)
  const [meeting, setMeeting] = useState(false)
  const [showMeetings, setShowMeetings] = useState(false)
  const removeMember = useHrMutation(async (id: string) => hrApi.delete(`/api/hr/sst/committees/${c.id}/members/${id}`), 'Miembro retirado')
  const close = useHrMutation(async () => hrApi.patch(`/api/hr/sst/committees/${c.id}`, { active: false }), 'Comité cerrado')
  const order = { presidente: 0, secretario: 1, vigia: 0, lider: 0, miembro: 2, brigadista: 2 } as Record<string, number>
  const members = [...c.members].sort((a, b) => (order[a.role] ?? 9) - (order[b.role] ?? 9) || (a.seat < b.seat ? -1 : 1))

  return (
    <PCard className="p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={cn('font-semibold', t.strong)}>{c.label}</p>
          <p className={cn('text-xs', t.faint)}>
            Desde el {fmtDate(c.period_start)}{c.period_end ? ` hasta el ${fmtDate(c.period_end)}` : ''}
            {c.suggested_seats ? ` · ${c.suggested_seats} principal(es) sugerido(s) por cada parte` : ''}
          </p>
        </div>
        <button onClick={() => confirm({ title: `¿Cerrar el ${c.label}?`, description: 'Úsalo cuando termine el periodo para registrar el nuevo.', type: 'warning', confirmLabel: 'Cerrar', onConfirm: () => close.mutate(undefined) })}
          className={cn('text-xs', t.muted, 'hover:underline')}>Cerrar comité</button>
      </div>

      {c.alerts.length > 0 && <AlertList alerts={c.alerts} />}

      <div>
        <div className="flex items-center justify-between mb-2">
          <p className={cn('text-xs font-semibold', t.muted)}>Miembros ({c.members.length})</p>
          <PButton variant="ghost" icon={Plus} onClick={() => setAdding(true)} className="!px-2 !py-1">Agregar</PButton>
        </div>
        {members.length === 0 ? <p className={cn('text-sm', t.faint)}>Sin miembros.</p> : (
          <ul className={cn('divide-y', t.divideY)}>
            {members.map(m => (
              <li key={m.id} className="flex items-center gap-3 py-2">
                <div className="flex-1 min-w-0">
                  <p className={cn('text-sm truncate', t.strong)}>{m.employee ? fullName(m.employee) : 'Colaborador'}</p>
                  <p className={cn('text-xs', t.faint)}>
                    {[MEMBER_ROLE_LABELS[m.role], m.seat === 'suplente' ? 'Suplente' : 'Principal', m.representation && `por ${m.representation === 'empleador' ? 'el empleador' : 'los trabajadores'}`].filter(Boolean).join(' · ')}
                    {m.employee?.status === 'inactive' && <span className="text-red-500"> · Retirado: reemplázalo</span>}
                  </p>
                </div>
                <button className={t.dangerBtn} title="Retirar del comité" aria-label={`Retirar a ${m.employee ? fullName(m.employee) : 'miembro'}`}
                  onClick={() => confirm({ title: '¿Retirar a este miembro del comité?', type: 'warning', confirmLabel: 'Retirar', onConfirm: () => removeMember.mutate(m.id) })}><Trash2 className="w-4 h-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={cn('pt-3 border-t flex flex-wrap items-center justify-between gap-2', t.divider)}>
        <button onClick={() => setShowMeetings(s => !s)} className={cn('text-sm', t.link)}>
          {c.meetings_count} reunión(es){c.last_meeting ? ` · última el ${fmtDate(c.last_meeting)}` : ''}
        </button>
        <PButton variant="secondary" icon={CalendarCheck} onClick={() => setMeeting(true)}>Registrar reunión</PButton>
      </div>
      {showMeetings && <MeetingList committee={c} />}

      {adding && <MemberModal committee={c} onClose={() => setAdding(false)} />}
      {meeting && <MeetingModal committee={c} onClose={() => setMeeting(false)} />}
    </PCard>
  )
}

function MeetingList({ committee }: { committee: Committee }) {
  const confirm = useConfirm()
  const t = useTone()
  const { data: rows = [], isLoading } = useMeetings(committee.id)
  const remove = useHrMutation(async (id: string) => hrApi.delete(`/api/hr/sst/committees/${committee.id}/meetings/${id}`), 'Reunión eliminada')
  if (isLoading) return <Loading />
  if (!rows.length) return <p className={cn('text-sm', t.faint)}>Aún no hay reuniones registradas.</p>
  return (
    <ul className="space-y-2">
      {rows.map(m => (
        <li key={m.id} className={cn('rounded-lg p-3', t.softBg)}>
          <div className="flex items-center justify-between gap-2">
            <p className={cn('text-sm font-medium', t.strong)}>{fmtDate(m.meeting_date)} · {m.kind === 'ordinaria' ? 'Ordinaria' : 'Extraordinaria'}</p>
            <div className="flex items-center gap-1">
              {m.has_minutes
                ? <button className={t.iconBtn} title="Ver acta" aria-label="Ver acta" onClick={() => openSignedFile(`/api/hr/sst/meetings/${m.id}/minutes`, 'Abrir acta')}><Download className="w-4 h-4" /></button>
                : <UploadButton url={`/api/hr/sst/meetings/${m.id}/minutes`} label="Acta" success="Acta guardada" />}
              <button className={t.dangerBtn} title="Eliminar" aria-label="Eliminar reunión"
                onClick={() => confirm({ title: '¿Eliminar esta reunión y su acta?', confirmLabel: 'Eliminar', onConfirm: () => remove.mutate(m.id) })}><Trash2 className="w-4 h-4" /></button>
            </div>
          </div>
          {m.summary && <p className={cn('text-xs mt-1 whitespace-pre-line', t.muted)}>{m.summary}</p>}
        </li>
      ))}
    </ul>
  )
}

// ── Accidentes e incidentes ──────────────────────────────────────────────────
function DueCell({ done, due }: { done: string | null; due: string | null }) {
  const t = useTone()
  if (done) return <span className="text-emerald-600 dark:text-emerald-400">{fmtDate(done)}</span>
  if (!due) return <span className={t.faint}>No aplica</span>
  return <span className={due < todayIso() ? 'text-red-600 font-semibold' : 'text-amber-600'}>Antes del {fmtDate(due)}</span>
}

function Incidents() {
  const confirm = useConfirm()
  const t = useTone()
  const [year, setYear] = useState(thisYear)
  const { data: rows = [], isLoading, error } = useIncidents(year)
  const [editing, setEditing] = useState<Incident | 'new' | null>(null)
  const patch = useHrMutation(async (v: { id: string; status: 'open' | 'closed' }) => hrApi.patch(`/api/hr/sst/incidents/${v.id}`, { status: v.status }), 'Registro actualizado')
  const remove = useHrMutation(async (id: string) => hrApi.delete(`/api/hr/sst/incidents/${id}`), 'Registro eliminado')
  if (error) return <QueryError error={error} />

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <YearSelect value={year} onChange={setYear} />
        <PButton icon={Plus} onClick={() => setEditing('new')}>Reportar evento</PButton>
      </div>
      <PCard className="overflow-hidden">
        {isLoading ? <Loading /> : rows.length === 0 ? (
          <EmptyState icon={ClipboardList} title="Sin accidentes ni incidentes registrados"
            text="Registra cada accidente, incidente o enfermedad laboral. Te avisamos los plazos de reporte a la ARL (2 días hábiles) y de investigación (15 días)."
            action={<PButton icon={Plus} onClick={() => setEditing('new')}>Reportar evento</PButton>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className={t.thead}>{['Fecha', 'Evento', 'Trabajador', 'Incapacidad', 'Reporte ARL', 'Investigación', 'Estado', ''].map(h => <th key={h} className={t.th}>{h}</th>)}</tr></thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.id} className={cn('border-b last:border-0 align-top', t.divider)}>
                    <td className={cn('px-4 py-3 whitespace-nowrap', t.muted)}>{fmtDate(r.occurred_on)}</td>
                    <td className="px-4 py-3 min-w-[220px]">
                      <p className={cn('font-medium', t.strong)}>{INCIDENT_KIND_LABELS[r.kind]}{r.severity && <span className={cn('font-normal text-xs', r.severity === 'leve' ? t.faint : 'text-red-500')}> · {SEVERITY_LABELS[r.severity]}</span>}</p>
                      <p className={cn('text-xs line-clamp-2', t.faint)}>{[r.place, r.description].filter(Boolean).join(' — ')}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {r.employee ? <Link to={`/app/hr/employees/${r.employee.id}`} className={t.link}>{fullName(r.employee)}</Link> : <span className={t.faint}>—</span>}
                    </td>
                    <td className={cn('px-4 py-3 whitespace-nowrap', t.muted)}>{r.kind === 'incidente' ? '—' : `${r.lost_days} d`}</td>
                    <td className="px-4 py-3 whitespace-nowrap"><DueCell done={r.arl_reported_on} due={r.arl_due} /></td>
                    <td className="px-4 py-3 whitespace-nowrap"><DueCell done={r.investigation_done_on} due={r.investigation_due} /></td>
                    <td className={cn('px-4 py-3 whitespace-nowrap', r.status === 'closed' ? t.muted : t.strong)}>{r.status === 'closed' ? 'Cerrado' : 'Abierto'}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {r.has_evidence && (
                          <button className={t.iconBtn} title={`Ver soporte (${r.evidence_name ?? ''})`} aria-label="Ver soporte"
                            onClick={() => openSignedFile(`/api/hr/sst/incidents/${r.id}/evidence`, 'Abrir soporte')}><Download className="w-4 h-4" /></button>
                        )}
                        <UploadButton url={`/api/hr/sst/incidents/${r.id}/evidence`} label={r.has_evidence ? 'Reemplazar' : 'FURAT / soporte'} success="Soporte guardado" />
                        <button className={t.iconBtn} title="Editar" aria-label="Editar evento" onClick={() => setEditing(r)}><Pencil className="w-4 h-4" /></button>
                        {r.status === 'open'
                          ? <PButton variant="secondary" className="!px-3 !py-1.5" onClick={() => patch.mutate({ id: r.id, status: 'closed' })}>Cerrar</PButton>
                          : <PButton variant="ghost" className="!px-3 !py-1.5" onClick={() => patch.mutate({ id: r.id, status: 'open' })}>Reabrir</PButton>}
                        <button className={t.dangerBtn} title="Eliminar" aria-label="Eliminar evento"
                          onClick={() => confirm({ title: '¿Eliminar este registro y su soporte?', description: 'No se puede deshacer.', confirmLabel: 'Eliminar', onConfirm: () => remove.mutate(r.id) })}><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PCard>
      {editing && <IncidentModal incident={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  )
}
