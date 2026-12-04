import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { ImagePlus, Pencil, Trash2 } from 'lucide-react'
import { api } from '@/lib/api'
import { PortalTopBar } from '@/components/layout/PortalTopBar'
import { PageLoader } from '@/components/ui/Spinner'
import { FintoIcon, type FintoIconName } from '@/components/ui/FintoIcon'
import { useAuthStore } from '@/stores/authStore'
import { cn } from '@/lib/utils'
import { useConfirm } from '@/components/ui/ConfirmDialog'

// Catálogo de servicios para la sección "Más servicios" (upsell)
const SERVICE_CATALOG = [
  'Controller financiero', 'Gestión comercial', 'Contabilidad e impuestos', 'Tesorería',
  'Gestión de personal', 'Nómina', 'SG-SST',
]

/** Compara nombres de servicio sin mayúsculas, tildes ni espacios extra. */
const serviceKey = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

type ApiErr = { response?: { data?: { error?: string | { issues?: { message: string }[] }; issues?: { message: string }[] } } }
/** Mensaje legible de un error del API (incluye errores de validación de zod). */
function apiErrorMessage(err: unknown, fallback: string): string {
  const data = (err as ApiErr)?.response?.data
  const issues = (typeof data?.error === 'object' ? data.error.issues : undefined) ?? data?.issues
  return issues?.[0]?.message ?? (typeof data?.error === 'string' ? data.error : fallback)
}

const ADVISOR_PITCH = 'Su empresa merece un control financiero inteligente. Nos encargamos del análisis, seguimiento y optimización de sus finanzas para que usted se enfoque en crecer.'

// ── Medidor semicircular ────────────────────────────────────────────────────
function Gauge({ value }: { value: number }) {
  const semi = Math.PI * 42
  const dash = Math.max(0, Math.min(100, value)) / 100 * semi
  return (
    <svg viewBox="0 0 100 58" className="w-24">
      <path d="M8 50 A42 42 0 0 1 92 50" fill="none" strokeWidth="10" strokeLinecap="round" className="stroke-sand-300 dark:stroke-white/10" />
      <path d="M8 50 A42 42 0 0 1 92 50" fill="none" strokeWidth="10" strokeLinecap="round" className="stroke-gold-500" strokeDasharray={`${dash} ${semi}`} />
      <text x="50" y="46" textAnchor="middle" className="fill-navy-900 dark:fill-cream-100 font-display font-bold" fontSize="20">{Math.round(value)}%</text>
    </svg>
  )
}

function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('rounded-2xl bg-cream-100 dark:bg-navy-900 ring-1 ring-navy-900/5 dark:ring-white/5 p-6', className)}>{children}</div>
}

function CardHeader({ icon, title }: { icon: FintoIconName; title: string }) {
  return (
    <div className="flex items-center gap-2.5 mb-6">
      <FintoIcon name={icon} size={24} />
      <h3 className="font-display font-bold text-navy-900 dark:text-cream-100 text-lg">{title}</h3>
    </div>
  )
}

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <p className="text-[11px] font-bold text-brand-600 dark:text-brand-300 uppercase tracking-wider">{label}</p>
      <p className="text-sm font-medium text-navy-900 dark:text-cream-100 mt-0.5 break-words">{value || '—'}</p>
    </div>
  )
}

type EditableKey = 'city' | 'phone' | 'address' | 'sector' | 'email' | 'website'

