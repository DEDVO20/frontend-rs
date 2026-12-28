import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowLeft, ArrowUp, CheckCircle2, ClipboardList, Link2, Map as MapIcon, Plus, RotateCcw, Send, Trash2, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/Badge'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { PageLoader } from '@/components/ui/Spinner'
import { HrPage, HrTabs, PButton, PCard, SelectInput } from '@/features/hr/ui'
import { AutoSaveText } from '@/features/triage/AutoSaveText'
import { HealthMap } from '@/features/triage/HealthMap'
import { LinkModal } from '@/features/triage/LinkModal'
import { TRIAGE_STATUS } from '@/features/triage/status'
import { errorOf, fmtDate, fmtScore, type Priority, type TriageAnswer, type TriageDetail } from '@/features/triage/types'

const detailKey = (id: string) => [...queryKeys.triage, id]

/** Cada guardado devuelve el triage completo con el puntaje recalculado. */
function useSaveDetail<T>(id: string, request: (v: T) => Promise<{ data: TriageDetail }>, success?: string) {
  const client = useQueryClient()
  return useMutation({
    // Un guardado a la vez: la última respuesta recibida es siempre la más reciente
    scope: { id: `triage-${id}` },
    mutationFn: async (v: T) => (await request(v)).data,
    onSuccess: data => {
      client.setQueryData(detailKey(id), data)
      if (success) toast.success(success)
    },
    onError: e => toast.error(errorOf(e, 'No se pudo guardar')),
  })
}

export function TriageDetailPage() {
  const { id = '' } = useParams()
  const { data, isLoading, error } = useQuery({
    queryKey: detailKey(id),
    queryFn: async () => (await api.get<TriageDetail>(`/api/triage/${id}`)).data,
  })
  return (
    <HrPage title={data?.company_name ?? 'Triage empresarial'} subtitle="Triage empresarial">
      <div className="space-y-5">
        <Link to="/app/triage" className="inline-flex items-center gap-1.5 text-sm text-primary-600 hover:underline"><ArrowLeft className="w-4 h-4" />Todos los triages</Link>
        {isLoading && <div className="py-10 flex justify-center"><PageLoader /></div>}
        {error && <p role="alert" className="p-8 text-center text-sm text-red-600">{errorOf(error, 'No se pudo cargar el triage')}</p>}
        {data && <Detail key={data.id} triage={data} />}
      </div>
    </HrPage>
  )
}

const pendingGaps = (t: TriageDetail) =>
  Object.entries(t.answers).filter(([, a]) => a.original.kind === 'no_info' && !a.reviewed).map(([code]) => code)

