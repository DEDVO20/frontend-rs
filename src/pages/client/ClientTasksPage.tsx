import { useState, useMemo, useRef, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { PortalTopBar } from '@/components/layout/PortalTopBar'
import { PageLoader } from '@/components/ui/Spinner'
import { FintoIcon, type FintoIconName } from '@/components/ui/FintoIcon'
import { PButton } from '@/features/hr/ui'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { useAuthStore } from '@/stores/authStore'
import { cn } from '@/lib/utils'
import { SERVICE_AREA_LABELS, useAreaParam, type ServiceArea } from '@/lib/serviceAreas'
import { Search, ChevronLeft, ChevronRight, ChevronRight as Open, X, Upload, FileText, CheckCircle2, Info } from 'lucide-react'

type Task = {
  id: string
  title: string
  description?: string | null
  status: 'pending' | 'in_progress' | 'done' | 'overdue'
  due_date?: string | null
  requires_document?: boolean
  document_id?: string | null
  service_id?: string | null
  closed_manually?: boolean
  closure_reason?: string | null
  services?: { name: string; area: ServiceArea | null } | null
  documents?: { id: string; title?: string | null; original_name?: string | null; created_at?: string } | null
}

type StatusKey = 'overdue' | 'pending' | 'in_progress' | 'done'
const STATUS: Record<StatusKey, { label: string; text: string; dot: string }> = {
  overdue:     { label: 'Vencida',    text: 'text-red-500',                           dot: 'bg-red-500' },
  pending:     { label: 'Pendiente',  text: 'text-gold-600 dark:text-gold-400',       dot: 'bg-gold-500' },
  in_progress: { label: 'En proceso', text: 'text-brand-600 dark:text-brand-300',     dot: 'bg-brand-500' },
  done:        { label: 'Completada', text: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-500' },
}

const todayStr = () => new Date().toISOString().slice(0, 10)

function statusOf(t: Task, today: string): StatusKey {
  if (t.status === 'done') return 'done'
  if (t.status === 'overdue' || (t.due_date && t.due_date < today)) return 'overdue'
  return t.status === 'in_progress' ? 'in_progress' : 'pending'
}

function fmtDate(d?: string | null) {
  if (!d) return '—'
  const [y, m, day] = d.slice(0, 10).split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, day).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })
}

const apiError = (e: unknown, fallback: string) =>
  (e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback

function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('rounded-2xl bg-cream-100 dark:bg-navy-900 ring-1 ring-navy-900/5 dark:ring-white/5', className)}>{children}</div>
}

const chipCls = (active: boolean) => cn('px-3.5 py-1.5 rounded-full text-xs font-semibold ring-1 transition-colors whitespace-nowrap',
  active
    ? 'bg-navy-900 text-cream-100 ring-navy-900 dark:bg-brand-600 dark:ring-brand-600'
    : 'text-navy-900/70 ring-navy-900/15 hover:bg-sand-300/40 dark:text-cream-100/70 dark:ring-white/10 dark:hover:bg-navy-800')

type View = 'mine' | 'done' | 'all'
const PAGE_SIZE = 10

