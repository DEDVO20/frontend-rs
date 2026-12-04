import { forwardRef, useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes } from 'react'
import { Loader2, X, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { TopBar } from '@/components/layout/TopBar'
import { PortalTopBar } from '@/components/layout/PortalTopBar'
import { Button } from '@/components/ui/Button'
import { useFieldCls, useIsBackOffice, useTone } from './tone'
import { DateInput, MonthInput } from '@/components/ui/date-input'

// ─────────────────────────────────────────────────────────────────────────────
// Piezas visuales de Gestión Humana con DOS pieles, igual que el resto de la app:
// - back-office (equipo Finto, AppLayout): blanco / slate / primary, sin modo oscuro.
// - portal del cliente (PortalLayout): crema / navy / dorado, con modo oscuro.
// La piel sigue al layout, que se elige por rol (ver RoleLayout en router.tsx).
// ─────────────────────────────────────────────────────────────────────────────

/** Encabezado y contenedor desplazable de cada pantalla. */
export function HrPage({ title, subtitle, right, children }: {
  title: string; subtitle?: string; right?: React.ReactNode; children: React.ReactNode
}) {
  const bo = useIsBackOffice()
  return (
    <div className="flex flex-col h-full overflow-hidden">
      {bo ? <TopBar title={title} subtitle={subtitle} /> : <PortalTopBar title={title} subtitle={subtitle} right={right} />}
      <div className={cn('flex-1 overflow-y-auto', bo ? 'p-4 md:p-6' : 'px-5 md:px-8 pb-8')}>
        {bo && right && <div className="flex justify-end mb-4">{right}</div>}
        {children}
      </div>
    </div>
  )
}

export function PCard({ className, children }: { className?: string; children: React.ReactNode }) {
  const bo = useIsBackOffice()
  return (
    <div className={cn(bo
      ? 'bg-white border border-slate-200 rounded-xl'
      : 'rounded-2xl bg-cream-100 dark:bg-navy-900 ring-1 ring-navy-900/5 dark:ring-white/5', className)}>
      {children}
    </div>
  )
}

export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  const t = useTone()
  return (
    <div className="flex items-center justify-between gap-3 mb-4">
      <h3 className={cn(t.bo ? 'text-base font-semibold' : 'text-lg font-bold font-display', t.strong)}>{children}</h3>
      {right}
    </div>
  )
}

/** Pestañas: subrayadas en el back-office, en píldora en el portal. */
export function HrTabs<T extends string>({ tabs, value, onChange }: {
  tabs: readonly { id: T; label: string; icon?: LucideIcon }[]; value: T; onChange: (id: T) => void
}) {
  const bo = useIsBackOffice()
  if (bo) {
    return (
      <div className="flex gap-1 border-b border-slate-200" role="tablist">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} role="tab" aria-selected={value === id} onClick={() => onChange(id)}
            className={cn('flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors',
              value === id ? 'border-primary-500 text-primary-600' : 'border-transparent text-slate-500 hover:text-slate-700')}>
            {Icon && <Icon className="w-4 h-4" />}{label}
          </button>
        ))}
      </div>
    )
  }
  return (
    <div className="flex flex-wrap gap-2" role="tablist">
      {tabs.map(({ id, label, icon: Icon }) => (
        <button key={id} role="tab" aria-selected={value === id} onClick={() => onChange(id)}
          className={cn('inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-display font-bold transition-colors',
            value === id ? 'bg-navy-900 text-cream-100 dark:bg-brand-600' : 'bg-sand-300/40 text-navy-900 hover:bg-sand-300/70 dark:bg-navy-800 dark:text-cream-100/80')}>
          {Icon && <Icon className="w-4 h-4" />}{label}
        </button>
      ))}
    </div>
  )
}

export function Field({ label, error, hint, children, className }: {
  label: string; error?: string; hint?: string; children: React.ReactNode; className?: string
}) {
  const t = useTone()
  return (
    <label className={cn('flex flex-col gap-1.5', className)}>
      <span className={cn('text-xs font-semibold', t.bo ? 'text-slate-500' : 'text-navy-900/70 dark:text-cream-100/70')}>{label}</span>
      {children}
      {error ? <span className="text-xs text-red-500">{error}</span>
        : hint ? <span className={cn('text-xs', t.faint)}>{hint}</span> : null}
    </label>
  )
}

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => {
    const fieldCls = useFieldCls()
    // Fechas y meses: calendario de shadcn (React Aria) con el mismo estilo de campo
    if (props.type === 'date' || props.type === 'month') {
      const Picker = props.type === 'date' ? DateInput : MonthInput
      return (
        <Picker className={cn(fieldCls, className)} value={props.value as string | undefined} onChange={props.onChange}
          min={props.min as string | undefined} max={props.max as string | undefined} disabled={props.disabled}
          required={props.required} id={props.id} name={props.name} placeholder={props.placeholder} aria-label={props['aria-label']} />
      )
    }
    return <input ref={ref} className={cn(fieldCls, className)} {...props} />
  },
)
TextInput.displayName = 'TextInput'

export const SelectInput = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select ref={ref} className={cn(useFieldCls(), '[&>option]:bg-white [&>option]:text-navy-900 dark:[&>option]:bg-navy-900 dark:[&>option]:text-cream-100', className)} {...props}>{children}</select>
  ),
)
SelectInput.displayName = 'SelectInput'

