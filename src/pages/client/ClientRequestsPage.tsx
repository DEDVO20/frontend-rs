import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { PortalTopBar } from '@/components/layout/PortalTopBar'
import { PageLoader } from '@/components/ui/Spinner'
import { useAuthStore } from '@/stores/authStore'
import { cn } from '@/lib/utils'
import { SERVICE_AREA_LABELS, useAreaParam, type ServiceArea } from '@/lib/serviceAreas'
import { Loader2, Send } from 'lucide-react'

type RequestType = {
  id: string
  name: string
  description: string | null
  service_id: string | null
  services?: { name: string; area: ServiceArea | null } | null
}

type ServiceRef = { name: string; area: ServiceArea | null } | null | undefined

type OperationalRequest = {
  id: string
  title: string
  status?: string
  priority?: string
  requested_at?: string
  created_at?: string
  assigned_to?: { full_name?: string } | null
  services?: ServiceRef
  operational_request_types?: { name?: string; services?: ServiceRef } | null
}

function fmtDate(d?: string) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })
}

function statusInfo(status?: string): { label: string; text: string; dot: string } {
  const s = status ?? 'open'
  if (s === 'resolved' || s === 'closed') return { label: 'Resuelta', text: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-500' }
  if (s === 'cancelled') return { label: 'Cancelada', text: 'text-navy-900/50 dark:text-cream-100/50', dot: 'bg-navy-900/30 dark:bg-cream-100/30' }
  return { label: 'En proceso', text: 'text-gold-600 dark:text-gold-400', dot: 'bg-gold-500' }
}

const PRIORITY_LABEL: Record<string, string> = { low: 'Baja', medium: 'Media', high: 'Alta', urgent: 'Urgente' }

const isOther = (t: RequestType) => t.name.trim().toLowerCase() === 'otro'
// El servicio de la solicitud: el suyo propio o, en solicitudes antiguas, el de su tipo
const requestService = (r: OperationalRequest) => r.services ?? r.operational_request_types?.services ?? null

const apiError = (e: unknown, fallback: string) =>
  (e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback

function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('rounded-2xl bg-cream-100 dark:bg-navy-900 ring-1 ring-navy-900/5 dark:ring-white/5', className)}>{children}</div>
}

