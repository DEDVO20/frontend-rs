import { useState, type FormEvent, type InputHTMLAttributes } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { ArrowLeft, ArrowRight, MailCheck } from 'lucide-react'
import { PublicBrandHeader } from '@/components/layout/PublicBrandHeader'
import { Button } from '@/components/ui/Button'
import { errorOf } from '@/features/triage/types'
import { usePageMeta } from '@/lib/usePageMeta'

// Página pública /triage: el enlace único de los envíos masivos. Cada persona se
// registra y genera su propio link privado para responder el cuestionario.
const START_URL = `${import.meta.env.VITE_API_URL || ''}/auth/triage-link/start`

type StartResult = { state: 'created'; token: string; emailed: boolean } | { state: 'resent' }

const STEPS = [
  'Registra tu empresa y recibe tu enlace personal.',
  'Responde 75 afirmaciones sobre tu negocio, tus finanzas y tu equipo. Puedes pausar y continuar después.',
  'Finto revisa tus respuestas y te comparte tu Mapa de Salud Empresarial.',
]

const inputClass = 'w-full px-3 py-2.5 text-base sm:text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500'

function TextField({ label, onValue, ...props }: { label: string; onValue: (v: string) => void } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      <input {...props} className={inputClass} onChange={e => onValue(e.target.value)} />
    </label>
  )
}

export function TriageStartPage() {
  usePageMeta({
    title: 'Triage empresarial · Finto',
    description: 'Responde el diagnóstico empresarial de Finto y recibe el Mapa de Salud de tu negocio, tus finanzas y tu equipo.',
    path: '/triage',
  })
  const navigate = useNavigate()
  const [f, setF] = useState({ prospect_company: '', contact_name: '', contact_email: '', contact_phone: '', website: '' })
  const [consent, setConsent] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [resentTo, setResentTo] = useState('')
  const set = (k: keyof typeof f) => (v: string) => setF(s => ({ ...s, [k]: v }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSending(true)
    setError('')
    try {
      const { data } = await axios.post<StartResult>(START_URL, {
        ...f, contact_phone: f.contact_phone.trim() || undefined, accepts_data_policy: consent,
      })
      if (data.state === 'created') {
        navigate(`/triage/${data.token}`, { state: { newLink: true, emailedTo: data.emailed ? f.contact_email.trim() : null } })
        window.scrollTo({ top: 0 })
      } else setResentTo(f.contact_email.trim())
    } catch (err) {
      setError(errorOf(err, 'No pudimos generar tu enlace. Revisa tu conexión e intenta de nuevo.'))
    } finally { setSending(false) }
  }

  return (
    <div data-theme="light" className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-5">
        <Link to="/" className="inline-flex items-center gap-1.5 py-1 text-sm font-medium text-slate-600 hover:text-primary-600"><ArrowLeft className="w-4 h-4" />Atrás</Link>
        <Link to="/" aria-label="Ir al inicio de Finto" className="block"><PublicBrandHeader title="Triage empresarial" subtitle="Diagnóstico empresarial" /></Link>

        {resentTo ? (
          <section role="status" className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-10 text-center space-y-3">
            <MailCheck className="w-12 h-12 text-primary-500 mx-auto" />
            <h1 className="text-xl font-display font-bold text-navy-900">Ya tienes un triage en curso</h1>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Enviamos tu enlace a <strong className="break-all">{resentTo}</strong> para que continúes donde quedaste. Si no lo ves, revisa la carpeta de spam.
            </p>
            <Button variant="secondary" onClick={() => setResentTo('')}>Volver al registro</Button>
          </section>
        ) : <>
          <section className="space-y-4">
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-navy-900">Conoce el estado de salud de tu empresa</h1>
            <ol className="space-y-2">
              {STEPS.map((s, i) => (
                <li key={s} className="flex gap-3 text-sm text-slate-600">
                  <span aria-hidden className="shrink-0 w-6 h-6 rounded-full bg-primary-50 text-primary-700 text-xs font-bold flex items-center justify-center">{i + 1}</span>
                  <span className="pt-0.5">{s}</span>
                </li>
              ))}
            </ol>
          </section>

          <form onSubmit={submit} className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 grid sm:grid-cols-2 gap-4">
            <TextField label="Nombre de la empresa" required minLength={2} maxLength={120} autoComplete="organization" value={f.prospect_company} onValue={set('prospect_company')} />
            <TextField label="Tu nombre" required minLength={2} maxLength={100} autoComplete="name" value={f.contact_name} onValue={set('contact_name')} />
            <TextField label="Correo" type="email" required maxLength={254} autoComplete="email" value={f.contact_email} onValue={set('contact_email')} />
            <TextField label="Celular (opcional)" type="tel" maxLength={25} autoComplete="tel" value={f.contact_phone} onValue={set('contact_phone')} />
            {/* Campo trampa para bots: oculto para personas y lectores de pantalla */}
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={f.website} onChange={e => set('website')(e.target.value)} />
            <label className="sm:col-span-2 flex items-start gap-2.5 text-sm text-slate-600">
              <input type="checkbox" required className="mt-1 shrink-0" checked={consent} onChange={e => setConsent(e.target.checked)} />
              <span>
                Autorizo a Finto (RAD Services S.A.S.) a tratar mis datos para realizar este diagnóstico y contactarme sobre sus resultados y servicios, según su{' '}
                <a href="/politica-tratamiento-datos" target="_blank" rel="noopener" className="text-primary-600 underline">Política de Tratamiento de Datos</a>.
              </span>
            </label>
            {error && <p role="alert" className="sm:col-span-2 text-sm text-red-600">{error}</p>}
            <div className="sm:col-span-2">
              <Button type="submit" size="lg" loading={sending} className="w-full sm:w-auto">Generar mi enlace{!sending && <ArrowRight className="w-4 h-4" />}</Button>
            </div>
          </form>
        </>}
      </div>
    </div>
  )
}
