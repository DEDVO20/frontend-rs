import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Copy, Mail, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { Field, Modal, PButton, TextInput } from '@/features/hr/ui'
import { errorOf, type TriageSummary } from './types'

/** Copiar, renovar o enviar por correo el link del gerente (para responder o para ver el resultado). */
export function LinkModal({ triage, onClose }: { triage: TriageSummary; onClose: () => void }) {
  const confirm = useConfirm()
  const client = useQueryClient()
  const [email, setEmail] = useState(triage.contact_email ?? '')
  const [url, setUrl] = useState('')
  const published = triage.status === 'published'

  const link = useMutation({
    mutationFn: async (body: { send_email?: boolean; email?: string; renew?: boolean }) =>
      (await api.post<{ url: string; sent_to: string | null }>(`/api/triage/${triage.id}/link`, body)).data,
    onSuccess: data => { setUrl(data.url); return client.invalidateQueries({ queryKey: queryKeys.triage }) },
    onError: e => toast.error(errorOf(e, 'No se pudo generar el link')),
  })
  const copy = async (body: { renew?: boolean }) => {
    const data = await link.mutateAsync(body).catch(() => null)
    if (!data) return
    // Si el navegador bloquea el portapapeles, el link queda visible para copiarlo a mano
    try { await navigator.clipboard.writeText(data.url); toast.success('Link copiado') } catch { toast.info('Copia el link que aparece en la ventana') }
  }
  const send = async () => {
    const data = await link.mutateAsync({ send_email: true, email: email.trim() }).catch(() => null)
    if (data) toast.success(`Enviando el link a ${data.sent_to}`)
  }

  return (
    <Modal title={`Link de ${triage.company_name}`} onClose={onClose}>
      <div className="space-y-5">
        <p className="text-sm text-slate-600">{published ? 'Quien tenga este link puede ver el Mapa de Salud sin crear cuenta.' : 'Quien tenga este link puede responder el cuestionario sin crear cuenta.'} Vence a los 30 días.</p>
        <form className="space-y-2" onSubmit={e => { e.preventDefault(); void send() }}>
          <Field label="Enviar por correo">
            <TextInput type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="gerente@empresa.com" />
          </Field>
          <PButton type="submit" icon={Mail} loading={link.isPending} disabled={!email.trim()}>{published ? 'Enviar resultado' : triage.link_sent_at ? 'Reenviar' : 'Enviar'}</PButton>
        </form>
        <div className="border-t border-slate-100 pt-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <PButton variant="secondary" icon={Copy} disabled={link.isPending} onClick={() => void copy({})}>{triage.has_link ? 'Copiar link' : 'Crear y copiar link'}</PButton>
            {triage.has_link && (
              <PButton variant="ghost" icon={RefreshCw} disabled={link.isPending} onClick={() => confirm({
                title: '¿Generar un link nuevo?', description: 'El link anterior deja de funcionar. Las respuestas ya guardadas se conservan.',
                type: 'warning', confirmLabel: 'Generar link', onConfirm: () => copy({ renew: true }),
              })}>Generar uno nuevo</PButton>
            )}
          </div>
          {url && <TextInput readOnly value={url} aria-label="Link privado" onFocus={e => e.target.select()} />}
        </div>
      </div>
    </Modal>
  )
}
