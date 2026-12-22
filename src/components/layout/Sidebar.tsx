import { NavLink, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { cn } from '@/lib/utils'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/authStore'
import {
  LayoutDashboard, Building2, UserCheck, ClipboardList,
  FileText, MessageSquareMore, Landmark, Repeat,
  Users, Settings, Globe, LogOut, X, ChevronDown, PanelLeftClose, Calculator, Handshake, ShieldCheck, Percent, Contact, BookOpen, Users2, LineChart, Briefcase, Megaphone, Network, IdCard, CalendarDays, Receipt, ClipboardCheck, UserSearch, HardHat, Activity,
} from 'lucide-react'
import { FintoLogo } from '@/components/ui/FintoLogo'
import { Collapse } from './Collapse'
import { useOpenSections } from './useSidebarState'

type NavItem = {
  to: string
  label: string
  icon: any
  module?: string
  badgeKey?: string
  badgeColor?: string
  adminOnly?: boolean
  clientOnly?: boolean
  /** Submenú plegable */
  children?: NavItem[]
}

const INTERNAL_ROLES = ['admin', 'rs_admin', 'rs_staff']

const SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Principal',
    items: [
      { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/app/companies', label: 'Empresas', icon: Building2, adminOnly: true, badgeKey: 'companies', badgeColor: 'bg-slate-600' },
      { to: '/app/my-company', label: 'Mi empresa', icon: Building2, clientOnly: true },
      { to: '/app/onboarding', label: 'Onboarding', icon: UserCheck, adminOnly: true, module: 'onboarding' },
      { to: '/app/triage', label: 'Triage empresarial', icon: Activity, adminOnly: true, module: 'triage' },
      { to: '/app/tasks', label: 'Tareas', icon: ClipboardList, badgeKey: 'overdueTasks', badgeColor: 'bg-red-500' },
      { to: '/app/documents', label: 'Documentos', icon: FileText, badgeKey: 'documents', badgeColor: 'bg-slate-600' },
      { to: '/app/requests', label: 'Solicitudes', icon: MessageSquareMore, badgeKey: 'openRequests', badgeColor: 'bg-red-500' },
    ],
  },
  {
    title: 'Módulos',
    items: [
      { to: '/app/collection', label: 'Cartera', icon: Landmark, adminOnly: true, module: 'collection' },
      { to: '/app/accounting', label: 'Contabilidad', icon: Calculator, module: 'accounting' },
      {
        to: '#participaciones', label: 'Participaciones', icon: Handshake, children: [
          { to: '/app/participations', label: 'Participaciones', icon: Handshake, module: 'participations' },
          { to: '/app/third-parties', label: 'Terceros', icon: Contact, module: 'participations' },
          { to: '/app/tax-profiles', label: 'Perfiles tributarios', icon: Percent, module: 'participations' },
        ],
      },
      {
        to: '#siigo', label: 'Siigo', icon: FileText, children: [
          { to: '/app/siigo', label: 'Consultas', icon: FileText },
          { to: '/app/siigo-graficas', label: 'Gráficas', icon: LineChart },
          { to: '/app/crm-avanzado', label: 'CRM avanzado', icon: LineChart },
        ],
      },
      { to: '/app/google-ads', label: 'Google Ads', icon: Megaphone, module: 'google_ads' },
    ],
  },
  {
    title: 'Gestión humana',
    items: [
      { to: '/app/hr/employees', label: 'Colaboradores', icon: IdCard, module: 'hr' },
      { to: '/app/hr/org-chart', label: 'Organigrama', icon: Network, module: 'hr' },
      { to: '/app/hr/recruitment', label: 'Selección', icon: UserSearch, module: 'hr' },
      { to: '/app/hr/onboarding', label: 'Vinculación', icon: ClipboardCheck, module: 'hr' },
      { to: '/app/hr/time-off', label: 'Ausencias', icon: CalendarDays, module: 'hr' },
      { to: '/app/hr/payslips', label: 'Desprendibles', icon: Receipt, module: 'hr' },
      { to: '/app/hr/sst', label: 'SG-SST', icon: HardHat, module: 'hr' },
    ],
  },
  {
    title: 'Sistema',
    items: [
      { to: '/app/services', label: 'Servicios', icon: Briefcase, adminOnly: true, module: 'services_admin' },
      { to: '/app/task-templates', label: 'Tareas recurrentes', icon: Repeat, adminOnly: true },
      { to: '/app/profiles', label: 'Usuarios', icon: Users, adminOnly: true },
      { to: '/app/roles', label: 'Roles y permisos', icon: ShieldCheck, adminOnly: true, module: 'roles' },
      { to: '/app/blog',   label: 'Blog y Artículos',  icon: BookOpen,  adminOnly: true, module: 'blog' },
      { to: '/app/leads',  label: 'Leads cotizador',    icon: Users2,    adminOnly: true, module: 'leads' },
      { to: '/app/settings', label: 'Configuración',   icon: Settings,  adminOnly: true },
      { to: '/', label: 'Ver sitio web', icon: Globe },
    ],
  },
]