export function TextArea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(useFieldCls(), className)} {...props} />
}

type BtnVariant ='primary' | 'secondary' | 'danger' | 'ghost'

export function PButton({ variant = 'primary', loading, icon: Icon, className, children, disabled, ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; loading?: boolean; icon?: LucideIcon }) {
  const bo = useIsBackOffice()
  if (bo) {
    // Botón estándar del back-office; "danger" en contorno rojo como las acciones destructivas secundarias
    const boVariant = variant === 'danger' ? 'secondary' : variant
    return (
      <Button variant={boVariant} loading={loading} disabled={disabled}
        className={cn(variant === 'danger' && 'text-red-600 border-red-200 hover:bg-red-50', className)} {...props}>
        {!loading && Icon && <Icon className="w-4 h-4" />}
        {children}
      </Button>
    )
  }
  const variants: Record<BtnVariant, string> = {
    primary: 'bg-navy-900 text-cream-100 hover:bg-navy-800 dark:bg-brand-600 dark:hover:bg-brand-500',
    secondary: 'bg-cream-100 text-navy-900 ring-1 ring-navy-900/15 hover:bg-sand-300/40 dark:bg-navy-800 dark:text-cream-100 dark:ring-white/10 dark:hover:bg-navy-700',
    danger: 'bg-cream-100 text-red-600 ring-1 ring-red-400/50 hover:bg-red-50 dark:bg-navy-800 dark:text-red-400',
    ghost: 'text-navy-900/70 hover:bg-navy-900/5 dark:text-cream-100/70 dark:hover:bg-white/5',
  }
  return (
    <button
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-display font-bold text-sm transition-colors',
        'disabled:opacity-50 disabled:cursor-not-allowed', variants[variant], className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : Icon ? <Icon className="w-4 h-4" /> : null}
      {children}
    </button>
  )
}

export function Modal({ title, onClose, children, footer, wide }: {
  title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean
}) {
  const bo = useIsBackOffice()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className={cn('fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm', bo ? 'bg-black/30' : 'bg-navy-950/50')} onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={e => e.stopPropagation()}
        className={cn('w-full max-h-[92vh] flex flex-col overflow-hidden',
          bo ? 'bg-white rounded-2xl shadow-2xl' : 'rounded-2xl bg-cream-100 dark:bg-navy-900 shadow-xl ring-1 ring-navy-900/10 dark:ring-white/10',
          wide ? 'max-w-3xl' : 'max-w-lg')}
      >
        <div className={cn('flex items-center justify-between px-6 py-4 border-b',
          bo ? 'border-slate-100 bg-slate-50' : 'border-navy-900/10 dark:border-white/10')}>
          <h2 className={cn(bo ? 'text-lg font-bold text-slate-900' : 'font-display text-lg font-bold text-navy-900 dark:text-cream-100')}>{title}</h2>
          <button onClick={onClose} aria-label="Cerrar"
            className={cn('p-1.5 rounded-lg', bo ? 'text-slate-400 hover:bg-slate-200' : 'text-navy-900/50 hover:text-navy-900 dark:text-cream-100/50 dark:hover:text-cream-100')}>
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto">{children}</div>
        {footer && (
          <div className={cn('flex justify-end gap-3 px-6 py-4 border-t', bo ? 'border-slate-100' : 'border-navy-900/10 dark:border-white/10')}>{footer}</div>
        )}
      </div>
    </div>
  )
}

export function Avatar({ text, size = 'md' }: { text: string; size?: 'sm' | 'md' | 'lg' }) {
  const bo = useIsBackOffice()
  const sizes = { sm: 'w-8 h-8 text-xs', md: 'w-10 h-10 text-sm', lg: 'w-20 h-20 text-2xl' }
  return (
    <div className={cn('shrink-0 rounded-full flex items-center justify-center font-bold', sizes[size],
      bo ? 'bg-primary-100 text-primary-700' : 'font-display bg-brand-600/15 text-brand-700 dark:bg-brand-400/20 dark:text-brand-200')}>
      {text}
    </div>
  )
}

export function StatusBadge({ status }: { status: 'active' | 'inactive' }) {
  const bo = useIsBackOffice()
  if (bo) {
    return status === 'active'
      ? <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full ring-1 ring-inset bg-emerald-50 text-emerald-700 ring-emerald-600/20">Activo</span>
      : <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full ring-1 ring-inset bg-slate-50 text-slate-600 ring-slate-500/20">Retirado</span>
  }
  return status === 'active'
    ? <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />Activo</span>
    : <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-900/50 dark:text-cream-100/50"><span className="w-1.5 h-1.5 rounded-full bg-navy-900/30 dark:bg-cream-100/30" />Retirado</span>
}

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action?: React.ReactNode }) {
  const t = useTone()
  return (
    <div className="py-14 text-center space-y-3">
      <Icon className={cn('mx-auto', t.bo ? 'w-10 h-10 text-slate-300' : 'w-11 h-11 text-gold-500')} strokeWidth={1.5} />
      <p className={cn(t.bo ? 'text-base font-semibold' : 'font-display text-lg font-bold', t.strong)}>{title}</p>
      <p className={cn('text-sm max-w-md mx-auto', t.muted)}>{text}</p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  )
}
