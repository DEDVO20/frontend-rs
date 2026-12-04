import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Copy, FileText, Pencil, Search, Trash2, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { PageLoader } from '@/components/ui/Spinner'
import {
  STAGES, STAGE_LABELS, VACANCY_STATUS_LABELS, apiError, copyJobLink, fmtDate, fmtMoney, fullName, hrApi, hrKeys,
  useCandidates, useHrCompany, useHrMutation, useVacancy, vacancyMeta,
  type Candidate, type Stage, type Vacancy, type VacancyStatus,
} from '@/features/hr/api'
import { AddCandidateModal, CandidateModal, OpenPublicLink, Stars, VacancyModal, VacancyStatusBadge } from '@/features/hr/Recruitment'
import { HrPage, PButton, PCard, SelectInput, TextInput } from '@/features/hr/ui'
import { useTone } from '@/features/hr/tone'
import { HrScope, QueryError } from '@/features/hr/HrScope'
import { cn } from '@/lib/utils'
import { useConfirm } from '@/components/ui/ConfirmDialog'

const daysSince = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000))

/** Posición entre las tarjetas vecinas (orden fraccionario, igual que el backend). */
function sortBetween(before: number | null, after: number | null) {
  if (before === null && after === null) return 1000
  if (before === null) return after! - 1000
  if (after === null) return before + 1000
  return (before + after) / 2
}

export function VacancyPage() {
  const { id = '' } = useParams()
  return (
    <HrPage title="Selección" subtitle="Tablero de la vacante">
      <HrScope><Board vacancyId={id} /></HrScope>
    </HrPage>
  )
}

