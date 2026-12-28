import { useEffect, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import axios from 'axios'
import { AlertCircle, Copy, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { PublicBrandHeader } from '@/components/layout/PublicBrandHeader'
import { Button } from '@/components/ui/Button'
import { TriageForm, TriageSubmitted } from '@/features/triage/TriageForm'
import { HealthMap } from '@/features/triage/HealthMap'
import type { AnswerMap, PublicTriage } from '@/features/triage/types'

// Página pública del link privado del triage: el gerente responde sin crear cuenta.
// El token del enlace es la credencial.
const BASE = `${import.meta.env.VITE_API_URL || ''}/auth/triage-link`

export function TriageLinkPage() {
  const { token = '' } = useParams()
  return <Content key={token} token={token} />
}

/** Aviso para quien acaba de generar su link en /triage. */
function NewLinkNotice({ emailedTo }: { emailedTo: string | null }) {
  const copy = async () => {
    try { await navigator.clipboard.writeText(window.location.href); toast.success('Enlace copiado') } catch { toast.info('Copia la dirección de esta página') }
  }
  return (
    <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-primary-200 bg-primary-50 px-4 py-3 text-sm text-slate-700">
      <p className="flex-1 min-w-[220px]">
        <strong>Este es tu enlace personal.</strong> {emailedTo
          ? <>También lo enviamos a <span className="break-all">{emailedTo}</span> para que puedas continuar después.</>
          : 'No pudimos enviarlo a tu correo: cópialo para continuar después.'}
      </p>
      <Button variant="secondary" size="sm" onClick={() => void copy()}><Copy className="w-4 h-4" />Copiar enlace</Button>
    </div>
  )
}

function Content({ token }: { token: string }) {
  const created = useLocation().state as { newLink?: boolean; emailedTo?: string | null } | null
  const [triage, setTriage] = useState<PublicTriage | null>(null)
  const [failed, setFailed] = useState<'invalid' | 'network' | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    axios.get<PublicTriage>(`${BASE}/${token}`)
      .then(({ data }) => { if (active) { setTriage(data); setFailed(null) } })
      .catch(e => { if (active) setFailed(e?.response?.status === 404 ? 'invalid' : 'network') })
    return () => { active = false }
  }, [token, attempt])

  const save = (answers: AnswerMap) =>
    axios.put(`${BASE}/${token}/answers`, { answers: Object.entries(answers).map(([code, a]) => ({ code, ...a })) })
  const submit = async () => {
    const { data } = await axios.post<PublicTriage>(`${BASE}/${token}/submit`)
    setTriage(data)
    window.scrollTo({ top: 0 })
  }

  return (
    <div data-theme="light" className="min-h-screen bg-slate-50 py-8 px-4">
      <meta name="referrer" content="no-referrer" />
      <div className={triage?.state === 'published' ? 'max-w-6xl mx-auto space-y-5' : 'max-w-3xl mx-auto space-y-5'}>
        <PublicBrandHeader title={triage?.company_name ?? 'Triage empresarial'} subtitle="Diagnóstico empresarial" />
        {!triage && !failed && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10"><Loader2 className="w-6 h-6 text-primary-500 animate-spin mx-auto" /></div>
        )}
        {!triage && failed && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
            <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
            <h1 className="text-lg font-bold text-slate-900">
              {failed === 'invalid' ? 'Este enlace no es válido o ya venció' : 'No pudimos cargar el cuestionario'}
            </h1>
            <p className="text-sm text-slate-500">
              {failed === 'invalid' ? 'Pide al equipo de Finto que te envíe un enlace nuevo.' : 'Revisa tu conexión e intenta de nuevo.'}
            </p>
            {failed === 'network' && <Button onClick={() => { setFailed(null); setAttempt(n => n + 1) }}>Reintentar</Button>}
          </div>
        )}
        {triage?.state === 'open' && created?.newLink && <NewLinkNotice emailedTo={created.emailedTo ?? null} />}
        {triage?.state === 'open' && <TriageForm triage={triage} save={save} submit={submit} />}
        {triage?.state === 'published' && <HealthMap companyName={triage.company_name} date={triage.published_at} map={triage.map}
          getPdf={async () => (await axios.get<Blob>(`${BASE}/${token}/pdf`, { responseType: 'blob' })).data} />}
        {triage?.state === 'submitted' && <TriageSubmitted companyName={triage.company_name} />}
      </div>
    </div>
  )
}
