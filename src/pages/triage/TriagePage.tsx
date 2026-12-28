import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Activity, Ban, Copy, ExternalLink, Link2, Megaphone, Plus, Search } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'
import { Badge } from '@/components/ui/Badge'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { PageLoader } from '@/components/ui/Spinner'
import { EmptyState, HrPage, PButton, PCard, SelectInput, TextInput } from '@/features/hr/ui'
import { useTone } from '@/features/hr/tone'
import { CreateTriageModal } from '@/features/triage/CreateTriageModal'
import { LinkModal } from '@/features/triage/LinkModal'
import { TRIAGE_STATUS as STATUS } from '@/features/triage/status'
import { errorOf, fmtDate, fmtScore, type TriageStatus, type TriageSummary } from '@/features/triage/types'

const isOpen = (t: TriageSummary) => t.status === 'draft' || t.status === 'in_progress'
/** Filas que se muestran antes de pedir más: un envío masivo puede traer miles. */
const PAGE = 100
const hasLinkActions = (t: TriageSummary) => isOpen(t) || t.status === 'published'

/** Link único para envíos masivos: cada persona se registra y genera el suyo. */
function PublicLink() {
  const t = useTone()
  const url = `${window.location.origin}/triage`
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); toast.success('Link copiado') } catch { toast.info('Selecciona y copia el link') }
  }
  return (
    <PCard className="p-4 flex flex-wrap items-center gap-x-4 gap-y-3">
      <Megaphone className="w-5 h-5 text-primary-500 shrink-0" aria-hidden />
      <div className="flex-1 min-w-[220px]">
        <p className={`text-sm font-medium ${t.strong}`}>Link para envíos masivos</p>
        <p className={`text-xs ${t.muted}`}>Es el mismo para todos: cada persona se registra y genera su propio triage.</p>
        <p className="text-sm text-primary-600 break-all select-all mt-1">{url}</p>
      </div>
      <div className="flex gap-2">
        <PButton variant="secondary" icon={Copy} onClick={() => void copy()}>Copiar</PButton>
        <a href="/triage" target="_blank" rel="noopener" className={t.iconBtn} title="Abrir la página" aria-label="Abrir la página pública"><ExternalLink className="w-4 h-4" /></a>
      </div>
    </PCard>
  )
}

