import { NavLink, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { cn } from '@/lib/utils'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/authStore'
import { useCrmAdvancedEnabled } from '@/features/hubspot/extended'
import { useMyTriages } from '@/features/triage/useMyTriages'
import { SERVICE_AREAS, isServiceArea, type ServiceArea } from '@/lib/serviceAreas'
import { FintoLogo } from '@/components/ui/FintoLogo'
import { FintoIcon, type FintoIconName } from '@/components/ui/FintoIcon'
import { ChevronDown, LogOut, PanelLeftClose, X } from 'lucide-react'
import { Collapse } from './Collapse'
import { useOpenSections } from './useSidebarState'

type Item = {
  to: string
  label: string
  icon: FintoIconName
  external?: boolean
  module?: string
  /** Solo visible para estos roles (sin definir = todos) */
  roles?: string[]
  badgeKey?: string
  /** Enlace filtrado por área (?area=…) */
  area?: ServiceArea
  /** Submenú plegable */
  children?: Item[]
}

type Group = { title: string; items: Item[] }

const GROUPS: Group[] = [
  {
    title: 'Principal',
    items: [
      { to: '/app/dashboard',   label: 'Dashboard',         icon: 'dashboard' },
      // Oculto para el cliente: solo el contador consulta la facturación Siigo
      { to: '/app/siigo',       label: 'Facturación Siigo', icon: 'facturacion', roles: ['contador'] },
      // Los clientes ven estas gráficas en las pestañas del Dashboard; la página aparte es para el contador
      { to: '/app/siigo-graficas', label: 'Gráficas Siigo', icon: 'analytics', roles: ['contador'] },
      { to: '/app/my-company',  label: 'Perfil empresa',    icon: 'perfil-empresa' },
      { to: '/app/tasks',       label: 'Tareas',         icon: 'tareas',      badgeKey: 'overdueTasks' },
      { to: '/app/documents',   label: 'Documentos',     icon: 'documentos' },
      { to: '/app/requests',    label: 'Solicitudes',    icon: 'solicitudes', badgeKey: 'openRequests' },
    ],
  },
]

// Módulos opcionales del cliente (solo si están habilitados en su empresa)
const MODULE_ITEMS: Item[] = [
  { to: '/app/accounting',     label: 'Contabilidad',   icon: 'doc-money', module: 'accounting' },
  { to: '/app/participations', label: 'Participaciones', icon: 'briefcase', module: 'participations' },
  { to: '/app/google-ads',     label: 'Google Ads',     icon: 'analytics', module: 'google_ads' },
]

// Gestión humana: visible si el rol tiene el módulo hr
const HR_ITEMS: Item[] = [
  { to: '/app/hr/employees', label: 'Colaboradores', icon: 'people',   module: 'hr' },
  { to: '/app/hr/org-chart', label: 'Organigrama',   icon: 'building', module: 'hr' },
  { to: '/app/hr/recruitment', label: 'Selección',   icon: 'briefcase', module: 'hr' },
  { to: '/app/hr/onboarding', label: 'Vinculación',  icon: 'check-circle', module: 'hr' },
  { to: '/app/hr/time-off',  label: 'Ausencias',     icon: 'clock',    module: 'hr' },
  { to: '/app/hr/payslips',  label: 'Desprendibles', icon: 'doc-money', module: 'hr' },
  { to: '/app/hr/sst',       label: 'SG-SST',        icon: 'shield',   module: 'hr' },
]

/** Menú propio de cada área contratada: sus tareas, solicitudes y documentos. */
const areaItems = (area: ServiceArea): Item[] => [
  { to: '/app/tasks',     label: 'Tareas',      icon: 'tareas',      area },
  { to: '/app/requests',  label: 'Solicitudes', icon: 'solicitudes', area },
  { to: '/app/documents', label: 'Documentos',  icon: 'documentos',  area },
]

const SYSTEM: Group = {
  title: 'Sistema',
  items: [{ to: '/', label: 'Finto Web', icon: 'finto-web', external: true }],
}

const SHARED_PATHS = ['/app/tasks', '/app/requests', '/app/documents']
const groupId = (g: Group) => `g:${g.title}`
const itemId = (i: Item) => `i:${i.to}`

function Badge({ count }: { count: number }) {
  return (
    <span className="text-[10px] font-bold text-white bg-red-500 px-1.5 py-0.5 rounded-full min-w-[20px] text-center leading-none">
      {count}
    </span>
  )
}

interface Props { onClose?: () => void; onCollapse?: () => void }

export function PortalSidebar({ onClose, onCollapse }: Props) {
  const { user, logout } = useAuthStore()
  const location = useLocation()
  const currentArea = new URLSearchParams(location.search).get('area')

  // Áreas con al menos un servicio contratado
  const { data: contractedAreas = [] } = useQuery({
    queryKey: ['portal-areas', user?.companyId],
    queryFn: async () => {
      const { data } = await api.get<{ services?: { area?: string | null } | null }[]>(`/api/company-services/${user!.companyId}`)
      const set = new Set((data ?? []).map(s => s.services?.area).filter(isServiceArea))
      return SERVICE_AREAS.filter(a => set.has(a.id))
    },
    enabled: !!user?.companyId,
    staleTime: 10 * 60_000,
  })

  const { data: badges } = useQuery({
    queryKey: ['portal-badges'],
    queryFn: async () => {
      const [tasks, requests] = await Promise.allSettled([
        api.get('/api/tasks?limit=100'),
        api.get('/api/requests?limit=100'),
      ])
      const allTasks: any[] = tasks.status === 'fulfilled'
        ? (Array.isArray(tasks.value.data) ? tasks.value.data : (tasks.value.data.data ?? []))
        : []
      const today = new Date().toISOString().split('T')[0]!
      const overdue = allTasks.filter((t: any) => t.status !== 'done' && t.status !== 'completed' && t.due_date && t.due_date < today)

      const allReqs: any[] = requests.status === 'fulfilled'
        ? (Array.isArray(requests.value.data) ? requests.value.data : (requests.value.data.data ?? []))
        : []
      const open = allReqs.filter((r: any) => r.status === 'open' || r.status === 'pending')

      return {
        overdueTasks: overdue.length || undefined,
        openRequests: open.length || undefined,
      } as Record<string, number | undefined>
    },
    staleTime: 120_000,
    refetchInterval: 120_000,
  })

  // CRM avanzado: solo empresas con el tablero activo en su conexión de HubSpot
  const crmAdvanced = useCrmAdvancedEnabled()
  // Diagnóstico: solo si Finto creó alguno para la empresa
  const { data: triages = [] } = useMyTriages(!!user?.companyId && !!user.modules?.includes('triage'))
  const counts: Record<string, number | undefined> = { ...badges, openTriages: triages.filter(x => x.state === 'open').length || undefined }
  const triageItems: Item[] = triages.length ? [{ to: '/app/triage', label: 'Diagnóstico', icon: 'check-circle', badgeKey: 'openTriages' }] : []
  const moduleItems = [
    ...(crmAdvanced ? [{ to: '/app/crm-avanzado', label: 'CRM avanzado', icon: 'analytics' as const }] : []),
    ...MODULE_ITEMS.filter(i => !i.module || user?.modules?.includes(i.module)),
  ]
  const hrItems = HR_ITEMS.filter(i => user?.role === 'admin' || user?.modules?.includes(i.module!))
  const byRole = (i: Item) => !i.roles || i.roles.includes(user?.role ?? '')
  const areaGroups: Group[] = contractedAreas.map(a => ({
    title: a.label,
    // Gestión humana también agrupa las herramientas del módulo de RR. HH.
    items: [
      ...areaItems(a.id),
      ...(a.id === 'humana' && hrItems.length ? [{ to: '/app/hr', label: 'Personal', icon: 'people' as const, children: hrItems }] : []),
    ],
  }))
  const hasHumanArea = contractedAreas.some(a => a.id === 'humana')
  const groups: Group[] = [
    ...GROUPS.map(g => ({ ...g, items: [...g.items.filter(byRole), ...triageItems] })),
    ...areaGroups,
    ...(hrItems.length && !hasHumanArea ? [{ title: 'Gestión humana', items: hrItems }] : []),
    ...(moduleItems.length ? [{ title: 'Módulos', items: moduleItems }] : []),
    SYSTEM,
  ]

  const areaParam = isServiceArea(currentArea) ? currentArea : null
  const pathActive = (to: string) => location.pathname === to || location.pathname.startsWith(to + '/')
  // Tareas/Solicitudes/Documentos existen en el menú general y en cada área: se distinguen por ?area=
  const itemActive = (item: Item): boolean => item.children
    ? item.children.some(itemActive)
    : SHARED_PATHS.includes(item.to)
      ? pathActive(item.to) && (item.area ?? null) === areaParam
      : !item.external && pathActive(item.to)
  const itemCount = (item: Item): number => item.children
    ? item.children.reduce((n, c) => n + itemCount(c), 0)
    : (item.badgeKey ? counts[item.badgeKey] ?? 0 : 0)

  const activeIds = groups.flatMap(g => [
    ...(g.items.some(itemActive) ? [groupId(g)] : []),
    ...g.items.filter(i => i.children && itemActive(i)).map(itemId),
  ])
  const { isOpen, toggle } = useOpenSections('finto.portal.menu', [groupId(GROUPS[0]!)], activeIds, location.pathname + location.search)

  const renderItem = (item: Item, nested = false) => {
    const active = itemActive(item)
    const count = itemCount(item)
    const pad = nested ? 'py-2 pl-3 pr-2.5' : 'px-3 py-2.5'

    if (item.children) {
      const open = isOpen(itemId(item))
      return (
        <div key={itemId(item)}>
          <button
            type="button"
            onClick={() => toggle(itemId(item))}
            aria-expanded={open}
            className={cn('flex w-full items-center gap-3 rounded-xl text-left text-sm font-medium transition-colors', pad,
              active && !open ? 'bg-white/10 text-white' : 'text-cream-100/80 hover:bg-white/10 hover:text-white')}
          >
            <FintoIcon name={item.icon} variant="white" size={22} />
            <span className="flex-1">{item.label}</span>
            {!open && count > 0 && <Badge count={count} />}
            <ChevronDown className={cn('size-4 shrink-0 opacity-60 transition-transform duration-200', open && 'rotate-180')} />
          </button>
          <Collapse open={open}>
            <div className="ml-[22px] mt-1 space-y-1 border-l border-white/15 pl-2">
              {item.children.map(c => renderItem(c, true))}
            </div>
          </Collapse>
        </div>
      )
    }

    if (item.external) {
      return (
        <a key={item.to + item.label} href={item.to} target="_blank" rel="noopener"
          className={cn('flex items-center gap-3 rounded-xl text-sm font-medium text-cream-100/80 hover:bg-white/10 hover:text-white transition-colors', pad)}>
          <FintoIcon name={item.icon} variant="white" size={22} />
          <span className="flex-1">{item.label}</span>
        </a>
      )
    }

    return (
      <NavLink
        key={item.to + (item.area ?? '')}
        to={item.area ? `${item.to}?area=${item.area}` : item.to}
        onClick={onClose}
        aria-current={active ? 'page' : undefined}
        className={cn('flex items-center gap-3 rounded-xl text-sm font-medium transition-colors', pad,
          active ? 'bg-cream-100 text-navy-900 shadow-sm' : 'text-cream-100/80 hover:bg-white/10 hover:text-white')}
      >
        <FintoIcon name={item.icon} variant={active ? 'navy' : 'white'} size={nested ? 20 : 22} />
        <span className="flex-1">{item.label}</span>
        {count > 0 && <Badge count={count} />}
      </NavLink>
    )
  }

  return (
    <aside className="flex flex-col w-64 h-full shrink-0 bg-cream-100 dark:bg-navy-950
                      border-r border-gold-500/30 dark:border-white/5">
      {/* Logo */}
      <div className="flex items-center justify-between px-5 py-6">
        <FintoLogo height={30} />
        {onClose && (
          <button onClick={onClose} className="text-navy-900/60 dark:text-cream-100/60 hover:opacity-100 lg:hidden p-1">
            <X className="w-5 h-5" />
          </button>
        )}
        {onCollapse && (
          <button onClick={onCollapse} title="Ocultar menú (Ctrl + B)" aria-label="Ocultar menú"
            className="hidden lg:inline-flex p-1.5 rounded-lg text-navy-900/50 hover:text-navy-900 hover:bg-navy-900/5 dark:text-cream-100/50 dark:hover:text-cream-100 dark:hover:bg-white/10 transition-colors">
            <PanelLeftClose className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Grupos de navegación (plegables) */}
      <nav className="flex-1 px-3 pb-3 space-y-3 overflow-y-auto">
        {groups.map(group => {
          const open = isOpen(groupId(group))
          const count = group.items.reduce((n, i) => n + itemCount(i), 0)
          return (
            <div key={group.title} className="rounded-2xl bg-navy-900 dark:bg-navy-800 px-2.5 py-2">
              <button
                type="button"
                onClick={() => toggle(groupId(group))}
                aria-expanded={open}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
              >
                <span className="flex-1 text-[10px] font-bold uppercase tracking-[0.15em] text-gold-400">{group.title}</span>
                {!open && count > 0 && <Badge count={count} />}
                <ChevronDown className={cn('size-3.5 text-gold-400/80 transition-transform duration-200', open && 'rotate-180')} />
              </button>
              <Collapse open={open}>
                <div className="space-y-1 pt-1 pb-1">
                  {group.items.map(item => renderItem(item))}
                </div>
              </Collapse>
            </div>
          )
        })}
      </nav>

      {/* Pie: Usuario */}
      <div className="px-4 py-4 mt-2 border-t border-gold-500/25 dark:border-white/5">
        <div className="flex items-center gap-3">
          <FintoIcon name="usuario" size={30} />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-navy-900 dark:text-cream-100 truncate">
              {user?.full_name ?? 'Usuario'}
            </p>
            <p className="text-xs text-navy-900/50 dark:text-cream-100/50 truncate">{user?.email}</p>
          </div>
          <button
            onClick={logout}
            className="text-navy-900/40 dark:text-cream-100/40 hover:text-red-500 transition-colors"
            title="Cerrar sesión"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  )
}
