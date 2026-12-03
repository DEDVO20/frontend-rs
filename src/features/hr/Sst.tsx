import { useMemo, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, Search, Upload } from 'lucide-react'
import {
  BIPARTITE, COMMITTEE_HINTS, COMMITTEE_LABELS, INCIDENT_KIND_LABELS, MEMBER_ROLE_LABELS, SEVERITY_LABELS, TRAINING_CATEGORY_LABELS,
  fmtDate, fullName, hrApi, useEmployees, useHrMutation, useTraining,
  type Committee, type CommitteeKind, type Incident, type SstAlert, type Training,
} from './api'
import { Field, Modal, PButton, SelectInput, TextArea, TextInput } from './ui'
import { useTone } from './tone'
import { cn } from '@/lib/utils'
import { PageLoader } from '@/components/ui/Spinner'

const todayIso = () => new Date().toISOString().slice(0, 10)
const ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp,.heic,.doc,.docx'

// ── Alertas ──────────────────────────────────────────────────────────────────
export function AlertList({ alerts, empty, onOpen }: { alerts: SstAlert[]; empty?: string; onOpen?: (link: string) => void }) {
  const t = useTone()
  if (!alerts.length) {
    return <p className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="w-4 h-4" />{empty ?? 'Sin pendientes'}</p>
  }
  return (
    <ul className="space-y-2">
      {alerts.map((a, i) => (
        <li key={i} className={cn('flex items-start gap-2 text-sm rounded-lg px-3 py-2',
          a.level === 'danger' ? 'bg-red-500/10 text-red-700 dark:text-red-300' : 'bg-amber-500/10 text-amber-800 dark:text-amber-200')}>
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="font-medium">{a.message}{a.due && <span className="font-normal"> · {a.due < todayIso() ? 'venció' : 'vence'} el {fmtDate(a.due)}</span>}</p>
            {a.source && <p className={cn('text-xs', t.muted)}>{a.source}</p>}
          </div>
          {onOpen && a.link && <button onClick={() => onOpen(a.link!)} className="text-xs font-semibold underline shrink-0">Ver</button>}
        </li>
      ))}
    </ul>
  )
}

/** Botón que sube un archivo (campo "file") al endpoint indicado. */
export function UploadButton({ url, label, success = 'Archivo guardado' }: { url: string; label: string; success?: string }) {
  const ref = useRef<HTMLInputElement>(null)
  const upload = useHrMutation(async (file: File) => {
    const fd = new FormData()
    fd.append('file', file)
    return hrApi.post(url, fd)
  }, success)
  return <>
    <input ref={ref} type="file" className="hidden" accept={ACCEPT}
      onChange={e => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = '' }} />
    <PButton variant="ghost" icon={Upload} loading={upload.isPending} onClick={() => ref.current?.click()}>{label}</PButton>
  </>
}

// ── Selector de colaboradores ────────────────────────────────────────────────
function EmployeeChecklist({ selected, onChange, attended, onAttended }: {
  selected: Set<string>; onChange: (s: Set<string>) => void
  attended?: Set<string>; onAttended?: (s: Set<string>) => void
}) {
  const t = useTone()
  const { data, isLoading } = useEmployees({ status: 'active', limit: '200' })
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const all = data?.data ?? []
    const s = q.trim().toLowerCase()
    return s ? all.filter(e => `${fullName(e)} ${e.position?.name ?? ''} ${e.area?.name ?? ''}`.toLowerCase().includes(s)) : all
  }, [data, q])
  const toggle = (set: Set<string>, id: string, cb: (s: Set<string>) => void) => {
    const next = new Set(set)
    if (next.has(id)) next.delete(id); else next.add(id)
    cb(next)
  }
  if (isLoading) return <div className="py-6 flex justify-center"><PageLoader /></div>

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className={cn('absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4', t.faint)} />
          <TextInput value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar por nombre, cargo o área" className="pl-9" />
        </div>
        <button type="button" className={cn('text-xs', t.link)} onClick={() => onChange(new Set([...selected, ...list.map(e => e.id)]))}>Convocar a todos</button>
        <button type="button" className={cn('text-xs', t.link)} onClick={() => { onChange(new Set()); onAttended?.(new Set()) }}>Quitar todos</button>
      </div>
      <ul className={cn('max-h-64 overflow-y-auto rounded-lg border divide-y', t.divider, t.divideY)}>
        {list.map(e => {
          const on = selected.has(e.id)
          return (
            <li key={e.id} className="flex items-center gap-3 px-3 py-2">
              <label className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer">
                <input type="checkbox" checked={on} onChange={() => {
                  toggle(selected, e.id, onChange)
                  if (on && attended?.has(e.id) && onAttended) toggle(attended, e.id, onAttended)
                }} />
                <span className={cn('text-sm truncate', t.strong)}>{fullName(e)}</span>
                <span className={cn('text-xs truncate', t.faint)}>{e.position?.name ?? ''}</span>
              </label>
              {attended && onAttended && on && (
                <label className={cn('flex items-center gap-1.5 text-xs shrink-0', t.muted)}>
                  <input type="checkbox" checked={attended.has(e.id)} onChange={() => toggle(attended, e.id, onAttended)} />Asistió
                </label>
              )}
            </li>
          )
        })}
        {list.length === 0 && <li className={cn('px-3 py-4 text-sm text-center', t.faint)}>Sin resultados</li>}
      </ul>
      <p className={cn('text-xs', t.faint)}>
        {selected.size} convocado(s){attended ? ` · ${[...attended].filter(id => selected.has(id)).length} asistieron` : ''}
      </p>
    </div>
  )
}

