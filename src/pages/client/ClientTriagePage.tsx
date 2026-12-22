import { Link, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Activity, ArrowLeft, ArrowRight } from 'lucide-react'
import { api } from '@/lib/api'
import { Badge } from '@/components/ui/Badge'
import { PageLoader } from '@/components/ui/Spinner'
import { EmptyState, HrPage, PCard } from '@/features/hr/ui'
import { useTone } from '@/features/hr/tone'
import { HealthMap } from '@/features/triage/HealthMap'
import { TriageForm, TriageSubmitted } from '@/features/triage/TriageForm'
import { useMyTriages } from '@/features/triage/useMyTriages'
import { queryKeys } from '@/lib/queryKeys'
import { errorOf, fmtDate, fmtScore, type AnswerMap, type MyTriage, type PublicTriage } from '@/features/triage/types'

const STATE = {
  open:      { label: 'Por responder', color: 'yellow', action: 'Responder' },
  submitted: { label: 'En revisión',   color: 'blue',   action: 'Ver' },
  published: { label: 'Listo',         color: 'green',  action: 'Ver mapa' },
} as const

const describe = (t: MyTriage) =>
  t.state === 'published' ? `Publicado el ${fmtDate(t.published_at!)}`
    : t.state === 'submitted' ? `Enviado el ${fmtDate(t.submitted_at!)}. Finto está revisando las respuestas.`
      : t.answered ? `${t.answered} de ${t.total} afirmaciones respondidas` : `${t.total} afirmaciones. Se guarda solo y puedes retomarlo.`

/** Portal del cliente: diagnósticos de su empresa. */
export function ClientTriagePage() {
  const t = useTone()
  const { data = [], isLoading, error } = useMyTriages()
  return (
    <HrPage title="Diagnóstico empresarial" subtitle="Mapa de Salud de tu empresa">
      {isLoading ? <div className="py-10 flex justify-center"><PageLoader /></div>
        : error ? <p role="alert" className="py-8 text-center text-sm text-red-600">{errorOf(error, 'No se pudieron cargar los diagnósticos')}</p>
          : !data.length ? <PCard><EmptyState icon={Activity} title="Aún no tienes diagnósticos" text="Cuando Finto prepare uno para tu empresa, podrás responderlo y ver el resultado aquí." /></PCard>
            : (
              <ul className="space-y-3">
                {data.map(x => (
                  <li key={x.id}>
                    <PCard className="p-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                      <div className="flex-1 min-w-[220px]">
                        <Badge label={STATE[x.state].label} color={STATE[x.state].color} />
                        <p className={`mt-2 font-display font-bold ${t.strong}`}>Diagnóstico del {fmtDate(x.created_at)}</p>
                        <p className={`text-sm ${t.muted}`}>{describe(x)}</p>
                      </div>
                      {x.score !== null && (
                        <div>
                          <p className={`text-xs ${t.muted}`}>Salud general</p>
                          <p className={`font-display text-2xl font-bold ${t.strong}`}>{fmtScore(x.score)} / 5</p>
                        </div>
                      )}
                      <Link to={`/app/triage/${x.id}`} aria-label={`${STATE[x.state].action}: diagnóstico del ${fmtDate(x.created_at)}`}
                        className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-bold text-cream-100 hover:bg-navy-800 dark:bg-brand-600 dark:hover:bg-brand-500">
                        {x.state === 'open' && x.answered ? 'Continuar' : STATE[x.state].action}<ArrowRight className="w-4 h-4" />
                      </Link>
                    </PCard>
                  </li>
                ))}
              </ul>
            )}
    </HrPage>
  )
}

export function ClientTriageDetailPage() {
  const { id = '' } = useParams()
  const t = useTone()
  const client = useQueryClient()
  const url = `/api/triage/mine/${id}`
  const key = [...queryKeys.triageMine, id]
  const { data, isLoading, error } = useQuery({
    queryKey: key,
    queryFn: async () => (await api.get<PublicTriage>(url)).data,
    // El formulario toma las respuestas solo al abrirse: nunca debe partir de una copia vieja
    gcTime: 0, staleTime: Infinity,
  })
  const refreshList = () => client.invalidateQueries({ queryKey: queryKeys.triageMine, exact: true })
  const save = async (answers: AnswerMap) => {
    await api.put(`${url}/answers`, { answers: Object.entries(answers).map(([code, a]) => ({ code, ...a })) })
    void refreshList()
  }
  const submit = async () => {
    const res = await api.post<PublicTriage>(`${url}/submit`)
    client.setQueryData(key, res.data)
    void refreshList()
  }

  return (
    <HrPage title="Diagnóstico empresarial" subtitle={data?.company_name}>
      <div className="space-y-5">
        <Link to="/app/triage" className={`inline-flex items-center gap-1.5 text-sm ${t.link}`}><ArrowLeft className="w-4 h-4" />Todos los diagnósticos</Link>
        {isLoading && <div className="py-10 flex justify-center"><PageLoader /></div>}
        {error && <p role="alert" className="py-8 text-center text-sm text-red-600">{errorOf(error, 'No se pudo cargar el diagnóstico')}</p>}
        {data?.state === 'published' && (
          <HealthMap companyName={data.company_name} date={data.published_at} map={data.map}
            getPdf={async () => (await api.get<Blob>(`${url}/pdf`, { responseType: 'blob' })).data} />
        )}
        {/* El cuestionario solo tiene versión clara: lleva su propio fondo en modo oscuro */}
        {data && data.state !== 'published' && (
          <div data-theme="light" className="max-w-3xl mx-auto rounded-2xl bg-slate-50 p-4">
            {data.state === 'open'
              ? <TriageForm key={id} triage={data} save={save} submit={submit} portal />
              : <TriageSubmitted companyName={data.company_name} portal />}
          </div>
        )}
      </div>
    </HrPage>
  )
}
