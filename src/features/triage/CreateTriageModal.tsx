import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'
import { SearchSelect } from '@/components/ui/SearchSelect'
import { Field, HrTabs, Modal, PButton, TextInput } from '@/features/hr/ui'
import { errorOf, type TriageSummary } from './types'

export type TriageLead = { id: string; company: string; name: string; email: string }

/** Crear un triage; desde un lead llega con sus datos y queda ligado a él. */
export function CreateTriageModal({ lead, onClose, onCreated }: { lead?: TriageLead; onClose: () => void; onCreated: (id: string) => void }) {
  const client = useQueryClient()
  const [kind, setKind] = useState<'client' | 'prospect'>(lead ? 'prospect' : 'client')
  const [companyId, setCompanyId] = useState('')
  const [company, setCompany] = useState(lead?.company ?? '')
  const [name, setName] = useState(lead?.name ?? '')
  const [email, setEmail] = useState(lead?.email ?? '')

  const { data: companies } = useQuery({
    queryKey: ['companies-list'],
    queryFn: async () => (await api.get('/api/companies?limit=100')).data,
    staleTime: 120_000,
  })
  const create = useMutation({
    mutationFn: async () => (await api.post<TriageSummary>('/api/triage', {
      ...(kind === 'client' ? { company_id: companyId } : { prospect_company: company.trim() }),
      lead_id: lead?.id,
      contact_name: name.trim() || undefined,
      contact_email: email.trim() || undefined,
    })).data,
    onSuccess: async created => {
      await client.invalidateQueries({ queryKey: queryKeys.triage })
      onCreated(created.id)
    },
    onError: e => toast.error(errorOf(e, 'No se pudo crear el triage')),
  })
  const ready = kind === 'client' ? !!companyId : !!company.trim()

  return (
    <Modal title={lead ? `Nuevo triage · ${lead.company}` : 'Nuevo triage'} onClose={onClose} footer={<>
      <PButton variant="secondary" onClick={onClose}>Cancelar</PButton>
      <PButton disabled={!ready} loading={create.isPending} onClick={() => create.mutate()}>Crear</PButton>
    </>}>
      <div className="space-y-4 min-h-[330px]">
        <HrTabs tabs={[{ id: 'client', label: 'Empresa cliente' }, { id: 'prospect', label: 'Prospecto' }] as const} value={kind} onChange={setKind} />
        {kind === 'client' ? (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-slate-500">Empresa</p>
            <SearchSelect value={companyId} onChange={setCompanyId} placeholder="Selecciona la empresa"
              options={(companies?.data ?? []).map((c: { id: string; name: string }) => ({ value: c.id, label: c.name }))} />
          </div>
        ) : (
          <Field label="Nombre de la empresa"><TextInput value={company} maxLength={200} onChange={e => setCompany(e.target.value)} /></Field>
        )}
        <Field label="Quién responde (opcional)"><TextInput value={name} maxLength={160} onChange={e => setName(e.target.value)} placeholder="Nombre del gerente" /></Field>
        <Field label="Correo (opcional)" hint="Lo necesitas si vas a enviar el link por correo."><TextInput type="email" value={email} onChange={e => setEmail(e.target.value)} /></Field>
      </div>
    </Modal>
  )
}