// ── Capacitaciones ───────────────────────────────────────────────────────────
export function TrainingModal({ training, onClose }: { training: Training | null; onClose: () => void }) {
  const [f, setF] = useState({
    title: training?.title ?? '',
    category: training?.category ?? 'sst',
    scheduled_date: training?.scheduled_date ?? todayIso(),
    duration_hours: String(training ? Number(training.duration_hours) : 1),
    facilitator: training?.facilitator ?? '',
    notes: training?.notes ?? '',
  })
  const [invited, setInvited] = useState<Set<string>>(new Set())
  const set = (k: keyof typeof f, v: string) => setF(s => ({ ...s, [k]: v }))
  const save = useHrMutation(async () => {
    const body = { ...f, duration_hours: Number(f.duration_hours) }
    return training
      ? hrApi.patch(`/api/hr/sst/trainings/${training.id}`, body)
      : hrApi.post('/api/hr/sst/trainings', { ...body, employee_ids: [...invited] })
  }, training ? 'Capacitación actualizada' : 'Capacitación programada')
  const ok = f.title.trim().length >= 3 && !!f.scheduled_date && Number(f.duration_hours) > 0

  return (
    <Modal wide title={training ? 'Editar capacitación' : 'Programar capacitación'} onClose={onClose} footer={<>
      <PButton variant="secondary" onClick={onClose}>Cancelar</PButton>
      <PButton disabled={!ok} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Guardar</PButton>
    </>}>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Tema" className="sm:col-span-2">
          <TextInput value={f.title} onChange={e => set('title', e.target.value)} placeholder="Ej. Inducción en seguridad y salud en el trabajo" maxLength={200} />
        </Field>
        <Field label="Tipo">
          <SelectInput value={f.category} onChange={e => set('category', e.target.value)}>
            {Object.entries(TRAINING_CATEGORY_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </SelectInput>
        </Field>
        <Field label="Fecha"><TextInput type="date" value={f.scheduled_date} onChange={e => set('scheduled_date', e.target.value)} /></Field>
        <Field label="Duración (horas)"><TextInput type="number" min={0.5} step={0.5} max={200} value={f.duration_hours} onChange={e => set('duration_hours', e.target.value)} /></Field>
        <Field label="Facilitador (opcional)"><TextInput value={f.facilitator} onChange={e => set('facilitator', e.target.value)} placeholder="Ej. Asesor de la ARL" maxLength={160} /></Field>
        <Field label="Notas (opcional)" className="sm:col-span-2"><TextArea rows={2} value={f.notes} onChange={e => set('notes', e.target.value)} maxLength={4000} /></Field>
        {!training && (
          <div className="sm:col-span-2">
            <p className="text-xs font-semibold mb-2 opacity-70">Convocados</p>
            <EmployeeChecklist selected={invited} onChange={setInvited} />
          </div>
        )}
      </div>
    </Modal>
  )
}

export function AttendanceModal({ trainingId, onClose }: { trainingId: string; onClose: () => void }) {
  const t = useTone()
  const { data, isLoading } = useTraining(trainingId)
  const [state, setState] = useState<{ invited: Set<string>; attended: Set<string> } | null>(null)
  const current = state ?? (data ? {
    invited: new Set(data.attendees.map(a => a.employee_id)),
    attended: new Set(data.attendees.filter(a => a.attended).map(a => a.employee_id)),
  } : null)
  const save = useHrMutation(async () => hrApi.put(`/api/hr/sst/trainings/${trainingId}/attendance`, {
    employee_ids: [...current!.invited], attended_ids: [...current!.attended].filter(id => current!.invited.has(id)),
  }), 'Asistencia guardada')

  return (
    <Modal wide title={data ? `Asistencia · ${data.title}` : 'Asistencia'} onClose={onClose} footer={<>
      <PButton variant="secondary" onClick={onClose}>Cancelar</PButton>
      <PButton disabled={!current} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Guardar asistencia</PButton>
    </>}>
      {isLoading || !current ? <div className="py-10 flex justify-center"><PageLoader /></div> : <>
        <p className={cn('text-sm mb-3', t.muted)}>
          Marca quiénes asistieron. Al guardar con asistentes, la capacitación queda como realizada y los demás convocados como ausentes.
          Sube la lista de asistencia firmada como evidencia desde la tabla.
        </p>
        <EmployeeChecklist
          selected={current.invited} onChange={invited => setState({ ...current, invited })}
          attended={current.attended} onAttended={attended => setState({ ...current, attended })} />
      </>}
    </Modal>
  )
}

// ── Comités ──────────────────────────────────────────────────────────────────
export function CommitteeModal({ existing, recommended, onClose }: { existing: CommitteeKind[]; recommended: CommitteeKind; onClose: () => void }) {
  const t = useTone()
  const available = (Object.keys(COMMITTEE_LABELS) as CommitteeKind[]).filter(k => !existing.includes(k))
  const [kind, setKind] = useState<CommitteeKind>(available.includes(recommended) ? recommended : available[0] ?? 'brigada')
  const [start, setStart] = useState(todayIso())
  const [notes, setNotes] = useState('')
  const save = useHrMutation(async () => hrApi.post('/api/hr/sst/committees', { kind, period_start: start, notes }), 'Comité registrado')

  return (
    <Modal title="Registrar comité" onClose={onClose} footer={<>
      <PButton variant="secondary" onClick={onClose}>Cancelar</PButton>
      <PButton disabled={!available.length} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Registrar</PButton>
    </>}>
      <div className="space-y-4">
        <Field label="Tipo" hint={COMMITTEE_HINTS[kind]}>
          <SelectInput value={kind} onChange={e => setKind(e.target.value as CommitteeKind)}>
            {available.map(k => <option key={k} value={k}>{COMMITTEE_LABELS[k]}{k === recommended ? ' (recomendado)' : ''}</option>)}
          </SelectInput>
        </Field>
        <Field label="Inicio del periodo" hint={kind === 'brigada' ? undefined : 'El periodo dura 2 años; puedes ajustarlo después.'}>
          <TextInput type="date" value={start} onChange={e => setStart(e.target.value)} />
        </Field>
        <Field label="Notas (opcional)"><TextArea rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Ej. Acta de elección del 1 de diciembre" /></Field>
        {!available.length && <p className={cn('text-sm', t.muted)}>Ya hay un comité vigente de cada tipo.</p>}
      </div>
    </Modal>
  )
}

export function MemberModal({ committee, onClose }: { committee: Committee; onClose: () => void }) {
  const { data } = useEmployees({ status: 'active', limit: '200' })
  const bipartite = BIPARTITE.includes(committee.kind)
  const roles = committee.kind === 'vigia' ? ['vigia'] : committee.kind === 'brigada' ? ['lider', 'brigadista'] : ['presidente', 'secretario', 'miembro']
  const [f, setF] = useState({ employee_id: '', role: roles.at(-1)!, representation: 'trabajadores', seat: 'principal' })
  const set = (k: keyof typeof f, v: string) => setF(s => ({ ...s, [k]: v }))
  const taken = new Set(committee.members.map(m => m.employee_id))
  const save = useHrMutation(async () => hrApi.post(`/api/hr/sst/committees/${committee.id}/members`, {
    ...f, representation: bipartite ? f.representation : null,
  }), 'Miembro agregado')

  return (
    <Modal title={`Agregar miembro · ${committee.label}`} onClose={onClose} footer={<>
      <PButton variant="secondary" onClick={onClose}>Cancelar</PButton>
      <PButton disabled={!f.employee_id} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Agregar</PButton>
    </>}>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Colaborador" className="sm:col-span-2">
          <SelectInput value={f.employee_id} onChange={e => set('employee_id', e.target.value)}>
            <option value="">Elige un colaborador</option>
            {(data?.data ?? []).filter(e => !taken.has(e.id)).map(e => <option key={e.id} value={e.id}>{fullName(e)}{e.position ? ` · ${e.position.name}` : ''}</option>)}
          </SelectInput>
        </Field>
        <Field label="Rol">
          <SelectInput value={f.role} onChange={e => set('role', e.target.value)}>
            {roles.map(r => <option key={r} value={r}>{MEMBER_ROLE_LABELS[r]}</option>)}
          </SelectInput>
        </Field>
        <Field label="Calidad">
          <SelectInput value={f.seat} onChange={e => set('seat', e.target.value)}>
            <option value="principal">Principal</option>
            <option value="suplente">Suplente</option>
          </SelectInput>
        </Field>
        {bipartite && (
          <Field label="Representa a" className="sm:col-span-2" hint="El empleador designa sus representantes; los de los trabajadores se eligen por votación.">
            <SelectInput value={f.representation} onChange={e => set('representation', e.target.value)}>
              <option value="trabajadores">Los trabajadores</option>
              <option value="empleador">El empleador</option>
            </SelectInput>
          </Field>
        )}
      </div>
    </Modal>
  )
}

export function MeetingModal({ committee, onClose }: { committee: Committee; onClose: () => void }) {
  const [f, setF] = useState({ meeting_date: todayIso(), kind: 'ordinaria', summary: '' })
  const [file, setFile] = useState<File | null>(null)
  const save = useHrMutation(async () => {
    const fd = new FormData()
    Object.entries(f).forEach(([k, v]) => fd.append(k, v))
    if (file) fd.append('file', file)
    return hrApi.post(`/api/hr/sst/committees/${committee.id}/meetings`, fd)
  }, 'Reunión registrada')

  return (
    <Modal title={`Registrar reunión · ${committee.label}`} onClose={onClose} footer={<>
      <PButton variant="secondary" onClick={onClose}>Cancelar</PButton>
      <PButton disabled={!f.meeting_date} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Guardar</PButton>
    </>}>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Fecha"><TextInput type="date" max={todayIso()} value={f.meeting_date} onChange={e => setF(s => ({ ...s, meeting_date: e.target.value }))} /></Field>
        <Field label="Tipo">
          <SelectInput value={f.kind} onChange={e => setF(s => ({ ...s, kind: e.target.value }))}>
            <option value="ordinaria">Ordinaria</option>
            <option value="extraordinaria">Extraordinaria</option>
          </SelectInput>
        </Field>
        <Field label="Temas y compromisos" className="sm:col-span-2">
          <TextArea rows={4} value={f.summary} onChange={e => setF(s => ({ ...s, summary: e.target.value }))} maxLength={8000} />
        </Field>
        <Field label="Acta (opcional)" className="sm:col-span-2" hint="PDF, Word o imagen, hasta 10 MB">
          <input type="file" accept={ACCEPT} onChange={e => setFile(e.target.files?.[0] ?? null)} className="text-sm" />
        </Field>
      </div>
    </Modal>
  )
}

// ── Accidentes e incidentes ──────────────────────────────────────────────────
export function IncidentModal({ incident, onClose }: { incident: Incident | null; onClose: () => void }) {
  const t = useTone()
  const { data } = useEmployees({ status: 'all', limit: '200' })
  const [f, setF] = useState({
    kind: incident?.kind ?? 'accidente',
    employee_id: incident?.employee_id ?? '',
    occurred_on: incident?.occurred_on ?? todayIso(),
    place: incident?.place ?? '',
    description: incident?.description ?? '',
    severity: incident?.severity ?? 'leve',
    lost_days: String(incident?.lost_days ?? 0),
    arl_reported_on: incident?.arl_reported_on ?? '',
    arl_report_number: incident?.arl_report_number ?? '',
    investigation_done_on: incident?.investigation_done_on ?? '',
    root_causes: incident?.root_causes ?? '',
    actions: incident?.actions ?? '',
  })
  const set = (k: keyof typeof f, v: string) => setF(s => ({ ...s, [k]: v }))
  const isIncident = f.kind === 'incidente'
  const save = useHrMutation(async () => {
    const body = {
      ...f, lost_days: isIncident ? 0 : Number(f.lost_days) || 0, employee_id: f.employee_id || null,
      severity: isIncident ? null : f.severity,
      arl_reported_on: isIncident ? null : f.arl_reported_on || null, arl_report_number: isIncident ? null : f.arl_report_number,
      investigation_done_on: f.investigation_done_on || null,
    }
    return incident ? hrApi.patch(`/api/hr/sst/incidents/${incident.id}`, body) : hrApi.post('/api/hr/sst/incidents', body)
  }, incident ? 'Registro actualizado' : 'Evento registrado')
  const ok = f.description.trim().length >= 3 && !!f.occurred_on && (isIncident || !!f.employee_id)

  return (
    <Modal wide title={incident ? 'Editar evento' : 'Reportar accidente o incidente'} onClose={onClose} footer={<>
      <PButton variant="secondary" onClick={onClose}>Cancelar</PButton>
      <PButton disabled={!ok} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Guardar</PButton>
    </>}>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Tipo" hint={isIncident ? 'Suceso que pudo causar lesión pero no la causó. Se investiga, no se reporta a la ARL.' : 'Se reporta a la ARL dentro de los 2 días hábiles siguientes.'}>
          <SelectInput value={f.kind} onChange={e => set('kind', e.target.value)}>
            {Object.entries(INCIDENT_KIND_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </SelectInput>
        </Field>
        <Field label={isIncident ? 'Trabajador involucrado (opcional)' : 'Trabajador afectado'}>
          <SelectInput value={f.employee_id} onChange={e => set('employee_id', e.target.value)}>
            <option value="">{isIncident ? 'Ninguno' : 'Elige un colaborador'}</option>
            {(data?.data ?? []).map(e => <option key={e.id} value={e.id}>{fullName(e)}</option>)}
          </SelectInput>
        </Field>
        <Field label="Fecha del evento"><TextInput type="date" max={todayIso()} value={f.occurred_on} onChange={e => set('occurred_on', e.target.value)} /></Field>
        <Field label="Lugar (opcional)"><TextInput value={f.place} onChange={e => set('place', e.target.value)} placeholder="Ej. Bodega, escaleras del piso 2" maxLength={200} /></Field>
        <Field label="¿Qué pasó?" className="sm:col-span-2"><TextArea rows={3} value={f.description} onChange={e => set('description', e.target.value)} maxLength={4000} /></Field>
        {!isIncident && <>
          <Field label="Gravedad">
            <SelectInput value={f.severity} onChange={e => set('severity', e.target.value)}>
              {Object.entries(SEVERITY_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </SelectInput>
          </Field>
          <Field label="Días de incapacidad"><TextInput type="number" min={0} value={f.lost_days} onChange={e => set('lost_days', e.target.value)} /></Field>
          <p className={cn('sm:col-span-2', t.section)}>Reporte a la ARL</p>
          <Field label="Fecha del reporte"><TextInput type="date" min={f.occurred_on} max={todayIso()} value={f.arl_reported_on} onChange={e => set('arl_reported_on', e.target.value)} /></Field>
          <Field label="Número de radicado (opcional)"><TextInput value={f.arl_report_number} onChange={e => set('arl_report_number', e.target.value)} maxLength={60} /></Field>
        </>}
        <p className={cn('sm:col-span-2', t.section)}>Investigación (dentro de los 15 días siguientes)</p>
        <Field label="Fecha de la investigación"><TextInput type="date" min={f.occurred_on} max={todayIso()} value={f.investigation_done_on} onChange={e => set('investigation_done_on', e.target.value)} /></Field>
        <div />
        <Field label="Causas" className="sm:col-span-2"><TextArea rows={2} value={f.root_causes} onChange={e => set('root_causes', e.target.value)} maxLength={4000} /></Field>
        <Field label="Acciones correctivas y preventivas" className="sm:col-span-2"><TextArea rows={2} value={f.actions} onChange={e => set('actions', e.target.value)} maxLength={4000} /></Field>
      </div>
    </Modal>
  )
}
