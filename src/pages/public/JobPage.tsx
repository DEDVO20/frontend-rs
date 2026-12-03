import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import axios from 'axios'
import { AlertCircle, Briefcase, CalendarDays, CheckCircle2, Loader2, MapPin, Paperclip } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'

// Página pública de una vacante: cualquiera con el link ve la oferta y se postula
// con su hoja de vida, sin crear cuenta.
const BASE = `${import.meta.env.VITE_API_URL || ''}/auth/hr-jobs`

type Job = {
  company_name: string; title: string; position: string | null; area: string | null
  description: string; requirements: string; city: string | null; modality: string; contract_type: string
  openings: number; salary_min: number | string | null; salary_max: number | string | null
  closes_at: string | null; accepting: boolean
}

const MODALITY: Record<string, string> = { presencial: 'Presencial', remoto: 'Remoto', hibrido: 'Híbrido' }
const CONTRACT: Record<string, string> = {
  indefinido: 'Término indefinido', fijo: 'Término fijo', obra_labor: 'Obra o labor',
  aprendizaje: 'Contrato de aprendizaje', prestacion_servicios: 'Prestación de servicios',
}
const money = (n: number | string) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(n))
const fmtDate = (d: string) => {
  const [y, m, day] = d.slice(0, 10).split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, day).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })
}
const errorOf = (e: unknown, fallback: string) =>
  (e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback

const field = 'w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500'
const MAX = 10 * 1024 * 1024

export function JobPage() {
  const { slug = '' } = useParams()
  const [job, setJob] = useState<Job | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'invalid'>('loading')

  useEffect(() => {
    axios.get<Job>(`${BASE}/${slug}`)
      .then(({ data }) => { setJob(data); setState('ready'); document.title = `${data.title} · ${data.company_name}` })
      .catch(() => setState('invalid'))
  }, [slug])

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <meta name="referrer" content="no-referrer" />
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-500 flex items-center justify-center"><span className="text-white font-bold">F</span></div>
          <div>
            <p className="text-sm font-semibold text-slate-900">{job?.company_name ?? 'Empleo'}</p>
            <p className="text-xs text-slate-400">Trabaja con nosotros · con Finto</p>
          </div>
        </div>

        {state === 'loading' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center"><Loader2 className="w-6 h-6 text-primary-500 animate-spin mx-auto" /></div>
        )}
        {state === 'invalid' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
            <AlertCircle className="w-10 h-10 text-slate-300 mx-auto" />
            <h1 className="text-lg font-bold text-slate-900">Esta vacante no existe o ya no está disponible</h1>
            <p className="text-sm text-slate-500">Puede que se haya cerrado el proceso de selección.</p>
          </div>
        )}
        {state === 'ready' && job && <JobContent slug={slug} job={job} />}
      </div>
    </div>
  )
}

