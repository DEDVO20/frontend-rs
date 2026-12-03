import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Building2 } from 'lucide-react'
import { api } from '@/lib/api'
import { SearchSelect } from '@/components/ui/SearchSelect'
import { apiError, useHrCompany, useHrCompanyStore } from './api'
import { EmptyState, PCard } from './ui'

/**
 * Envuelve las pantallas de Gestión Humana. Para el equipo Finto (back-office)
 * muestra el selector de empresa y no deja ver nada hasta elegir una; para el
 * cliente es transparente.
 */
export function HrScope({ children }: { children: React.ReactNode }) {
  const { isInternal, ready, companyId } = useHrCompany()
  const setCompanyId = useHrCompanyStore(s => s.setCompanyId)

  const { data: companies } = useQuery({
    queryKey: ['companies-list'],
    queryFn: async () => (await api.get('/api/companies?limit=100')).data,
    staleTime: 120_000,
    enabled: isInternal,
  })
  const options = ((companies?.data ?? (Array.isArray(companies) ? companies : [])) as { id: string; name: string }[])
    .map(c => ({ value: c.id, label: c.name }))
    .sort((a, b) => a.label.localeCompare(b.label))

  if (!isInternal) return <>{children}</>

  return (
    <div className="space-y-5">
      <div className="max-w-sm">
        <SearchSelect label="Empresa" value={companyId} onChange={setCompanyId} options={options} placeholder="Elige la empresa cliente" />
      </div>
      {ready ? children : (
        <PCard><EmptyState icon={Building2} title="Elige una empresa" text="Indica sobre qué empresa cliente vas a trabajar." /></PCard>
      )}
    </div>
  )
}

/** Error de consulta visible (en vez de un estado vacío engañoso). */
export function QueryError({ error }: { error: unknown }) {
  return (
    <PCard>
      <EmptyState icon={AlertTriangle} title="No se pudo cargar la información" text={apiError(error, 'Intenta de nuevo en un momento.')} />
    </PCard>
  )
}