export function ClientTasksPage() {
  const { user } = useAuthStore()
  const area = useAreaParam()
  const [view, setView] = useState<View>('mine')
  const [searchQ, setSearchQ] = useState('')
  const [service, setService] = useState('')
  const [page, setPage] = useState(1)
  const [viewId, setViewId] = useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['client-tasks'],
    queryFn: async () => (await api.get('/api/tasks?limit=100')).data,
    staleTime: 30_000,
  })
  const today = todayStr()

  // Menú por área: solo las tareas de los servicios de esa área
  const allTasks = useMemo(() => {
    const fetched: Task[] = Array.isArray(data) ? data : (data?.data ?? [])
    return area ? fetched.filter(t => t.services?.area === area) : fetched
  }, [data, area])

  const open = allTasks.filter(t => t.status !== 'done')
  const counts: Record<View, number> = {
    mine: open.length,
    done: allTasks.length - open.length,
    all: allTasks.length,
  }
  const overdue = open.filter(t => statusOf(t, today) === 'overdue').length
  const progress = allTasks.length ? Math.round((counts.done / allTasks.length) * 100) : 0

  const services = useMemo(() => [...new Set(allTasks.map(t => t.services?.name).filter((n): n is string => !!n))].sort((a, b) => a.localeCompare(b, 'es')), [allTasks])

  const rows = useMemo(() => {
    const q = searchQ.trim().toLowerCase()
    return allTasks
      .filter(t => {
        if (view === 'mine' && t.status === 'done') return false
        if (view === 'done' && t.status !== 'done') return false
        if (q && !t.title.toLowerCase().includes(q)) return false
        if (service && t.services?.name !== service) return false
        return true
      })
      // Abiertas: la que vence primero arriba; completadas: la más reciente arriba
      .sort((a, b) => {
        const da = a.due_date ?? '9999', db = b.due_date ?? '9999'
        return view === 'done' ? db.localeCompare(da) : da.localeCompare(db)
      })
  }, [allTasks, view, searchQ, service])

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const current = Math.min(page, pageCount)
  const pageRows = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  const STATS: { icon: FintoIconName; label: string; value: string; tone?: string }[] = [
    { icon: 'tareas', label: 'Pendientes', value: String(counts.mine) },
    { icon: 'clock', label: 'Vencidas', value: String(overdue), tone: overdue ? 'text-red-500' : undefined },
    { icon: 'check-circle', label: 'Avance', value: `${progress}%` },
  ]
  const VIEWS: { id: View; label: string }[] = [
    { id: 'mine', label: 'Pendientes' },
    { id: 'done', label: 'Completadas' },
    { id: 'all', label: 'Todas' },
  ]
  const emptyText: Record<View, string> = {
    mine: 'No tienes tareas pendientes. ¡Todo al día!',
    done: 'Aún no hay tareas completadas.',
    all: `Aún no hay tareas${area ? ' en esta área' : ''}.`,
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PortalTopBar title="Tareas" subtitle={area ? SERVICE_AREA_LABELS[area] : 'Tareas de tu empresa'} companyName={user?.full_name ?? 'Logo de la empresa'} />

      <div className="flex-1 overflow-y-auto px-5 md:px-8 pb-8 space-y-5">

        {/* Resumen compacto */}
        <div className="grid grid-cols-3 gap-3">
          {STATS.map(s => (
            <Card key={s.label} className="px-4 py-3 flex items-center gap-3">
              <FintoIcon name={s.icon} size={24} />
              <div className="min-w-0 flex-1">
                <p className={cn('font-display text-xl font-bold leading-none', s.tone ?? 'text-navy-900 dark:text-cream-100')}>{s.value}</p>
                <p className="text-xs text-navy-900/55 dark:text-cream-100/55 truncate">{s.label}</p>
                {s.label === 'Avance' && (
                  <div className="mt-1.5 h-1 rounded-full bg-sand-300 dark:bg-white/10 overflow-hidden">
                    <div className="h-full bg-gold-500 rounded-full" style={{ width: `${progress}%` }} />
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>

        <Card className="overflow-hidden">
          {/* Vista + buscador + servicio */}
          <div className="px-5 pt-5 pb-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Vista">
                {VIEWS.map(v => (
                  <button key={v.id} role="tab" aria-selected={view === v.id} onClick={() => { setView(v.id); setPage(1) }} className={chipCls(view === v.id)}>
                    {v.label} <span className="opacity-60">{counts[v.id]}</span>
                  </button>
                ))}
              </div>
              <div className="relative w-full sm:w-56">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-navy-900/40 dark:text-cream-100/40" />
                <input
                  value={searchQ}
                  onChange={e => { setSearchQ(e.target.value); setPage(1) }}
                  placeholder="Buscar tarea…"
                  aria-label="Buscar tarea"
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-xl bg-cream-50 dark:bg-navy-800 ring-1 ring-navy-900/10 dark:ring-white/10
                             text-navy-900 dark:text-cream-100 placeholder:text-navy-900/40 dark:placeholder:text-cream-100/40
                             focus:outline-none focus:ring-2 focus:ring-brand-400"
                />
              </div>
            </div>
            {services.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-brand-600 dark:text-brand-300 uppercase tracking-wider mr-1">Servicio</span>
                <button onClick={() => { setService(''); setPage(1) }}
                  className={cn('px-2.5 py-1 rounded-lg text-xs ring-1 transition-colors', !service ? 'ring-brand-400 text-brand-700 dark:text-brand-300 font-semibold' : 'ring-navy-900/10 dark:ring-white/10 text-navy-900/60 dark:text-cream-100/60 hover:text-navy-900 dark:hover:text-cream-100')}>
                  Todos
                </button>
                {services.map(s => (
                  <button key={s} onClick={() => { setService(service === s ? '' : s); setPage(1) }}
                    className={cn('px-2.5 py-1 rounded-lg text-xs ring-1 transition-colors', service === s ? 'ring-brand-400 text-brand-700 dark:text-brand-300 font-semibold' : 'ring-navy-900/10 dark:ring-white/10 text-navy-900/60 dark:text-cream-100/60 hover:text-navy-900 dark:hover:text-cream-100')}>
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          {isLoading ? <div className="py-10"><PageLoader /></div> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[620px]">
                <thead>
                  <tr className="bg-sand-300/40 dark:bg-navy-800 text-[10px] font-bold uppercase tracking-wider text-navy-900/50 dark:text-cream-100/50">
                    <th className="text-left px-5 py-2.5">Tarea</th>
                    <th className="text-left px-4 py-2.5">Vence</th>
                    <th className="text-left px-4 py-2.5">Estado</th>
                    <th className="px-4 py-2.5"><span className="sr-only">Ver</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-900/5 dark:divide-white/5">
                  {pageRows.map(t => {
                    const key = statusOf(t, today)
                    const s = STATUS[key]
                    return (
                      <tr key={t.id} onClick={() => setViewId(t.id)} className="cursor-pointer hover:bg-sand-300/20 dark:hover:bg-white/5 transition-colors">
                        <td className="px-5 py-3 max-w-[320px]">
                          <p className="font-medium text-navy-900 dark:text-cream-100 truncate" title={t.title}>{t.title}</p>
                          <p className="text-xs text-navy-900/50 dark:text-cream-100/50 truncate">
                            {t.services?.name ?? 'Sin servicio'}{t.requires_document && !t.document_id && t.status !== 'done' ? ' · requiere documento' : ''}
                          </p>
                        </td>
                        <td className={cn('px-4 py-3 whitespace-nowrap', key === 'overdue' ? 'text-red-500 font-semibold' : 'text-navy-900/70 dark:text-cream-100/70')}>{fmtDate(t.due_date)}</td>
                        <td className="px-4 py-3">
                          <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap', s.text)}>
                            <span className={cn('w-2 h-2 rounded-full', s.dot)} /> {s.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button onClick={e => { e.stopPropagation(); setViewId(t.id) }} aria-label={`Ver ${t.title}`}
                            className="p-1.5 rounded-lg text-navy-900/40 dark:text-cream-100/40 hover:text-navy-900 dark:hover:text-cream-100 hover:bg-sand-300/40 dark:hover:bg-white/10 transition-colors">
                            <Open className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              {!pageRows.length && (
                <p className="px-5 py-12 text-center text-sm text-navy-900/50 dark:text-cream-100/50">
                  {searchQ || service ? 'No hay tareas con esos filtros' : emptyText[view]}
                </p>
              )}

              {pageCount > 1 && (
                <div className="flex items-center justify-end gap-2 px-5 py-3">
                  <button disabled={current <= 1} onClick={() => setPage(current - 1)} aria-label="Página anterior"
                    className="p-1.5 rounded-lg text-navy-900/60 dark:text-cream-100/60 hover:bg-sand-300/40 dark:hover:bg-white/10 disabled:opacity-30 transition-colors">
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs text-navy-900/50 dark:text-cream-100/50">{current} / {pageCount}</span>
                  <button disabled={current >= pageCount} onClick={() => setPage(current + 1)} aria-label="Página siguiente"
                    className="p-1.5 rounded-lg text-navy-900/60 dark:text-cream-100/60 hover:bg-sand-300/40 dark:hover:bg-white/10 disabled:opacity-30 transition-colors">
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>

      {viewId && <ClientTaskDrawer id={viewId} onClose={() => setViewId(null)} />}
    </div>
  )
}

/** Detalle de una tarea en el portal: el cliente sube el documento y la completa si le toca. */
function ClientTaskDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const qc = useQueryClient()
  const confirm = useConfirm()
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const { data: t, isLoading, isError } = useQuery({
    queryKey: ['task-detail', id],
    queryFn: async () => (await api.get<Task>(`/api/tasks/${id}`)).data,
  })

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['task-detail', id] })
    qc.invalidateQueries({ queryKey: ['client-tasks'] })
  }

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('title', `Entrega: ${t?.title ?? 'Tarea'}`)
      fd.append('category', 'task_delivery')
      // Queda en la carpeta del servicio de la tarea (Documentos)
      if (t?.service_id) fd.append('service_id', t.service_id)
      const { data: doc } = await api.post<{ id: string }>('/api/documents/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      await api.patch(`/api/tasks/${id}`, { document_id: doc.id, ...(t?.status === 'pending' || t?.status === 'overdue' ? { status: 'in_progress' } : {}) })
    },
    onSuccess: () => { toast.success('Documento subido'); refresh() },
    onError: (e: unknown) => toast.error(apiError(e, 'No se pudo subir el documento')),
  })

  const complete = useMutation({
    mutationFn: async () => { await api.patch(`/api/tasks/${id}`, { status: 'done' }) },
    onSuccess: () => { toast.success('Tarea completada'); refresh() },
    onError: (e: unknown) => toast.error(apiError(e, 'No se pudo completar la tarea')),
  })

  const openDoc = async () => {
    if (!t?.document_id) return
    try {
      const { data } = await api.get<{ url: string }>(`/api/documents/${t.document_id}/download`)
      const w = window.open(data.url, '_blank', 'noopener')
      if (!w) toast('El navegador bloqueó la ventana', { action: { label: 'Abrir documento', onClick: () => window.open(data.url, '_blank', 'noopener') } })
    } catch (e) { toast.error(apiError(e, 'No se pudo abrir el documento')) }
  }

  const today = todayStr()
  const key = t ? statusOf(t, today) : 'pending'
  const s = STATUS[key]
  const isDone = t?.status === 'done'
  const needsDoc = !!t?.requires_document && !t?.document_id

  const label = 'text-[10px] font-bold uppercase tracking-wider text-navy-900/45 dark:text-cream-100/45'
  const value = 'text-sm font-medium text-navy-900 dark:text-cream-100 mt-0.5'

  return (
    <>
      <div className="fixed inset-0 z-40 bg-navy-950/50 backdrop-blur-sm" onClick={onClose} />
      <aside role="dialog" aria-modal="true" aria-label={t?.title ?? 'Tarea'}
        className="fixed right-0 top-0 z-50 h-full w-full max-w-md flex flex-col bg-cream-100 dark:bg-navy-900 shadow-2xl ring-1 ring-navy-900/10 dark:ring-white/10">
        <div className="flex items-start justify-between gap-3 px-6 py-5 border-b border-navy-900/10 dark:border-white/10">
          <div className="min-w-0">
            {t && (
              <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold', s.text)}>
                <span className={cn('w-2 h-2 rounded-full', s.dot)} /> {s.label}
              </span>
            )}
            <h2 className="font-display text-lg font-bold text-navy-900 dark:text-cream-100 mt-1">{t?.title ?? 'Tarea'}</h2>
            <p className="text-xs text-navy-900/50 dark:text-cream-100/50">{t?.services?.name ?? ''}</p>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-lg text-navy-900/50 dark:text-cream-100/50 hover:bg-sand-300/40 dark:hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {isLoading ? <PageLoader /> : isError || !t ? (
            <p className="text-sm text-navy-900/60 dark:text-cream-100/60">No se pudo cargar la tarea.</p>
          ) : <>
            <div className="grid grid-cols-2 gap-4 rounded-xl bg-cream-50 dark:bg-navy-800 ring-1 ring-navy-900/5 dark:ring-white/5 p-4">
              <div><p className={label}>Vence</p><p className={cn(value, key === 'overdue' && 'text-red-500')}>{fmtDate(t.due_date)}</p></div>
              <div><p className={label}>Estado</p><p className={value}>{s.label}</p></div>
              <div><p className={label}>Servicio</p><p className={value}>{t.services?.name ?? '—'}</p></div>
              <div><p className={label}>Documento</p><p className={value}>{t.requires_document ? (t.document_id ? 'Entregado' : 'Requerido') : 'No requiere'}</p></div>
            </div>

            {t.description && <p className="text-sm text-navy-900/70 dark:text-cream-100/70 whitespace-pre-line">{t.description}</p>}

            {/* Documento */}
            {t.requires_document && (
              t.document_id ? (
                <button onClick={openDoc} className="w-full flex items-center gap-3 rounded-xl p-3 text-left ring-1 ring-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/15 transition-colors">
                  <FileText className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-navy-900 dark:text-cream-100 truncate">{t.documents?.title ?? t.documents?.original_name ?? 'Documento entregado'}</p>
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">Entregado{t.documents?.created_at ? ` · ${fmtDate(t.documents.created_at)}` : ''} · clic para abrir</p>
                  </div>
                </button>
              ) : !isDone ? (
                <div className="rounded-xl border-2 border-dashed border-navy-900/15 dark:border-white/15 p-5 text-center space-y-3">
                  <p className="text-sm text-navy-900/60 dark:text-cream-100/60">Esta tarea requiere que subas un documento.</p>
                  <input ref={fileRef} type="file" className="hidden"
                    accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.xml,.zip"
                    onChange={e => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = '' }} />
                  <PButton icon={Upload} loading={upload.isPending} onClick={() => fileRef.current?.click()}>Subir documento</PButton>
                </div>
              ) : null
            )}

            {/* Estado / acción */}
            {isDone ? (
              <div className="flex items-start gap-3 rounded-xl p-4 ring-1 ring-emerald-500/30 bg-emerald-500/10">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-navy-900 dark:text-cream-100">Tarea completada</p>
                  {t.closed_manually && t.closure_reason && <p className="text-xs text-navy-900/60 dark:text-cream-100/60">Cerrada por Finto: {t.closure_reason}</p>}
                </div>
              </div>
            ) : needsDoc ? (
              <p className="flex items-start gap-2 rounded-xl p-3 text-xs bg-gold-500/10 text-gold-700 dark:text-gold-400">
                <Info className="w-4 h-4 shrink-0" /> Sube el documento para poder completar la tarea.
              </p>
            ) : (
              <PButton className="w-full justify-center" icon={CheckCircle2} loading={complete.isPending}
                onClick={() => confirm({ title: '¿Marcar la tarea como completada?', description: t.title, type: 'info', confirmLabel: 'Completar', onConfirm: () => complete.mutate() })}>
                Marcar como completada
              </PButton>
            )}
          </>}
        </div>
      </aside>
    </>
  )
}