function JobContent({ slug, job }: { slug: string; job: Job }) {
  const salary = job.salary_min || job.salary_max
    ? job.salary_min && job.salary_max ? `${money(job.salary_min)} – ${money(job.salary_max)}`
      : job.salary_min ? `Desde ${money(job.salary_min)}` : `Hasta ${money(job.salary_max!)}`
    : null
  const tags = [
    job.city && { icon: MapPin, text: `${job.city} · ${MODALITY[job.modality] ?? job.modality}` },
    !job.city && { icon: MapPin, text: MODALITY[job.modality] ?? job.modality },
    { icon: Briefcase, text: CONTRACT[job.contract_type] ?? job.contract_type },
    job.closes_at && { icon: CalendarDays, text: `Postulaciones hasta el ${fmtDate(job.closes_at)}` },
  ].filter(Boolean) as { icon: typeof MapPin; text: string }[]

  return <>
    <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{job.title}</h1>
        {(job.area || job.openings > 1) && (
          <p className="text-sm text-slate-500">{[job.area, job.openings > 1 && `${job.openings} vacantes`].filter(Boolean).join(' · ')}</p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {tags.map(({ icon: Icon, text }) => (
          <span key={text} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-xs text-slate-600"><Icon className="w-3.5 h-3.5" />{text}</span>
        ))}
        {salary && <span className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-50 text-xs font-medium text-emerald-700">{salary}</span>}
      </div>
      {job.description && <Section title="Descripción">{job.description}</Section>}
      {job.requirements && <Section title="Requisitos">{job.requirements}</Section>}
    </div>

    {job.accepting ? <ApplyForm slug={slug} /> : (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
        Esta vacante no está recibiendo postulaciones en este momento.
      </div>
    )}
  </>
}

const Section = ({ title, children }: { title: string; children: string }) => (
  <div>
    <h2 className="text-sm font-semibold text-slate-900 mb-1">{title}</h2>
    <p className="text-sm text-slate-600 whitespace-pre-line">{children}</p>
  </div>
)

// Fuera del formulario para que los campos no se vuelvan a montar al escribir
const L = ({ label, required, full, children }: { label: string; required?: boolean; full?: boolean; children: React.ReactNode }) => (
  <label className={cn('flex flex-col gap-1.5', full && 'sm:col-span-2')}>
    <span className="text-xs font-semibold text-slate-500">{label}{required && ' *'}</span>
    {children}
  </label>
)

function ApplyForm({ slug }: { slug: string }) {
  const [f, setF] = useState({
    first_name: '', last_name: '', email: '', phone: '', document_type: 'CC', document_number: '',
    city: '', linkedin_url: '', expected_salary: '', message: '', website: '',
  })
  const [file, setFile] = useState<File | null>(null)
  const [consent, setConsent] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const set = (k: keyof typeof f, v: string) => setF(s => ({ ...s, [k]: v }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!file) { setError('Adjunta tu hoja de vida'); return }
    if (file.size > MAX) { setError('La hoja de vida supera 10 MB'); return }
    setSending(true)
    const fd = new FormData()
    Object.entries(f).forEach(([k, v]) => fd.append(k, k === 'document_type' && !f.document_number ? '' : v))
    fd.append('accepts_data_policy', consent ? 'true' : '')
    fd.append('file', file)
    try {
      await axios.post(`${BASE}/${slug}/apply`, fd)
      setDone(true)
    } catch (err) { setError(errorOf(err, 'No se pudo enviar tu postulación')) } finally { setSending(false) }
  }

  if (done) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
        <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900">¡Recibimos tu postulación!</h2>
        <p className="text-sm text-slate-500">La empresa revisará tu hoja de vida y te contactará si tu perfil avanza en el proceso.</p>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100">
        <h2 className="text-base font-semibold text-slate-900">Postúlate</h2>
        <p className="text-xs text-slate-500">Toma un par de minutos. Los campos con * son obligatorios.</p>
      </div>
      <div className="p-6 grid sm:grid-cols-2 gap-4">
        <L label="Nombres" required><input className={field} required maxLength={80} value={f.first_name} onChange={e => set('first_name', e.target.value)} autoComplete="given-name" /></L>
        <L label="Apellidos" required><input className={field} required maxLength={80} value={f.last_name} onChange={e => set('last_name', e.target.value)} autoComplete="family-name" /></L>
        <L label="Correo" required><input className={field} type="email" required maxLength={200} value={f.email} onChange={e => set('email', e.target.value)} autoComplete="email" /></L>
        <L label="Celular" required><input className={field} type="tel" required minLength={7} maxLength={30} value={f.phone} onChange={e => set('phone', e.target.value)} autoComplete="tel" /></L>
        <L label="Documento">
          <div className="flex gap-2">
            <select className={cn(field, 'w-24')} value={f.document_type} onChange={e => set('document_type', e.target.value)} aria-label="Tipo de documento">
              {['CC', 'CE', 'PA', 'PPT', 'TI'].map(d => <option key={d}>{d}</option>)}
            </select>
            <input className={field} maxLength={20} value={f.document_number} onChange={e => set('document_number', e.target.value.trim())} aria-label="Número de documento" />
          </div>
        </L>
        <L label="Ciudad de residencia"><input className={field} maxLength={80} value={f.city} onChange={e => set('city', e.target.value)} autoComplete="address-level2" /></L>
        <L label="Perfil de LinkedIn"><input className={field} type="url" maxLength={300} placeholder="https://" value={f.linkedin_url} onChange={e => set('linkedin_url', e.target.value)} /></L>
        <L label="Aspiración salarial (COP)"><input className={field} type="number" min={0} value={f.expected_salary} onChange={e => set('expected_salary', e.target.value)} /></L>
        <L label="Hoja de vida" required full>
          <span className={cn(field, 'flex items-center gap-2 cursor-pointer')}>
            <Paperclip className="w-4 h-4 text-slate-400" />
            <span className={cn('truncate', !file && 'text-slate-400')}>{file?.name ?? 'Adjuntar PDF, Word o imagen (máx. 10 MB)'}</span>
            <input type="file" className="sr-only" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,.heic" onChange={e => setFile(e.target.files?.[0] ?? null)} />
          </span>
        </L>
        <L label="¿Por qué te interesa esta vacante?" full>
          <textarea className={field} rows={3} maxLength={3000} value={f.message} onChange={e => set('message', e.target.value)} />
        </L>
        {/* Campo trampa para bots: oculto para personas y lectores de pantalla */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={f.website} onChange={e => set('website', e.target.value)} />
        <label className="sm:col-span-2 flex items-start gap-2 text-xs text-slate-600">
          <input type="checkbox" className="mt-0.5" checked={consent} onChange={e => setConsent(e.target.checked)} required />
          <span>Autorizo a la empresa a tratar mis datos personales para este proceso de selección, conforme a la Ley 1581 de 2012. Puedo pedir que los eliminen en cualquier momento.</span>
        </label>
        {error && <p className="sm:col-span-2 text-sm text-red-600">{error}</p>}
        <div className="sm:col-span-2 flex justify-end">
          <Button type="submit" loading={sending} disabled={!consent}>Enviar postulación</Button>
        </div>
      </div>
    </form>
  )
}
