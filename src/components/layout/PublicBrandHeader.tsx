import { FintoLogo } from '@/components/ui/FintoLogo'

/**
 * Encabezado de las páginas públicas sin sesión (empleos, vinculación, aprobación
 * de vacaciones): logo de Finto y, al lado, la empresa que hace el proceso.
 * Estas páginas son siempre claras, así que el logo va en azul.
 */
export function PublicBrandHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <header className="flex items-center gap-4">
      <FintoLogo variant="navy" height={30} />
      <span className="h-9 w-px bg-slate-200" aria-hidden />
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-900 truncate">{title}</p>
        <p className="text-xs text-slate-400">{subtitle}</p>
      </div>
    </header>
  )
}
