import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { TopBar } from '@/components/layout/TopBar'
import { Button } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/Spinner'
import { toast } from 'sonner'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { useAuthStore } from '@/stores/authStore'
import {
  Building2, Search, Plus, Eye, Pencil, Trash2, X,
  CheckCircle2, FileText, LayoutGrid, ListTodo, Activity,
  FileSignature, Upload, Download, Handshake, Info, Calendar, PlugZap,
  Mail, UserPlus, Users, RotateCw, Power,
} from 'lucide-react'
import { SiigoConnectionPanel } from '@/pages/siigo/SiigoConnectionPanel'
import { HubspotConnectionPanel } from '@/pages/siigo/HubspotConnectionPanel'
import { DateInput, MonthInput } from '@/components/ui/date-input'

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })
}

function fmtMoney(n: number) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)
}

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  active: { label: 'Activa', cls: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  activa: { label: 'Activa', cls: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  approved: { label: 'Activa', cls: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  inactive: { label: 'Inactiva', cls: 'bg-red-50 text-red-600 border-red-200' },
  inactiva: { label: 'Inactiva', cls: 'bg-red-50 text-red-600 border-red-200' },
  nueva: { label: 'Nueva', cls: 'bg-amber-100 text-amber-700 border-amber-200' },
  new: { label: 'Nueva', cls: 'bg-amber-100 text-amber-700 border-amber-200' },
}

// La inactivación manda sobre el estado del onboarding (una empresa aprobada puede inactivarse)
const companyBadge = (c: { status?: string; onboarding_status?: string }) =>
  STATUS_MAP[c.status === 'inactive' || c.status === 'inactiva' ? 'inactive' : (c.onboarding_status ?? c.status ?? '')] ?? STATUS_MAP['nueva']!

const isActive = (s: string) => s === 'active' || s === 'activa' || s === 'approved'
const isNew = (s: string) => s === 'new' || s === 'nueva'

const FILTERS = [
  { key: '', label: 'Todas' },
  { key: 'active', label: 'Activas' },
  { key: 'mora', label: 'En mora' },
  { key: 'inactive', label: 'Inactivas' },
  { key: 'new', label: 'Nuevas' },
] as const

const AVATAR_COLORS = [
  'bg-primary-600', 'bg-blue-600', 'bg-violet-600', 'bg-amber-600',
  'bg-rose-600', 'bg-cyan-600', 'bg-emerald-600', 'bg-orange-600',
]

function getAvatarColor(name: string) {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

type DetailTab = 'info' | 'modules' | 'tasks' | 'docs' | 'proposals' | 'participations' | 'siigo' | 'activity'

const DEPARTAMENTOS = [
  'Amazonas', 'Antioquia', 'Arauca', 'Atlántico', 'Bolívar', 'Boyacá', 'Caldas', 'Caquetá',
  'Casanare', 'Cauca', 'Cesar', 'Chocó', 'Córdoba', 'Cundinamarca', 'Guainía', 'Guaviare',
  'Huila', 'La Guajira', 'Magdalena', 'Meta', 'Nariño', 'Norte de Santander', 'Putumayo',
  'Quindío', 'Risaralda', 'San Andrés', 'Santander', 'Sucre', 'Tolima', 'Valle del Cauca',
  'Vaupés', 'Vichada', 'Bogotá D.C.',
]

const SECTORES = [
  'Tecnología', 'Comercio', 'Construcción', 'Salud', 'Educación', 'Servicios', 'Manufactura',
  'Agroindustria', 'Financiero', 'Transporte', 'Energía', 'Telecomunicaciones', 'Consultoría', 'Otro',
]

const TAMANOS = [
  'Microempresa', 'Pequeña empresa', 'Mediana empresa', 'Gran empresa',
]

function NewCompanyModal({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const qc = useQueryClient()
  const [form, setForm] = useState({
    name: '', nit: '', city: '', dept: '', sector: '', size: '',
    contact: '', cargo: '', email: '', phone: '', asesor: '', status: 'nueva', notes: '',
  })
  const [selectedServices, setSelectedServices] = useState<string[]>([])
  // Invitar al contacto principal como dueño (client_owner) al crear la empresa
  const [inviteOwner, setInviteOwner] = useState(true)
  const ownerEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
  const ownerReady = form.contact.trim().length >= 2 && ownerEmailValid

  const { data: allServices } = useQuery({
    queryKey: ['all-services'],
    queryFn: async () => { const { data } = await api.get('/api/services?active=true'); return data },
  })

  const services: any[] = allServices ?? []

  const toggleService = (id: string) =>
    setSelectedServices(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])

  const set = (k: string, v: any) => setForm(p => ({ ...p, [k]: v }))

  const createMut = useMutation({
    mutationFn: async () => {
      const { data: company } = await api.post('/api/companies', form)
      // Assign selected services
      await Promise.allSettled(
        selectedServices.map(serviceId =>
          api.post(`/api/company-services/${company.id}`, { service_id: serviceId })
        )
      )

      // La empresa ya existe: si la invitación falla se avisa, pero no se revierte
      let inviteError: string | null = null
      if (inviteOwner) {
        try {
          await api.post(`/api/companies/${company.id}/invite`, {
            email: form.email.trim(), full_name: form.contact.trim(), role: 'client_owner',
          })
        } catch (e: any) {
          inviteError = e.response?.data?.error ?? 'Error al enviar la invitación'
        }
      }
      return { company, inviteError }
    },
    onSuccess: ({ company, inviteError }) => {
      if (!inviteOwner) toast.success('Empresa creada exitosamente')
      else if (inviteError) toast.warning(`Empresa creada, pero no se envió la invitación: ${inviteError}. Puedes reintentarla desde el detalle.`)
      else toast.success(`Empresa creada. Invitación enviada a ${form.email.trim()}`)
      qc.invalidateQueries({ queryKey: ['companies'] })
      onCreated(company.id)
      onClose()
    },
    onError: (e: any) => toast.error(e.response?.data?.error ?? 'Error al crear empresa'),
  })

  return (
    <>
      <div className="fixed inset-0 bg-black/30 z-40 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-y-0 right-0 w-full max-w-lg bg-white z-50 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Nueva empresa</h2>
            <p className="text-xs text-slate-400">Ingresa los datos del nuevo cliente Finto</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {/* Información empresa */}
          <fieldset>
            <legend className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Información de la empresa</legend>
            <div className="space-y-3">
              <Field label="Razón social" required>
                <input value={form.name} onChange={e => set('name', e.target.value)}
                  placeholder="Ej: Constructora ABC S.A.S" className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="NIT">
                  <input value={form.nit} onChange={e => set('nit', e.target.value)}
                    placeholder="900.123.456-7" className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </Field>
                <Field label="Ciudad">
                  <input value={form.city} onChange={e => set('city', e.target.value)}
                    placeholder="Bogotá D.C." className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Departamento">
                  <select value={form.dept} onChange={e => set('dept', e.target.value)} className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500">
                    <option value="">Seleccionar…</option>
                    {DEPARTAMENTOS.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </Field>
                <Field label="Sector">
                  <select value={form.sector} onChange={e => set('sector', e.target.value)} className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500">
                    <option value="">Seleccionar…</option>
                    {SECTORES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </Field>
              </div>
              <Field label="Tamaño">
                <select value={form.size} onChange={e => set('size', e.target.value)} className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500">
                  <option value="">Seleccionar…</option>
                  {TAMANOS.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </Field>
            </div>
          </fieldset>

          {/* Contacto */}
          <fieldset>
            <legend className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Contacto principal</legend>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Nombre completo">
                  <input value={form.contact} onChange={e => set('contact', e.target.value)}
                    placeholder="Jorge Rodríguez" className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </Field>
                <Field label="Cargo">
                  <input value={form.cargo} onChange={e => set('cargo', e.target.value)}
                    placeholder="Gerente / Director Financiero" className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Email">
                  <input type="email" value={form.email} onChange={e => set('email', e.target.value)}
                    placeholder="contacto@empresa.co" className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </Field>
                <Field label="Teléfono">
                  <input value={form.phone} onChange={e => set('phone', e.target.value)}
                    placeholder="+57 300 000 0000" className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </Field>
              </div>

              <label className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${inviteOwner ? 'border-primary-300 bg-primary-50' : 'border-slate-200 bg-white'}`}>
                <input
                  type="checkbox"
                  checked={inviteOwner}
                  onChange={e => setInviteOwner(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-primary-600"
                />
                <span className="text-sm">
                  <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                    <Mail className="w-4 h-4 text-primary-600" /> Invitar al contacto como dueño de la empresa
                  </span>
                  <span className="block text-xs text-slate-500 mt-0.5">
                    Recibirá un correo para crear su contraseña y entrar al portal como administrador de la empresa.
                  </span>
                  {inviteOwner && !ownerReady && (
                    <span className="block text-xs text-amber-600 mt-1">Completa el nombre y un email válido del contacto.</span>
                  )}
                </span>
              </label>
            </div>
          </fieldset>

          {/* Asesor y módulos */}
          <fieldset>
            <legend className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Asesor y módulos</legend>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Asesor asignado">
                  <input value={form.asesor} onChange={e => set('asesor', e.target.value)}
                    placeholder="Ana García" className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </Field>
                <Field label="Estado inicial">
                  <select value={form.status} onChange={e => set('status', e.target.value)} className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500">
                    <option value="nueva">Nueva</option>
                    <option value="activa">Activa</option>
                  </select>
                </Field>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500 mb-2">Módulos a contratar</p>
                <div className="grid grid-cols-2 gap-2">
                  {services.map((s: any) => {
                    const checked = selectedServices.includes(s.id)
                    const icon = MODULE_ICONS[s.name] ?? '📦'
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleService(s.id)}
                        className={`flex items-center gap-2 p-3 rounded-xl border text-left text-sm transition-colors ${checked
                            ? 'border-primary-300 bg-primary-50 text-primary-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                      >
                        {checked && <CheckCircle2 className="w-4 h-4 text-primary-500 shrink-0" />}
                        <span>{icon} {s.name}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </fieldset>

          {/* Notas */}
          <fieldset>
            <legend className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Notas internas</legend>
            <textarea
              rows={3}
              value={form.notes}
              onChange={e => set('notes', e.target.value)}
              placeholder="Observaciones, acuerdos, contexto del cliente…"
              className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
            />
          </fieldset>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50 shrink-0">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button
            onClick={() => createMut.mutate()}
            loading={createMut.isPending}
            disabled={!form.name.trim() || (inviteOwner && !ownerReady)}
          >
            {inviteOwner ? 'Crear e invitar →' : 'Crear empresa →'}
          </Button>
        </div>
      </div>
    </>
  )
}

// ── Inactivación de empresa ──────────────────────────────────────────────────

const isInactive = (s?: string | null) => s === 'inactive' || s === 'inactiva'

function InactivateCompanyModal({ company, onClose }: { company: any; onClose: () => void }) {
  const qc = useQueryClient()
  const [reason, setReason] = useState('')

  const mut = useMutation({
    mutationFn: async () =>
      (await api.post(`/api/companies/${company.id}/inactivate`, reason.trim() ? { reason: reason.trim() } : {})).data,
    onSuccess: (data) => {
      const n = data?.cancelled_invitations ?? 0
      toast.success(`Empresa inactivada${n ? ` · ${n} invitación(es) pendiente(s) cancelada(s)` : ''}`)
      qc.invalidateQueries({ queryKey: ['companies'] })
      qc.invalidateQueries({ queryKey: ['company-detail', company.id] })
      qc.invalidateQueries({ queryKey: ['company-invitations', company.id] })
      onClose()
    },
    onError: (e: any) => toast.error(e.response?.data?.error ?? 'Error al inactivar la empresa'),
  })

  return (
    <>
      <div className="fixed inset-0 bg-black/30 z-40 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
          <div className="flex items-start gap-3 px-6 py-5 border-b border-slate-100">
            <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
              <Power className="w-5 h-5 text-red-600" />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-bold text-slate-900">Inactivar {company.name}</h2>
              <p className="text-xs text-slate-400 mt-0.5">Puedes reactivarla en cualquier momento.</p>
            </div>
            <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-6 py-5 space-y-4">
            <ul className="text-sm text-slate-600 space-y-1.5 list-disc pl-5">
              <li>Sus usuarios <strong>pierden el acceso al portal</strong> de inmediato.</li>
              <li>Se cancelan las invitaciones pendientes.</li>
              <li>Deja de generar tareas automáticas y de sincronizar Siigo y HubSpot.</li>
              <li>No se borra nada: datos, documentos e historial se conservan.</li>
            </ul>
            <Field label="Motivo (opcional)">
              <textarea
                rows={3}
                maxLength={500}
                value={reason}
                onChange={e => setReason(e.target.value)}
                placeholder="Ej: Terminó el contrato, mora, solicitud del cliente…"
                className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
              />
            </Field>
          </div>

          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50">
            <Button variant="secondary" onClick={onClose}>Cancelar</Button>
            <Button variant="danger" onClick={() => mut.mutate()} loading={mut.isPending}>
              <Power className="w-4 h-4" /> Inactivar empresa
            </Button>
          </div>
        </div>
      </div>
    </>
  )
}

// ── Usuarios de la empresa e invitaciones ────────────────────────────────────

const CLIENT_ROLE_LABEL: Record<string, string> = {
  client_owner: 'Dueño',
  client_user:  'Usuario',
}

type PendingInvite = { email: string; full_name: string | null; role: string; expires_at: string }

function CompanyUsersPanel({ company }: { company: any }) {
  const qc = useQueryClient()
  const [inviting, setInviting] = useState<null | { email: string; full_name: string; role: string }>(null)
  const members: any[] = company.profiles ?? []
  const hasOwner = members.some(m => m.role === 'client_owner' && m.active)
  const inactive = isInactive(company.status)

  const { data: pending = [] } = useQuery<PendingInvite[]>({
    queryKey: ['company-invitations', company.id],
    queryFn: async () => (await api.get(`/api/companies/${company.id}/invitations`)).data,
  })

  const inviteMut = useMutation({
    mutationFn: async (body: { email: string; full_name: string; role: string }) =>
      (await api.post(`/api/companies/${company.id}/invite`, {
        email: body.email.trim(),
        role: body.role,
        ...(body.full_name.trim() ? { full_name: body.full_name.trim() } : {}),
      })).data,
    onSuccess: (_d, body) => {
      toast.success(`Invitación enviada a ${body.email.trim()}`)
      qc.invalidateQueries({ queryKey: ['company-invitations', company.id] })
      setInviting(null)
    },
    onError: (e: any) => toast.error(e.response?.data?.error ?? 'Error al enviar la invitación'),
  })

  const openInvite = () => setInviting(
    hasOwner || pending.some(p => p.role === 'client_owner')
      ? { email: '', full_name: '', role: 'client_user' }
      : { email: company.email ?? '', full_name: company.contact ?? '', role: 'client_owner' },
  )

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Users className="w-4 h-4 text-slate-400" /> Usuarios de la empresa
        </h3>
        <Button size="sm" onClick={openInvite} disabled={inactive} title={inactive ? 'Reactiva la empresa para invitar usuarios' : undefined}>
          <UserPlus className="w-4 h-4" /> Invitar usuario
        </Button>
      </div>

      {!inactive && !hasOwner && !pending.some(p => p.role === 'client_owner') && (
        <div className="mb-4 flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          Esta empresa aún no tiene dueño con acceso al portal. Invítalo para que pueda entrar.
        </div>
      )}

      <div className="divide-y divide-slate-100">
        {members.map(m => (
          <div key={m.id} className="flex items-center justify-between py-2.5">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">{m.full_name || m.email}</p>
              <p className="text-xs text-slate-400 truncate">{m.email}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                {CLIENT_ROLE_LABEL[m.role] ?? m.role}
              </span>
              {!m.active && <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-red-50 text-red-600">Inactivo</span>}
            </div>
          </div>
        ))}

        {pending.map(p => (
          <div key={p.email} className="flex items-center justify-between py-2.5">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">{p.full_name || p.email}</p>
              <p className="text-xs text-slate-400 truncate">{p.email} · vence {fmtDate(p.expires_at)}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                {CLIENT_ROLE_LABEL[p.role] ?? p.role}
              </span>
              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">Invitación pendiente</span>
              <button
                type="button"
                title="Reenviar invitación"
                disabled={inviteMut.isPending}
                onClick={() => inviteMut.mutate({ email: p.email, full_name: p.full_name ?? '', role: p.role })}
                className="p-1.5 rounded-lg text-slate-400 hover:text-primary-600 hover:bg-slate-100 disabled:opacity-50"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}

        {members.length === 0 && pending.length === 0 && (
          <p className="text-sm text-slate-400 text-center py-6">Sin usuarios ni invitaciones</p>
        )}
      </div>

      {inviting && (
        <>
          <div className="fixed inset-0 bg-black/30 z-40 backdrop-blur-sm" onClick={() => setInviting(null)} />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
              <div className="flex items-start justify-between px-6 py-5 border-b border-slate-100">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Invitar a {company.name}</h2>
                  <p className="text-xs text-slate-400 mt-0.5">Recibirá un correo para crear su contraseña (vence en 7 días).</p>
                </div>
                <button onClick={() => setInviting(null)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="px-6 py-5 space-y-4">
                <Field label="Nombre completo">
                  <input value={inviting.full_name} onChange={e => setInviting({ ...inviting, full_name: e.target.value })}
                    placeholder="Jorge Rodríguez" className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </Field>
                <Field label="Correo electrónico" required>
                  <input type="email" value={inviting.email} onChange={e => setInviting({ ...inviting, email: e.target.value })}
                    placeholder="contacto@empresa.co" className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </Field>
                <Field label="Rol">
                  <select value={inviting.role} onChange={e => setInviting({ ...inviting, role: e.target.value })}
                    className="w-full mt-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500">
                    <option value="client_owner">Dueño — administra la empresa y su equipo</option>
                    <option value="client_user">Usuario — acceso a la información de la empresa</option>
                  </select>
                </Field>
              </div>
              <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50">
                <Button variant="secondary" onClick={() => setInviting(null)}>Cancelar</Button>
                <Button
                  onClick={() => inviteMut.mutate(inviting)}
                  loading={inviteMut.isPending}
                  disabled={!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviting.email.trim())}
                >
                  <Mail className="w-4 h-4" /> Enviar invitación
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-slate-500">
        {label} {required && <span className="text-red-500">*</span>}
      </span>
      {children}
    </label>
  )
}

const MODULE_ICONS: Record<string, string> = {
  'Facturación y Cartera': '🧾',
  'Contabilidad': '📋',
  'Tesorería': '🏦',
  'Gestión de Personal': '👥',
}

function ActivateModuleModal({
  service,
  onClose,
  onActivate,
  loading,
}: {
  service: any
  onClose: () => void
  onActivate: (startDate: string) => void
  loading: boolean
}) {
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xl">{MODULE_ICONS[service.name] ?? '📦'}</span>
            <h3 className="text-base font-bold text-slate-900">Activar módulo: {service.name}</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-500">
          Indica la fecha desde la cual el cliente cuenta con este servicio. Si el cliente ya operaba con este módulo en meses anteriores, selecciona la fecha retroactiva para que el sistema pueda generar las Órdenes de Compra (OC) correspondientes a esos periodos.
        </p>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Fecha de activación / inicio del servicio *
          </label>
          <DateInput
           
            value={date}
            onChange={e => setDate(e.target.value)}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button loading={loading} disabled={!date} onClick={() => onActivate(date)}>
            Activar módulo
          </Button>
        </div>
      </div>
    </div>
  )
}

function ModulesPanel({ companyId }: { companyId: string }) {
  const qc = useQueryClient()
  const confirm = useConfirm()
  const [activatingService, setActivatingService] = useState<any | null>(null)

  const { data: allServices } = useQuery({
    queryKey: ['all-services'],
    queryFn: async () => { const { data } = await api.get('/api/services?active=true'); return data },
  })

  const { data: companyServices } = useQuery({
    queryKey: ['company-services', companyId],
    queryFn: async () => { const { data } = await api.get(`/api/company-services/${companyId}`); return data },
  })

  const enabledMap = new Map<string, any>((companyServices ?? []).map((cs: any) => [cs.service_id, cs]))

  const toggleMut = useMutation({
    mutationFn: async ({ serviceId, enable, start_date }: { serviceId: string; enable: boolean; start_date?: string }) => {
      if (enable) {
        await api.post(`/api/company-services/${companyId}`, { service_id: serviceId, start_date })
      } else {
        await api.delete(`/api/company-services/${companyId}/${serviceId}`)
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['company-services', companyId] })
      qc.invalidateQueries({ queryKey: ['company-detail', companyId] })
      qc.invalidateQueries({ queryKey: ['company-participations', companyId] })
      qc.invalidateQueries({ queryKey: ['participations'] })
      toast.success('Módulo actualizado')
      setActivatingService(null)
    },
    onError: (e: any) => toast.error(e.response?.data?.error ?? 'Error al actualizar módulo'),
  })

  const updateDateMut = useMutation({
    mutationFn: async ({ serviceId, start_date }: { serviceId: string; start_date: string }) => {
      await api.patch(`/api/company-services/${companyId}/${serviceId}`, { start_date })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['company-services', companyId] })
      qc.invalidateQueries({ queryKey: ['company-participations', companyId] })
      qc.invalidateQueries({ queryKey: ['participations'] })
      toast.success('Fecha de activación actualizada')
    },
    onError: (e: any) => toast.error(e.response?.data?.error ?? 'Error al actualizar fecha'),
  })

  const services: any[] = allServices ?? []

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <div className="w-1 h-5 bg-primary-500 rounded-full" />
          <h3 className="text-xs font-bold text-primary-600 uppercase tracking-wider">Servicios contratados</h3>
        </div>
        <h4 className="text-sm font-bold text-slate-900 mt-2">Módulos habilitados</h4>
        <p className="text-xs text-slate-400">
          Activa o desactiva los módulos disponibles para este cliente y define la fecha en la que se activa para generar las Órdenes de Compra (OC) mensuales y anteriores.
        </p>
      </div>

      {!services.length ? (
        <p className="text-sm text-slate-400 text-center py-8">Sin servicios registrados en la plataforma</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {services.map((s: any) => {
            const cs = enabledMap.get(s.id)
            const enabled = !!cs
            const icon = MODULE_ICONS[s.name] ?? '📦'
            return (
              <div
                key={s.id}
                className={`p-4 rounded-xl border transition-colors ${
                  enabled ? 'border-primary-200 bg-primary-50/20' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-xl shrink-0">{icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{s.name}</p>
                    <p className="text-xs text-slate-400 truncate">{s.description ?? '—'}</p>
                  </div>
                  <button
                    onClick={() => {
                      if (enabled) {
                        confirm({
                          title: `¿Desactivar "${s.name}"?`,
                          description: 'El cliente perderá acceso a este módulo y se registrará la fecha de retiro de hoy.',
                          type: 'warning',
                          confirmLabel: 'Desactivar',
                          onConfirm: () => toggleMut.mutateAsync({ serviceId: s.id, enable: false }),
                        })
                      } else {
                        setActivatingService(s)
                      }
                    }}
                    disabled={toggleMut.isPending}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full shrink-0 transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-1 ${
                      enabled ? 'bg-primary-600' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                        enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {enabled && (
                  <div className="mt-3 pt-3 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-primary-600 shrink-0" />
                      <span className="text-[11px] font-semibold text-slate-600">Fecha de activación:</span>
                    </div>
                    <DateInput
                     
                      value={cs.start_date ?? ''}
                      onChange={e => {
                        if (e.target.value) {
                          updateDateMut.mutate({ serviceId: s.id, start_date: e.target.value })
                        }
                      }}
                      className="text-xs border border-slate-200 bg-white rounded-lg px-2 py-1 text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-primary-500"
                      title="Fecha de activación (usada para liquidar y generar las OC anteriores)"
                    />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {activatingService && (
        <ActivateModuleModal
          service={activatingService}
          onClose={() => setActivatingService(null)}
          loading={toggleMut.isPending}
          onActivate={(startDate) =>
            toggleMut.mutateAsync({ serviceId: activatingService.id, enable: true, start_date: startDate })
          }
        />
      )}
    </div>
  )
}

// ── Propuestas: documentos o imágenes con propuestas hechas al cliente ───────

function ProposalsPanel({ companyId }: { companyId: string }) {
  const qc = useQueryClient()
  const confirm = useConfirm()
  const [title, setTitle] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['company-proposals', companyId],
    queryFn: async () => {
      const { data } = await api.get(`/api/documents?company_id=${companyId}&category=propuesta&limit=100`)
      return data
    },
  })
  const proposals: any[] = data?.data ?? []

  const isImage = (p: any) => p.mime_type?.startsWith('image/')

  const handleUpload = async () => {
    if (!file) return
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('title', title.trim() || file.name)
      fd.append('category', 'propuesta')
      fd.append('company_id', companyId)
      await api.post('/api/documents/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      toast.success('Propuesta subida')
      setTitle(''); setFile(null)
      if (fileRef.current) fileRef.current.value = ''
      qc.invalidateQueries({ queryKey: ['company-proposals', companyId] })
    } catch (e: any) {
      toast.error(e.response?.data?.error ?? 'Error al subir la propuesta')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Subir propuesta */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-1">
          <div className="w-1 h-5 bg-primary-500 rounded-full" />
          <h3 className="text-xs font-bold text-primary-600 uppercase tracking-wider">Nueva propuesta</h3>
        </div>
        <p className="text-xs text-slate-400 mb-4">Sube un documento o imagen con la propuesta presentada al cliente</p>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Título — Ej: Propuesta servicios contables 2026"
            className="flex-1 text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <input
            ref={fileRef} type="file" className="hidden"
            accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
            onChange={e => {
              const f = e.target.files?.[0] ?? null
              setFile(f)
              if (f && !title.trim()) setTitle(f.name.replace(/\.[^.]+$/, ''))
            }}
          />
          <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
            <Upload className="w-3.5 h-3.5" /> {file ? file.name.slice(0, 24) + (file.name.length > 24 ? '…' : '') : 'Elegir archivo'}
          </Button>
          <Button size="sm" onClick={handleUpload} loading={uploading} disabled={!file}>
            Subir propuesta
          </Button>
        </div>
      </div>

      {/* Listado */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-bold text-slate-900 mb-4">Propuestas ({proposals.length})</h3>
        {isLoading ? (
          <div className="py-8 flex justify-center"><PageLoader /></div>
        ) : proposals.length ? (
          <div className="space-y-2">
            {proposals.map((p: any) => (
              <div key={p.id} className="flex items-center gap-3 py-2.5 border-b border-slate-50 last:border-0 group">
                {isImage(p) && p.file_url ? (
                  <img src={p.file_url} alt={p.title ?? ''} className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0" />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">
                    <FileSignature className="w-4 h-4 text-primary-500" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{p.title ?? p.original_name ?? '—'}</p>
                  <p className="text-xs text-slate-400">
                    {p.original_name ?? '—'} · {p.created_at ? fmtDate(p.created_at) : '—'}
                  </p>
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                  {p.file_url && (
                    <a href={p.file_url} target="_blank" rel="noreferrer"
                      className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-primary-600 transition-colors" title="Ver">
                      <Eye className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {p.file_url && (
                    <a href={p.file_url} download
                      className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-primary-600 transition-colors" title="Descargar">
                      <Download className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    onClick={() => confirm({
                      title: '¿Eliminar esta propuesta?',
                      description: p.title ?? p.original_name,
                      type: 'danger',
                      confirmLabel: 'Eliminar',
                      onConfirm: async () => {
                        await api.delete(`/api/documents/${p.id}`)
                        qc.invalidateQueries({ queryKey: ['company-proposals', companyId] })
                      },
                    })}
                    className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors" title="Eliminar">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-10 text-slate-400">
            <FileSignature className="w-10 h-10 mx-auto mb-3 text-slate-300" />
            <p className="text-sm">Aún no hay propuestas para esta empresa</p>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Participación de Terceros: configuración por servicio contratado ─────────

function NewTerceroModal({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [ident, setIdent] = useState('')
  const createMut = useMutation({
    mutationFn: async () => {
      const { data } = await api.post('/api/participations/third-parties', { name: name.trim(), identification: ident.trim() || undefined })
      return data
    },
    onSuccess: (d: any) => { toast.success('Tercero creado'); qc.invalidateQueries({ queryKey: ['third-parties'] }); onCreated(d.id); onClose() },
    onError: (e: any) => toast.error(e.response?.data?.error ?? 'Error al crear tercero'),
  })
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-slate-900">Nuevo tercero</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400"><X className="w-4 h-4" /></button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nombre *</label>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Empresa o persona"
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Identificación (NIT / documento)</label>
            <input value={ident} onChange={e => setIdent(e.target.value)} placeholder="900.123.456-7"
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
          </div>
          <div className="flex gap-2 pt-1">
            <Button variant="secondary" className="flex-1" onClick={onClose}>Cancelar</Button>
            <Button className="flex-1" loading={createMut.isPending} disabled={name.trim().length < 2} onClick={() => createMut.mutate()}>Crear</Button>
          </div>
        </div>
      </div>
    </div>
  )
}

function ServiceParticipationCard({ row, terceros, onNewTercero }: { row: any; terceros: any[]; onNewTercero: () => void }) {
  const qc = useQueryClient()
  const confirm = useConfirm()
  const [value, setValue] = useState<string>(row.service_value != null ? String(row.service_value) : '')
  const [hasThird, setHasThird] = useState<boolean>(row.has_third_party)
  const [thirdId, setThirdId] = useState<string>(row.third_party?.id ?? '')
  const [ctype, setCtype] = useState<'servicio' | 'mandato'>(row.participation?.contract_type ?? 'servicio')
  // Solo porcentaje. Si la configuración era de valor fijo (antiguo), se avisa.
  const legacyFixed = row.participation?.participation_type === 'fixed' ? Number(row.participation?.fixed_value ?? 0) : null
  const savedPct = row.participation?.participation_type === 'fixed' ? null
    : row.participation?.percentage != null ? Number(row.participation.percentage) : null
  const [pct, setPct] = useState<string>(savedPct != null ? String(savedPct) : '')
  // Mes desde el que rige el %: al cambiarlo, o para corregir desde cuándo aplica el actual
  const [rateFrom, setRateFrom] = useState<string | null>(null)
  const rates: { percentage: number; valid_from: string }[] = row.participation?.rates ?? []
  const [startDate, setStartDate] = useState<string>(row.participation?.start_date ?? row.start_date ?? '')
  const [endDate, setEndDate] = useState<string>(row.participation?.end_date ?? row.end_date ?? '')
  const [billingDay, setBillingDay] = useState<1 | 15>(row.participation?.billing_day === 15 ? 15 : 1)
  const [billingMode, setBillingMode] = useState<'vencido' | 'anticipado'>(row.participation?.billing_mode ?? 'vencido')
  const [active, setActive] = useState<boolean>(row.participation?.active ?? true)

  const selectedTercero = terceros.find((t: any) => t.id === thirdId)
  const valueNum = Number(value) || 0
  const pctNum = Number(pct) || 0
  const isMandate = ctype === 'mandato'
  // ¿Cambió el % de una participación que ya existía? → pedir desde qué mes rige.
  const pctChanged = !!row.participation?.id && pct !== '' && savedPct != null && pctNum !== savedPct
  const canSetRateFrom = !!row.participation?.id && savedPct != null && pct !== ''
  // Mes desde el que rige hoy el % guardado
  // (registros seguidos con el mismo %: vale el primero)
  const currentFrom = (() => {
    let i = rates.length - 1
    while (i > 0 && Number(rates[i - 1]!.percentage) === Number(rates[i]!.percentage)) i--
    return (i >= 0 ? String(rates[i]!.valid_from) : startDate).slice(0, 7)
  })()
  const rateMonth = rateFrom ?? (pctChanged ? new Date().toISOString().slice(0, 7) : currentFrom)
  const rateFromChanged = pctChanged || (rateFrom != null && rateFrom !== currentFrom)
  // En mandato el monto lo aporta SIIGO (cuenta 28150601), no se calcula aquí.
  const preview = isMandate ? 0 : Math.round(valueNum * (pctNum / 100) * 100) / 100

  const saveMut = useMutation({
    mutationFn: async () => {
      const { data } = await api.put('/api/participations/config', {
        company_service_id: row.company_service_id,
        service_value:      valueNum,
        has_third_party:    hasThird,
        third_party_id:     hasThird ? thirdId : null,
        contract_type:      ctype,
        // Solo porcentaje. En mandato el % es la comisión de la firma.
        participation_type: 'percentage',
        percentage:         hasThird ? pctNum : undefined,
        // Cambio de % → desde el mes elegido. Conversión de valor fijo → desde el inicio.
        rate_valid_from:    !hasThird ? undefined
          : rateFromChanged && rateMonth ? `${rateMonth}-01`
          : legacyFixed != null && startDate ? `${startDate.slice(0, 7)}-01` : undefined,
        start_date:         hasThird ? (startDate || undefined) : undefined,
        end_date:           hasThird ? (endDate || null) : undefined,
        billing_day:        billingDay,
        billing_mode:       billingMode,
        active,
      })
      return data
    },
    onSuccess: (data: any) => {
      const r = data?.rate_recalculated
      const n = Number(r?.updated ?? 0)
      toast.success(n ? `Participación guardada · ${n} OC recalculada${n === 1 ? '' : 's'} con el % de su mes` : 'Participación guardada')
      if (r?.reason === 'single_rate') toast.info('Este servicio tiene un solo % registrado: no hay meses por recalcular.')
      if (r?.manual) toast.warning(`${r.manual} OC con valor ajustado a mano no se recalcularon.`)
      if (r?.no_base) toast.warning(`${r.no_base} OC con FV están en 0%: ajústalas a mano en la etapa 1.`)
      qc.invalidateQueries({ queryKey: ['company-participations'] })
      qc.invalidateQueries({ queryKey: ['participations'] })
    },
    onError: (e: any) => toast.error(e.response?.data?.error ?? 'Error al guardar'),
  })

  // Guardar: si cambia el mes desde el que rige el %, pedir confirmación antes
  // (recalcula las OC de ese mes en adelante con el nuevo %).
  const handleSave = () => {
    if (!(hasThird && rateFromChanged && rateMonth)) { saveMut.mutate(); return }
    const fmtMonth = (ym: string) => {
      const [y, m] = ym.split('-').map(Number)
      return new Date(y!, (m ?? 1) - 1, 1).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' })
    }
    const before = savedPct != null && currentFrom ? `${savedPct}% desde ${fmtMonth(currentFrom)}` : null
    confirm({
      title: '¿Cambiar el mes desde el que rige el %?',
      description: `El ${pctNum}% regirá desde ${fmtMonth(rateMonth)}${before ? ` (hoy: ${before})` : ''}. ` +
        'Las OC desde ese mes se recalcularán con este %; los meses anteriores conservan el que tenían.',
      type: 'warning',
      confirmLabel: 'Sí, cambiar',
      // El error ya lo muestra onError (toast); aquí solo se evita el rechazo sin capturar.
      onConfirm: () => saveMut.mutateAsync().then(() => setRateFrom(null)).catch(() => {}),
    })
  }

  // En mandato no se exige % (el monto viene del reporte SIIGO).
  const valueOk = isMandate ? true : pct !== ''
  const missingStart = hasThird && !startDate
  const canSave = value !== '' && (!hasThird || (thirdId && valueOk && startDate && (!canSetRateFrom || !!rateMonth)))
  const missing = [
    value === '' && 'el valor del servicio',
    hasThird && !thirdId && 'el tercero',
    hasThird && !valueOk && 'el porcentaje',
    missingStart && 'la fecha de inicio',
  ].filter(Boolean) as string[]

  const rateFromField = canSetRateFrom && (
    <div>
      <label className="block text-[11px] font-semibold text-slate-500 mb-1">El {pctNum}% rige desde el mes</label>
      <MonthInput value={rateMonth} max={pctChanged ? undefined : currentFrom} onChange={e => setRateFrom(e.target.value)}
        className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 ${rateFromChanged ? 'border-primary-300' : 'border-slate-200'}`} />
      <p className="mt-1 text-[10px] text-slate-400">Los meses anteriores conservan el % que tenían.</p>
    </div>
  )

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">
            <Handshake className="w-4 h-4 text-primary-500" />
          </span>
          <p className="text-sm font-semibold text-slate-900">{row.service?.name ?? '—'}</p>
        </div>
        {hasThird && isMandate && (
          <span className="text-xs font-medium text-amber-700 bg-amber-50 px-2 py-1 rounded-full">Mandato</span>
        )}
        {hasThird && !isMandate && preview > 0 && (
          <span className="text-xs font-medium text-primary-700 bg-primary-50 px-2 py-1 rounded-full">
            Participación: {fmtMoney(preview)}
          </span>
        )}
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Valor del servicio (antes de IVA)</label>
          <input type="number" min={0} value={value} onChange={e => setValue(e.target.value)} placeholder="0"
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
        </div>
        <div className="flex items-end">
          <button type="button" onClick={() => setHasThird(!hasThird)}
            className={`w-full flex items-center gap-2 p-2.5 rounded-lg border text-sm transition-colors ${hasThird ? 'border-primary-300 bg-primary-50 text-primary-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
            <span className={`relative inline-flex h-5 w-9 items-center rounded-full shrink-0 transition-colors ${hasThird ? 'bg-primary-600' : 'bg-slate-300'}`}>
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${hasThird ? 'translate-x-4' : 'translate-x-1'}`} />
            </span>
            Tiene tercero participante
          </button>
        </div>
      </div>

      {hasThird && (
        <div className="grid sm:grid-cols-2 gap-3 mt-3 pt-3 border-t border-slate-100">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Tercero</label>
            <div className="flex gap-1.5">
              <select value={thirdId} onChange={e => setThirdId(e.target.value)}
                className="flex-1 border border-slate-200 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
                <option value="">Seleccionar…</option>
                {terceros.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <button type="button" onClick={onNewTercero} title="Nuevo tercero"
                className="px-2.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"><Plus className="w-4 h-4" /></button>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Identificación</label>
            <input readOnly value={selectedTercero?.identification ?? ''} placeholder="—"
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-slate-50 text-slate-500" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Tipo de contrato</label>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" onClick={() => setCtype('servicio')}
                className={`py-2 rounded-lg border text-xs font-medium transition-colors ${!isMandate ? 'border-primary-300 bg-primary-50 text-primary-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                Servicio (comisión)
              </button>
              <button type="button" onClick={() => setCtype('mandato')}
                className={`py-2 rounded-lg border text-xs font-medium transition-colors ${isMandate ? 'border-primary-300 bg-primary-50 text-primary-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                Contrato de mandato
              </button>
            </div>
          </div>

          {!isMandate ? (
            <>
              {legacyFixed != null && (
                <div className="sm:col-span-2 flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-100 px-3 py-2 text-[11px] text-amber-700">
                  <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>Esta participación estaba como <b>valor fijo ({fmtMoney(legacyFixed)})</b>. Ya solo se maneja porcentaje: indica el % y guarda.</span>
                </div>
              )}
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Porcentaje de participación (%)</label>
                <input type="number" min={0} max={100} step="0.01" value={pct} onChange={e => setPct(e.target.value)} placeholder="0"
                  className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 ${pct === '' ? 'border-amber-300' : 'border-slate-200'}`} />
              </div>
              {rateFromField || <div className="hidden sm:block" />}
              {rates.length > 1 && (
                <div className="sm:col-span-2 text-[11px] text-slate-500">
                  <span className="font-semibold text-slate-600">Historial del %:</span>{' '}
                  {rates.map(r => `${Number(r.percentage)}% desde ${String(r.valid_from).slice(0, 7)}`).join(' · ')}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="sm:col-span-2 flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-100 px-3 py-2 text-[11px] text-amber-700">
                <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>La porción del mandante se <b>lee del reporte SIIGO</b> (cuenta 28150601) al importar; no se calcula aquí. El porcentaje es la comisión de la firma de cada mes; sin él se usa la comisión general.</span>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Comisión de la firma (%) · opcional</label>
                <input type="number" min={0} max={100} step="0.01" value={pct} onChange={e => setPct(e.target.value)} placeholder="0"
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>
              {rateFromField}
            </>
          )}
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Fecha de inicio <span className="text-red-500">*</span></label>
            <DateInput value={startDate} onChange={e => setStartDate(e.target.value)} required
              className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 ${missingStart ? 'border-red-400 bg-red-50/40' : 'border-slate-200'}`} />
            {missingStart && (
              <p className="mt-1 text-[11px] font-medium text-red-600">Indica la fecha de inicio: desde ahí se generan las OC del tercero.</p>
            )}
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Fecha fin (vigencia · opcional)</label>
            <DateInput value={endDate} onChange={e => setEndDate(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Día de facturación</label>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" onClick={() => setBillingDay(1)}
                className={`py-2 rounded-lg border text-xs font-medium transition-colors ${billingDay === 1 ? 'border-primary-300 bg-primary-50 text-primary-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                Día 1 · 100%
              </button>
              <button type="button" onClick={() => setBillingDay(15)}
                className={`py-2 rounded-lg border text-xs font-medium transition-colors ${billingDay === 15 ? 'border-primary-300 bg-primary-50 text-primary-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                Día 15 · 50%
              </button>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Modo de facturación</label>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" onClick={() => setBillingMode('vencido')}
                className={`py-2 rounded-lg border text-xs font-medium transition-colors ${billingMode === 'vencido' ? 'border-primary-300 bg-primary-50 text-primary-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                Vencido
              </button>
              <button type="button" onClick={() => setBillingMode('anticipado')}
                className={`py-2 rounded-lg border text-xs font-medium transition-colors ${billingMode === 'anticipado' ? 'border-primary-300 bg-primary-50 text-primary-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                Anticipado
              </button>
            </div>
          </div>
          <p className="sm:col-span-2 text-[11px] text-slate-400 -mt-1">
            Día 1 factura el mes completo; día 15, medio mes (solo el primer mes). Vencido genera la OC del mes anterior; anticipado, del mes actual. Al guardar se generan las OC faltantes desde la fecha de inicio.
          </p>
          <label className="flex items-center gap-2 text-sm text-slate-600 sm:col-span-2">
            <input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} className="rounded border-slate-300" />
            Participación activa {!active && <span className="text-xs text-amber-600">(suspendida — no se procesa en el cron)</span>}
          </label>
        </div>
      )}

      <div className="flex items-center justify-end gap-3 mt-3">
        {!canSave && missing.length > 0 && (
          <p className="text-[11px] text-amber-700">Falta {missing.join(', ')}.</p>
        )}
        <Button size="sm" loading={saveMut.isPending} disabled={!canSave} onClick={handleSave}>Guardar</Button>
      </div>
    </div>
  )
}

function ParticipationsPanel({ companyId }: { companyId: string }) {
  const [showNewTercero, setShowNewTercero] = useState(false)

  const { data: rows, isLoading } = useQuery({
    queryKey: ['company-participations', companyId],
    queryFn: async () => { const { data } = await api.get(`/api/participations/company/${companyId}`); return data },
  })
  const { data: terceros } = useQuery({
    queryKey: ['third-parties'],
    queryFn: async () => { const { data } = await api.get('/api/participations/third-parties'); return data },
    staleTime: 120_000,
  })

  const services: any[] = rows ?? []

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3">
        <Handshake className="w-5 h-5 text-primary-500 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-slate-900">Participación de terceros</p>
          <p className="text-xs text-slate-400">Configura el valor mensual (antes de IVA) y la participación de un tercero por cada servicio contratado. El cron de fin de mes procesa solo las participaciones activas con porcentaje mayor a 0.</p>
        </div>
      </div>

      {isLoading ? (
        <div className="py-8 flex justify-center"><PageLoader /></div>
      ) : services.length ? (
        services.map((row: any) => (
          <ServiceParticipationCard key={row.company_service_id} row={row} terceros={terceros ?? []} onNewTercero={() => setShowNewTercero(true)} />
        ))
      ) : (
        <div className="text-center py-10 text-slate-400 bg-white border border-slate-200 rounded-xl">
          <Handshake className="w-10 h-10 mx-auto mb-3 text-slate-300" />
          <p className="text-sm">Esta empresa no tiene servicios contratados activos</p>
        </div>
      )}

      {showNewTercero && <NewTerceroModal onClose={() => setShowNewTercero(false)} onCreated={() => {}} />}
    </div>
  )
}

export function CompaniesPage() {
  const qc = useQueryClient()
  const { user } = useAuthStore()
  const canParticipations = ['admin', 'rs_admin', 'contador'].includes(user?.role ?? '')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detailTab, setDetailTab] = useState<DetailTab>('info')
  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState<Record<string, string>>({})
  const [showNew, setShowNew] = useState(false)
  const [showInactivate, setShowInactivate] = useState(false)
  const confirm = useConfirm()
  const canManageStatus = ['admin', 'rs_admin'].includes(user?.role ?? '')

  const reactivateMut = useMutation({
    mutationFn: async () => (await api.post(`/api/companies/${selectedId}/reactivate`)).data,
    onSuccess: () => {
      toast.success('Empresa reactivada')
      qc.invalidateQueries({ queryKey: ['companies'] })
      qc.invalidateQueries({ queryKey: ['company-detail', selectedId] })
    },
    onError: (e: any) => toast.error(e.response?.data?.error ?? 'Error al reactivar la empresa'),
  })

  // List
  const { data: listData, isLoading } = useQuery({
    queryKey: ['companies', search],
    queryFn: async () => {
      const params = new URLSearchParams({ limit: '100' })
      if (search) params.set('search', search)
      const { data } = await api.get(`/api/companies?${params}`)
      return data
    },
  })

  const allCompanies: any[] = listData?.data ?? (Array.isArray(listData) ? listData : [])

  const filtered = allCompanies.filter(c => {
    const st = c.status ?? ''
    if (filter === 'active') return isActive(st)
    if (filter === 'new') return isNew(st)
    if (filter === 'inactive') return st === 'inactive' || st === 'inactiva'
    if (filter === 'mora') return false
    return true
  })

  const activeCount = allCompanies.filter(c => isActive(c.status ?? '')).length

  // Detail
  const { data: detail, isLoading: detailLoading, error: detailErr, refetch: refetchDetail } = useQuery({
    queryKey: ['company-detail', selectedId],
    queryFn: async () => {
      const { data } = await api.get(`/api/companies/${selectedId}`)
      return data
    },
    enabled: !!selectedId,
  })

  // Tasks for selected company
  const { data: companyTasks } = useQuery({
    queryKey: ['company-tasks', selectedId],
    queryFn: async () => {
      const { data } = await api.get(`/api/tasks?company_id=${selectedId}&limit=100`)
      return data
    },
    enabled: !!selectedId && detailTab === 'tasks',
  })

  // Documents for selected company
  const { data: companyDocs } = useQuery({
    queryKey: ['company-docs', selectedId],
    queryFn: async () => {
      const { data } = await api.get(`/api/documents?company_id=${selectedId}&limit=20`)
      return data
    },
    enabled: !!selectedId && detailTab === 'docs',
  })

  // Update mutation
  const updateMut = useMutation({
    mutationFn: async (input: Record<string, string | null>) => {
      const { data } = await api.patch(`/api/companies/${selectedId}`, input)
      return data
    },
    onSuccess: () => {
      toast.success('Empresa actualizada')
      setEditing(false)
      qc.invalidateQueries({ queryKey: ['companies'] })
      qc.invalidateQueries({ queryKey: ['company-detail', selectedId] })
    },
    onError: (e: any) => toast.error(e.response?.data?.error ?? 'Error al actualizar'),
  })

  const services: any[] = detail?.company_services ?? []
  const activeModules = services.filter((s: any) => s.active !== false).length
  const today = new Date().toISOString().split('T')[0]!
  const allTasks: any[] = Array.isArray(companyTasks) ? companyTasks : (companyTasks?.data ?? [])
  const pendingTasks = allTasks.filter((t: any) => t.status !== 'done' && t.status !== 'completed')
  const overdueTasks = pendingTasks.filter((t: any) => t.due_date && t.due_date < today)
  // Las propuestas (category 'propuesta') tienen su propia pestaña
  const allDocs: any[] = (Array.isArray(companyDocs) ? companyDocs : (companyDocs?.data ?? []))
    .filter((d: any) => d.category !== 'propuesta')

  const co = detail // alias

  const DETAIL_TABS: { key: DetailTab; label: string; icon: any }[] = [
    { key: 'info', label: 'Información', icon: Building2 },
    { key: 'modules', label: 'Módulos', icon: LayoutGrid },
    { key: 'tasks', label: 'Tareas', icon: ListTodo },
    { key: 'docs', label: 'Documentos', icon: FileText },
    { key: 'proposals', label: 'Propuestas', icon: FileSignature },
    ...(canParticipations ? [{ key: 'participations' as DetailTab, label: 'Participación de Terceros', icon: Handshake }] : []),
    { key: 'siigo', label: 'Siigo', icon: PlugZap },
    { key: 'activity', label: 'Actividad', icon: Activity },
  ]

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <TopBar title="Empresas" subtitle="Gestión de clientes y empresas" />

      <div className="flex-1 flex overflow-hidden">

        {/* ── Left sidebar: company list ── */}
        <div className="w-full max-w-sm border-r border-slate-200 flex flex-col bg-white shrink-0">

          {/* Header */}
          <div className="px-4 pt-4 pb-3 border-b border-slate-100">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Empresas</h2>
                <p className="text-xs text-slate-400">{allCompanies.length} empresas · {activeCount} activas</p>
              </div>
              <Button size="sm" onClick={() => setShowNew(true)}><Plus className="w-3.5 h-3.5" /> Nueva</Button>
            </div>

            {/* Search */}
            <div className="relative mb-3">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Buscar empresa o NIT..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            {/* Filters */}
            <div className="flex gap-1.5 flex-wrap">
              {FILTERS.map(f => (
                <button
                  key={f.key}
                  onClick={() => setFilter(f.key)}
                  className={`text-xs px-3 py-1.5 rounded-full font-medium border transition-colors ${filter === f.key
                      ? 'bg-primary-600 text-white border-primary-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Company list */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-50">
            {isLoading ? (
              <div className="py-10 flex justify-center"><PageLoader /></div>
            ) : filtered.map((c: any) => {
              const st = companyBadge(c)
              const isSelected = selectedId === c.id
              return (
                <button
                  key={c.id}
                  onClick={() => { setSelectedId(c.id); setDetailTab('info'); setEditing(false) }}
                  className={`w-full text-left px-4 py-3 flex items-center gap-3 transition-colors ${isSelected ? 'bg-primary-50 border-l-4 border-primary-500' : 'hover:bg-slate-50 border-l-4 border-transparent'
                    }`}
                >
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold text-sm shrink-0 ${getAvatarColor(c.name ?? '')}`}>
                    {(c.name ?? '?')[0]!.toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{c.name ?? c.legal_name ?? '—'}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-slate-400">{c.city ?? '—'}</span>
                      <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full border ${st.cls}`}>
                        • {st.label}
                      </span>
                    </div>
                  </div>
                </button>
              )
            })}
            {!isLoading && !filtered.length && (
              <p className="text-center text-sm text-slate-400 py-8">Sin empresas</p>
            )}
          </div>
        </div>

        {/* ── Right panel: detail ── */}
        <div className="flex-1 overflow-y-auto bg-slate-50">
          {!selectedId ? (
            <div className="flex items-center justify-center h-full text-slate-400">
              <div className="text-center">
                <Building2 className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                <p className="text-sm">Selecciona una empresa para ver los detalles</p>
              </div>
            </div>
          ) : detailLoading ? (
            <div className="flex items-center justify-center h-full"><PageLoader /></div>
          ) : co ? (
            <div className="p-5 space-y-5">

              {/* Company header */}
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-lg ${getAvatarColor(co.name ?? '')}`}>
                    {(co.name ?? '?')[0]!.toUpperCase()}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">{co.name ?? co.legal_name}</h2>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-xs text-slate-400">NIT: {co.nit ?? '—'}</span>
                      <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${companyBadge(co).cls}`}>
                        • {companyBadge(co).label}
                      </span>
                      {co.city && <span className="text-xs text-slate-400">📍 {co.city}</span>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => { setEditing(!editing); if (!editing) setEditForm({ name: co.name ?? '', nit: co.nit ?? '', city: co.city ?? '', dept: co.dept ?? '', sector: co.sector ?? '', size: co.size ?? '', contact: co.contact ?? '', email: co.email ?? '', phone: co.phone ?? '', website: co.website ?? '', asesor: co.asesor ?? '', fecha_vinculacion: co.fecha_vinculacion ?? '', notes: co.notes ?? '' }) }}>
                    <Pencil className="w-3.5 h-3.5" /> Editar
                  </Button>
                  <Button size="sm" variant="secondary">
                    <Eye className="w-3.5 h-3.5" /> Portal
                  </Button>
                  {canManageStatus && (
                    isInactive(co.status) ? (
                      <Button size="sm" variant="secondary" loading={reactivateMut.isPending} onClick={() => confirm({
                        title: `¿Reactivar ${co.name}?`,
                        description: 'Sus usuarios recuperarán el acceso al portal y volverá a generar tareas y sincronizar Siigo/HubSpot. Las invitaciones canceladas deben enviarse de nuevo.',
                        type: 'info',
                        confirmLabel: 'Reactivar',
                        onConfirm: () => reactivateMut.mutateAsync(),
                      })}>
                        <Power className="w-3.5 h-3.5" /> Reactivar
                      </Button>
                    ) : (
                      <Button size="sm" variant="secondary" onClick={() => setShowInactivate(true)}
                        className="text-red-600 hover:text-red-700 hover:border-red-200">
                        <Power className="w-3.5 h-3.5" /> Inactivar
                      </Button>
                    )
                  )}
                </div>
              </div>

              {isInactive(co.status) && (
                <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                  <Power className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div className="text-sm text-red-800">
                    <p className="font-semibold">
                      Empresa inactiva{co.inactivated_at ? ` desde el ${fmtDate(co.inactivated_at)}` : ''}
                    </p>
                    <p className="text-red-700/80 text-xs mt-0.5">
                      {co.inactivation_reason ? `Motivo: ${co.inactivation_reason}. ` : ''}
                      Sus usuarios no pueden entrar al portal y no se generan tareas ni sincronizaciones.
                    </p>
                  </div>
                </div>
              )}

              {showInactivate && <InactivateCompanyModal company={co} onClose={() => setShowInactivate(false)} />}

              {/* Tabs */}
              <div className="flex gap-1 border-b border-slate-200">
                {DETAIL_TABS.map(t => (
                  <button
                    key={t.key}
                    onClick={() => setDetailTab(t.key)}
                    className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${detailTab === t.key
                        ? 'border-primary-500 text-primary-600'
                        : 'border-transparent text-slate-500 hover:text-slate-700'
                      }`}
                  >
                    <t.icon className="w-4 h-4" />
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Tab content */}
              {detailTab === 'info' && (
                <div className="space-y-5">
                  {/* General data */}
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-1 h-5 bg-primary-500 rounded-full" />
                      <h3 className="text-xs font-bold text-primary-600 uppercase tracking-wider">Datos generales</h3>
                    </div>

                    {editing ? (
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          {[
                            { key: 'name', label: 'Razón social' },
                            { key: 'nit', label: 'NIT' },
                            { key: 'city', label: 'Ciudad' },
                            { key: 'dept', label: 'Departamento' },
                            { key: 'sector', label: 'Sector' },
                            { key: 'size', label: 'Tamaño' },
                            { key: 'contact', label: 'Contacto principal' },
                            { key: 'email', label: 'Email' },
                            { key: 'phone', label: 'Teléfono' },
                            { key: 'website', label: 'Sitio web' },
                            { key: 'asesor', label: 'Asesor asignado' },
                          ].map(f => (
                            <div key={f.key}>
                              <label className="block text-xs font-medium text-slate-500 mb-1">{f.label}</label>
                              <input
                                value={editForm[f.key] ?? ''}
                                onChange={e => setEditForm(p => ({ ...p, [f.key]: e.target.value }))}
                                className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
                              />
                            </div>
                          ))}
                          <div>
                            <label className="block text-xs font-medium text-slate-500 mb-1">Fecha de vinculación</label>
                            <DateInput
                             
                              value={editForm.fecha_vinculacion ?? ''}
                              onChange={e => setEditForm(p => ({ ...p, fecha_vinculacion: e.target.value }))}
                              className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-500 mb-1">Notas internas</label>
                          <textarea
                            rows={3}
                            value={editForm.notes ?? ''}
                            onChange={e => setEditForm(p => ({ ...p, notes: e.target.value }))}
                            className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
                          />
                        </div>
                        <div className="flex gap-2 justify-end">
                          <Button variant="secondary" size="sm" onClick={() => setEditing(false)}>Cancelar</Button>
                          <Button size="sm" loading={updateMut.isPending} onClick={() => updateMut.mutate({ ...editForm, fecha_vinculacion: editForm.fecha_vinculacion || null })}>Guardar</Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 gap-x-8 gap-y-4">
                          {[
                            { label: 'NIT', value: co.nit },
                            { label: 'Razón social', value: co.name ?? co.legal_name },
                            { label: 'Ciudad', value: co.city },
                            { label: 'Departamento', value: co.dept },
                            { label: 'Sector', value: co.sector },
                            { label: 'Tamaño', value: co.size },
                            { label: 'Contacto principal', value: co.contact },
                            { label: 'Email', value: co.email },
                            { label: 'Teléfono', value: co.phone },
                            { label: 'Sitio web', value: co.website },
                            { label: 'Fecha de creación', value: co.created_at ? fmtDate(co.created_at) : null },
                            { label: 'Fecha de vinculación', value: co.fecha_vinculacion ? fmtDate(co.fecha_vinculacion) : null },
                            { label: 'Asesor asignado', value: co.asesor },
                            { label: 'Plan', value: activeModules > 0 ? `${activeModules} módulo(s) activo(s)` : null },
                          ].map((f, i) => (
                            <div key={i}>
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{f.label}</p>
                              <p className="text-sm font-medium text-slate-900 mt-0.5">{f.value || '—'}</p>
                            </div>
                          ))}
                        </div>

                        {/* Notes */}
                        <div className="mt-6 pt-5 border-t border-slate-100">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Notas internas</p>
                          <div className="bg-slate-50 rounded-lg p-3 min-h-[60px]">
                            <p className="text-sm text-slate-600">{co.notes || 'Sin notas.'}</p>
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  <CompanyUsersPanel company={co} />

                  {/* KPI cards */}
                  <div className="grid grid-cols-3 gap-4">
                    <div className="bg-white border border-slate-200 rounded-xl p-4 text-center">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tareas activas</p>
                      <p className="text-3xl font-bold text-slate-900 mt-1">{pendingTasks.length || '—'}</p>
                      {overdueTasks.length > 0 && (
                        <p className="text-xs text-red-500 mt-1">{overdueTasks.length} vencidas</p>
                      )}
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-4 text-center">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Documentos</p>
                      <p className="text-3xl font-bold text-slate-900 mt-1">{allDocs.length || '—'}</p>
                      <p className="text-xs text-slate-400 mt-1">Este mes</p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-4 text-center">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Módulos activos</p>
                      <p className="text-3xl font-bold text-primary-600 mt-1">{activeModules}</p>
                      <p className="text-xs text-slate-400 mt-1">de {services.length || activeModules} disponibles</p>
                    </div>
                  </div>
                </div>
              )}

              {detailTab === 'modules' && (
                <ModulesPanel companyId={selectedId!} />
              )}

              {detailTab === 'tasks' && (
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-4">
                    Tareas ({pendingTasks.length} pendientes · {overdueTasks.length} vencidas)
                  </h3>
                  {allTasks.length ? (
                    <div className="space-y-2">
                      {allTasks.slice(0, 20).map((t: any) => {
                        const isOverdue = t.status !== 'done' && t.status !== 'completed' && t.due_date && t.due_date < today
                        return (
                          <div key={t.id} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                            <div>
                              <p className="text-sm font-medium text-slate-900">{t.title}</p>
                              <div className="flex items-center gap-2 mt-0.5">
                                {isOverdue && <span className="text-xs text-red-600 font-medium">🔴 Vencida</span>}
                                {t.due_date && <span className="text-xs text-slate-400">📅 {fmtDate(t.due_date)}</span>}
                              </div>
                            </div>
                            <span className={`text-xs font-medium px-2 py-1 rounded-full ${t.status === 'done' || t.status === 'completed' ? 'bg-emerald-50 text-emerald-700' :
                                isOverdue ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'
                              }`}>
                              {t.status === 'done' || t.status === 'completed' ? 'Completada' : isOverdue ? 'Vencida' : 'Pendiente'}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400 text-center py-8">Sin tareas para esta empresa</p>
                  )}
                </div>
              )}

              {detailTab === 'docs' && (
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-4">Documentos</h3>
                  {allDocs.length ? (
                    <div className="space-y-2">
                      {allDocs.map((doc: any) => (
                        <div key={doc.id} className="flex items-center gap-3 py-2 border-b border-slate-50 last:border-0">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                            <FileText className="w-4 h-4 text-slate-400" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-slate-900 truncate">{doc.title ?? doc.name ?? doc.file_name ?? '—'}</p>
                            <p className="text-xs text-slate-400">{doc.category ?? 'general'} · {doc.created_at ? fmtDate(doc.created_at) : '—'}</p>
                          </div>
                          <span className={`text-xs font-medium px-2 py-1 rounded-full ${doc.status === 'available' || doc.status === 'approved' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                            }`}>
                            {doc.status === 'available' || doc.status === 'approved' ? 'Disponible' : doc.status ?? '—'}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400 text-center py-8">Sin documentos para esta empresa</p>
                  )}
                </div>
              )}

              {detailTab === 'proposals' && (
                <ProposalsPanel companyId={selectedId!} />
              )}

              {detailTab === 'participations' && (
                <ParticipationsPanel companyId={selectedId!} />
              )}

              {detailTab === 'siigo' && (
                <div className="space-y-8">
                  <SiigoConnectionPanel key={selectedId!} companyId={selectedId!} />
                  <div className="border-t border-slate-200 pt-6">
                    <HubspotConnectionPanel key={`hs-${selectedId}`} companyId={selectedId!} />
                  </div>
                </div>
              )}

              {detailTab === 'activity' && (
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-4">Actividad reciente</h3>
                  <p className="text-sm text-slate-400 text-center py-8">Próximamente: historial de acciones y cambios</p>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center max-w-sm space-y-3">
                <Building2 className="w-12 h-12 mx-auto text-slate-300" />
                <p className="text-sm font-medium text-slate-700">No se pudo cargar la empresa</p>
                <p className="text-xs text-slate-400 break-words">{(detailErr as any)?.response?.data?.error ?? detailErr?.message ?? 'Error desconocido'}</p>
                <Button size="sm" variant="secondary" onClick={() => refetchDetail()}>Reintentar</Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {showNew && (
        <NewCompanyModal
          onClose={() => setShowNew(false)}
          onCreated={(id) => { setSelectedId(id); setDetailTab('info') }}
        />
      )}
    </div>
  )
}
