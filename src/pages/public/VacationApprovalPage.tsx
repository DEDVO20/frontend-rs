import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import axios from 'axios'
import { AlertCircle, CalendarDays, CheckCircle2, Loader2, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import { PublicBrandHeader } from '@/components/layout/PublicBrandHeader'

// Página pública del jefe inmediato: aprueba o rechaza una solicitud de vacaciones
// sin crear cuenta. El token del enlace es la credencial y sirve una sola vez.
const BASE = `${import.meta.env.VITE_API_URL || ''}/auth/hr-approvals`

type View = {
  company_name: string
  employee_name: string
  position: string | null
  approver_name: string | null
  start_date: string
  end_date: string
  calendar_days: number
  business_days: number
  notes: string
  holidays: { date: string; name: string }[]
  balance: number
  expires_at: string
}

const fmtDate = (d: string) => {
  const [y, m, day] = d.slice(0, 10).split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, day).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}
const fmtDays = (n: number) => {
  const v = Math.round(n * 100) / 100
  return `${v.toLocaleString('es-CO')} ${Math.abs(v) === 1 ? 'día' : 'días'}`
}
const errorOf = (e: unknown, fallback: string) =>
  (e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback

export function VacationApprovalPage() {
  const { token = '' } = useParams()
  const [view, setView] = useState<View | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'invalid' | 'approved' | 'rejected'>('loading')

  useEffect(() => {
    axios.get<View>(`${BASE}/${token}`)
      .then(({ data }) => { setView(data); setState('ready') })
      .catch(() => setState('invalid'))
  }, [token])

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <meta name="referrer" content="no-referrer" />
      <div className="max-w-xl mx-auto space-y-5">
        <PublicBrandHeader title={view?.company_name ?? 'Gestión humana'} subtitle="Solicitud de vacaciones" />

        {state === 'loading' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <Loader2 className="w-6 h-6 text-primary-500 animate-spin mx-auto" />
          </div>
        )}
        {state === 'invalid' && (
          <Message icon={<AlertCircle className="w-10 h-10 text-red-500 mx-auto" />}
            title="Este enlace no es válido o ya venció"
            text="Puede que la solicitud ya se haya respondido o anulado. Si necesitas revisarla, pide a Gestión Humana un enlace nuevo." />
        )}
        {state === 'approved' && view && (
          <Message icon={<CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />}
            title="Vacaciones aprobadas"
            text={`Quedaron aprobadas las vacaciones de ${view.employee_name} del ${fmtDate(view.start_date)} al ${fmtDate(view.end_date)}. Gestión Humana ya lo ve en la plataforma.`} />
        )}
        {state === 'rejected' && view && (
          <Message icon={<XCircle className="w-10 h-10 text-slate-400 mx-auto" />}
            title="Solicitud rechazada"
            text={`Registramos el rechazo de la solicitud de ${view.employee_name}. Gestión Humana verá el motivo que escribiste.`} />
        )}
        {state === 'ready' && view && <Decision token={token} view={view} onDone={setState} />}
      </div>
    </div>
  )
}

function Message({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
      {icon}
      <h1 className="text-lg font-bold text-slate-900">{title}</h1>
      <p className="text-sm text-slate-500">{text}</p>
    </div>
  )
}

function Decision({ token, view, onDone }: { token: string; view: View; onDone: (s: 'approved' | 'rejected') => void }) {
  const [rejecting, setRejecting] = useState(false)
  const [note, setNote] = useState('')
  const [sending, setSending] = useState<'approve' | 'reject' | null>(null)
  const [error, setError] = useState('')
  const remaining = view.balance - view.business_days

  const send = async (decision: 'approve' | 'reject') => {
    if (decision === 'reject' && !note.trim()) { setError('Escribe el motivo del rechazo'); return }
    setSending(decision)
    setError('')
    try {
      const { data } = await axios.post<{ status: 'approved' | 'rejected' }>(`${BASE}/${token}`, { decision, note: note.trim() || undefined })
      onDone(data.status)
    } catch (e) {
      setError(errorOf(e, 'No se pudo registrar tu respuesta. Intenta de nuevo.'))
    } finally { setSending(null) }
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
      <div>
        <p className="text-sm text-slate-500">{view.approver_name ? `Hola ${view.approver_name.split(' ')[0]}, ` : ''}como jefe directo te pedimos revisar esta solicitud:</p>
        <h1 className="text-xl font-bold text-slate-900 mt-1">{view.employee_name} solicita vacaciones</h1>
        {view.position && <p className="text-sm text-slate-500">{view.position}</p>}
      </div>

      <div className="rounded-xl bg-slate-50 border border-slate-100 p-4 space-y-2 text-sm">
        <p className="flex items-start gap-2 text-slate-800">
          <CalendarDays className="w-4 h-4 mt-0.5 text-primary-500 shrink-0" />
          <span>Del <strong>{fmtDate(view.start_date)}</strong> al <strong>{fmtDate(view.end_date)}</strong></span>
        </p>
        <p className="text-slate-600"><strong className="text-slate-900">{fmtDays(view.business_days)} hábiles</strong> · {fmtDays(view.calendar_days)} calendario</p>
        {!!view.holidays.length && (
          <p className="text-xs text-slate-500">Festivos en el rango: {view.holidays.map(h => h.name).join(', ')}</p>
        )}
        <p className={cn('text-xs', remaining < 0 ? 'text-red-600 font-semibold' : 'text-slate-500')}>
          Saldo disponible {fmtDays(view.balance)} → si apruebas queda {fmtDays(remaining)}{remaining < 0 && ' (vacaciones anticipadas)'}
        </p>
        {view.notes && <p className="text-slate-600 pt-1 border-t border-slate-200">Nota: {view.notes}</p>}
      </div>

      {rejecting && (
        <label className="block space-y-1">
          <span className="text-sm font-medium text-slate-700">Motivo del rechazo</span>
          <textarea autoFocus rows={3} value={note} onChange={e => setNote(e.target.value)} maxLength={1000}
            placeholder="Ej. coincide con el cierre de mes; ¿podemos moverlas a la semana siguiente?"
            className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500" />
        </label>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex flex-wrap gap-2 justify-end">
        {rejecting ? <>
          <Button variant="secondary" onClick={() => { setRejecting(false); setError('') }} disabled={!!sending}>Volver</Button>
          <Button variant="danger" onClick={() => send('reject')} loading={sending === 'reject'}>Rechazar solicitud</Button>
        </> : <>
          <Button variant="secondary" onClick={() => setRejecting(true)} disabled={!!sending}>Rechazar</Button>
          <Button onClick={() => send('approve')} loading={sending === 'approve'}>Aprobar vacaciones</Button>
        </>}
      </div>
      <p className="text-xs text-slate-400">Este enlace es personal y sirve una sola vez. Vence el {new Date(view.expires_at).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota' })}.</p>
    </div>
  )
}
