import { useState, useMemo, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { PortalTopBar } from '@/components/layout/PortalTopBar'
import { PageLoader } from '@/components/ui/Spinner'
import { FintoIcon, type FintoIconName } from '@/components/ui/FintoIcon'
import { Modal, Field, TextInput, SelectInput, PButton } from '@/features/hr/ui'
import { useAuthStore } from '@/stores/authStore'
import { cn } from '@/lib/utils'
import { SERVICE_AREA_LABELS, useAreaParam, type ServiceArea } from '@/lib/serviceAreas'
import { Search, Plus, ChevronLeft, ChevronRight, Download, Upload, FileText } from 'lucide-react'

type ServiceRef = { name: string; area: ServiceArea | null } | null | undefined

type Doc = {
  id: string
  title?: string | null
  original_name?: string | null
  mime_type?: string | null
  category?: string | null
  status?: string | null
  storage_path?: string | null
  created_at?: string
  updated_at?: string
  service?: ServiceRef
}

type ServiceOption = { id: string; name: string; area: ServiceArea | null }

function fmtDate(d?: string) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })
}

// Tipo de archivo → etiqueta legible + color
function typeInfo(mime?: string | null, name?: string | null): { key: string; label: string; cls: string } {
  const ext = (name?.split('.').pop() ?? '').toLowerCase()
  const m = (mime ?? '').toLowerCase()
  if (ext === 'pdf' || m.includes('pdf')) return { key: 'pdf', label: 'PDF', cls: 'text-red-500 ring-red-400/40' }
  if (['xls', 'xlsx', 'csv'].includes(ext) || m.includes('sheet') || m.includes('excel')) return { key: 'excel', label: 'Excel', cls: 'text-emerald-600 dark:text-emerald-400 ring-emerald-400/40' }
  if (['doc', 'docx'].includes(ext) || m.includes('word')) return { key: 'word', label: 'Word', cls: 'text-brand-600 dark:text-brand-300 ring-brand-400/40' }
  if (['jpg', 'jpeg', 'png', 'webp'].includes(ext) || m.includes('image')) return { key: 'img', label: 'Imagen', cls: 'text-brand-500 ring-brand-300/40' }
  return { key: 'file', label: (ext || 'Archivo').toUpperCase(), cls: 'text-navy-900/60 dark:text-cream-100/60 ring-navy-900/15' }
}

const TYPE_CHIPS: { key: string; label: string; cls: string }[] = [
  { key: 'pdf',   label: 'PDF',    cls: 'text-red-500 ring-red-400/50' },
  { key: 'excel', label: 'Excel',  cls: 'text-emerald-600 dark:text-emerald-400 ring-emerald-400/50' },
  { key: 'word',  label: 'Word',   cls: 'text-brand-600 dark:text-brand-300 ring-brand-400/50' },
  { key: 'img',   label: 'Imagen', cls: 'text-brand-500 ring-brand-300/50' },
]

// Carpeta = servicio del documento; los antiguos sin servicio usan su categoría
const folderOf = (d: Doc) => {
  if (d.service?.name) return d.service.name
  const c = d.category?.trim()
  return c ? c.charAt(0).toUpperCase() + c.slice(1) : 'General'
}

const apiError = (e: unknown, fallback: string) =>
  (e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback

function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('rounded-2xl bg-cream-100 dark:bg-navy-900 ring-1 ring-navy-900/5 dark:ring-white/5', className)}>{children}</div>
}

const chipCls = (active: boolean) => cn('px-3.5 py-1.5 rounded-full text-xs font-semibold ring-1 transition-colors',
  active
    ? 'bg-navy-900 text-cream-100 ring-navy-900 dark:bg-brand-600 dark:ring-brand-600'
    : 'text-navy-900/70 ring-navy-900/15 hover:bg-sand-300/40 dark:text-cream-100/70 dark:ring-white/10 dark:hover:bg-navy-800')

const PAGE_SIZE = 10

