import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import axios from 'axios'
import { AlertCircle, CheckCircle2, Clock, FileUp, Loader2, ShieldCheck, Upload, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'

// Página pública del link privado de vinculación: el colaborador nuevo completa
// sus datos y sube sus documentos sin crear cuenta. El token del enlace es la credencial.
const BASE = `${import.meta.env.VITE_API_URL || ''}/auth/hr-onboarding`

type Status = 'pending' | 'submitted' | 'approved' | 'rejected' | 'done'
type Item = { id: string; title: string; description: string; kind: 'profile' | 'document'; required: boolean; status: Status; rejection_reason: string | null; has_file: boolean }
type View = {
  company_name: string
  employee: Record<string, string | null> & { first_name: string; last_name: string; hire_date: string; position: { name: string } | null }
  due_date: string
  expires_at: string
  progress: { done: number; total: number; percent: number }
  items: Item[]
}

const PROFILE: { key: string; label: string; type?: string; required?: boolean; full?: boolean }[] = [
  { key: 'email', label: 'Correo personal', type: 'email', required: true },
  { key: 'phone', label: 'Celular', required: true },
  { key: 'birth_date', label: 'Fecha de nacimiento', type: 'date', required: true },
  { key: 'city', label: 'Ciudad de residencia', required: true },
  { key: 'address', label: 'Dirección', required: true, full: true },
  { key: 'eps', label: 'EPS', required: true },
  { key: 'afp', label: 'Fondo de pensiones', required: true },
  { key: 'cesantias', label: 'Fondo de cesantías' },
  { key: 'emergency_contact_name', label: 'Contacto de emergencia', required: true },
  { key: 'emergency_contact_phone', label: 'Teléfono del contacto', required: true },
]

const fmtDate = (d: string) => {
  const [y, m, day] = d.slice(0, 10).split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, day).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })
}
const errorOf = (e: unknown, fallback: string) =>
  (e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback

const field = 'w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500'

export function OnboardingLinkPage() {
  const { token = '' } = useParams()
  const [view, setView] = useState<View | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'invalid'>('loading')

  useEffect(() => {
    axios.get<View>(`${BASE}/${token}`)
      .then(({ data }) => { setView(data); setState('ready') })
      .catch(() => setState('invalid'))
  }, [token])

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <meta name="referrer" content="no-referrer" />
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-500 flex items-center justify-center"><span className="text-white font-bold">F</span></div>
          <div>
            <p className="text-sm font-semibold text-slate-900">{view?.company_name ?? 'Vinculación'}</p>
            <p className="text-xs text-slate-400">Gestión humana · con Finto</p>
          </div>
        </div>

        {state === 'loading' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <Loader2 className="w-6 h-6 text-primary-500 animate-spin mx-auto" />
          </div>
        )}
        {state === 'invalid' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
            <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
            <h1 className="text-lg font-bold text-slate-900">Este enlace no es válido o ya venció</h1>
            <p className="text-sm text-slate-500">Pide a la empresa que te envíe un enlace nuevo.</p>
          </div>
        )}
        {state === 'ready' && view && <Content token={token} view={view} onChange={setView} />}
      </div>
    </div>
  )
}

function Content({ token, view, onChange }: { token: string; view: View; onChange: (v: View) => void }) {
  const profileItem = view.items.find(i => i.kind === 'profile')
  const docs = view.items.filter(i => i.kind === 'document')
  const complete = view.progress.percent === 100

  return <>
    <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
      <h1 className="text-xl font-bold text-slate-900">¡Hola, {view.employee.first_name}!</h1>
      <p className="text-sm text-slate-600">
        Bienvenido(a) a <strong>{view.company_name}</strong>{view.employee.position ? ` como ${view.employee.position.name}` : ''}.
        Para completar tu ingreso, actualiza tus datos y sube los documentos de la lista antes del <strong>{fmtDate(view.due_date)}</strong>.
      </p>
      <div>
        <div className="flex justify-between text-xs text-slate-500 mb-1">
          <span>{complete ? 'Todo listo' : `${view.progress.done} de ${view.progress.total} obligatorios aprobados o completos`}</span>
          <span className="font-semibold text-slate-900">{view.progress.percent}%</span>
        </div>
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
          <div className={cn('h-full rounded-full', complete ? 'bg-emerald-500' : 'bg-primary-500')} style={{ width: `${view.progress.percent}%` }} />
        </div>
      </div>
      <p className="flex items-center gap-1.5 text-xs text-slate-400">
        <ShieldCheck className="w-3.5 h-3.5" />Este enlace es personal; no lo compartas. Vence el {fmtDate(view.expires_at)}.
      </p>
    </div>

    {profileItem && <ProfileForm token={token} view={view} done={profileItem.status === 'done'} onChange={onChange} />}

    {docs.length > 0 && (
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">Documentos</h2>
          <p className="text-xs text-slate-500">PDF, foto o Word, hasta 10 MB cada uno. La empresa revisa cada documento.</p>
        </div>
        <ul>{docs.map(i => <DocRow key={i.id} token={token} item={i} onChange={onChange} />)}</ul>
      </div>
    )}
  </>
}

