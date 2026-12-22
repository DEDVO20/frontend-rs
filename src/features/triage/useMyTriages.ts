import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'
import type { MyTriage } from './types'

/** Triages de la empresa del cliente (portal). */
export function useMyTriages(enabled = true) {
  return useQuery({
    queryKey: queryKeys.triageMine,
    queryFn: async () => (await api.get<MyTriage[]>('/api/triage/mine')).data,
    enabled,
    staleTime: 60_000,
  })
}
