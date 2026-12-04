import { useSearchParams } from 'react-router-dom'

/** Áreas que agrupan los servicios en el menú del cliente (columna services.area). */
export type ServiceArea = 'negocios' | 'financiera' | 'humana'

export const SERVICE_AREAS: { id: ServiceArea; label: string; short: string }[] = [
  { id: 'negocios',   label: 'Gestión de negocios', short: 'Negocios' },
  { id: 'financiera', label: 'Gestión financiera',  short: 'Financiera' },
  { id: 'humana',     label: 'Gestión humana',      short: 'Humana' },
]

export const SERVICE_AREA_LABELS: Record<ServiceArea, string> = {
  negocios: 'Gestión de negocios',
  financiera: 'Gestión financiera',
  humana: 'Gestión humana',
}

export const isServiceArea = (v: string | null | undefined): v is ServiceArea =>
  v === 'negocios' || v === 'financiera' || v === 'humana'

/** Área elegida en el menú del cliente (?area=…), o null para ver todo. */
export function useAreaParam(): ServiceArea | null {
  const [params] = useSearchParams()
  const area = params.get('area')
  return isServiceArea(area) ? area : null
}