function ProfileForm({ token, view, done, onChange }: { token: string; view: View; done: boolean; onChange: (v: View) => void }) {
  const [open, setOpen] = useState(!done)
  const [form, setForm] = useState<Record<string, string>>(() =>
    Object.fromEntries(PROFILE.map(f => [f.key, String(view.employee[f.key] ?? '')])))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const { data } = await axios.put<View>(`${BASE}/${token}/profile`, { ...form, cesantias: form.cesantias || null })
      onChange(data)
      setOpen(false)
    } catch (err) { setError(errorOf(err, 'No se pudieron guardar tus datos')) } finally { setSaving(false) }
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div className="px-6 py-4 flex items-center justify-between gap-3 border-b border-slate-100">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Tus datos</h2>
          <p className="text-xs text-slate-500">Contacto, seguridad social y contacto de emergencia.</p>
        </div>
        {done && (
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600"><CheckCircle2 className="w-4 h-4" />Guardados</span>
            {!open && <button onClick={() => setOpen(true)} className="text-sm text-primary-600 hover:underline">Editar</button>}
          </div>
        )}
      </div>
      {open && (
        <form onSubmit={submit} className="p-6 grid sm:grid-cols-2 gap-4">
          {PROFILE.map(f => (
            <label key={f.key} className={cn('flex flex-col gap-1.5', f.full && 'sm:col-span-2')}>
              <span className="text-xs font-semibold text-slate-500">{f.label}{f.required && ' *'}</span>
              <input className={field} type={f.type ?? 'text'} required={f.required} value={form[f.key]}
                onChange={e => setForm(s => ({ ...s, [f.key]: e.target.value }))} />
            </label>
          ))}
          {error && <p className="sm:col-span-2 text-sm text-red-600">{error}</p>}
          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit" loading={saving}>Guardar mis datos</Button>
          </div>
        </form>
      )}
    </div>
  )
}

function DocRow({ token, item, onChange }: { token: string; item: Item; onChange: (v: View) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const upload = async (file: File | undefined) => {
    if (!file) return
    if (file.size > 10 * 1024 * 1024) { setError('El archivo supera 10 MB'); return }
    setBusy(true)
    setError('')
    const fd = new FormData()
    fd.append('file', file)
    try {
      const { data } = await axios.post<View>(`${BASE}/${token}/items/${item.id}`, fd)
      onChange(data)
    } catch (e) { setError(errorOf(e, 'No se pudo subir el archivo')) } finally { setBusy(false) }
  }

  const badge = {
    pending: <span className="inline-flex items-center gap-1 text-xs text-slate-400"><Clock className="w-3.5 h-3.5" />Pendiente</span>,
    submitted: <span className="inline-flex items-center gap-1 text-xs text-primary-600"><FileUp className="w-3.5 h-3.5" />Enviado, en revisión</span>,
    approved: <span className="inline-flex items-center gap-1 text-xs text-emerald-600"><CheckCircle2 className="w-3.5 h-3.5" />Aprobado</span>,
    rejected: <span className="inline-flex items-center gap-1 text-xs text-red-600"><XCircle className="w-3.5 h-3.5" />Debes subirlo de nuevo</span>,
    done: <span className="inline-flex items-center gap-1 text-xs text-emerald-600"><CheckCircle2 className="w-3.5 h-3.5" />Listo</span>,
  }[item.status]

  return (
    <li className="flex flex-wrap items-center gap-3 px-6 py-4 border-b border-slate-100 last:border-0">
      <div className="flex-1 min-w-[200px]">
        <p className="text-sm font-medium text-slate-900">{item.title}{!item.required && <span className="text-xs font-normal text-slate-400"> (opcional)</span>}</p>
        {item.description && <p className="text-xs text-slate-500">{item.description}</p>}
        {item.status === 'rejected' && item.rejection_reason && <p className="text-xs text-red-600 mt-0.5">Motivo: {item.rejection_reason}</p>}
        {error && <p className="text-xs text-red-600 mt-0.5">{error}</p>}
        <div className="mt-1">{badge}</div>
      </div>
      {item.status !== 'approved' && <>
        <input ref={ref} type="file" className="hidden" accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,.doc,.docx"
          onChange={e => { void upload(e.target.files?.[0]); e.target.value = '' }} />
        <Button variant={item.status === 'pending' || item.status === 'rejected' ? 'primary' : 'secondary'} loading={busy} onClick={() => ref.current?.click()}>
          {!busy && <Upload className="w-4 h-4" />}{item.has_file ? 'Reemplazar' : 'Subir'}
        </Button>
      </>}
    </li>
  )
}
