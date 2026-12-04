import { useQuery } from '@tanstack/react-query'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/authStore'

interface Props {
  title: string
  subtitle?: string
  /** Nombre de la empresa (se muestra a la derecha, como "Logo de la empresa" en el diseño). */
  companyName?: string
  /** Contenido extra opcional a la derecha (botones de acción, etc.). */
  right?: React.ReactNode
}

export function PortalTopBar({ title, subtitle, companyName, right }: Props) {
  const companyId = useAuthStore(s => s.user?.companyId)
  // Logo subido en Perfil empresa (URL firmada de 1 h; se refresca antes de vencer)
  const { data: logo } = useQuery({
    queryKey: ['company-logo', companyId],
    queryFn: async () => (await api.get<{ url: string | null }>(`/api/companies/${companyId}/logo`)).data,
    enabled: !!companyId,
    staleTime: 30 * 60_000,
    retry: false,
  })
  return (
    <header className="flex items-start justify-between gap-4 px-5 md:px-8 pt-6 pb-4 shrink-0">
      <div>
        <h1 className="font-display text-2xl md:text-3xl font-bold text-navy-900 dark:text-cream-100 leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-navy-900/55 dark:text-cream-100/55 mt-0.5">{subtitle}</p>
        )}
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {right}
        <ThemeToggle />
        {logo?.url ? (
          <img src={logo.url} alt={companyName ?? 'Logo de la empresa'} className="hidden sm:block h-11 max-w-[160px] object-contain" />
        ) : companyName && (
          <span className="hidden sm:block font-display text-lg md:text-xl font-bold text-navy-900 dark:text-cream-100 text-right max-w-[180px] leading-tight">
            {companyName}
          </span>
        )}
      </div>
    </header>
  )
}
