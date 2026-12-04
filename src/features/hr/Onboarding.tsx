import { useRef, useState } from 'react'
import { Check, ClipboardCheck, Copy, Download, Link2, Mail, RotateCcw, Upload, X } from 'lucide-react'
import { toast } from 'sonner'
import {
  DOC_CATEGORY_LABELS, apiError, fmtDate, hrApi, onboardingAlert, useEmployeeOnboarding, useHrMutation, useOnboardingTemplate,
  type Employee, type Onboarding, type OnboardingItem, type OnboardingItemStatus,
} from './api'
import { EmptyState, Field, Modal, PButton, TextInput } from './ui'
import { useTone } from './tone'
import { cn } from '@/lib/utils'
import { PageLoader } from '@/components/ui/Spinner'
import { useConfirm } from '@/components/ui/ConfirmDialog'

const todayIso = () => new Date().toISOString().slice(0, 10)
const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function ProgressBar({ percent, alert, className }: { percent: number; alert?: boolean; className?: string }) {
  const t = useTone()
  const color = percent === 100 ? 'bg-emerald-500' : alert ? 'bg-red-500' : t.bo ? 'bg-primary-500' : 'bg-brand-500'
  return (
    <div className={cn('h-2 rounded-full overflow-hidden', t.bo ? 'bg-slate-100' : 'bg-navy-900/10 dark:bg-white/10', className)}>
      <div className={cn('h-full rounded-full transition-all', color)} style={{ width: `${percent}%` }} />
    </div>
  )
}

const STATUS_LABEL: Record<OnboardingItemStatus, string> = {
  pending: 'Pendiente', submitted: 'Por revisar', approved: 'Aprobado', rejected: 'Rechazado', done: 'Hecho',
}

function ItemStatus({ status }: { status: OnboardingItemStatus }) {
  const t = useTone()
  const tone = status === 'approved' || status === 'done' ? 'green' : status === 'submitted' ? 'blue' : status === 'rejected' ? 'red' : 'gray'
  const cls: Record<string, string> = t.bo ? {
    green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20', blue: 'bg-primary-50 text-primary-700 ring-primary-600/20',
    red: 'bg-red-50 text-red-700 ring-red-600/20', gray: 'bg-slate-50 text-slate-500 ring-slate-500/20',
  } : {
    green: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-transparent', blue: 'bg-brand-500/15 text-brand-700 dark:text-brand-200 ring-transparent',
    red: 'bg-red-500/15 text-red-700 dark:text-red-300 ring-transparent', gray: 'bg-navy-900/5 text-navy-900/60 dark:bg-white/10 dark:text-cream-100/60 ring-transparent',
  }
  return <span className={cn('inline-flex px-2 py-0.5 text-xs font-medium rounded-full ring-1 ring-inset whitespace-nowrap', cls[tone])}>{STATUS_LABEL[status]}</span>
}

