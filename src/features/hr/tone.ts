import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/authStore'
import { HR_INTERNAL_ROLES } from './api'

// Pieles de Gestión Humana: back-office (equipo Finto) o portal del cliente. Ver ui.tsx.

export function useIsBackOffice() {
  const role = useAuthStore(s => s.user?.role ?? '')
  return HR_INTERNAL_ROLES.includes(role)
}

/** Clases de texto, bordes y superficies según la piel. */
export function useTone() {
  const bo = useIsBackOffice()
  return bo ? {
    bo,
    strong: 'text-slate-900',
    body: 'text-slate-700',
    muted: 'text-slate-500',
    faint: 'text-slate-400',
    accent: 'text-primary-600',
    link: 'text-primary-600 hover:underline',
    icon: 'text-primary-500',
    divider: 'border-slate-100',
    divideY: 'divide-slate-100',
    rowHover: 'hover:bg-slate-50',
    th: 'text-left px-4 py-2.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider',
    thead: 'bg-slate-50 border-b border-slate-100',
    section: 'text-[10px] font-bold uppercase tracking-wider text-slate-400 col-span-full pt-2',
    iconBtn: 'p-1.5 rounded-lg text-slate-400 hover:text-primary-600 hover:bg-slate-100 transition-colors',
    dangerBtn: 'p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors',
    softBg: 'bg-slate-50',
  } : {
    bo,
    strong: 'text-navy-900 dark:text-cream-100',
    body: 'text-navy-900 dark:text-cream-100',
    muted: 'text-navy-900/55 dark:text-cream-100/55',
    faint: 'text-navy-900/40 dark:text-cream-100/40',
    accent: 'text-brand-700 dark:text-brand-200',
    link: 'text-brand-600 dark:text-brand-300 hover:underline',
    icon: 'text-gold-500',
    divider: 'border-navy-900/5 dark:border-white/5',
    divideY: 'divide-navy-900/5 dark:divide-white/5',
    rowHover: 'hover:bg-sand-300/20 dark:hover:bg-navy-800/60',
    th: 'text-left px-4 py-3 text-xs font-semibold text-navy-900/55 dark:text-cream-100/55',
    thead: 'border-b border-navy-900/10 dark:border-white/10',
    section: 'text-[11px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-300 col-span-full pt-2',
    iconBtn: 'p-2 rounded-lg text-navy-900/55 dark:text-cream-100/55 hover:bg-navy-900/5 dark:hover:bg-white/5',
    dangerBtn: 'p-2 rounded-lg text-red-500/70 hover:text-red-600 hover:bg-red-500/10',
    softBg: 'bg-sand-300/30 dark:bg-navy-800',
  }
}

const portalField = cn(
  'w-full px-3 py-2.5 text-sm rounded-xl bg-white dark:bg-navy-800 ring-1 ring-navy-900/10 dark:ring-white/10',
  'text-navy-900 dark:text-cream-100 placeholder:text-navy-900/40 dark:placeholder:text-cream-100/40',
  'focus:outline-none focus:ring-2 focus:ring-brand-400 disabled:opacity-60',
)
const boField = cn(
  'w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 placeholder:text-slate-400',
  'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-60',
)

export function useFieldCls() {
  return useIsBackOffice() ? boField : portalField
}