/** Triages empresariales: crear, enviar el link privado y seguir el avance. */
export function TriagePage() {
  const t = useTone()
  const confirm = useConfirm()
  const client = useQueryClient()
  const [status, setStatus] = useState<'all' | TriageStatus>('all')
  const [source, setSource] = useState<'all' | TriageSummary['source']>('all')
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [creating, setCreating] = useState(false)
  const [linkId, setLinkId] = useState<string | null>(null)

  const { data: rows = [], isLoading, error } = useQuery({
    queryKey: queryKeys.triage,
    queryFn: async () => (await api.get<TriageSummary[]>('/api/triage')).data,
  })
  const cancel = useMutation({
    mutationFn: async (id: string) => api.post(`/api/triage/${id}/cancel`),
    onSuccess: () => { toast.success('Triage cancelado'); return client.invalidateQueries({ queryKey: queryKeys.triage }) },
    onError: e => toast.error(errorOf(e, 'No se pudo cancelar')),
  })

  const q = search.trim().toLowerCase()
  const shown = rows.filter(r => (status === 'all' || r.status === status) && (source === 'all' || r.source === source)
    && (!q || [r.company_name, r.contact_name, r.contact_email, r.contact_phone].some(v => v?.toLowerCase().includes(q))))
  const linked = rows.find(r => r.id === linkId)

  return (
    <HrPage title="Triage empresarial" subtitle="Diagnóstico de madurez de clientes y prospectos"
      right={<PButton icon={Plus} onClick={() => setCreating(true)}>Nuevo triage</PButton>}>
      <div className="space-y-4">
        <PublicLink />
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <TextInput type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar empresa o contacto" aria-label="Buscar" className="pl-9" />
          </div>
          <SelectInput value={status} onChange={e => setStatus(e.target.value as typeof status)} className="w-auto" aria-label="Filtrar por estado">
            <option value="all">Todos los estados</option>
            {Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
          </SelectInput>
          <SelectInput value={source} onChange={e => setSource(e.target.value as typeof source)} className="w-auto" aria-label="Filtrar por origen">
            <option value="all">Todos los orígenes</option>
            <option value="web">Página web</option>
            <option value="finto">Creados por Finto</option>
          </SelectInput>
        </div>

        <PCard className="overflow-hidden">
          {isLoading ? <div className="py-10 flex justify-center"><PageLoader /></div>
            : error ? <p role="alert" className="p-8 text-center text-sm text-red-600">{errorOf(error, 'No se pudieron cargar los triages')}</p>
              : !shown.length ? (
                <EmptyState icon={Activity} title={rows.length ? 'Sin resultados' : 'Aún no hay triages'}
                  text={rows.length ? 'Cambia la búsqueda o los filtros.' : 'Crea el primero y envía el link para que el gerente responda sin crear cuenta.'} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className={t.thead}>{['Empresa', 'Contacto', 'Avance', 'Estado', 'Link', ''].map((h, i) => <th key={i} className={t.th}>{h}</th>)}</tr></thead>
                    <tbody>
                      {shown.slice(0, limit).map(r => (
                        <tr key={r.id} className={`border-b last:border-0 ${t.divider}`}>
                          <td className="px-4 py-3">
                            <Link to={`/app/triage/${r.id}`} className={`font-medium hover:underline ${t.strong}`}>{r.company_name}</Link>
                            <p className={`text-xs ${t.faint}`}>{r.is_prospect ? 'Prospecto' : 'Cliente'}{r.source === 'web' && ' · página web'} · creado el {fmtDate(r.created_at)}</p>
                          </td>
                          <td className={`px-4 py-3 ${t.muted}`}>
                            <p>{r.contact_name || '—'}</p>
                            {r.contact_email && <p className="text-xs">{r.contact_email}</p>}
                            {r.contact_phone && <p className="text-xs">{r.contact_phone}</p>}
                          </td>
                          <td className="px-4 py-3 min-w-[130px]">
                            <p className={`text-xs mb-1 ${t.muted}`}>{r.answered} de {r.total}</p>
                            <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                              <div className="h-full rounded-full bg-primary-500" style={{ width: `${(r.answered / r.total) * 100}%` }} />
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <Badge {...STATUS[r.status]} />
                            {r.score !== null
                              ? <p className={`text-xs mt-1 ${t.muted}`}>Salud general {fmtScore(r.score)} / 5</p>
                              : r.submitted_at && <p className={`text-xs mt-1 ${t.faint}`}>{fmtDate(r.submitted_at)}</p>}
                          </td>
                          <td className={`px-4 py-3 text-xs whitespace-nowrap ${t.muted}`}>
                            {!hasLinkActions(r) ? '—' : !r.has_link ? 'Sin link vigente' : <>
                              <p>{r.link_sent_at ? `Enviado el ${fmtDate(r.link_sent_at)}` : 'Creado, sin enviar por correo'}</p>
                              <p className={t.faint}>Vence el {fmtDate(r.link_expires_at!)}</p>
                            </>}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {hasLinkActions(r) && (
                              <button onClick={() => setLinkId(r.id)} className={t.iconBtn} title="Link del gerente" aria-label={`Link de ${r.company_name}`}><Link2 className="w-4 h-4" /></button>
                            )}
                            {(isOpen(r) || r.status === 'submitted') && (
                              <button className={t.dangerBtn} title="Cancelar triage" aria-label={`Cancelar triage de ${r.company_name}`}
                                onClick={() => confirm({
                                  title: `¿Cancelar el triage de ${r.company_name}?`,
                                  description: 'El link deja de funcionar y no se puede reactivar. Las respuestas se conservan.',
                                  type: 'warning', confirmLabel: 'Cancelar triage', cancelLabel: 'Volver',
                                  onConfirm: async () => { await cancel.mutateAsync(r.id).catch(() => {}) },
                                })}><Ban className="w-4 h-4" /></button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {shown.length > limit && (
                    <div className={`flex items-center justify-center gap-3 p-3 border-t text-xs ${t.divider} ${t.muted}`}>
                      Mostrando {limit} de {shown.length}
                      <PButton variant="secondary" onClick={() => setLimit(n => n + PAGE)}>Ver más</PButton>
                    </div>
                  )}
                </div>
              )}
        </PCard>
      </div>
      {creating && <CreateTriageModal onClose={() => setCreating(false)} onCreated={id => { setCreating(false); setLinkId(id) }} />}
      {linked && <LinkModal key={linked.id} triage={linked} onClose={() => setLinkId(null)} />}
    </HrPage>
  )
}
