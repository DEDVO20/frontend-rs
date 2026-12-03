import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Download, FileUp, Receipt, RefreshCw, Upload, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { PageLoader } from '@/components/ui/Spinner'
import {
  apiError, fmtDate, fmtPeriod, fullName, hrApi, hrKeys, usePayslips, type PayslipRow,
} from '@/features/hr/api'
import { matchPayslip } from '@/features/hr/payslipMatch'
import { EmptyState, Field, HrPage, Modal, PButton, PCard, SelectInput, TextInput } from '@/features/hr/ui'
import { useTone } from '@/features/hr/tone'
import { HrScope, QueryError } from '@/features/hr/HrScope'
import { cn } from '@/lib/utils'

const ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp'
const MAX_BYTES = 10 * 1024 * 1024

/** Mes anterior al actual (la nómina se carga después de pagarla). */
function previousMonth() {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

async function uploadPayslip(employeeId: string, file: File, period: string) {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('category', 'desprendible')
  fd.append('period', period)
  fd.append('title', `Desprendible de nómina ${fmtPeriod(period)}`)
  return hrApi.post(`/api/hr/employees/${employeeId}/documents`, fd)
}

export function PayslipsPage() {
  const [period, setPeriod] = useState(previousMonth)
  const [bulk, setBulk] = useState(false)
  return (
    <HrPage title="Desprendibles de nómina" subtitle="Gestión humana">
      <HrScope>
        <div className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <Field label="Mes de nómina" className="w-48">
              <TextInput type="month" value={period} onChange={e => e.target.value && setPeriod(e.target.value)} />
            </Field>
            <PButton icon={FileUp} onClick={() => setBulk(true)}>Carga masiva</PButton>
          </div>
          <PeriodTable period={period} onBulk={() => setBulk(true)} />
        </div>
      </HrScope>
      {bulk && <BulkUploadModal period={period} onClose={() => setBulk(false)} />}
    </HrPage>
  )
}

function PeriodTable({ period, onBulk }: { period: string; onBulk: () => void }) {
  const t = useTone()
  const qc = useQueryClient()
  const { data: rows = [], isLoading, error } = usePayslips(period)
  const fileRef = useRef<HTMLInputElement>(null)
  const [target, setTarget] = useState<PayslipRow | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const loaded = rows.filter(r => r.payslip).length

  const pick = (row: PayslipRow) => { setTarget(row); fileRef.current?.click() }
  const onFile = async (file: File | undefined) => {
    if (!file || !target) return
    setBusy(target.id)
    try {
      await uploadPayslip(target.id, file, period)
      toast.success(`Desprendible de ${fullName(target)} cargado`)
      void qc.invalidateQueries({ queryKey: hrKeys.all })
    } catch (e) { toast.error(apiError(e, 'No se pudo subir el archivo')) } finally { setBusy(null); setTarget(null) }
  }
  const download = async (row: PayslipRow) => {
    try {
      const { data } = await hrApi.get<{ url: string }>(`/api/hr/employees/${row.id}/documents/${row.payslip!.id}/download`)
      window.open(data.url, '_blank', 'noopener')
    } catch (e) { toast.error(apiError(e, 'No se pudo descargar')) }
  }

  if (error) return <QueryError error={error} />
  return (
    <PCard className="overflow-hidden">
      <input ref={fileRef} type="file" accept={ACCEPT} className="hidden"
        onChange={e => { void onFile(e.target.files?.[0]); e.target.value = '' }} />
      {isLoading ? <div className="py-10 flex justify-center"><PageLoader /></div> : rows.length === 0 ? (
        <EmptyState icon={Receipt} title="Sin colaboradores en este mes" text="Aquí aparecen quienes estuvieron vinculados durante el mes elegido." />
      ) : (
        <div className="overflow-x-auto">
          <div className={cn('flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b', t.divider)}>
            <p className={cn('text-sm', t.strong)}>
              <span className="font-semibold">{loaded} de {rows.length}</span> desprendibles de {fmtPeriod(period)}
            </p>
            {loaded < rows.length && <button onClick={onBulk} className={cn('text-sm', t.link)}>Cargar los pendientes</button>}
          </div>
          <table className="w-full text-sm">
            <thead><tr className={t.thead}>{['Colaborador', 'Documento', 'Desprendible', ''].map(h => <th key={h} className={t.th}>{h}</th>)}</tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id} className={cn('border-b last:border-0', t.divider)}>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <Link to={`/app/hr/employees/${r.id}`} className={cn('font-medium hover:underline', t.strong)}>{fullName(r)}</Link>
                    <p className={cn('text-xs', t.faint)}>{r.position?.name ?? 'Sin cargo'}{r.status === 'inactive' ? ' · Retirado' : ''}</p>
                  </td>
                  <td className={cn('px-4 py-3 whitespace-nowrap', t.muted)}>{r.document_type} {r.document_number}</td>
                  <td className="px-4 py-3">
                    {r.payslip ? (
                      <button onClick={() => download(r)} className={cn('inline-flex items-center gap-1.5 text-sm max-w-[260px]', t.link)} title={r.payslip.original_name ?? undefined}>
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
                        <span className="truncate">{r.payslip.original_name ?? r.payslip.title}</span>
                      </button>
                    ) : (
                      <span className={cn('inline-flex items-center gap-1.5 text-sm', t.faint)}><XCircle className="w-4 h-4" />Pendiente</span>
                    )}
                    {r.payslip && <p className={cn('text-xs', t.faint)}>Cargado el {fmtDate(r.payslip.created_at)}</p>}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {r.payslip && (
                      <button onClick={() => download(r)} className={t.iconBtn} title="Descargar" aria-label={`Descargar desprendible de ${fullName(r)}`}>
                        <Download className="w-4 h-4" />
                      </button>
                    )}
                    <button onClick={() => pick(r)} disabled={busy === r.id} className={t.iconBtn}
                      title={r.payslip ? 'Reemplazar' : 'Subir'} aria-label={`${r.payslip ? 'Reemplazar' : 'Subir'} desprendible de ${fullName(r)}`}>
                      {busy === r.id ? <RefreshCw className="w-4 h-4 animate-spin" /> : r.payslip ? <RefreshCw className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PCard>
  )
}

type Item = { key: string; file: File; employeeId: string; by: 'documento' | 'nombre' | 'manual' | null; state: 'pending' | 'uploading' | 'done' | 'error'; error?: string }

function BulkUploadModal({ period, onClose }: { period: string; onClose: () => void }) {
  const t = useTone()
  const qc = useQueryClient()
  const { data: rows = [] } = usePayslips(period)
  const [items, setItems] = useState<Item[]>([])
  const [running, setRunning] = useState(false)

  const add = (files: FileList | null) => {
    if (!files) return
    const next = [...files].map<Item>(file => {
      const m = matchPayslip(file.name, rows)
      return { key: `${file.name}-${file.size}-${file.lastModified}`, file, employeeId: m.employeeId ?? '', by: m.by, state: 'pending' }
    })
    setItems(prev => [...prev, ...next.filter(n => !prev.some(p => p.key === n.key))])
  }
  const update = (key: string, patch: Partial<Item>) => setItems(prev => prev.map(i => (i.key === key ? { ...i, ...patch } : i)))

  const counts = useMemo(() => {
    // Los ya subidos no cuentan como duplicados: el nuevo reemplaza al guardado
    const assigned = items.filter(i => i.employeeId && i.state !== 'done')
    const ids = assigned.map(i => i.employeeId)
    return {
      ready: assigned.filter(i => i.state !== 'done' && i.file.size <= MAX_BYTES).length,
      unmatched: items.filter(i => !i.employeeId).length,
      dupes: new Set(ids.filter((id, idx) => ids.indexOf(id) !== idx)),
      done: items.filter(i => i.state === 'done').length,
    }
  }, [items])

  const run = async () => {
    setRunning(true)
    const queue = items.filter(i => i.employeeId && i.state !== 'done' && i.file.size <= MAX_BYTES && !counts.dupes.has(i.employeeId))
    // De a 3 en paralelo para no saturar el servidor
    const worker = async () => {
      for (let item = queue.shift(); item; item = queue.shift()) {
        update(item.key, { state: 'uploading', error: undefined })
        try {
          await uploadPayslip(item.employeeId, item.file, period)
          update(item.key, { state: 'done' })
        } catch (e) { update(item.key, { state: 'error', error: apiError(e, 'No se pudo subir') }) }
      }
    }
    await Promise.all([worker(), worker(), worker()])
    setRunning(false)
    void qc.invalidateQueries({ queryKey: hrKeys.all })
  }

  const loadedIds = new Set(rows.filter(r => r.payslip).map(r => r.id))
  const allDone = items.length > 0 && items.every(i => i.state === 'done')

  return (
    <Modal wide title={`Carga masiva — ${fmtPeriod(period)}`} onClose={running ? () => undefined : onClose} footer={<>
      <PButton variant="secondary" onClick={onClose} disabled={running}>{allDone ? 'Cerrar' : 'Cancelar'}</PButton>
      {!allDone && (
        <PButton icon={Upload} loading={running} disabled={!counts.ready || counts.dupes.size > 0} onClick={run}>
          Subir {counts.ready || ''} {counts.ready === 1 ? 'desprendible' : 'desprendibles'}
        </PButton>
      )}
    </>}>
      <div className="space-y-4">
        <label className={cn('flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 text-center cursor-pointer',
          t.bo ? 'border-slate-200 hover:border-primary-300 hover:bg-slate-50' : 'border-navy-900/15 dark:border-white/15 hover:bg-sand-300/20 dark:hover:bg-navy-800')}>
          <FileUp className={cn('w-8 h-8', t.icon)} strokeWidth={1.5} />
          <span className={cn('text-sm font-medium', t.strong)}>Selecciona los desprendibles (uno por colaborador)</span>
          <span className={cn('text-xs', t.faint)}>
            Se asignan solos si el nombre del archivo tiene el número de documento o el nombre completo. PDF o imagen, hasta 10 MB c/u.
          </span>
          <input type="file" multiple accept={ACCEPT} className="hidden" disabled={running} onChange={e => { add(e.target.files); e.target.value = '' }} />
        </label>

        {items.length > 0 && <>
          <p className={cn('text-sm', t.muted)}>
            {items.length} archivos · {items.length - counts.unmatched} asignados
            {counts.unmatched > 0 && <span className="text-amber-600"> · {counts.unmatched} sin asignar (elige el colaborador o se omiten)</span>}
            {counts.done > 0 && <span className="text-emerald-600"> · {counts.done} subidos</span>}
          </p>
          {counts.dupes.size > 0 && <p className="text-sm text-red-600">Hay colaboradores con más de un archivo asignado. Deja uno por colaborador.</p>}
          <div className={cn('max-h-[45vh] overflow-y-auto rounded-xl', t.bo ? 'border border-slate-200' : 'ring-1 ring-navy-900/10 dark:ring-white/10')}>
            <table className="w-full text-sm">
              <thead className="sticky top-0"><tr className={cn(t.thead, !t.bo && 'bg-cream-100 dark:bg-navy-900')}>
                {['Archivo', 'Colaborador', 'Estado'].map(h => <th key={h} className={t.th}>{h}</th>)}
              </tr></thead>
              <tbody>
                {items.map(i => {
                  const tooBig = i.file.size > MAX_BYTES
                  const dupe = !!i.employeeId && counts.dupes.has(i.employeeId)
                  return (
                    <tr key={i.key} className={cn('border-b last:border-0', t.divider)}>
                      <td className={cn('px-4 py-2 max-w-[220px] truncate', t.body)} title={i.file.name}>{i.file.name}</td>
                      <td className="px-4 py-2">
                        <SelectInput value={i.employeeId} disabled={running || i.state === 'done'} aria-label={`Colaborador para ${i.file.name}`}
                          onChange={e => update(i.key, { employeeId: e.target.value, by: e.target.value ? 'manual' : null })}
                          className={cn('py-1.5', dupe && 'ring-2 ring-red-400')}>
                          <option value="">Sin asignar (se omite)</option>
                          {rows.map(r => <option key={r.id} value={r.id}>{fullName(r)} · {r.document_number}</option>)}
                        </SelectInput>
                        {i.by && i.by !== 'manual' && i.state === 'pending' && <p className={cn('text-[11px] mt-0.5', t.faint)}>Asignado por {i.by}</p>}
                      </td>
                      <td className="px-4 py-2 text-xs whitespace-nowrap">
                        {tooBig ? <span className="text-red-600">Supera 10 MB</span>
                          : i.state === 'done' ? <span className="text-emerald-600 font-medium">Subido</span>
                            : i.state === 'uploading' ? <span className={t.muted}>Subiendo…</span>
                              : i.state === 'error' ? <span className="text-red-600" title={i.error}>{i.error}</span>
                                : i.employeeId && loadedIds.has(i.employeeId) ? <span className="text-amber-600">Reemplaza el actual</span>
                                  : <span className={t.faint}>Listo</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>}
      </div>
    </Modal>
  )
}