export function ClientRequestsPage() {
  const qc = useQueryClient()
  const { user } = useAuthStore()
  const area = useAreaParam()
  const [serviceId, setServiceId] = useState<string>('')
  const [typeId, setTypeId] = useState<string>('')
  const [detail, setDetail] = useState('')

  // El backend ya devuelve solo los tipos de los servicios contratados
  const { data: typesData, isLoading: loadingTypes } = useQuery({
    queryKey: ['request-types'],
    queryFn: async () => (await api.get<RequestType[]>('/api/requests/types')).data,
    staleTime: 120_000,
  })

  // Servicios (del área del menú, si hay una) con sus tipos; "Otro" siempre al final
  const services = useMemo(() => {
    const all = Array.isArray(typesData) ? typesData : []
    const groups = new Map<string, { id: string; name: string; types: RequestType[] }>()
    for (const t of all) {
      if (!t.service_id || (area && t.services?.area !== area)) continue
      const g = groups.get(t.service_id) ?? { id: t.service_id, name: t.services?.name ?? 'Servicio', types: [] }
      g.types.push(t)
      groups.set(t.service_id, g)
    }
    return [...groups.values()]
      .map(g => ({ ...g, types: [...g.types].sort((a, b) => Number(isOther(a)) - Number(isOther(b)) || a.name.localeCompare(b.name, 'es')) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  }, [typesData, area])

  const service = services.find(s => s.id === serviceId) ?? services[0]
  const type = service?.types.find(t => t.id === typeId)
  const needsDetail = !!type && isOther(type)

  const { data: reqData, isLoading } = useQuery({
    queryKey: ['client-requests'],
    queryFn: async () => (await api.get('/api/requests?limit=50')).data,
    staleTime: 30_000,
  })
  const requests = useMemo(() => {
    const fetched: OperationalRequest[] = Array.isArray(reqData) ? reqData : (reqData?.data ?? [])
    // Menú por área: solo las solicitudes de los servicios de esa área
    return area ? fetched.filter(r => requestService(r)?.area === area) : fetched
  }, [reqData, area])

  const createMut = useMutation({
    mutationFn: async () => {
      if (!type || !service) return
      await api.post('/api/requests', {
        request_type_id: type.id,
        title: isOther(type) ? `Otro · ${service.name}` : type.name,
        description: detail.trim() || undefined,
        priority: 'medium',
      })
    },
    onSuccess: () => {
      toast.success('Solicitud enviada: el equipo de Finto ya la tiene')
      setTypeId(''); setDetail('')
      qc.invalidateQueries({ queryKey: ['client-requests'] })
    },
    onError: (e: unknown) => toast.error(apiError(e, 'No se pudo enviar la solicitud')),
  })

  const canSend = !!type && (!needsDetail || detail.trim().length >= 3) && !createMut.isPending

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PortalTopBar title="Solicitudes" subtitle={area ? SERVICE_AREA_LABELS[area] : 'Solicitudes operativas'} companyName={user?.full_name ?? 'Logo de la empresa'} />

      <div className="flex-1 overflow-y-auto px-5 md:px-8 pb-8 space-y-5">

        {/* Nueva solicitud */}
        <Card className="p-5 md:p-6 space-y-4">
          <div>
            <h3 className="font-display font-bold text-navy-900 dark:text-cream-100 text-lg">Nueva solicitud</h3>
            <p className="text-xs text-navy-900/50 dark:text-cream-100/50">{services.length > 1 ? 'Elige el servicio y el tipo de solicitud.' : 'Elige el tipo de solicitud.'}</p>
          </div>

          {loadingTypes ? <div className="py-4"><PageLoader /></div> : !services.length ? (
            <p className="text-sm text-navy-900/50 dark:text-cream-100/50 py-2">
              {area
                ? `No tienes servicios contratados de ${SERVICE_AREA_LABELS[area].toLowerCase()} con solicitudes disponibles.`
                : 'No tienes servicios contratados con solicitudes disponibles.'}
            </p>
          ) : <>
            {/* Servicio: solo si hay más de uno */}
            {services.length > 1 && (
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Servicio">
                {services.map(s => {
                  const active = s.id === service?.id
                  return (
                    <button key={s.id} role="tab" aria-selected={active}
                      onClick={() => { setServiceId(s.id); setTypeId('') }}
                      className={cn('px-3.5 py-1.5 rounded-full text-xs font-semibold ring-1 transition-colors',
                        active
                          ? 'bg-navy-900 text-cream-100 ring-navy-900 dark:bg-brand-600 dark:ring-brand-600'
                          : 'bg-transparent text-navy-900/70 ring-navy-900/15 hover:bg-sand-300/40 dark:text-cream-100/70 dark:ring-white/10 dark:hover:bg-navy-800')}>
                      {s.name}
                    </button>
                  )
                })}
              </div>
            )}

            {/* Tipo de solicitud */}
            {service && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold text-brand-600 dark:text-brand-300 uppercase tracking-wider">
                  {services.length > 1 ? 'Tipo de solicitud' : `${service.name} · tipo de solicitud`}
                </p>
                <div className="flex flex-wrap gap-2">
                  {service.types.map(t => {
                    const active = t.id === typeId
                    return (
                      <button key={t.id} onClick={() => setTypeId(active ? '' : t.id)} title={t.description ?? undefined}
                        aria-pressed={active}
                        className={cn('px-3 py-1.5 rounded-lg text-sm ring-1 transition-colors',
                          active
                            ? 'bg-gold-500 text-cream-100 ring-gold-500 font-semibold'
                            : 'bg-cream-50 text-navy-900 ring-navy-900/10 hover:bg-sand-300/40 dark:bg-navy-800 dark:text-cream-100 dark:ring-white/10 dark:hover:bg-navy-700')}>
                        {t.name}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Detalle: aparece al elegir el tipo */}
            {type && (
              <div className="space-y-3 pt-1">
                {type.description && <p className="text-sm text-navy-900/60 dark:text-cream-100/60">{type.description}</p>}
                <textarea
                  value={detail}
                  onChange={e => setDetail(e.target.value)}
                  rows={3}
                  maxLength={2000}
                  autoFocus
                  aria-label={needsDetail ? 'Describe tu solicitud' : 'Detalle adicional (opcional)'}
                  placeholder={needsDetail ? 'Cuéntanos qué necesitas' : 'Detalle adicional (opcional): contexto, números de documento, fechas, montos…'}
                  className="w-full px-4 py-3 text-sm rounded-xl bg-sand-300/30 dark:bg-navy-800 ring-1 ring-navy-900/10 dark:ring-white/10
                             text-navy-900 dark:text-cream-100 placeholder:text-navy-900/40 dark:placeholder:text-cream-100/40
                             focus:outline-none focus:ring-2 focus:ring-brand-400 resize-none"
                />
                <div className="flex justify-end">
                  <button
                    onClick={() => createMut.mutate()}
                    disabled={!canSend}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-display font-bold text-sm
                               bg-navy-900 text-cream-100 hover:bg-navy-800 dark:bg-brand-600 dark:hover:bg-brand-500
                               disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {createMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    Enviar solicitud
                  </button>
                </div>
              </div>
            )}
          </>}
        </Card>

        {/* Historial */}
        <Card className="p-5 md:p-6">
          <h3 className="font-display font-bold text-navy-900 dark:text-cream-100 text-lg mb-4">Historial</h3>

          {isLoading ? <div className="py-8"><PageLoader /></div> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[600px]">
                <thead>
                  <tr className="bg-sand-300/40 dark:bg-navy-800 text-[10px] font-bold uppercase tracking-wider text-navy-900/50 dark:text-cream-100/50">
                    <th className="text-left px-4 py-2.5 rounded-l-lg">Solicitud</th>
                    <th className="text-left px-4 py-2.5">Estado</th>
                    <th className="text-left px-4 py-2.5">Encargado</th>
                    <th className="text-left px-4 py-2.5">Prioridad</th>
                    <th className="text-left px-4 py-2.5 rounded-r-lg">Fecha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-900/5 dark:divide-white/5">
                  {requests.map(r => {
                    const s = statusInfo(r.status)
                    const svc = requestService(r)
                    return (
                      <tr key={r.id} className="hover:bg-sand-300/20 dark:hover:bg-white/5 transition-colors">
                        <td className="px-4 py-3">
                          <p className="text-navy-900 dark:text-cream-100 font-medium">{r.title}</p>
                          {svc?.name && <p className="text-xs text-navy-900/50 dark:text-cream-100/50">{svc.name}</p>}
                        </td>
                        <td className="px-4 py-3">
                          <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap', s.text)}>
                            <span className={cn('w-2 h-2 rounded-full', s.dot)} /> {s.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-navy-900/70 dark:text-cream-100/70">{r.assigned_to?.full_name ?? 'Finto'}</td>
                        <td className="px-4 py-3 text-navy-900/70 dark:text-cream-100/70">{PRIORITY_LABEL[r.priority ?? ''] ?? r.priority ?? '—'}</td>
                        <td className="px-4 py-3 text-navy-900/70 dark:text-cream-100/70 whitespace-nowrap">{fmtDate(r.requested_at ?? r.created_at)}</td>
                      </tr>
                    )
                  })}
                  {!requests.length && (
                    <tr><td colSpan={5} className="px-4 py-12 text-center text-navy-900/40 dark:text-cream-100/40">Aún no tienes solicitudes{area ? ' en esta área' : ''}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
