import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Ban, CalendarDays, Check, Download, Mail, Paperclip, X } from 'lucide-react'
import { toast } from 'sonner'
import {
  TIME_OFF_HINTS, TIME_OFF_LABELS, apiError, fmtDate, fmtDays, fullName, hrApi,
  useEmployees, useHrMutation, useTimeOffPreview, useVacation,
  type TimeOff, type TimeOffType, type VacationBalance,
} from './api'
import { EmptyState, Field, Modal, PButton, SelectInput, TextArea, TextInput } from './ui'
import { useTone } from './tone'
import { cn } from '@/lib/utils'
import { useConfirm } from '@/components/ui/ConfirmDialog'

const todayIso = () => new Date().toISOString().slice(0, 10)

// ── Estado de una ausencia según sus fechas ─────────────────────────────────
function TimeOffStatus({ row }: { row: TimeOff }) {
  const t = useTone()
  const today = todayIso()
  const [label, tone] = row.status === 'cancelled' ? ['Anulada', 'gray']
    : row.status === 'rejected' ? ['Rechazada', 'red']
    : row.status === 'pending' ? ['Pendiente', 'amber']
    : row.start_date > today ? ['Programada', 'blue']
      : row.end_date >= today ? ['En curso', 'amber']
        : ['Finalizada', 'green']
  if (t.bo) {
    const cls: Record<string, string> = {
      gray: 'bg-slate-50 text-slate-500 ring-slate-500/20',
      blue: 'bg-primary-50 text-primary-700 ring-primary-600/20',
      amber: 'bg-amber-50 text-amber-700 ring-amber-600/20',
      green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
      red: 'bg-red-50 text-red-700 ring-red-600/20',
    }
    return <span className={cn('inline-flex px-2 py-0.5 text-xs font-medium rounded-full ring-1 ring-inset whitespace-nowrap', cls[tone])}>{label}</span>
  }
  const dot: Record<string, string> = { gray: 'bg-navy-900/30', blue: 'bg-brand-500', amber: 'bg-gold-500', green: 'bg-emerald-500', red: 'bg-red-500' }
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap', t.muted)}>
      <span className={cn('w-1.5 h-1.5 rounded-full', dot[tone])} />{label}
    </span>
  )
}

// ── Resumen del saldo de vacaciones ─────────────────────────────────────────
export function VacationSummary({ balance }: { balance: VacationBalance }) {
  const t = useTone()
  const items = [
    { label: 'Causados', value: balance.accrued, hint: balance.suspended_days ? `${balance.suspended_days} días sin causar (licencias)` : 'A la fecha' },
    { label: 'Disfrutados', value: balance.taken },
    { label: 'Programados', value: balance.scheduled },
    {
      label: 'Saldo disponible', value: balance.balance, strong: true,
      hint: [
        balance.requested ? `${fmtDays(balance.requested)} solicitadas por aprobar` : '',
        balance.adjustment ? `Incluye ajuste de ${fmtDays(balance.adjustment)}` : '',
      ].filter(Boolean).join(' · ') || undefined,
    },
  ]
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {items.map(i => (
          <div key={i.label} className={cn('rounded-xl px-4 py-3', t.bo ? 'border border-slate-200' : 'bg-sand-300/30 dark:bg-navy-800')}>
            <p className={cn('text-xs', t.muted)}>{i.label}</p>
            <p className={cn('mt-0.5', t.bo ? 'text-xl font-semibold' : 'text-2xl font-bold font-display',
              i.strong ? (i.value < 0 ? 'text-red-600' : t.accent) : t.strong)}>{fmtDays(i.value)}</p>
            {i.hint && <p className={cn('text-[11px] mt-0.5', t.faint)}>{i.hint}</p>}
          </div>
        ))}
      </div>
      {balance.pending_periods >= 2 && (
        <p className={cn('text-sm px-4 py-2.5 rounded-xl', t.bo ? 'border border-amber-200 bg-amber-50 text-amber-800' : 'bg-gold-500/15 text-navy-900 dark:text-cream-100')}>
          Tiene {balance.pending_periods} periodos de vacaciones acumulados. La ley permite acumular hasta dos: conviene programarlas.
        </p>
      )}
    </div>
  )
}