interface Props { onClose?: () => void; onCollapse?: () => void }

export function Sidebar({ onClose, onCollapse }: Props) {
  const { user, logout } = useAuthStore()
  const location = useLocation()
  const isAdmin = INTERNAL_ROLES.includes(user?.role ?? '')

  const canSee = (item: NavItem) => {
    if (item.adminOnly && !isAdmin) return false
    if (item.clientOnly && isAdmin) return false
    if (item.module && user?.role !== 'admin' && !user?.modules?.includes(item.module)) return false
    return true
  }
  // Filtra por permisos; un submenú con un solo hijo visible se muestra como enlace normal
  const visible = (items: NavItem[]): NavItem[] => items.filter(canSee).flatMap(item => {
    if (!item.children) return [item]
    const kids = visible(item.children)
    if (!kids.length) return []
    return kids.length === 1 ? kids : [{ ...item, children: kids }]
  })
  const sections = SECTIONS.map(s => ({ ...s, items: visible(s.items) })).filter(s => s.items.length)

  const pathActive = (to: string) => location.pathname === to || location.pathname.startsWith(to + '/')
  const itemActive = (item: NavItem): boolean => item.children ? item.children.some(itemActive) : item.to !== '/' && pathActive(item.to)

  const { data: badges } = useQuery({
    queryKey: ['sidebar-badges', isAdmin],
    queryFn: async () => {
      const calls = [
        isAdmin ? api.get('/api/companies?limit=1') : Promise.reject(),
        api.get('/api/tasks?limit=100'),
        api.get('/api/documents?limit=1'),
        api.get('/api/requests?limit=100'),
      ]
      const [companies, tasks, documents, requests] = await Promise.allSettled(calls)

      const totalCompanies = companies.status === 'fulfilled' ? (companies.value.data.total ?? 0) : 0

      const allTasks: any[] = tasks.status === 'fulfilled'
        ? (Array.isArray(tasks.value.data) ? tasks.value.data : (tasks.value.data.data ?? []))
        : []
      const today = new Date().toISOString().split('T')[0]!
      const overdue = allTasks.filter((t: any) => t.status !== 'done' && t.status !== 'completed' && t.due_date && t.due_date < today)

      const totalDocs = documents.status === 'fulfilled' ? (documents.value.data.total ?? 0) : 0

      const allReqs: any[] = requests.status === 'fulfilled'
        ? (Array.isArray(requests.value.data) ? requests.value.data : (requests.value.data.data ?? []))
        : []
      const open = allReqs.filter((r: any) => r.status === 'open' || r.status === 'pending')

      return {
        companies: totalCompanies || undefined,
        overdueTasks: overdue.length || undefined,
        documents: totalDocs || undefined,
        openRequests: open.length || undefined,
      } as Record<string, number | undefined>
    },
    staleTime: 120_000,
    refetchInterval: 120_000,
  })

  const countOf = (item: NavItem): number => item.children
    ? item.children.reduce((n, c) => n + countOf(c), 0)
    : (item.badgeKey ? badges?.[item.badgeKey] ?? 0 : 0)

  const activeIds = sections.flatMap(s => [
    ...(s.items.some(itemActive) ? [`s:${s.title}`] : []),
    ...s.items.filter(i => i.children && itemActive(i)).map(i => `i:${i.to}`),
  ])
  const { isOpen, toggle } = useOpenSections('finto.app.menu', ['s:Principal'], activeIds, location.pathname)

  const renderItem = (item: NavItem, nested = false) => {
    const { to, label, icon: Icon, badgeKey, badgeColor } = item
    const active = itemActive(item)
    const base = cn('flex w-full items-center gap-3 rounded-lg text-sm transition-colors', nested ? 'py-1.5 pl-3 pr-2.5' : 'px-3 py-2')

    if (item.children) {
      const id = `i:${to}`
      const open = isOpen(id)
      const count = countOf(item)
      return (
        <div key={id}>
          <button type="button" onClick={() => toggle(id)} aria-expanded={open}
            className={cn(base, 'text-left', active && !open ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white')}>
            <Icon className="w-4 h-4 shrink-0" />
            <span className="flex-1">{label}</span>
            {!open && count > 0 && <span className="text-[10px] font-bold text-white px-1.5 py-0.5 rounded-full min-w-[20px] text-center leading-none bg-red-500">{count}</span>}
            <ChevronDown className={cn('w-3.5 h-3.5 shrink-0 opacity-60 transition-transform duration-200', open && 'rotate-180')} />
          </button>
          <Collapse open={open}>
            <div className="ml-[18px] mt-0.5 space-y-0.5 border-l border-slate-700 pl-2">
              {item.children.map(c => renderItem(c, true))}
            </div>
          </Collapse>
        </div>
      )
    }

    if (to === '/') {
      return (
        <a key={to + label} href="/" target="_blank" rel="noopener" className={cn(base, 'text-slate-400 hover:bg-slate-800 hover:text-white')}>
          <Icon className="w-4 h-4 shrink-0" />
          <span className="flex-1">{label}</span>
        </a>
      )
    }

    const count = badgeKey ? badges?.[badgeKey] : undefined
    return (
      <NavLink key={to} to={to} onClick={onClose}
        className={cn(base, active ? 'bg-primary-600 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white')}>
        <Icon className="w-4 h-4 shrink-0" />
        <span className="flex-1">{label}</span>
        {count !== undefined && count > 0 && (
          <span className={`text-[10px] font-bold text-white px-1.5 py-0.5 rounded-full min-w-[20px] text-center leading-none ${badgeColor ?? 'bg-slate-600'}`}>
            {count}
          </span>
        )}
      </NavLink>
    )
  }

  return (
    <aside className="flex flex-col w-64 bg-slate-900 text-white shrink-0 h-full">
      {/* Logo */}
      <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800">
        <div className="space-y-1">
          <FintoLogo variant="white" height={28} />
          <p className="text-xs text-slate-400 leading-tight">Gestión Empresarial</p>
        </div>
        {onClose && (
          <button onClick={onClose} className="text-slate-400 hover:text-white lg:hidden p-1">
            <X className="w-5 h-5" />
          </button>
        )}
        {onCollapse && (
          <button onClick={onCollapse} title="Ocultar menú (Ctrl + B)" aria-label="Ocultar menú"
            className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
            <PanelLeftClose className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Secciones plegables */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto space-y-2">
        {sections.map(section => {
          const id = `s:${section.title}`
          const open = isOpen(id)
          const count = section.items.reduce((n, i) => n + countOf(i), 0)
          return (
            <div key={section.title}>
              <button type="button" onClick={() => toggle(id)} aria-expanded={open}
                className="flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-left hover:bg-slate-800/60 outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
                <span className="flex-1 text-[10px] font-semibold text-slate-500 uppercase tracking-widest">{section.title}</span>
                {!open && count > 0 && <span className="size-1.5 rounded-full bg-red-500" />}
                <ChevronDown className={cn('w-3.5 h-3.5 text-slate-500 transition-transform duration-200', open && 'rotate-180')} />
              </button>
              <Collapse open={open}>
                <div className="space-y-0.5 pt-1">
                  {section.items.map(item => renderItem(item))}
                </div>
              </Collapse>
            </div>
          )
        })}
      </nav>

      {/* User footer */}
      <div className="px-3 py-4 border-t border-slate-800">
        <div className="flex items-center gap-3 px-3 py-2 rounded-lg">
          <div className="w-8 h-8 rounded-full bg-primary-700 flex items-center justify-center shrink-0">
            <span className="text-xs font-semibold text-primary-200">
              {user?.email?.[0]?.toUpperCase()}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-white truncate">{user?.email}</p>
            <p className="text-xs text-slate-400 capitalize">{user?.role?.replace('_', ' ')}</p>
          </div>
          <button
            onClick={logout}
            className="text-slate-500 hover:text-red-400 transition-colors"
            title="Cerrar sesión"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  )
}
