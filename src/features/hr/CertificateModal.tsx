import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiError, fmtMoney, fullName, hrApi, hrKeys, useCanSeeSalary, useCertSettings, type Employee } from './api'
import { Field, Modal, PButton, TextInput } from './ui'
import { useTone } from './tone'
import { cn } from '@/lib/utils'

/** Genera el certificado laboral en PDF; queda guardado en los documentos del colaborador. */
export function CertificateModal({ emp, onClose }: { emp: Employee; onClose: () => void }) {
  const t = useTone()
  const qc = useQueryClient()
  const canSeeSalary = useCanSeeSalary()
  const hasSalary = canSeeSalary && Number(emp.salary) > 0
  const { data: settings, isLoading } = useCertSettings()

  const [addressee, setAddressee] = useState('A quien interese')
  const [includeSalary, setIncludeSalary] = useState(hasSalary)
  const [signer, setSigner] = useState<{ name: string; title: string; phone: string; email: string } | null>(null)
  const [saving, setSaving] = useState(false)

  // Prellena con quien firmó el último certificado de la empresa
  const s = signer ?? {
    name: settings?.cert_signer_name ?? '', title: settings?.cert_signer_title ?? '',
    phone: settings?.cert_signer_phone ?? '', email: settings?.cert_signer_email ?? '',
  }
  const set = (k: keyof typeof s) => (e: React.ChangeEvent<HTMLInputElement>) => setSigner({ ...s, [k]: e.target.value })

  const generate = async () => {
    // La pestaña se abre antes de la llamada para que el navegador no la bloquee
    const tab = window.open('', '_blank')
    setSaving(true)
    try {
      const { data } = await hrApi.post<{ url: string; code: string }>(`/api/hr/employees/${emp.id}/certificates`, {
        addressee, include_salary: includeSalary,
        signer_name: s.name, signer_title: s.title, signer_phone: s.phone, signer_email: s.email,
      })
      if (tab) {
        tab.location.href = data.url
        toast.success(`Certificado generado (código ${data.code})`)
      } else {
        // Ventana emergente bloqueada: se ofrece abrirlo con un clic
        toast.success(`Certificado generado (código ${data.code})`, {
          duration: 15_000,
          action: { label: 'Abrir PDF', onClick: () => window.open(data.url, '_blank', 'noopener') },
        })
      }
      void qc.invalidateQueries({ queryKey: hrKeys.all })
      onClose()
    } catch (e) {
      tab?.close()
      toast.error(apiError(e, 'No se pudo generar el certificado'))
    } finally { setSaving(false) }
  }

  return (
    <Modal title={`Certificado laboral — ${fullName(emp)}`} onClose={onClose} footer={<>
      <PButton variant="secondary" onClick={onClose}>Cancelar</PButton>
      <PButton loading={saving} disabled={isLoading || s.name.trim().length < 3 || s.title.trim().length < 2 || addressee.trim().length < 3}
        onClick={generate}>Generar PDF</PButton>
    </>}>
      <div className="space-y-4">
        <p className={cn('text-sm', t.muted)}>
          Certifica {emp.status === 'active' ? 'el vínculo vigente' : 'el vínculo que tuvo'}: fecha de ingreso, cargo y tipo de contrato.
          El PDF queda guardado en los documentos del colaborador con un código de verificación.
        </p>
        <Field label="Dirigido a"><TextInput value={addressee} onChange={e => setAddressee(e.target.value)} /></Field>
        {canSeeSalary && (
          <label className={cn('flex items-start gap-2 text-sm', hasSalary ? t.strong : t.faint)}>
            <input type="checkbox" className="mt-0.5" checked={includeSalary} disabled={!hasSalary} onChange={e => setIncludeSalary(e.target.checked)} />
            <span>Incluir salario{hasSalary ? ` (${fmtMoney(emp.salary)})` : ' — no tiene salario registrado'}</span>
          </label>
        )}
        <p className={t.section}>Firma</p>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Nombre de quien firma"><TextInput value={s.name} onChange={set('name')} /></Field>
          <Field label="Cargo"><TextInput value={s.title} onChange={set('title')} placeholder="Ej. Directora administrativa" /></Field>
          <Field label="Teléfono (opcional)"><TextInput value={s.phone} onChange={set('phone')} /></Field>
          <Field label="Correo (opcional)"><TextInput type="email" value={s.email} onChange={set('email')} /></Field>
        </div>
        <p className={cn('text-xs', t.faint)}>Se recuerdan para los próximos certificados de la empresa.</p>
      </div>
    </Modal>
  )
}