async function openDocument(d: Doc) {
  try {
    const { data } = await api.get<{ url: string }>(`/api/documents/${d.id}/download`)
    const w = window.open(data.url, '_blank', 'noopener')
    if (!w) toast('El navegador bloqueó la ventana', { action: { label: 'Abrir documento', onClick: () => window.open(data.url, '_blank', 'noopener') } })
  } catch (e) {
    toast.error(apiError(e, 'No se pudo abrir el documento'))
  }
}

export function ClientDocumentsPage() {
  const { user } = useAuthStore()
  const area = useAreaParam()
  const [search, setSearch] = useState('')
  const [folder, setFolder] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [page, setPage] = useState(1)
  const [showUpload, setShowUpload] = useState(false)

  const { data, isLoading } = useQuery({
    queryKey: ['client-documents'],
    queryFn: async () => (await api.get('/api/documents?limit=100')).data,
    staleTime: 30_000,
  })

  // Menú por área: solo los documentos de los servicios de esa área
  const allDocs = useMemo(() => {
    const fetched: Doc[] = Array.isArray(data) ? data : (data?.data ?? [])
    return area ? fetched.filter(d => d.service?.area === area) : fetched
  }, [data, area])

  const folders = useMemo(() => [...new Set(allDocs.map(folderOf))].sort((a, b) => a.localeCompare(b, 'es')), [allDocs])

  const rows = useMemo(() => allDocs.filter(d => {
    const q = search.trim().toLowerCase()
    if (q && ![d.title, d.original_name].some(v => (v ?? '').toLowerCase().includes(q))) return false
    if (folder && folderOf(d) !== folder) return false
    if (typeFilter && typeInfo(d.mime_type, d.original_name).key !== typeFilter) return false
    return true
  }), [allDocs, search, folder, typeFilter])

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const current = Math.min(page, pageCount)
  const pageRows = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  const month = new Date().toISOString().slice(0, 7)
  const STATS: { icon: FintoIconName; label: string; value: number }[] = [
    { icon: 'documentos', label: 'Documentos', value: allDocs.length },
    { icon: 'folders',    label: 'Carpetas',   value: folders.length },
    { icon: 'clock',      label: 'Este mes',   value: allDocs.filter(d => (d.created_at ?? '').startsWith(month)).length },
  ]

  const resetPage = () => setPage(1)

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PortalTopBar title="Documentos" subtitle={area ? SERVICE_AREA_LABELS[area] : 'Documentos de tu empresa'} companyName={user?.full_name ?? 'Logo de la empresa'} />

      <div className="flex-1 overflow-y-auto px-5 md:px-8 pb-8 space-y-5">

        {/* Buscador + subir */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-navy-900/40 dark:text-cream-100/40" />
            <input
              value={search}
              onChange={e => { setSearch(e.target.value); resetPage() }}
              placeholder="Buscar por nombre…"
              aria-label="Buscar documentos"
              className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl bg-cream-100 dark:bg-navy-900 ring-1 ring-navy-900/10 dark:ring-white/10
                         text-navy-900 dark:text-cream-100 placeholder:text-navy-900/40 dark:placeholder:text-cream-100/40
                         focus:outline-none focus:ring-2 focus:ring-brand-400"
            />
          </div>
          <button onClick={() => setShowUpload(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-display font-bold text-sm bg-navy-900 text-cream-100 hover:bg-navy-800 dark:bg-brand-600 dark:hover:bg-brand-500 transition-colors">
            <Plus className="w-4 h-4" /> Subir documento
          </button>
        </div>

        {/* Resumen compacto */}
        <div className="grid grid-cols-3 gap-3">
          {STATS.map(s => (
            <Card key={s.label} className="px-4 py-3 flex items-center gap-3">
              <FintoIcon name={s.icon} size={24} />
              <div className="min-w-0">
                <p className="font-display text-xl font-bold text-navy-900 dark:text-cream-100 leading-none">{s.value}</p>
                <p className="text-xs text-navy-900/55 dark:text-cream-100/55 truncate">{s.label}</p>
              </div>
            </Card>
          ))}
        </div>

        <Card className="overflow-hidden">
          {/* Filtros: carpeta (servicio) + tipo de archivo */}
          <div className="px-5 pt-5 pb-4 flex flex-wrap items-center justify-between gap-3">
            {folders.length > 1 ? (
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Carpeta">
                <button role="tab" aria-selected={!folder} onClick={() => { setFolder(''); resetPage() }} className={chipCls(!folder)}>Todas</button>
                {folders.map(f => (
                  <button key={f} role="tab" aria-selected={folder === f} onClick={() => { setFolder(f); resetPage() }} className={chipCls(folder === f)}>{f}</button>
                ))}
              </div>
            ) : (
              <h3 className="font-display font-bold text-navy-900 dark:text-cream-100">{folders[0] ?? 'Documentos'}</h3>
            )}
            <div className="flex gap-1.5">
              {TYPE_CHIPS.map(c => {
                const active = typeFilter === c.key
                return (
                  <button key={c.key} aria-pressed={active}
                    onClick={() => { setTypeFilter(active ? '' : c.key); resetPage() }}
                    className={cn('text-[11px] font-bold px-2.5 py-1 rounded-lg ring-1 transition-all', c.cls,
                      active ? 'ring-2 bg-cream-50 dark:bg-navy-800' : 'opacity-70 hover:opacity-100')}>
                    {c.label}
                  </button>
                )
              })}
            </div>
          </div>

          {isLoading ? <div className="py-10"><PageLoader /></div> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[620px]">
                <thead>
                  <tr className="bg-sand-300/40 dark:bg-navy-800 text-[10px] font-bold uppercase tracking-wider text-navy-900/50 dark:text-cream-100/50">
                    <th className="text-left px-5 py-2.5">Documento</th>
                    <th className="text-left px-4 py-2.5">Carpeta</th>
                    <th className="text-left px-4 py-2.5">Tipo</th>
                    <th className="text-left px-4 py-2.5">Fecha</th>
                    <th className="px-4 py-2.5"><span className="sr-only">Acciones</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-900/5 dark:divide-white/5">
                  {pageRows.map(d => {
                    const ti = typeInfo(d.mime_type, d.original_name)
                    const name = d.title ?? d.original_name ?? 'Documento'
                    return (
                      <tr key={d.id} className="hover:bg-sand-300/20 dark:hover:bg-white/5 transition-colors">
                        <td className="px-5 py-3 max-w-[320px]">
                          <button onClick={() => openDocument(d)} title={name}
                            className="block max-w-full truncate text-left font-medium text-brand-700 dark:text-brand-300 hover:underline">
                            {name}
                          </button>
                          {d.original_name && d.original_name !== d.title && (
                            <p className="text-xs text-navy-900/45 dark:text-cream-100/45 truncate">{d.original_name}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-navy-900/70 dark:text-cream-100/70">{folderOf(d)}</td>
                        <td className="px-4 py-3">
                          <span className={cn('inline-flex items-center text-[11px] font-bold px-2 py-0.5 rounded-md ring-1 bg-cream-50 dark:bg-navy-800', ti.cls)}>{ti.label}</span>
                        </td>
                        <td className="px-4 py-3 text-navy-900/70 dark:text-cream-100/70 whitespace-nowrap">{fmtDate(d.updated_at ?? d.created_at)}</td>
                        <td className="px-4 py-3 text-right">
                          <button onClick={() => openDocument(d)} title="Descargar" aria-label={`Descargar ${name}`}
                            className="p-1.5 rounded-lg text-navy-900/50 dark:text-cream-100/50 hover:text-navy-900 dark:hover:text-cream-100 hover:bg-sand-300/40 dark:hover:bg-white/10 transition-colors">
                            <Download className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              {!pageRows.length && (
                <div className="px-5 py-12 text-center space-y-2">
                  <FileText className="w-8 h-8 mx-auto text-navy-900/20 dark:text-cream-100/20" />
                  <p className="text-sm text-navy-900/50 dark:text-cream-100/50">
                    {allDocs.length ? 'No hay documentos con esos filtros' : `Aún no hay documentos${area ? ' en esta área' : ''}`}
                  </p>
                </div>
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

      {showUpload && <ClientUploadModal area={area} onClose={() => setShowUpload(false)} />}
    </div>
  )
}

/** Subir documento desde el portal: queda en la carpeta del servicio contratado que elijas. */
function ClientUploadModal({ area, onClose }: { area: ServiceArea | null; onClose: () => void }) {
  const qc = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [serviceId, setServiceId] = useState('')

  const { data: servicesData } = useQuery({
    queryKey: ['document-areas', 'mine'],
    queryFn: async () => (await api.get<ServiceOption[]>('/api/documents/areas')).data,
    staleTime: 120_000,
  })
  // En el menú de un área, solo sus servicios
  const services = useMemo(() => (servicesData ?? []).filter(s => !area || s.area === area), [servicesData, area])
  const selected = serviceId || (services.length === 1 ? services[0]!.id : '')

  const upload = useMutation({
    mutationFn: async () => {
      const fd = new FormData()
      fd.append('file', file!)
      fd.append('title', title.trim())
      if (selected) fd.append('service_id', selected)
      await api.post('/api/documents/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
    },
    onSuccess: () => {
      toast.success('Documento subido')
      qc.invalidateQueries({ queryKey: ['client-documents'] })
      onClose()
    },
    onError: (e: unknown) => toast.error(apiError(e, 'No se pudo subir el documento')),
  })

  const pick = (f: File | null) => {
    setFile(f)
    // El nombre del archivo como título inicial
    if (f && !title.trim()) setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim())
  }

  const needsService = services.length > 0
  const canSubmit = !!file && title.trim().length >= 2 && (!needsService || !!selected) && !upload.isPending

  return (
    <Modal title="Subir documento" onClose={onClose}
      footer={<>
        <PButton variant="secondary" onClick={onClose}>Cancelar</PButton>
        <PButton icon={Upload} loading={upload.isPending} disabled={!canSubmit} onClick={() => upload.mutate()}>Subir</PButton>
      </>}>
      <div className="space-y-4">
        <button type="button" onClick={() => fileRef.current?.click()}
          className="w-full rounded-xl border-2 border-dashed border-navy-900/15 dark:border-white/15 p-6 text-center hover:border-brand-400 hover:bg-brand-500/5 transition-colors">
          <Upload className="w-7 h-7 mx-auto mb-2 text-navy-900/30 dark:text-cream-100/30" />
          {file
            ? <p className="text-sm font-medium text-navy-900 dark:text-cream-100 truncate">{file.name}</p>
            : <p className="text-sm text-navy-900/50 dark:text-cream-100/50">Haz clic para elegir el archivo</p>}
          <p className="text-xs text-navy-900/40 dark:text-cream-100/40 mt-1">PDF, Office, imágenes, CSV, TXT, XML o ZIP · hasta 20 MB</p>
        </button>
        <input ref={fileRef} type="file" className="hidden" accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.xml,.zip"
          onChange={e => pick(e.target.files?.[0] ?? null)} />

        <Field label="Nombre del documento">
          <TextInput value={title} onChange={e => setTitle(e.target.value)} maxLength={200} placeholder="Ej. Extractos bancarios noviembre" />
        </Field>

        {needsService && (
          <Field label="Carpeta (servicio)" hint={services.length === 1 ? undefined : 'Así lo encuentra el equipo de Finto que lleva ese servicio.'}>
            <SelectInput value={selected} onChange={e => setServiceId(e.target.value)} disabled={services.length === 1}>
              {services.length > 1 && <option value="">Elige un servicio</option>}
              {services.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </SelectInput>
          </Field>
        )}
      </div>
    </Modal>
  )
}
