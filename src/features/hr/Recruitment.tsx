import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Download, ExternalLink, Globe, Mail, Phone, Star, Trash2, Upload, UserCheck } from 'lucide-react'
import { toast } from 'sonner'
import {
  CONTRACT_LABELS, DOC_TYPES, MODALITY_LABELS, STAGES, STAGE_LABELS, VACANCY_STATUS_LABELS,
  apiError, fmtDate, fmtMoney, fullName, hrApi, useAreas, useCandidate, useCanSeeSalary, useHrMutation, usePositions,
  type Candidate, type Stage, type Vacancy, type VacancyStatus,
} from './api'
import { Avatar, Field, Modal, PButton, SelectInput, TextArea, TextInput } from './ui'
import { useTone } from './tone'
import { cn } from '@/lib/utils'
import { PageLoader } from '@/components/ui/Spinner'
import { useConfirm } from '@/components/ui/ConfirmDialog'

const todayIso = () => new Date().toISOString().slice(0, 10)
const initialsOf = (c: { first_name: string; last_name: string }) => `${c.first_name[0] ?? ''}${c.last_name[0] ?? ''}`.toUpperCase()
const numOrNull = (v: string) => (v.trim() === '' ? null : Number(v))

// ── Calificación ─────────────────────────────────────────────────────────────
export function Stars({ value, onChange, size = 'sm' }: { value: number | null; onChange?: (v: number | null) => void; size?: 'sm' | 'md' }) {
  const cls = size === 'md' ? 'w-5 h-5' : 'w-3.5 h-3.5'
  return (
    <div className="flex items-center gap-0.5" aria-label={value ? `${value} de 5` : 'Sin calificar'}>
      {[1, 2, 3, 4, 5].map(n => {
        const on = (value ?? 0) >= n
        const icon = <Star className={cn(cls, on ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-white/20')} />
        return onChange
          ? <button key={n} type="button" onClick={() => onChange(value === n ? null : n)} aria-label={`Calificar ${n}`} className="p-0.5">{icon}</button>
          : <span key={n}>{icon}</span>
      })}
    </div>
  )
}

// ── Vacante ──────────────────────────────────────────────────────────────────
export function VacancyModal({ vacancy, onClose, onSaved }: { vacancy: Vacancy | null; onClose: () => void; onSaved?: (v: Vacancy) => void }) {
  const t = useTone()
  const { data: positions = [] } = usePositions()
  const { data: areas = [] } = useAreas()
  const [f, setF] = useState({
    title: vacancy?.title ?? '',
    position_id: vacancy?.position_id ?? '',
    area_id: vacancy?.area_id ?? '',
    city: vacancy?.city ?? '',
    modality: vacancy?.modality ?? 'presencial',
    contract_type: vacancy?.contract_type ?? 'indefinido',
    openings: String(vacancy?.openings ?? 1),
    salary_min: vacancy?.salary_min != null ? String(Number(vacancy.salary_min)) : '',
    salary_max: vacancy?.salary_max != null ? String(Number(vacancy.salary_max)) : '',
    show_salary: vacancy?.show_salary ?? false,
    closes_at: vacancy?.closes_at ?? '',
    description: vacancy?.description ?? '',
    requirements: vacancy?.requirements ?? '',
    status: (vacancy?.status ?? 'open') as VacancyStatus,
  })
  const set = <K extends keyof typeof f>(k: K, val: (typeof f)[K]) => setF(s => ({ ...s, [k]: val }))
  const onPosition = (id: string) => {
    const p = positions.find(x => x.id === id)
    setF(s => ({ ...s, position_id: id, area_id: p?.area_id ?? s.area_id, title: s.title || p?.name || '' }))
  }

  const save = useHrMutation(async () => {
    const body = {
      ...f, openings: Number(f.openings) || 1,
      salary_min: numOrNull(f.salary_min), salary_max: numOrNull(f.salary_max),
    }
    const { data } = vacancy
      ? await hrApi.patch<Vacancy>(`/api/hr/vacancies/${vacancy.id}`, body)
      : await hrApi.post<Vacancy>('/api/hr/vacancies', body)
    return data
  }, vacancy ? 'Vacante actualizada' : 'Vacante creada')

  return (
    <Modal wide title={vacancy ? 'Editar vacante' : 'Nueva vacante'} onClose={onClose} footer={<>
      <PButton variant="secondary" onClick={onClose}>Cancelar</PButton>
      <PButton disabled={f.title.trim().length < 3} loading={save.isPending}
        onClick={() => save.mutate(undefined, { onSuccess: v => { onSaved?.(v); onClose() } })}>Guardar</PButton>
    </>}>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Cargo (opcional)" hint="Toma el área del cargo">
          <SelectInput value={f.position_id} onChange={e => onPosition(e.target.value)}>
            <option value="">Sin cargo del organigrama</option>
            {positions.filter(p => p.active).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </SelectInput>
        </Field>
        <Field label="Área">
          <SelectInput value={f.area_id} onChange={e => set('area_id', e.target.value)}>
            <option value="">Sin área</option>
            {areas.filter(a => a.active).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </SelectInput>
        </Field>
        <Field label="Nombre de la vacante" className="sm:col-span-2">
          <TextInput value={f.title} onChange={e => set('title', e.target.value)} placeholder="Ej. Analista contable" maxLength={160} />
        </Field>
        <Field label="Ciudad"><TextInput value={f.city} onChange={e => set('city', e.target.value)} maxLength={80} /></Field>
        <Field label="Modalidad">
          <SelectInput value={f.modality} onChange={e => set('modality', e.target.value)}>
            {Object.entries(MODALITY_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </SelectInput>
        </Field>
        <Field label="Tipo de contrato">
          <SelectInput value={f.contract_type} onChange={e => set('contract_type', e.target.value as Vacancy['contract_type'])}>
            {Object.entries(CONTRACT_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </SelectInput>
        </Field>
        <Field label="Número de vacantes"><TextInput type="number" min={1} max={999} value={f.openings} onChange={e => set('openings', e.target.value)} /></Field>
        <Field label="Salario desde"><TextInput type="number" min={0} value={f.salary_min} onChange={e => set('salary_min', e.target.value)} /></Field>
        <Field label="Salario hasta"><TextInput type="number" min={0} value={f.salary_max} onChange={e => set('salary_max', e.target.value)} /></Field>
        <label className={cn('flex items-center gap-2 text-sm sm:col-span-2', t.strong)}>
          <input type="checkbox" checked={f.show_salary} onChange={e => set('show_salary', e.target.checked)} />
          Mostrar el rango salarial en el link público
        </label>
        <Field label="Recibir postulaciones hasta (opcional)"><TextInput type="date" min={todayIso()} value={f.closes_at} onChange={e => set('closes_at', e.target.value)} /></Field>
        <Field label="Estado">
          <SelectInput value={f.status} onChange={e => set('status', e.target.value as VacancyStatus)}>
            {Object.entries(VACANCY_STATUS_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </SelectInput>
        </Field>
        <Field label="Descripción del cargo" className="sm:col-span-2">
          <TextArea rows={4} value={f.description} onChange={e => set('description', e.target.value)} maxLength={8000}
            placeholder="Qué hará la persona, con quién trabaja, beneficios…" />
        </Field>
        <Field label="Requisitos" className="sm:col-span-2">
          <TextArea rows={3} value={f.requirements} onChange={e => set('requirements', e.target.value)} maxLength={8000}
            placeholder="Formación, experiencia, conocimientos…" />
        </Field>
      </div>
    </Modal>
  )
}

// ── Candidato manual ─────────────────────────────────────────────────────────
export function AddCandidateModal({ vacancyId, onClose }: { vacancyId: string; onClose: () => void }) {
  const [f, setF] = useState({ first_name: '', last_name: '', email: '', phone: '', city: '', linkedin_url: '', message: '' })
  const [file, setFile] = useState<File | null>(null)
  const set = (k: keyof typeof f, v: string) => setF(s => ({ ...s, [k]: v }))
  const save = useHrMutation(async () => {
    const fd = new FormData()
    Object.entries(f).forEach(([k, v]) => fd.append(k, v))
    if (file) fd.append('file', file)
    return hrApi.post(`/api/hr/vacancies/${vacancyId}/candidates`, fd)
  }, 'Candidato agregado')
  const ok = f.first_name.trim() && f.last_name.trim() && /\S+@\S+\.\S+/.test(f.email)

  return (
    <Modal title="Agregar candidato" onClose={onClose} footer={<>
      <PButton variant="secondary" onClick={onClose}>Cancelar</PButton>
      <PButton disabled={!ok} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Agregar</PButton>
    </>}>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Nombres"><TextInput value={f.first_name} onChange={e => set('first_name', e.target.value)} /></Field>
        <Field label="Apellidos"><TextInput value={f.last_name} onChange={e => set('last_name', e.target.value)} /></Field>
        <Field label="Correo"><TextInput type="email" value={f.email} onChange={e => set('email', e.target.value)} /></Field>
        <Field label="Celular"><TextInput value={f.phone} onChange={e => set('phone', e.target.value)} /></Field>
        <Field label="Ciudad"><TextInput value={f.city} onChange={e => set('city', e.target.value)} /></Field>
        <Field label="LinkedIn (opcional)"><TextInput value={f.linkedin_url} onChange={e => set('linkedin_url', e.target.value)} placeholder="https://" /></Field>
        <Field label="Hoja de vida (opcional)" className="sm:col-span-2" hint="PDF, Word o imagen, hasta 10 MB">
          <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,.doc,.docx" onChange={e => setFile(e.target.files?.[0] ?? null)} className="text-sm" />
        </Field>
        <Field label="Notas de origen (opcional)" className="sm:col-span-2">
          <TextArea rows={2} value={f.message} onChange={e => set('message', e.target.value)} placeholder="Ej. Referido por…" />
        </Field>
      </div>
    </Modal>
  )
}

// ── Contratar ────────────────────────────────────────────────────────────────
function HireModal({ candidate, vacancy, onClose }: { candidate: Candidate; vacancy: Vacancy; onClose: () => void }) {
  const t = useTone()
  const navigate = useNavigate()
  const canSeeSalary = useCanSeeSalary()
  const [f, setF] = useState({
    document_type: candidate.document_type ?? 'CC',
    document_number: candidate.document_number ?? '',
    hire_date: todayIso(),
    contract_type: vacancy.contract_type,
    contract_end_date: '',
    salary: '',
    close_vacancy: (vacancy.funnel?.hired ?? 0) + 1 >= vacancy.openings,
  })
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF(s => ({ ...s, [k]: v }))
  const hire = useHrMutation(async () => {
    const { data } = await hrApi.post<{ employee_id: string; cv_copied: boolean }>(`/api/hr/candidates/${candidate.id}/hire`, {
      ...f, contract_end_date: f.contract_end_date || null, salary: canSeeSalary ? numOrNull(f.salary) : null,
    })
    return data
  }, `${fullName(candidate)} ya es colaborador`)
  const ok = /^[A-Za-z0-9-]{3,20}$/.test(f.document_number) && !!f.hire_date && (f.contract_type !== 'fijo' || !!f.contract_end_date)

  return (
    <Modal title={`Contratar a ${fullName(candidate)}`} onClose={onClose} footer={<>
      <PButton variant="secondary" onClick={onClose}>Cancelar</PButton>
      <PButton icon={UserCheck} disabled={!ok} loading={hire.isPending}
        onClick={() => hire.mutate(undefined, { onSuccess: d => navigate(`/app/hr/employees/${d.employee_id}`) })}>Crear colaborador</PButton>
    </>}>
      <div className="grid sm:grid-cols-2 gap-4">
        <p className={cn('sm:col-span-2 text-sm', t.muted)}>
          Se crea su ficha con los datos de la postulación{candidate.has_cv ? ' y la hoja de vida pasa a sus documentos' : ''}.
          Después puedes iniciar su vinculación desde la ficha.
        </p>
        <Field label="Tipo de documento">
          <SelectInput value={f.document_type} onChange={e => set('document_type', e.target.value)}>
            {DOC_TYPES.map(d => <option key={d} value={d}>{d}</option>)}
          </SelectInput>
        </Field>
        <Field label="Número de documento"><TextInput value={f.document_number} onChange={e => set('document_number', e.target.value.trim())} /></Field>
        <Field label="Fecha de ingreso"><TextInput type="date" value={f.hire_date} onChange={e => set('hire_date', e.target.value)} /></Field>
        <Field label="Tipo de contrato">
          <SelectInput value={f.contract_type} onChange={e => set('contract_type', e.target.value as Vacancy['contract_type'])}>
            {Object.entries(CONTRACT_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </SelectInput>
        </Field>
        {f.contract_type === 'fijo' && (
          <Field label="Fecha de terminación"><TextInput type="date" min={f.hire_date} value={f.contract_end_date} onChange={e => set('contract_end_date', e.target.value)} /></Field>
        )}
        {canSeeSalary && (
          <Field label="Salario (opcional)"><TextInput type="number" min={0} value={f.salary} onChange={e => set('salary', e.target.value)} /></Field>
        )}
        <label className={cn('flex items-center gap-2 text-sm sm:col-span-2', t.strong)}>
          <input type="checkbox" checked={f.close_vacancy} onChange={e => set('close_vacancy', e.target.checked)} />
          Cerrar la vacante (deja de recibir postulaciones)
        </label>
      </div>
    </Modal>
  )
}

// ── Ficha del candidato ──────────────────────────────────────────────────────
export function CandidateModal({ candidateId, vacancy, onClose }: { candidateId: string; vacancy: Vacancy; onClose: () => void }) {
  const confirm = useConfirm()
  const t = useTone()
  const { data: c, isLoading } = useCandidate(candidateId)
  const [note, setNote] = useState('')
  const [hiring, setHiring] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const patch = useHrMutation(async (body: Record<string, unknown>) => hrApi.patch(`/api/hr/candidates/${candidateId}`, body))
  const addNote = useHrMutation(async () => hrApi.post(`/api/hr/candidates/${candidateId}/notes`, { body: note }), 'Nota guardada')
  const uploadCv = useHrMutation(async (file: File) => {
    const fd = new FormData()
    fd.append('file', file)
    return hrApi.post(`/api/hr/candidates/${candidateId}/cv`, fd)
  }, 'Hoja de vida guardada')
  const remove = useHrMutation(async () => hrApi.delete(`/api/hr/candidates/${candidateId}`), 'Candidato eliminado')

  const openCv = async () => {
    try {
      const { data } = await hrApi.get<{ url: string }>(`/api/hr/candidates/${candidateId}/cv`)
      const w = window.open(data.url, '_blank', 'noopener')
      if (!w) toast('La ventana emergente fue bloqueada', { action: { label: 'Abrir hoja de vida', onClick: () => window.open(data.url, '_blank', 'noopener') } })
    } catch (e) { toast.error(apiError(e, 'No se pudo abrir la hoja de vida')) }
  }
  const moveTo = (stage: Stage) => {
    if (stage === 'rejected') {
      confirm({
        title: `¿Descartar a ${c ? fullName(c) : 'este candidato'}?`,
        type: 'warning',
        confirmLabel: 'Descartar',
        input: { label: 'Motivo del descarte (opcional, solo lo ve el equipo)' },
        onConfirm: reason => patch.mutate({ stage, rejection_reason: reason || null }),
      })
    } else patch.mutate({ stage })
  }

  if (hiring && c) return <HireModal candidate={c} vacancy={vacancy} onClose={() => setHiring(false)} />

  return (
    <Modal wide title={c ? fullName(c) : 'Candidato'} onClose={onClose}>
      {isLoading || !c ? <div className="py-10 flex justify-center"><PageLoader /></div> : (
        <div className="grid md:grid-cols-[1fr_1.1fr] gap-6">
          <div className="space-y-4 min-w-0">
            <div className="flex items-center gap-3">
              <Avatar text={initialsOf(c)} />
              <div className="min-w-0">
                <p className={cn('font-semibold truncate', t.strong)}>{fullName(c)}</p>
                <p className={cn('text-xs', t.faint)}>
                  {c.source === 'link' ? 'Se postuló por el link' : 'Registrado por el equipo'} · {fmtDate(c.created_at)}
                </p>
              </div>
            </div>
            <ul className={cn('space-y-1.5 text-sm', t.body)}>
              <li className="flex items-center gap-2"><Mail className={cn('w-4 h-4', t.faint)} /><a href={`mailto:${c.email}`} className={t.link}>{c.email}</a></li>
              {c.phone && <li className="flex items-center gap-2"><Phone className={cn('w-4 h-4', t.faint)} />{c.phone}</li>}
              {c.linkedin_url && (
                <li className="flex items-center gap-2"><Globe className={cn('w-4 h-4', t.faint)} />
                  <a href={c.linkedin_url} target="_blank" rel="noopener noreferrer" className={cn('truncate', t.link)}>Perfil de LinkedIn</a></li>
              )}
            </ul>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              {[
                ['Ciudad', c.city ?? '—'],
                ['Documento', c.document_number ? `${c.document_type ?? ''} ${c.document_number}` : '—'],
                ['Aspiración salarial', c.expected_salary != null ? fmtMoney(c.expected_salary) : '—'],
                ['En la etapa desde', fmtDate(c.stage_changed_at)],
              ].map(([k, val]) => (
                <div key={k}><dt className={cn('text-xs', t.faint)}>{k}</dt><dd className={t.strong}>{val}</dd></div>
              ))}
            </dl>
            {c.message && (
              <div>
                <p className={cn('text-xs mb-1', t.faint)}>{c.source === 'link' ? 'Mensaje del candidato' : 'Notas de origen'}</p>
                <p className={cn('text-sm whitespace-pre-line rounded-lg p-3', t.softBg, t.body)}>{c.message}</p>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {c.has_cv && <PButton variant="secondary" icon={Download} onClick={openCv}>Hoja de vida</PButton>}
              {c.stage !== 'hired' && <>
                <input ref={fileRef} type="file" className="hidden" accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,.doc,.docx"
                  onChange={e => { const f = e.target.files?.[0]; if (f) uploadCv.mutate(f); e.target.value = '' }} />
                <PButton variant="ghost" icon={Upload} loading={uploadCv.isPending} onClick={() => fileRef.current?.click()}>
                  {c.has_cv ? 'Reemplazar' : 'Subir hoja de vida'}
                </PButton>
              </>}
            </div>
            {c.consent_at && <p className={cn('text-xs', t.faint)}>Autorizó el tratamiento de datos el {fmtDate(c.consent_at)}.</p>}
          </div>

          <div className="space-y-4 min-w-0">
            {c.stage === 'hired' ? (
              <div className="rounded-lg p-3 bg-emerald-500/10 text-sm text-emerald-700 dark:text-emerald-300">
                Contratado.{c.employee_id && <> <Link to={`/app/hr/employees/${c.employee_id}`} className="font-semibold underline">Ver ficha del colaborador</Link></>}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 items-end">
                <Field label="Etapa">
                  <SelectInput value={c.stage} disabled={patch.isPending} onChange={e => moveTo(e.target.value as Stage)}>
                    {STAGES.filter(s => s !== 'hired').map(s => <option key={s} value={s}>{STAGE_LABELS[s]}</option>)}
                  </SelectInput>
                </Field>
                <div className="flex flex-col gap-1.5">
                  <span className={cn('text-xs font-semibold', t.muted)}>Calificación</span>
                  <Stars size="md" value={c.rating} onChange={r => patch.mutate({ rating: r })} />
                </div>
                {c.stage === 'rejected' && c.rejection_reason && (
                  <p className="col-span-2 text-xs text-red-600">Motivo del descarte: {c.rejection_reason}</p>
                )}
                {c.stage !== 'rejected' && (
                  <PButton icon={UserCheck} className="col-span-2" onClick={() => setHiring(true)}>Contratar</PButton>
                )}
              </div>
            )}

            <div>
              <p className={cn('text-xs font-semibold mb-2', t.muted)}>Notas y movimientos</p>
              <div className="flex gap-2 mb-3">
                <TextInput value={note} onChange={e => setNote(e.target.value)} placeholder="Ej. Buena entrevista, pedir referencias"
                  onKeyDown={e => { if (e.key === 'Enter' && note.trim()) addNote.mutate(undefined, { onSuccess: () => setNote('') }) }} />
                <PButton variant="secondary" disabled={!note.trim()} loading={addNote.isPending}
                  onClick={() => addNote.mutate(undefined, { onSuccess: () => setNote('') })}>Agregar</PButton>
              </div>
              <ul className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {c.events.map(e => (
                  <li key={e.id} className={cn('text-sm border-l-2 pl-3', e.kind === 'note' ? 'border-amber-400' : t.bo ? 'border-slate-200' : 'border-navy-900/15 dark:border-white/15')}>
                    <p className={t.strong}>
                      {e.kind === 'note' ? e.body
                        : e.kind === 'stage' ? <>Pasó de {STAGE_LABELS[e.from_stage!]} a <strong>{STAGE_LABELS[e.to_stage!]}</strong>{e.body && ` — ${e.body}`}</>
                        : e.kind === 'hired' ? <strong>Contratado</strong>
                        : e.body}
                    </p>
                    <p className={cn('text-xs', t.faint)}>{e.author?.full_name ?? (e.kind === 'created' && c.source === 'link' ? 'Candidato' : 'Sistema')} · {new Date(e.created_at).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })}</p>
                  </li>
                ))}
              </ul>
            </div>

            {c.stage !== 'hired' && (
              <button onClick={() => confirm({
                title: `¿Eliminar a ${fullName(c)}?`,
                description: 'Se borran sus datos y su hoja de vida. No se puede deshacer.',
                confirmLabel: 'Eliminar',
                onConfirm: () => remove.mutate(undefined, { onSuccess: onClose }),
              })}
                className="inline-flex items-center gap-1.5 text-xs text-red-500 hover:underline">
                <Trash2 className="w-3.5 h-3.5" />Eliminar candidato y sus datos
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}

const STATUS_CLS: Record<VacancyStatus, string> = {
  draft: 'bg-slate-500/10 text-slate-600 dark:text-cream-100/60',
  open: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  paused: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  closed: 'bg-slate-500/10 text-slate-500 dark:text-cream-100/50',
}

export function VacancyStatusBadge({ status }: { status: VacancyStatus }) {
  return <span className={cn('inline-flex px-2 py-0.5 rounded-full text-xs font-medium', STATUS_CLS[status])}>{VACANCY_STATUS_LABELS[status]}</span>
}

export function OpenPublicLink({ slug }: { slug: string }) {
  const t = useTone()
  return (
    <a href={`/empleo/${slug}`} target="_blank" rel="noopener noreferrer" className={cn('inline-flex items-center gap-1 text-sm', t.link)}>
      <ExternalLink className="w-4 h-4" />Ver como candidato
    </a>
  )
}