function Detail({ triage }: { triage: TriageDetail }) {
  const confirm = useConfirm()
  const client = useQueryClient()
  const editable = triage.status === 'submitted'
  const [tab, setTab] = useState<'review' | 'map'>(editable ? 'review' : 'map')
  const [linking, setLinking] = useState(false)

  const publish = useSaveDetail<void>(triage.id, () => api.post(`/api/triage/${triage.id}/publish`), 'Resultado publicado')
  const reopen = useMutation({
    mutationFn: async () => api.post(`/api/triage/${triage.id}/reopen`),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: queryKeys.triage })
      toast.success('Devuelto. Avísale al gerente con el link.')
      setLinking(true)
    },
    onError: e => toast.error(errorOf(e, 'No se pudo devolver')),
  })
  const gaps = pendingGaps(triage).length
  const canLink = triage.status !== 'submitted' && triage.status !== 'cancelled'

  return <>
    <PCard className="p-5 flex flex-wrap items-center gap-x-8 gap-y-4">
      <div>
        <Badge {...TRIAGE_STATUS[triage.status]} />
        <p className="text-xs text-slate-500 mt-1.5">
          {triage.is_prospect ? 'Prospecto' : 'Cliente'}{triage.contact_name && ` · ${triage.contact_name}`}{triage.contact_email && ` · ${triage.contact_email}`}{triage.contact_phone && ` · ${triage.contact_phone}`}
        </p>
        <p className="text-xs text-slate-400">
          {triage.published_at ? `Publicado el ${fmtDate(triage.published_at)}` : triage.submitted_at ? `Respondido el ${fmtDate(triage.submitted_at)}` : `${triage.answered} de ${triage.total} respondidas`}
        </p>
      </div>
      {triage.score !== null && (
        <div>
          <p className="text-xs text-slate-500">Salud general</p>
          <p className="text-2xl font-bold text-slate-900">{fmtScore(triage.score)} / 5</p>
        </div>
      )}
      {editable && (
        <div>
          <p className="text-xs text-slate-500">Brechas sin validar</p>
          <p className={cn('text-2xl font-bold', gaps ? 'text-amber-700' : 'text-slate-900')}>{gaps}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2 ml-auto">
        {canLink && <PButton variant="secondary" icon={Link2} onClick={() => setLinking(true)}>{triage.status === 'published' ? 'Compartir resultado' : 'Link del cuestionario'}</PButton>}
        {editable && <>
          <PButton variant="secondary" icon={Undo2} loading={reopen.isPending} onClick={() => confirm({
            title: '¿Devolver el cuestionario al gerente?',
            description: 'Podrá cambiar sus respuestas y enviarlo de nuevo. Tus ajustes se conservan, salvo en las respuestas que cambie.',
            type: 'warning', confirmLabel: 'Devolver', onConfirm: () => reopen.mutate(),
          })}>Devolver</PButton>
          <PButton icon={Send} loading={publish.isPending} onClick={() => confirm({
            title: '¿Publicar el resultado?',
            description: `${gaps ? `Quedan ${gaps} brechas de información sin validar. ` : ''}El gerente podrá ver el mapa en su link. Después de publicar no se puede modificar.`,
            type: gaps ? 'warning' : 'info', confirmLabel: 'Publicar',
            onConfirm: () => publish.mutate(undefined, { onSuccess: () => {
              setTab('map'); setLinking(true)
              void client.invalidateQueries({ queryKey: queryKeys.triage, exact: true })
            } }),
          })}>Publicar</PButton>
        </>}
      </div>
    </PCard>

    {!triage.map
      ? <PCard className="p-8 text-center text-sm text-slate-500">{triage.status === 'cancelled' ? 'Este triage fue cancelado.' : 'El resultado aparece aquí cuando el gerente envíe sus respuestas.'}</PCard>
      : <>
        <HrTabs value={tab} onChange={setTab} tabs={[{ id: 'review', label: 'Revisión', icon: ClipboardList }, { id: 'map', label: 'Mapa de Salud', icon: MapIcon }] as const} />
        {tab === 'map'
          ? <HealthMap companyName={triage.company_name} date={triage.published_at ?? triage.submitted_at ?? triage.created_at} map={triage.map} preview={triage.status !== 'published'}
              getPdf={triage.status === 'published' ? async () => (await api.get<Blob>(`/api/triage/${triage.id}/pdf`, { responseType: 'blob' })).data : undefined} />
          : <Review triage={triage} editable={editable} />}
      </>}
    {linking && canLink && <LinkModal triage={triage} onClose={() => setLinking(false)} />}
  </>
}

function Review({ triage, editable }: { triage: TriageDetail; editable: boolean }) {
  // La lista de brechas se fija por la respuesta original: validar una no la saca de la vista
  const gaps = triage.areas.flatMap(a => a.dimensions.flatMap(d => d.questions.filter(q => triage.answers[q.code]?.original.kind === 'no_info').map(q => ({ q, d }))))
  const results = new Map(triage.map!.areas.flatMap(a => a.dimensions.map(d => [d.code, d] as const)))

  return (
    <div className="grid xl:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
      <div className="space-y-5 min-w-0">
        <PCard className="overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">Brechas de información ({gaps.length})</h2>
            <p className="text-xs text-slate-500">El gerente no tenía el dato o no podía demostrarlo. Asigna un puntaje si lo validaste, o confirma que no hay información.</p>
          </div>
          {gaps.length
            ? <ul>{gaps.map(({ q, d }) => <AnswerRow key={q.code} triage={triage} code={q.code} text={q.text} context={d.name} editable={editable} />)}</ul>
            : <p className="px-5 py-4 text-sm text-slate-500">No hay brechas: respondió todo con puntaje o “No aplica”.</p>}
        </PCard>

        <PCard className="overflow-hidden">
          <h2 className="px-5 py-4 border-b border-slate-100 text-base font-semibold text-slate-900">Todas las respuestas</h2>
          {triage.areas.map(a => (
            <div key={a.id}>
              <h3 className="px-5 py-2 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">{a.name}</h3>
              {a.dimensions.map(d => {
                const r = results.get(d.code)
                return (
                  <details key={d.code} className="border-b border-slate-100 last:border-0">
                    <summary className="cursor-pointer px-5 py-3 text-sm text-slate-800 hover:bg-slate-50">
                      {d.name}
                      <span className="float-right text-xs text-slate-500">
                        {r?.status === 'not_applicable' ? 'No aplica' : r?.score == null ? 'Sin datos' : `${fmtScore(r.score)} / 5`}
                      </span>
                    </summary>
                    <ul className="border-t border-slate-100">
                      {d.questions.map(q => <AnswerRow key={q.code} triage={triage} code={q.code} text={q.text} editable={editable} />)}
                    </ul>
                  </details>
                )
              })}
            </div>
          ))}
        </PCard>
      </div>

      <div className="space-y-5">
        <Priorities triage={triage} editable={editable} />
        <Notes triage={triage} editable={editable} />
      </div>
    </div>
  )
}

const toValue = (a: TriageAnswer | null) => !a ? '' : a.kind === 'score' ? String(a.score) : a.kind
const fromValue = (v: string): TriageAnswer | null =>
  !v ? null : v === 'no_info' || v === 'not_applicable' ? { kind: v } : { kind: 'score', score: Number(v) }

function AnswerRow({ triage, code, text, context, editable }: {
  triage: TriageDetail; code: string; text: string; context?: string; editable: boolean
}) {
  const answer = triage.answers[code]
  const save = useSaveDetail<{ reviewed: TriageAnswer | null; note: string }>(triage.id, v => api.patch(`/api/triage/${triage.id}/answers/${code}`, v))
  if (!answer) return null

  const label = (a: TriageAnswer) => a.kind === 'no_info' ? 'Sin información' : a.kind === 'not_applicable' ? 'No aplica'
    : `${a.score} · ${triage.scale.find(s => s.score === a.score)?.label ?? ''}`
  // Mientras guarda vale lo último elegido o escrito
  const { reviewed, note } = save.isPending ? save.variables : answer

  return (
    <li className="px-5 py-4 border-b border-slate-100 last:border-0 space-y-2">
      {context && <p className="text-xs text-slate-400">{context}</p>}
      <p className="text-sm text-slate-900">{text}</p>
      <p className="text-xs text-slate-500">Respondió: <strong className="font-semibold text-slate-700">{label(answer.original)}</strong></p>
      {editable ? (
        <div className="flex flex-col sm:flex-row gap-2">
          <SelectInput className="sm:w-60" aria-label={`Ajuste de: ${text}`} value={toValue(reviewed)}
            onChange={e => save.mutate({ reviewed: fromValue(e.target.value), note })}>
            <option value="">Sin ajuste</option>
            {triage.scale.map(s => <option key={s.score} value={s.score}>{s.score} · {s.label}</option>)}
            <option value="no_info">{answer.original.kind === 'no_info' ? 'Confirmar: sin información' : 'Sin información'}</option>
            <option value="not_applicable">No aplica</option>
          </SelectInput>
          <AutoSaveText value={answer.note} maxLength={2000} placeholder="Nota interna (opcional)" label={`Nota de: ${text}`}
            onSave={n => save.mutate({ reviewed, note: n })} />
        </div>
      ) : (answer.reviewed || answer.note) && (
        <p className="text-xs text-slate-500">
          {answer.reviewed && <>Ajuste: <strong className="font-semibold text-slate-700">{label(answer.reviewed)}</strong></>}
          {answer.note && <span className="block">Nota: {answer.note}</span>}
        </p>
      )}
      {editable && answer.reviewed && !save.isPending && <p className="inline-flex items-center gap-1 text-xs text-emerald-700"><CheckCircle2 className="w-3.5 h-3.5" />Revisada</p>}
    </li>
  )
}

function Priorities({ triage, editable }: { triage: TriageDetail; editable: boolean }) {
  // null: sin cambios pendientes, se muestran las guardadas
  const [draft, setDraft] = useState<Priority[] | null>(null)
  const save = useSaveDetail<Priority[] | null>(triage.id, priorities => api.patch(`/api/triage/${triage.id}/review`, { priorities }))
  const items = draft ?? triage.map!.priorities
  const commit = (next: Priority[]) => {
    setDraft(next)
    save.mutate(next, { onSuccess: () => setDraft(d => d === next ? null : d) })
  }
  const dims = triage.areas.flatMap(a => a.dimensions)
  const name = (code: string) => dims.find(d => d.code === code)?.name ?? code
  const unused = dims.filter(d => !items.some(p => p.dimension === d.code))

  const move = (i: number, by: number) => {
    const next = [...items]
    const [item] = next.splice(i, 1)
    next.splice(i + by, 0, item!)
    commit(next)
  }
  // Tras editarlas a mano, un ajuste puede cambiar cuáles calcula el sistema
  const missing = triage.custom_priorities ? triage.suggested_priorities.filter(s => !items.some(p => p.dimension === s.dimension)) : []
  const extra = triage.custom_priorities ? items.filter(p => !triage.suggested_priorities.some(s => s.dimension === p.dimension)) : []

  return (
    <PCard className="p-5 space-y-3">
      <div>
        <h2 className="text-base font-semibold text-slate-900">Prioridades de intervención</h2>
        <p className="text-xs text-slate-500">{triage.custom_priorities ? 'Editadas por Finto.' : 'Calculadas según puntaje y cobertura.'} El mapa destaca las 3 primeras.</p>
      </div>
      {editable && (missing.length > 0 || extra.length > 0) && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {missing.length > 0 && <>El cálculo actual también sugiere: {missing.map(p => name(p.dimension)).join(', ')}. </>}
          {extra.length > 0 && <>No las sugiere el cálculo: {extra.map(p => name(p.dimension)).join(', ')}.</>}
        </p>
      )}
      {!items.length && <p className="text-sm text-slate-500">Sin prioridades.</p>}
      <ol className="space-y-3">
        {items.map((p, i) => (
          <li key={p.dimension} className="space-y-1">
            <div className="flex items-center gap-1">
              <span className="flex-1 text-xs text-slate-500">{i + 1}. {name(p.dimension)}</span>
              {editable && <>
                <IconBtn label={`Subir ${name(p.dimension)}`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="w-4 h-4" /></IconBtn>
                <IconBtn label={`Bajar ${name(p.dimension)}`} disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown className="w-4 h-4" /></IconBtn>
                <IconBtn label={`Quitar ${name(p.dimension)}`} onClick={() => commit(items.filter(x => x !== p))}><Trash2 className="w-4 h-4" /></IconBtn>
              </>}
            </div>
            {editable
              ? <AutoSaveText value={p.action} maxLength={200} label={`Acción para ${name(p.dimension)}`}
                  requiredMessage="Escribe la acción; mientras tanto se conserva la anterior."
                  onSave={action => commit(items.map((x, k) => k === i ? { ...x, action } : x))} />
              : <p className="text-sm text-slate-900">{p.action}</p>}
          </li>
        ))}
      </ol>
      {editable && <>
        {unused.length > 0 && (
          <label className="flex items-center gap-2 text-slate-400"><Plus className="w-4 h-4 shrink-0" />
            <SelectInput value="" aria-label="Agregar prioridad" onChange={e => {
              const d = dims.find(x => x.code === e.target.value)
              if (d) commit([...items, { dimension: d.code, action: d.action }])
            }}>
              <option value="">Agregar una dimensión…</option>
              {unused.map(d => <option key={d.code} value={d.code}>{d.name}</option>)}
            </SelectInput>
          </label>
        )}
        {triage.custom_priorities && (
          <PButton variant="ghost" icon={RotateCcw} disabled={save.isPending} onClick={() => { setDraft(null); save.mutate(null) }}>Usar las calculadas</PButton>
        )}
        <SaveHint pending={save.isPending} failed={save.isError} />
      </>}
    </PCard>
  )
}

function SaveHint({ pending, failed }: { pending: boolean; failed: boolean }) {
  return (
    <p aria-live="polite" className={cn('text-xs', failed && !pending ? 'text-red-600' : 'text-slate-400')}>
      {pending ? 'Guardando…' : failed ? 'No se guardó el último cambio. Edítalo de nuevo para reintentar.' : 'Los cambios se guardan solos.'}
    </p>
  )
}

function IconBtn({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick}
      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30">{children}</button>
  )
}

function Notes({ triage, editable }: { triage: TriageDetail; editable: boolean }) {
  const save = useSaveDetail<string>(triage.id, controller_notes => api.patch(`/api/triage/${triage.id}/review`, { controller_notes }))
  return (
    <PCard className="p-5 space-y-3">
      <div>
        <h2 className="text-base font-semibold text-slate-900">Notas internas</h2>
        <p className="text-xs text-slate-500">Solo las ve el equipo Finto.</p>
      </div>
      {editable ? <>
        <AutoSaveText rows={5} maxLength={8000} value={triage.controller_notes} label="Notas internas" onSave={notes => save.mutate(notes)} />
        <SaveHint pending={save.isPending} failed={save.isError} />
      </> : <p className="text-sm text-slate-700 whitespace-pre-wrap">{triage.controller_notes || 'Sin notas.'}</p>}
    </PCard>
  )
}