// ── Tabla de ausencias ──────────────────────────────────────────────────────
export function TimeOffTable({ rows, showEmployee }: { rows: TimeOff[]; showEmployee?: boolean }) {
  const t = useTone()
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploadFor, setUploadFor] = useState<string | null>(null)

  const cancel = useHrMutation(async (id: string) => hrApi.post(`/api/hr/time-off/${id}/cancel`, {}), 'Ausencia anulada')
  const approve = useHrMutation(async (id: string) => hrApi.post(`/api/hr/time-off/${id}/approve`, {}), 'Vacaciones aprobadas')
  const reject = useHrMutation(async ({ id, note }: { id: string; note: string }) => hrApi.post(`/api/hr/time-off/${id}/reject`, { note }), 'Solicitud rechazada')
  const resend = useHrMutation(async (id: string) =>
    (await hrApi.post<{ sent_to: string }>(`/api/hr/time-off/${id}/send-approval`, {})).data)
  const busy = approve.isPending || reject.isPending || resend.isPending

  const confirm = useConfirm()
  const onReject = (r: TimeOff) => confirm({
    title: `¿Rechazar las vacaciones de ${r.employee ? fullName(r.employee) : 'el colaborador'}?`,
    description: `Del ${fmtDate(r.start_date)} al ${fmtDate(r.end_date)}${r.approver ? `, en nombre de ${fullName(r.approver)}` : ''}.`,
    type: 'danger',
    confirmLabel: 'Rechazar',
    input: { label: 'Motivo del rechazo', placeholder: 'Ej. coincide con el cierre de mes', required: true },
    onConfirm: note => reject.mutate({ id: r.id, note }),
  })
  const onApprove = (r: TimeOff) => confirm({
    title: '¿Aprobar estas vacaciones?',
    description: `Del ${fmtDate(r.start_date)} al ${fmtDate(r.end_date)}${r.approver ? `, en nombre de ${fullName(r.approver)}` : ''}.`,
    type: 'info',
    confirmLabel: 'Aprobar',
    onConfirm: () => approve.mutate(r.id),
  })
  const onCancel = (r: TimeOff, pending: boolean) => confirm({
    title: `¿Anular ${TIME_OFF_LABELS[r.type].toLowerCase()}?`,
    description: `Desde el ${fmtDate(r.start_date)}.${pending ? '' : ' Deja de contar en saldos e indicadores.'}`,
    type: 'warning',
    confirmLabel: 'Anular',
    cancelLabel: 'Volver',
    onConfirm: () => cancel.mutate(r.id),
  })
  const upload = useHrMutation(async ({ id, file }: { id: string; file: File }) => {
    const fd = new FormData()
    fd.append('file', file)
    return hrApi.post(`/api/hr/time-off/${id}/support`, fd)
  }, 'Soporte adjuntado')

  const download = async (id: string) => {
    try {
      const { data } = await hrApi.get<{ url: string }>(`/api/hr/time-off/${id}/support`)
      window.open(data.url, '_blank', 'noopener')
    } catch (e) { toast.error(apiError(e, 'No se pudo descargar')) }
  }

  const headers = [...(showEmployee ? ['Colaborador'] : []), 'Tipo', 'Fechas', 'Días', 'Soporte', 'Estado', '']

  return (
    <div className="overflow-x-auto">
      <input ref={fileRef} type="file" className="hidden" accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,.doc,.docx"
        onChange={e => {
          const file = e.target.files?.[0]
          if (file && uploadFor) upload.mutate({ id: uploadFor, file })
          e.target.value = ''
          setUploadFor(null)
        }} />
      <table className="w-full text-sm">
        <thead><tr className={t.thead}>{headers.map(h => <th key={h} className={t.th}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map(r => {
            const cancelled = r.status === 'cancelled' || r.status === 'rejected'
            const pending = r.status === 'pending'
            return (
              <tr key={r.id} className={cn('border-b last:border-0', t.divider, cancelled && 'opacity-60')}>
                {showEmployee && (
                  <td className="px-4 py-3 whitespace-nowrap">
                    {r.employee ? <Link to={`/app/hr/employees/${r.employee.id}`} className={cn('font-medium hover:underline', t.strong)}>{fullName(r.employee)}</Link> : '—'}
                  </td>
                )}
                <td className={cn('px-4 py-3', t.body)}>
                  <p className={cn(cancelled && 'line-through')}>{TIME_OFF_LABELS[r.type]}</p>
                  {r.notes && <p className={cn('text-xs max-w-xs truncate', t.faint)} title={r.notes}>{r.notes}</p>}
                  {r.status === 'cancelled' && r.cancel_reason && <p className={cn('text-xs', t.faint)}>Anulada: {r.cancel_reason}</p>}
                  {pending && (
                    <p className={cn('text-xs', t.muted)}>
                      {r.approver
                        ? r.approval_sent_to
                          ? `Esperando a ${fullName(r.approver)} · enviada a ${r.approval_sent_to}${r.approval_sent_at ? ` el ${fmtDate(r.approval_sent_at)}` : ''}`
                          : `Esperando a ${fullName(r.approver)} (sin correo: apruébala aquí)`
                        : 'Sin jefe directo: la aprueba Gestión Humana'}
                    </p>
                  )}
                  {r.decided_by_name && r.status !== 'pending' && (
                    <p className={cn('text-xs', t.faint)}>
                      {r.status === 'rejected' ? 'Rechazada' : 'Aprobada'} por {r.decided_by_name}{r.decided_at ? ` el ${fmtDate(r.decided_at)}` : ''}
                      {r.decision_note ? `: ${r.decision_note}` : ''}
                    </p>
                  )}
                </td>
                <td className={cn('px-4 py-3 whitespace-nowrap', t.muted)}>
                  {r.start_date === r.end_date ? fmtDate(r.start_date) : <>{fmtDate(r.start_date)} – {fmtDate(r.end_date)}</>}
                </td>
                <td className={cn('px-4 py-3 whitespace-nowrap', t.muted)}>
                  {r.type === 'vacaciones'
                    ? <><span className={t.strong}>{fmtDays(r.business_days)} hábiles</span><span className="block text-xs">{fmtDays(r.calendar_days)} calendario</span></>
                    : <><span className={t.strong}>{fmtDays(r.calendar_days)}</span><span className="block text-xs">{fmtDays(r.business_days)} hábiles</span></>}
                </td>
                <td className="px-4 py-3">
                  {r.support_name
                    ? <button onClick={() => download(r.id)} className={cn('inline-flex items-center gap-1 text-xs max-w-[160px]', t.link)} title={r.support_name}>
                        <Download className="w-3.5 h-3.5 shrink-0" /><span className="truncate">{r.support_name}</span>
                      </button>
                    : !cancelled && (
                      <button onClick={() => { setUploadFor(r.id); fileRef.current?.click() }}
                        className={cn('inline-flex items-center gap-1 text-xs', t.muted, 'hover:underline')}
                        disabled={upload.isPending}>
                        <Paperclip className="w-3.5 h-3.5" />Adjuntar
                      </button>
                    )}
                </td>
                <td className="px-4 py-3"><TimeOffStatus row={r} /></td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  {pending && <>
                    <button className={cn('p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-500/10 disabled:opacity-50')} title="Aprobar" aria-label="Aprobar vacaciones"
                      disabled={busy} onClick={() => onApprove(r)}>
                      <Check className="w-4 h-4" />
                    </button>
                    <button className={cn('p-1.5 rounded-lg text-red-600 hover:bg-red-500/10 disabled:opacity-50')} title="Rechazar" aria-label="Rechazar vacaciones"
                      disabled={busy} onClick={() => onReject(r)}>
                      <X className="w-4 h-4" />
                    </button>
                    {r.approver?.email && (
                      <button className={cn('p-1.5 rounded-lg hover:bg-black/5 disabled:opacity-50', t.muted)} title={`Reenviar a ${r.approver.email}`} aria-label="Reenviar solicitud al jefe"
                        disabled={busy} onClick={() => resend.mutate(r.id, { onSuccess: d => toast.success(`Solicitud reenviada a ${d.sent_to}`) })}>
                        <Mail className="w-4 h-4" />
                      </button>
                    )}
                  </>}
                  {!cancelled && (
                    <button className={t.dangerBtn} title="Anular" aria-label="Anular ausencia"
                      onClick={() => onCancel(r, pending)}>
                      <Ban className="w-4 h-4" />
                    </button>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function TimeOffEmpty({ action }: { action?: React.ReactNode }) {
  return <EmptyState icon={CalendarDays} title="Sin ausencias registradas"
    text="Registra vacaciones, incapacidades, licencias y permisos para llevar el saldo de vacaciones y el ausentismo." action={action} />
}

// ── Registro de una ausencia ────────────────────────────────────────────────
export function TimeOffModal({ employeeId: fixedEmployee, onClose }: { employeeId?: string; onClose: () => void }) {
  const t = useTone()
  const [employeeId, setEmployeeId] = useState(fixedEmployee ?? '')
  const [type, setType] = useState<TimeOffType>('vacaciones')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [notes, setNotes] = useState('')
  const [file, setFile] = useState<File | null>(null)

  const { data: people } = useEmployees({ status: 'active', limit: '200' })
  const { data: preview, error: previewError } = useTimeOffPreview(employeeId, start, end)
  const { data: balance } = useVacation(employeeId)

  const save = useHrMutation(async () => {
    const { data } = await hrApi.post<TimeOff>('/api/hr/time-off', { employee_id: employeeId, type, start_date: start, end_date: end, notes })
    if (file) {
      const fd = new FormData()
      fd.append('file', file)
      try { await hrApi.post(`/api/hr/time-off/${data.id}/support`, fd) } catch (e) {
        toast.error(`La ausencia quedó registrada, pero el soporte no se subió: ${apiError(e)}`)
      }
    }
    return data
  })
  const selected = (people?.data ?? []).find(p => p.id === employeeId)
  const isVacation = type === 'vacaciones'
  const onSaved = (d: TimeOff) => {
    if (d.status !== 'pending') toast.success('Ausencia registrada')
    else if (d.approval_sent_to) toast.success(`Solicitud enviada a ${d.approval_sent_to} para aprobación`)
    else toast.success('Solicitud registrada: queda pendiente de aprobación en Gestión Humana')
    onClose()
  }

  const invalidRange = !!start && !!end && end < start
  const remaining = balance && preview && type === 'vacaciones' ? balance.balance - preview.business_days : null

  return (
    <Modal title={isVacation ? 'Solicitar vacaciones' : 'Registrar ausencia'} onClose={onClose} footer={<>
      <PButton variant="secondary" onClick={onClose}>Cancelar</PButton>
      <PButton disabled={!employeeId || !start || !end || invalidRange || !!previewError} loading={save.isPending}
        onClick={() => save.mutate(undefined, { onSuccess: onSaved })}>{isVacation ? 'Enviar solicitud' : 'Registrar'}</PButton>
    </>}>
      <div className="space-y-4">
        {!fixedEmployee && (
          <Field label="Colaborador">
            <SelectInput value={employeeId} onChange={e => setEmployeeId(e.target.value)}>
              <option value="">Selecciona un colaborador</option>
              {(people?.data ?? []).map(p => <option key={p.id} value={p.id}>{fullName(p)}</option>)}
            </SelectInput>
          </Field>
        )}
        <Field label="Tipo" hint={TIME_OFF_HINTS[type]}>
          <SelectInput value={type} onChange={e => setType(e.target.value as TimeOffType)}>
            {Object.entries(TIME_OFF_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </SelectInput>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Desde"><TextInput type="date" value={start} onChange={e => { setStart(e.target.value); if (!end || end < e.target.value) setEnd(e.target.value) }} /></Field>
          <Field label="Hasta (inclusive)" error={invalidRange ? 'Debe ser igual o posterior a la fecha inicial' : undefined}>
            <TextInput type="date" value={end} min={start || undefined} onChange={e => setEnd(e.target.value)} />
          </Field>
        </div>

        {previewError ? <p className="text-sm text-red-500">{apiError(previewError)}</p> : preview && (
          <div className={cn('rounded-xl px-4 py-3 text-sm space-y-1', t.softBg)}>
            <p className={t.strong}>
              <span className="font-semibold">{fmtDays(preview.business_days)} hábiles</span> · {fmtDays(preview.calendar_days)} calendario
              <span className={cn('text-xs', t.faint)}> ({preview.works_saturdays ? 'trabaja sábados' : 'lunes a viernes'})</span>
            </p>
            {!!preview.holidays.length && (
              <p className={cn('text-xs', t.muted)}>Festivos en el rango: {preview.holidays.map(h => `${h.name} (${fmtDate(h.date)})`).join(', ')}</p>
            )}
            {remaining !== null && balance && (
              <p className={cn('text-xs', remaining < 0 ? 'text-red-600 font-semibold' : t.muted)}>
                Saldo actual {fmtDays(balance.balance)} → queda {fmtDays(remaining)}
                {remaining < 0 && ' (vacaciones anticipadas)'}
              </p>
            )}
          </div>
        )}

        {isVacation && employeeId && (
          <p className={cn('text-xs rounded-xl px-4 py-2.5', t.softBg, t.muted)}>
            {selected?.manager
              ? <>Quedará <strong>pendiente</strong> hasta que {fullName(selected.manager)} (jefe directo) la apruebe desde el enlace que le llega al correo. También puedes aprobarla aquí en su nombre.</>
              : <>El colaborador no tiene jefe directo: la solicitud quedará <strong>pendiente</strong> y la aprueba Gestión Humana.</>}
          </p>
        )}

        <Field label="Observaciones (opcional)">
          <TextArea rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Ej. diagnóstico general, número de incapacidad, motivo del permiso" />
        </Field>
        <Field label="Soporte (opcional)" hint="Incapacidad, registro civil, certificado… PDF, imagen o Word, hasta 10 MB.">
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