function Board({ vacancyId }: { vacancyId: string }) {
  const confirm = useConfirm()
  const t = useTone()
  const navigate = useNavigate()
  const { data: vacancy, isLoading, error } = useVacancy(vacancyId)
  const { data: candidates = [], isLoading: loadingCands } = useCandidates(vacancyId)
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const setStatus = useHrMutation(async (status: VacancyStatus) => hrApi.patch(`/api/hr/vacancies/${vacancyId}`, { status }), 'Estado actualizado')
  const remove = useHrMutation(async () => hrApi.delete(`/api/hr/vacancies/${vacancyId}`), 'Vacante eliminada')

  if (error) return <QueryError error={error} />
  if (isLoading || !vacancy) return <div className="py-10 flex justify-center"><PageLoader /></div>

  const hired = candidates.filter(c => c.stage === 'hired').length
  const withFunnel: Vacancy = { ...vacancy, funnel: { by_stage: {} as Record<Stage, number>, total: candidates.length, active: 0, hired } }
  const q = search.trim().toLowerCase()
  const visible = q ? candidates.filter(c => `${c.first_name} ${c.last_name} ${c.email} ${c.city ?? ''}`.toLowerCase().includes(q)) : candidates
  const salary = vacancy.salary_min || vacancy.salary_max
    ? [vacancy.salary_min && fmtMoney(vacancy.salary_min), vacancy.salary_max && fmtMoney(vacancy.salary_max)].filter(Boolean).join(' – ')
    : null

  return (
    <div className="space-y-5">
      <Link to="/app/hr/recruitment" className={cn('inline-flex items-center gap-1 text-sm', t.link)}><ArrowLeft className="w-4 h-4" />Vacantes</Link>

      <PCard className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className={cn('text-xl font-bold', t.strong)}>{vacancy.title}</h2>
              <VacancyStatusBadge status={vacancy.status} />
            </div>
            <p className={cn('text-sm', t.muted)}>{vacancyMeta(vacancy) || 'Sin detalles'}</p>
            <p className={cn('text-xs', t.faint)}>
              {hired}/{vacancy.openings} contratados · {candidates.length} candidatos
              {salary && ` · ${salary}${vacancy.show_salary ? '' : ' (no visible en el link)'}`}
              {vacancy.closes_at && ` · recibe postulaciones hasta el ${fmtDate(vacancy.closes_at)}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SelectInput value={vacancy.status} onChange={e => setStatus.mutate(e.target.value as VacancyStatus)} className="w-auto" aria-label="Estado de la vacante">
              {Object.entries(VACANCY_STATUS_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </SelectInput>
            <PButton variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>Editar</PButton>
            {candidates.length === 0 && (
              <button className={t.dangerBtn} title="Eliminar vacante" aria-label="Eliminar vacante"
                onClick={() => confirm({
                  title: '¿Eliminar esta vacante?',
                  description: 'Se quita también la publicación en la página de empleos.',
                  confirmLabel: 'Eliminar',
                  onConfirm: () => remove.mutate(undefined, { onSuccess: () => navigate('/app/hr/recruitment') }),
                })}>
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
        <div className={cn('mt-4 pt-4 border-t flex flex-wrap items-center gap-3', t.divider)}>
          {vacancy.status === 'draft' || vacancy.status === 'closed' ? (
            <p className={cn('text-sm', t.muted)}>
              {vacancy.status === 'draft' ? 'Publica la vacante para activar su link de postulación.' : 'La vacante está cerrada: el link ya no está disponible.'}
            </p>
          ) : <>
            <PButton icon={Copy} onClick={() => copyJobLink(vacancy)}>Copiar link de postulación</PButton>
            <OpenPublicLink slug={vacancy.public_slug} />
            {vacancy.status === 'paused' && <span className="text-sm text-amber-600">Pausada: el link se ve pero no recibe postulaciones.</span>}
          </>}
        </div>
      </PCard>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className={cn('absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4', t.faint)} />
          <TextInput value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar candidato" className="pl-9" aria-label="Buscar candidato" />
        </div>
        {vacancy.status !== 'closed' && <PButton variant="secondary" icon={UserPlus} onClick={() => setAdding(true)}>Agregar candidato</PButton>}
      </div>

      {loadingCands ? <div className="py-10 flex justify-center"><PageLoader /></div>
        : <Kanban vacancyId={vacancyId} candidates={visible} onOpen={setOpenId} />}

      {editing && <VacancyModal vacancy={vacancy} onClose={() => setEditing(false)} />}
      {adding && <AddCandidateModal vacancyId={vacancyId} onClose={() => setAdding(false)} />}
      {openId && <CandidateModal candidateId={openId} vacancy={withFunnel} onClose={() => setOpenId(null)} />}
    </div>
  )
}

function Kanban({ vacancyId, candidates, onOpen }: { vacancyId: string; candidates: Candidate[]; onOpen: (id: string) => void }) {
  const confirm = useConfirm()
  const t = useTone()
  const qc = useQueryClient()
  const { companyId } = useHrCompany()
  const key = [...hrKeys.candidates(vacancyId), companyId]
  const [dragId, setDragId] = useState<string | null>(null)
  const [over, setOver] = useState<{ stage: Stage; index: number } | null>(null)

  const columns = useMemo(() => {
    const by = Object.fromEntries(STAGES.map(s => [s, [] as Candidate[]])) as Record<Stage, Candidate[]>
    for (const c of [...candidates].sort((a, b) => a.sort - b.sort)) by[c.stage]?.push(c)
    return by
  }, [candidates])

  const move = useMutation({
    mutationFn: (v: { id: string; stage: Stage; sort: number; rejection_reason?: string | null }) => {
      const { id, ...body } = v
      return hrApi.patch(`/api/hr/candidates/${id}`, body)
    },
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: key })
      const prev = qc.getQueryData<Candidate[]>(key)
      qc.setQueryData<Candidate[]>(key, list => list?.map(c => c.id === v.id ? { ...c, stage: v.stage, sort: v.sort } : c))
      return { prev }
    },
    onError: (e, _v, ctx) => { if (ctx?.prev) qc.setQueryData(key, ctx.prev); toast.error(apiError(e, 'No se pudo mover el candidato')) },
    onSettled: () => { void qc.invalidateQueries({ queryKey: ['hr'] }) },
  })

  const drop = (stage: Stage, index: number) => {
    const card = candidates.find(c => c.id === dragId)
    setDragId(null)
    setOver(null)
    if (!card) return
    if (stage === 'hired') { toast('Para contratar abre la ficha del candidato y usa Contratar'); onOpen(card.id); return }
    if (card.stage === 'hired') { toast.error('El candidato ya fue contratado'); return }
    const col = columns[stage].filter(c => c.id !== card.id)
    const sort = sortBetween(col[index - 1]?.sort ?? null, col[index]?.sort ?? null)
    if (card.stage === stage && Math.abs(sort - card.sort) < 1e-9) return
    if (stage === 'rejected' && card.stage !== 'rejected') {
      confirm({
        title: `¿Descartar a ${fullName(card)}?`,
        type: 'warning',
        confirmLabel: 'Descartar',
        input: { label: 'Motivo del descarte (opcional, solo lo ve el equipo)' },
        onConfirm: reason => move.mutate({ id: card.id, stage, sort, rejection_reason: reason || null }),
      })
      return
    }
    move.mutate({ id: card.id, stage, sort })
  }

  const colTone = (s: Stage) => s === 'hired' ? 'border-t-emerald-500' : s === 'rejected' ? 'border-t-red-400' : t.bo ? 'border-t-primary-400' : 'border-t-gold-500'

  return (
    <div className="flex gap-3 overflow-x-auto pb-3 -mx-1 px-1" aria-label="Tablero de candidatos">
      {STAGES.map(stage => {
        const list = columns[stage]
        const isOver = over?.stage === stage
        return (
          <section key={stage} aria-label={STAGE_LABELS[stage]}
            className={cn('w-64 shrink-0 rounded-xl border-t-4 flex flex-col max-h-[70vh]', colTone(stage),
              t.bo ? 'bg-slate-100/70' : 'bg-sand-300/25 dark:bg-navy-900/60', isOver && 'ring-2 ring-primary-400/60')}
            onDragOver={e => { if (!dragId) return; e.preventDefault(); if (!isOver) setOver({ stage, index: list.length }) }}
            onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null) }}
            onDrop={e => { e.preventDefault(); drop(stage, over?.stage === stage ? over.index : list.length) }}>
            <header className="flex items-center justify-between px-3 py-2.5">
              <h3 className={cn('text-sm font-semibold', t.strong)}>{STAGE_LABELS[stage]}</h3>
              <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full', t.bo ? 'bg-white text-slate-500' : 'bg-cream-100 dark:bg-navy-800', t.muted)}>{list.length}</span>
            </header>
            <ol className="flex-1 overflow-y-auto px-2 pb-2 space-y-2 min-h-[80px]">
              {list.map((c, i) => (
                <li key={c.id}
                  draggable={c.stage !== 'hired'}
                  onDragStart={e => { setDragId(c.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', c.id) }}
                  onDragEnd={() => { setDragId(null); setOver(null) }}
                  onDragOver={e => {
                    if (!dragId) return
                    e.preventDefault(); e.stopPropagation()
                    const r = e.currentTarget.getBoundingClientRect()
                    const index = e.clientY < r.top + r.height / 2 ? i : i + 1
                    if (over?.stage !== stage || over.index !== index) setOver({ stage, index })
                  }}
                  className={cn(isOver && over?.index === i && 'border-t-2 border-primary-500 pt-1', dragId === c.id && 'opacity-40')}>
                  <button onClick={() => onOpen(c.id)}
                    className={cn('w-full text-left rounded-lg p-3 space-y-1.5 transition-shadow',
                      c.stage !== 'hired' && 'cursor-grab active:cursor-grabbing',
                      t.bo ? 'bg-white border border-slate-200 hover:shadow-md' : 'bg-cream-100 dark:bg-navy-800 ring-1 ring-navy-900/5 dark:ring-white/5 hover:shadow-md')}>
                    <div className="flex items-start justify-between gap-2">
                      <p className={cn('text-sm font-medium leading-tight', t.strong)}>{fullName(c)}</p>
                      {c.has_cv && <FileText className={cn('w-3.5 h-3.5 shrink-0 mt-0.5', t.faint)} aria-label="Tiene hoja de vida" />}
                    </div>
                    <p className={cn('text-xs truncate', t.faint)}>{c.city ?? c.email}</p>
                    <div className="flex items-center justify-between gap-2">
                      <Stars value={c.rating} />
                      <span className={cn('text-[11px]', t.faint)} title="Días en la etapa">{daysSince(c.stage_changed_at)} d</span>
                    </div>
                    {c.stage === 'rejected' && c.rejection_reason && <p className="text-[11px] text-red-500 truncate">{c.rejection_reason}</p>}
                  </button>
                </li>
              ))}
              {isOver && over?.index === list.length && list.length > 0 && <li aria-hidden className="h-0.5 bg-primary-500 rounded" />}
              {list.length === 0 && <li className={cn('text-xs text-center py-4', t.faint)}>{stage === 'applied' ? 'Aún no hay postulaciones' : 'Arrastra aquí'}</li>}
            </ol>
          </section>
        )
      })}
    </div>
  )
}