/** Dato editable por el dueño de la empresa (los demás solo lo ven). Razón social y NIT no se editan aquí. */
function EditableField({ companyId, field, label, value, canEdit, placeholder, type = 'text', link }: {
  companyId: string; field: EditableKey; label: string; value?: string | null; canEdit: boolean
  placeholder?: string; type?: string; link?: 'web' | 'mail'
}) {
  const qc = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value ?? '')

  const saveMut = useMutation({
    mutationFn: async (v: string) => (await api.patch(`/api/companies/${companyId}`, { [field]: v.trim() })).data,
    onSuccess: () => {
      toast.success(`Cambios guardados: ${label.toLowerCase()}`)
      setEditing(false)
      qc.invalidateQueries({ queryKey: ['my-company', companyId] })
      qc.invalidateQueries({ queryKey: ['client-dashboard'] })
    },
    onError: (err) => toast.error(apiErrorMessage(err, `No se pudo guardar ${label.toLowerCase()}`)),
  })

  const href = !value ? '' : link === 'web'
    ? (/^https?:\/\//i.test(value) ? value : `https://${value}`)
    : link === 'mail' ? `mailto:${value}` : ''

  if (editing) {
    return (
      <div>
        <p className="text-[11px] font-bold text-brand-600 dark:text-brand-300 uppercase tracking-wider">{label}</p>
        <form
          className="flex items-center gap-2 mt-1"
          onSubmit={e => { e.preventDefault(); saveMut.mutate(draft) }}
        >
          <input
            autoFocus
            type={type}
            value={draft}
            onChange={e => setDraft(e.target.value)}
            placeholder={placeholder}
            aria-label={label}
            className="flex-1 min-w-0 px-3 py-1.5 text-sm rounded-xl border border-navy-900/10 bg-white text-navy-900
                       dark:border-white/10 dark:bg-navy-800 dark:text-cream-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <button
            type="submit"
            disabled={saveMut.isPending}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-navy-900 text-cream-100 hover:bg-navy-800 dark:bg-brand-600 dark:hover:bg-brand-500 disabled:opacity-60"
          >
            {saveMut.isPending ? 'Guardando…' : 'Guardar'}
          </button>
          <button
            type="button"
            onClick={() => { setEditing(false); setDraft(value ?? '') }}
            className="px-2 py-1.5 text-xs font-semibold text-navy-900/60 hover:text-navy-900 dark:text-cream-100/60 dark:hover:text-cream-100"
          >
            Cancelar
          </button>
        </form>
      </div>
    )
  }

  return (
    <div>
      <p className="text-[11px] font-bold text-brand-600 dark:text-brand-300 uppercase tracking-wider">{label}</p>
      <div className="flex items-center gap-2 mt-0.5">
        {value && href ? (
          <a href={href} {...(link === 'web' ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
             className="text-sm font-medium text-navy-900 dark:text-cream-100 break-all hover:underline">
            {value}
          </a>
        ) : (
          <p className="text-sm font-medium text-navy-900 dark:text-cream-100 break-words">{value || '—'}</p>
        )}
        {canEdit && (
          <button
            type="button"
            onClick={() => { setDraft(value ?? ''); setEditing(true) }}
            aria-label={`Editar ${label.toLowerCase()}`}
            title={`Editar ${label.toLowerCase()}`}
            className="p-1 rounded-lg text-navy-900/50 hover:text-navy-900 hover:bg-navy-900/5 dark:text-cream-100/50 dark:hover:text-cream-100 dark:hover:bg-white/5"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  )
}

/** Logo de la empresa: se ve en la barra superior y en el encabezado de los certificados. */
function LogoField({ companyId, url, canEdit }: { companyId: string; url?: string | null; canEdit: boolean }) {
  const confirm = useConfirm()
  const qc = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['my-company', companyId] })
    qc.invalidateQueries({ queryKey: ['company-logo', companyId] })
  }

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData()
      fd.append('file', file)
      return (await api.post(`/api/companies/${companyId}/logo`, fd)).data
    },
    onSuccess: () => { toast.success('Logo actualizado'); refresh() },
    onError: (err) => toast.error(apiErrorMessage(err, 'No se pudo subir el logo')),
  })
  const remove = useMutation({
    mutationFn: async () => (await api.delete(`/api/companies/${companyId}/logo`)).data,
    onSuccess: () => { toast.success('Logo eliminado'); refresh() },
    onError: (err) => toast.error(apiErrorMessage(err, 'No se pudo eliminar el logo')),
  })

  return (
    <div className="flex flex-wrap items-center gap-4 mb-6">
      <div className="w-36 h-20 rounded-xl border border-dashed border-navy-900/15 dark:border-white/15 bg-white/60 dark:bg-navy-800
                      flex items-center justify-center overflow-hidden">
        {url
          ? <img src={url} alt="Logo de la empresa" className="max-w-full max-h-full object-contain p-2" />
          : <span className="text-xs text-navy-900/40 dark:text-cream-100/40">Sin logo</span>}
      </div>
      <div className="space-y-1.5">
        <p className="text-[11px] font-bold text-brand-600 dark:text-brand-300 uppercase tracking-wider">Logo</p>
        <p className="text-xs text-navy-900/55 dark:text-cream-100/55 max-w-xs">
          Aparece arriba en el portal y en los certificados laborales. PNG o JPG, máximo 2 MB.
        </p>
        {canEdit && (
          <div className="flex gap-2 pt-0.5">
            <input ref={fileRef} type="file" accept="image/png,image/jpeg" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = '' }} />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={upload.isPending}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-navy-900 text-cream-100 hover:bg-navy-800
                         dark:bg-brand-600 dark:hover:bg-brand-500 disabled:opacity-60">
              <ImagePlus className="w-3.5 h-3.5" />
              {upload.isPending ? 'Subiendo…' : url ? 'Cambiar logo' : 'Subir logo'}
            </button>
            {url && (
              <button type="button" disabled={remove.isPending}
                onClick={() => confirm({ title: '¿Quitar el logo de la empresa?', description: 'Dejará de verse en la barra superior y en los certificados.', confirmLabel: 'Quitar', onConfirm: () => remove.mutate() })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-navy-900/60 hover:text-red-600
                           dark:text-cream-100/60 dark:hover:text-red-400 disabled:opacity-60">
                <Trash2 className="w-3.5 h-3.5" /> Quitar
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export function MyCompanyPage() {
  const { user } = useAuthStore()
  const companyId = user?.companyId

  const { data: company, isLoading } = useQuery({
    queryKey: ['my-company', companyId],
    queryFn: async () => (await api.get(`/api/companies/${companyId}`)).data,
    enabled: !!companyId,
  })

  const { data: servicesData } = useQuery({
    queryKey: ['my-company-services', companyId],
    queryFn: async () => (await api.get(`/api/company-services/${companyId}`)).data,
    enabled: !!companyId,
  })

  if (!companyId) return (
    <div className="flex flex-col h-full">
      <PortalTopBar title="Perfil empresa" subtitle="" />
      <div className="flex-1 flex items-center justify-center text-navy-900/40 dark:text-cream-100/40">No tienes empresa asignada</div>
    </div>
  )

  if (isLoading) return <PageLoader />

  const co = company ?? {}
  const canEdit = user?.role === 'client_owner'
  const services: { services?: { name?: string } | null }[] = servicesData ?? []
  const contracted = services.map(s => s.services?.name).filter((n): n is string => !!n)
  // "Más servicios" solo ofrece lo que la empresa aún no tiene
  const contractedKeys = new Set(contracted.map(serviceKey))
  const offer = SERVICE_CATALOG.filter(name => !contractedKeys.has(serviceKey(name)))

  const fields = [co.name, co.nit, co.email, co.phone, co.address, co.city, co.sector, co.website]
  const profilePct = fields.length ? Math.round((fields.filter(Boolean).length / fields.length) * 100) : 0

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PortalTopBar title="Perfil empresa" subtitle={co?.name ?? 'Nombre de empresa'} companyName={co?.name ?? 'Logo de la empresa'} />

      <div className="flex-1 overflow-y-auto px-5 md:px-8 pb-8 space-y-5">

        {/* Datos de la empresa */}
        <Card>
          <CardHeader icon="building" title="Datos de la empresa" />
          <LogoField companyId={companyId} url={co.logo_url} canEdit={canEdit} />
          <div className="grid md:grid-cols-2 gap-x-10 gap-y-5">
            {/* Columna izquierda */}
            <div className="space-y-4">
              <Field label="Razón social" value={co.name} />
              <EditableField key={`city-${co.city ?? ''}`} companyId={companyId} field="city" label="Ciudad" value={co.city} canEdit={canEdit} placeholder="Bogotá" />
              <EditableField key={`phone-${co.phone ?? ''}`} companyId={companyId} field="phone" label="Teléfono" value={co.phone} canEdit={canEdit} type="tel" placeholder="300 000 0000" />
              <EditableField key={`email-${co.email ?? ''}`} companyId={companyId} field="email" label="Correo" value={co.email} canEdit={canEdit} type="email" placeholder="contacto@miempresa.com" link="mail" />
              <EditableField key={`website-${co.website ?? ''}`} companyId={companyId} field="website" label="Sitio web" value={co.website} canEdit={canEdit} placeholder="www.miempresa.com" link="web" />
              <Field label="NIT" value={co.nit} />
            </div>

            {/* Columna derecha */}
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-navy-900 dark:text-cream-100 max-w-[8rem] leading-snug">Información completada</p>
                <Gauge value={profilePct} />
              </div>
              <EditableField key={`sector-${co.sector ?? ''}`} companyId={companyId} field="sector" label="Sector" value={co.sector} canEdit={canEdit} placeholder="Servicios" />
              <EditableField key={`address-${co.address ?? ''}`} companyId={companyId} field="address" label="Dirección" value={co.address} canEdit={canEdit} placeholder="Calle 00 # 00-00" />
              <Field label="Estado" value={co.status} />
              <button
                type="button"
                title="Estado del registro"
                className="inline-flex items-center justify-center px-8 py-2.5 rounded-full font-display font-bold text-sm
                           bg-navy-900 text-cream-100 hover:bg-navy-800 dark:bg-brand-600 dark:hover:bg-brand-500 transition-colors"
              >
                REGISTRO
              </button>
            </div>
          </div>
        </Card>

        {/* Servicios contratados */}
        <Card>
          <CardHeader icon="briefcase" title="Servicios contratados" />
          {contracted.length ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {contracted.map((name: string, i: number) => (
                <div key={i} className="flex items-center gap-3 px-4 py-3 rounded-xl bg-sand-300/40 dark:bg-navy-800">
                  <FintoIcon name="check-circle" size={20} />
                  <span className="text-sm font-medium text-navy-900 dark:text-cream-100">{name}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-navy-900/40 dark:text-cream-100/40 text-center py-4">Sin servicios contratados</p>
          )}
        </Card>

        {/* Más servicios */}
        {offer.length > 0 && <Card>
          <CardHeader icon="info" title="Más servicios" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {offer.map((name, i) => (
              <div key={i} className="group relative flex items-center gap-3 px-4 py-3 rounded-xl bg-sand-300/40 dark:bg-navy-800
                                       hover:bg-sand-300/70 dark:hover:bg-navy-700 transition-colors cursor-pointer">
                <FintoIcon name="info" size={20} />
                <span className="text-sm font-medium text-navy-900 dark:text-cream-100">{name}</span>

                {/* Tooltip asesor */}
                <div className="pointer-events-none group-hover:pointer-events-auto absolute left-4 bottom-full mb-2 w-64 z-20
                                opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200">
                  <div className="rounded-xl bg-navy-900 dark:bg-navy-800 ring-1 ring-white/10 shadow-xl shadow-navy-900/30 p-4">
                    <p className="text-xs text-cream-100/80 leading-relaxed mb-2">{ADVISOR_PITCH}</p>
                    <Link to="/#contacto" className="text-xs font-bold text-cream-100 hover:text-brand-200">Quiero hablar con un asesor →</Link>
                  </div>
                  <div className="w-3 h-3 rotate-45 bg-navy-900 dark:bg-navy-800 ring-1 ring-white/10 -mt-1.5 ml-6" />
                </div>
              </div>
            ))}
          </div>
        </Card>}
      </div>
    </div>
  )
}