// ── Inicio del proceso ───────────────────────────────────────────────────────
function StartModal({ emp, onClose }: { emp: Employee; onClose: () => void }) {
  const t = useTone()
  const { data: template = [], isLoading } = useOnboardingTemplate()
  const active = template.filter(i => i.active)
  const [due, setDue] = useState(emp.hire_date >= todayIso() ? emp.hire_date : addDays(todayIso(), 7))
  const [picked, setPicked] = useState<Set<string> | null>(null)
  const selected = picked ?? new Set(active.map(i => i.id))
  const toggle = (id: string) => {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setPicked(next)
  }
  const start = useHrMutation(async () => hrApi.post(`/api/hr/employees/${emp.id}/onboarding`, {
    due_date: due, template_item_ids: [...selected],
  }), 'Vinculación iniciada')

  const group = (kind: 'document' | 'task', title: string, hint: string) => (
    <div>
      <p className={t.section}>{title}</p>
      <p className={cn('text-xs mb-2', t.faint)}>{hint}</p>
      <ul className="space-y-1.5">
        {active.filter(i => i.kind === kind).map(i => (
          <li key={i.id}>
            <label className={cn('flex items-start gap-2 text-sm cursor-pointer', t.strong)}>
              <input type="checkbox" className="mt-0.5" checked={selected.has(i.id)} onChange={() => toggle(i.id)} />
              <span>{i.title}{!i.required && <span className={cn('text-xs', t.faint)}> (opcional)</span>}</span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  )

  return (
    <Modal wide title="Iniciar vinculación" onClose={onClose} footer={<>
      <PButton variant="secondary" onClick={onClose}>Cancelar</PButton>
      <PButton loading={start.isPending} disabled={isLoading || !due} onClick={() => start.mutate(undefined, { onSuccess: onClose })}>Iniciar</PButton>
    </>}>
      {isLoading ? <div className="py-8 flex justify-center"><PageLoader /></div> : (
        <div className="space-y-5">
          <Field label="Fecha límite" hint="Normalmente la fecha de ingreso. Se alerta 7 días antes si no está completa." className="max-w-xs">
            <TextInput type="date" value={due} onChange={e => setDue(e.target.value)} />
          </Field>
          <div className="grid sm:grid-cols-2 gap-6">
            {group('document', 'Documentos del colaborador', 'Los sube él mismo desde el link privado.')}
            {group('task', 'Tareas de la empresa', 'Las marca RR. HH. cuando estén hechas.')}
          </div>
          <p className={cn('text-xs', t.faint)}>Además se le piden sus datos personales. La lista base se edita en Vinculación → Plantilla.</p>
        </div>
      )}
    </Modal>
  )
}

// ── Link privado ─────────────────────────────────────────────────────────────
function LinkBox({ ob, emp }: { ob: Onboarding; emp: Employee }) {
  const t = useTone()
  const [link, setLink] = useState<{ url: string; expires_at: string } | null>(null)
  const generate = useHrMutation(async (sendEmail: boolean) =>
    (await hrApi.post<{ url: string; expires_at: string; sent_to: string | null }>(`/api/hr/onboardings/${ob.id}/link`, { send_email: sendEmail })).data)

  const confirm = useConfirm()
  const run = (sendEmail: boolean) => {
    if (!ob.has_link) return doRun(sendEmail)
    confirm({
      title: '¿Generar un link nuevo?',
      description: 'El link anterior dejará de funcionar.',
      type: 'warning',
      confirmLabel: sendEmail ? 'Generar y enviar' : 'Generar link',
      onConfirm: () => doRun(sendEmail),
    })
  }
  const doRun = (sendEmail: boolean) => {
    generate.mutate(sendEmail, {
      onSuccess: d => {
        setLink(d)
        toast.success(d.sent_to ? `Link enviado a ${d.sent_to}` : 'Link generado: cópialo y compártelo con el colaborador')
      },
    })
  }
  const copyText = async (url: string) => {
    try { await navigator.clipboard.writeText(url); toast.success('Link copiado') } catch { toast.error('No se pudo copiar; selecciónalo y cópialo a mano') }
  }
  const copy = () => copyText(link!.url)
  // Link vigente: se recupera del servidor sin regenerarlo
  const [fetching, setFetching] = useState(false)
  const copyCurrent = async () => {
    setFetching(true)
    try {
      const { data } = await hrApi.get<{ url: string; expires_at: string }>(`/api/hr/onboardings/${ob.id}/link`)
      setLink(data)
      await copyText(data.url)
    } catch (err) {
      toast.error(apiError(err, 'No se pudo recuperar el link'))
    } finally { setFetching(false) }
  }

  return (
    <div className={cn('rounded-xl px-4 py-3 space-y-2', t.softBg)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className={cn('text-sm font-semibold', t.strong)}>Link privado para el colaborador</p>
          <p className={cn('text-xs', t.muted)}>
            {ob.has_link
              ? `Activo hasta el ${fmtDate(ob.token_expires_at)}${ob.link_sent_to ? ` · enviado a ${ob.link_sent_to} el ${fmtDate(ob.link_sent_at)}` : ''}`
              : 'Ahí completa sus datos y sube sus documentos, sin crear cuenta.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {ob.has_link && ob.can_copy_link && !link && (
            <PButton icon={Copy} loading={fetching} onClick={copyCurrent}>Copiar link</PButton>
          )}
          <PButton variant="secondary" icon={Link2} loading={generate.isPending && !generate.variables} onClick={() => run(false)}>
            {ob.has_link ? 'Nuevo link' : 'Generar link'}
          </PButton>
          <PButton variant="secondary" icon={Mail} disabled={!emp.email} loading={generate.isPending && !!generate.variables}
            onClick={() => run(true)} title={emp.email ? `Enviar a ${emp.email}` : 'El colaborador no tiene correo registrado'}>
            Enviar por correo
          </PButton>
        </div>
      </div>
      {link && (
        <div className="flex gap-2">
          <TextInput readOnly value={link.url} onFocus={e => e.target.select()} className="font-mono text-xs" aria-label="Link de vinculación" />
          <PButton icon={Copy} onClick={copy}>Copiar</PButton>
        </div>
      )}
      {link && !ob.can_copy_link && <p className={cn('text-xs', t.faint)}>Por seguridad el link completo solo se muestra ahora. Si lo pierdes, genera uno nuevo.</p>}
    </div>
  )
}

// ── Ítems ────────────────────────────────────────────────────────────────────
function ItemRow({ ob, item, closed }: { ob: Onboarding; item: OnboardingItem; closed: boolean }) {
  const t = useTone()
  const fileRef = useRef<HTMLInputElement>(null)
  const act = useHrMutation(async (v: { action: string; reason?: string }) => hrApi.patch(`/api/hr/onboardings/${ob.id}/items/${item.id}`, v))
  const upload = useHrMutation(async (file: File) => {
    const fd = new FormData()
    fd.append('file', file)
    return hrApi.post(`/api/hr/onboardings/${ob.id}/items/${item.id}/document`, fd)
  }, 'Documento guardado')
  const download = async () => {
    try {
      const { data } = await hrApi.get<{ url: string }>(`/api/hr/onboardings/${ob.id}/items/${item.id}/document`)
      window.open(data.url, '_blank', 'noopener')
    } catch (e) { toast.error(apiError(e, 'No se pudo descargar')) }
  }
  const confirm = useConfirm()
  const reject = () => confirm({
    title: `¿Rechazar "${item.title}"?`,
    description: 'El colaborador verá este motivo y podrá subir el documento de nuevo.',
    type: 'danger',
    confirmLabel: 'Rechazar',
    input: { label: 'Motivo del rechazo', placeholder: 'Ej. el documento está borroso o vencido', required: true, minLength: 3 },
    onConfirm: reason => act.mutate({ action: 'reject', reason }),
  })
  const busy = act.isPending || upload.isPending

  return (
    <li className={cn('flex flex-wrap items-center gap-3 py-3 border-b last:border-0', t.divider)}>
      <div className="flex-1 min-w-[200px]">
        <p className={cn('text-sm font-medium', t.strong)}>
          {item.title}{!item.required && <span className={cn('text-xs font-normal', t.faint)}> (opcional)</span>}
        </p>
        <p className={cn('text-xs', t.faint)}>
          {item.kind === 'document' && item.category ? DOC_CATEGORY_LABELS[item.category] : item.description}
          {item.submitted_at && item.status === 'submitted' && ` · enviado el ${fmtDate(item.submitted_at)}`}
        </p>
        {item.status === 'rejected' && item.rejection_reason && <p className="text-xs text-red-600">Motivo: {item.rejection_reason}</p>}
      </div>
      <ItemStatus status={item.status} />
      <div className="flex items-center gap-1">
        <input ref={fileRef} type="file" className="hidden" accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,.doc,.docx"
          onChange={e => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = '' }} />
        {item.document_id && (
          <button onClick={download} className={t.iconBtn} title="Ver documento" aria-label={`Ver ${item.title}`}><Download className="w-4 h-4" /></button>
        )}
        {!closed && <>
          {item.kind === 'document' && item.document_id && (item.status === 'submitted' || item.status === 'pending') && (
            <PButton variant="secondary" icon={Check} disabled={busy} onClick={() => act.mutate({ action: 'approve' })} className="!px-3 !py-1.5">Aprobar</PButton>
          )}
          {item.kind === 'document' && item.status === 'submitted' && (
            <button onClick={reject} disabled={busy} className={t.dangerBtn} title="Rechazar" aria-label={`Rechazar ${item.title}`}><X className="w-4 h-4" /></button>
          )}
          {item.kind === 'task' && item.status === 'pending' && (
            <PButton variant="secondary" icon={Check} disabled={busy} onClick={() => act.mutate({ action: 'done' })} className="!px-3 !py-1.5">Hecho</PButton>
          )}
          {item.kind !== 'profile' && item.status !== 'approved' && item.status !== 'done' && (
            <button onClick={() => fileRef.current?.click()} disabled={busy} className={t.iconBtn}
              title={item.kind === 'task' ? 'Subir soporte (marca la tarea como hecha)' : 'Subir el documento en nombre del colaborador'} aria-label={`Subir ${item.title}`}>
              <Upload className="w-4 h-4" />
            </button>
          )}
          {item.status !== 'pending' && item.kind !== 'profile' && (
            <button onClick={() => act.mutate({ action: 'reopen' })} disabled={busy} className={t.iconBtn} title="Reabrir" aria-label={`Reabrir ${item.title}`}>
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </>}
      </div>
    </li>
  )
}

// ── Pestaña de la ficha ──────────────────────────────────────────────────────
export function OnboardingPanel({ emp }: { emp: Employee }) {
  const confirm = useConfirm()
  const t = useTone()
  const { data: ob, isLoading } = useEmployeeOnboarding(emp.id)
  const [starting, setStarting] = useState(false)
  const complete = useHrMutation(async () => hrApi.post(`/api/hr/onboardings/${ob!.id}/complete`), 'Vinculación completada')
  const cancel = useHrMutation(async () => hrApi.post(`/api/hr/onboardings/${ob!.id}/cancel`), 'Vinculación cancelada')

  if (isLoading) return <div className="py-10 flex justify-center"><PageLoader /></div>

  const canStart = emp.status === 'active' && (!ob || ob.status !== 'in_progress')
  if (!ob) {
    return <>
      <EmptyState icon={ClipboardCheck} title="Sin proceso de vinculación"
        text="Arma el checklist de ingreso: documentos que sube el colaborador por un link privado y tareas de la empresa, con alerta si no se completa a tiempo."
        action={canStart && <PButton icon={ClipboardCheck} onClick={() => setStarting(true)}>Iniciar vinculación</PButton>} />
      {starting && <StartModal emp={emp} onClose={() => setStarting(false)} />}
    </>
  }

  const closed = ob.status !== 'in_progress'
  const alert = !closed && onboardingAlert(ob.progress.percent, ob.due_date)
  const groups: { kind: OnboardingItem['kind']; title: string }[] = [
    { kind: 'profile', title: 'Datos personales' },
    { kind: 'document', title: 'Documentos del colaborador' },
    { kind: 'task', title: 'Tareas de la empresa' },
  ]

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className={cn(t.bo ? 'text-2xl font-semibold' : 'text-3xl font-bold font-display', t.strong)}>
            {ob.progress.percent}% <span className={cn('text-sm font-normal', t.muted)}>{ob.progress.done} de {ob.progress.total} obligatorios</span>
          </p>
          <p className={cn('text-sm', alert ? 'text-red-600 font-semibold' : t.muted)}>
            {ob.status === 'completed' ? `Completada el ${fmtDate(ob.completed_at)}`
              : ob.status === 'cancelled' ? `Cancelada el ${fmtDate(ob.cancelled_at)}`
                : `Fecha límite: ${fmtDate(ob.due_date)}${ob.due_date < todayIso() ? ' (vencida)' : ''}`}
          </p>
        </div>
        <ProgressBar percent={ob.progress.percent} alert={alert} />
        {alert && <p className="text-sm text-red-600">La vinculación no está completa y la fecha límite está cerca o ya pasó.</p>}
        {!closed && ob.progress.pending_review > 0 && (
          <p className={cn('text-sm', t.accent)}>{ob.progress.pending_review} documento(s) esperan tu revisión.</p>
        )}
      </div>

      {!closed && <LinkBox ob={ob} emp={emp} />}

      {groups.map(g => {
        const items = ob.items.filter(i => i.kind === g.kind)
        if (!items.length) return null
        return (
          <div key={g.kind}>
            <p className={t.section}>{g.title}</p>
            <ul>{items.map(i => <ItemRow key={i.id} ob={ob} item={i} closed={closed} />)}</ul>
          </div>
        )
      })}

      <div className="flex flex-wrap justify-end gap-2">
        {!closed ? <>
          <PButton variant="ghost" loading={cancel.isPending}
            onClick={() => confirm({
              title: '¿Cancelar la vinculación?',
              description: 'El link deja de funcionar; los documentos ya subidos se conservan.',
              type: 'warning',
              confirmLabel: 'Cancelar proceso',
              cancelLabel: 'Volver',
              onConfirm: () => cancel.mutate(undefined),
            })}>
            Cancelar proceso
          </PButton>
          <PButton icon={Check} disabled={ob.progress.percent < 100} loading={complete.isPending} onClick={() => complete.mutate(undefined)}
            title={ob.progress.percent < 100 ? 'Completa los ítems obligatorios primero' : undefined}>
            Finalizar vinculación
          </PButton>
        </> : canStart && <PButton variant="secondary" icon={ClipboardCheck} onClick={() => setStarting(true)}>Nueva vinculación</PButton>}
      </div>
      {starting && <StartModal emp={emp} onClose={() => setStarting(false)} />}
    </div>
  )
}
