import { useMemo, useState } from 'react'
import {
  CONTRACT_LABELS, DOC_TYPES, SALARY_TYPE_LABELS, fullName, useAreas, useEmployees, useHrMutation, usePositions,
  useCanSeeSalary, type Employee, hrApi,
} from './api'
import { Field, Modal, PButton, SelectInput, TextArea, TextInput
} from './ui'
import { useTone } from './tone'

const FIELDS = [
  'document_type', 'document_number', 'first_name', 'last_name', 'email', 'phone', 'birth_date', 'address', 'city',
  'area_id', 'position_id', 'manager_id', 'hire_date', 'contract_type', 'contract_end_date', 'salary', 'salary_type',
  'work_schedule', 'eps', 'afp', 'arl', 'ccf', 'cesantias', 'emergency_contact_name', 'emergency_contact_phone', 'notes',
  'works_saturdays', 'vacation_balance_adjustment',
] as const
type Form = Record<(typeof FIELDS)[number], string>

const toForm = (e?: Employee): Form => {
  const f = {} as Form
  for (const k of FIELDS) {
    const v = e?.[k as keyof Employee]
    f[k] = v === null || v === undefined ? '' : String(v)
  }
  if (!e) { f.document_type = 'CC'; f.contract_type = 'indefinido'; f.salary_type = 'ordinario' }
  if (f.salary) f.salary = String(Math.round(Number(f.salary)))
  f.works_saturdays = e?.works_saturdays ? 'true' : 'false'
  f.vacation_balance_adjustment = String(Number(e?.vacation_balance_adjustment ?? 0))
  return f
}

export function EmployeeFormModal({ employee, onClose, onSaved }: {
  employee?: Employee; onClose: () => void; onSaved?: (e: Employee) => void
}) {
  const isEdit = !!employee
  const canSeeSalary = useCanSeeSalary()
  const [form, setForm] = useState<Form>(() => toForm(employee))
  const [effectiveDate, setEffectiveDate] = useState('')
  const [error, setError] = useState('')
  const { data: areas = [] } = useAreas()
  const { data: positions = [] } = usePositions()
  const { data: people } = useEmployees({ status: 'active', limit: '200' })
  const managers = (people?.data ?? []).filter(p => p.id !== employee?.id)

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const value = e.target.value
    setForm(f => {
      const next = { ...f, [k]: value }
      // Al elegir cargo se sugiere su área
      if (k === 'position_id') {
        const pos = positions.find(p => p.id === value)
        if (pos?.area_id) next.area_id = pos.area_id
      }
      return next
    })
  }

  const visiblePositions = useMemo(
    () => positions.filter(p => p.active || p.id === form.position_id)
      .filter(p => !form.area_id || !p.area_id || p.area_id === form.area_id || p.id === form.position_id),
    [positions, form.area_id, form.position_id],
  )

  // Cambios de cargo, salario o contrato quedan en el historial con fecha efectiva
  const tracked: (keyof Form)[] = ['position_id', 'area_id', 'manager_id', 'contract_type', 'contract_end_date', 'salary', 'salary_type']
  const changesTracked = isEdit && tracked.some(k => form[k] !== toForm(employee)[k])

  const save = useHrMutation(async () => {
    const payload: Record<string, unknown> = {}
    const original = toForm(employee)
    for (const k of FIELDS) {
      if (!canSeeSalary && (k === 'salary' || k === 'salary_type')) continue
      if (isEdit && form[k] === original[k]) continue
      const v = form[k].trim()
      if (k === 'salary') payload[k] = v === '' ? null : Number(v.replace(/\D/g, ''))
      else if (k === 'notes') payload[k] = v
      else if (k === 'works_saturdays') payload[k] = v === 'true'
      else if (k === 'vacation_balance_adjustment') payload[k] = Number(v.replace(',', '.')) || 0
      else payload[k] = v === '' ? (isEdit ? null : undefined) : v
    }
    if (isEdit && effectiveDate && changesTracked) payload.effective_date = effectiveDate
    const { data } = isEdit
      ? await hrApi.patch<Employee>(`/api/hr/employees/${employee!.id}`, payload)
      : await hrApi.post<Employee>('/api/hr/employees', payload)
    return data
  }, isEdit ? 'Ficha actualizada' : 'Colaborador creado')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!form.first_name.trim() || !form.last_name.trim() || !form.document_number.trim() || !form.hire_date) {
      setError('Completa nombre, apellido, documento y fecha de ingreso.')
      return
    }
    if (form.contract_type === 'fijo' && !form.contract_end_date) {
      setError('El contrato a término fijo requiere fecha de terminación.')
      return
    }
    save.mutate(undefined, { onSuccess: (data) => { onSaved?.(data); onClose() } })
  }

  const section = useTone().section

  return (
    <Modal
      wide
      title={isEdit ? `Editar ficha — ${fullName(employee)}` : 'Nuevo colaborador'}
      onClose={onClose}
      footer={<>
        <PButton variant="secondary" type="button" onClick={onClose}>Cancelar</PButton>
        <PButton type="submit" form="employee-form" loading={save.isPending}>{isEdit ? 'Guardar cambios' : 'Crear colaborador'}</PButton>
      </>}
    >
      <form id="employee-form" onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <p className={section}>Datos personales</p>
        <Field label="Tipo de documento">
          <SelectInput value={form.document_type} onChange={set('document_type')}>
            {DOC_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
          </SelectInput>
        </Field>
        <Field label="Número de documento *"><TextInput value={form.document_number} onChange={set('document_number')} required /></Field>
        <Field label="Fecha de nacimiento"><TextInput type="date" value={form.birth_date} onChange={set('birth_date')} /></Field>
        <Field label="Nombres *"><TextInput value={form.first_name} onChange={set('first_name')} required /></Field>
        <Field label="Apellidos *"><TextInput value={form.last_name} onChange={set('last_name')} required /></Field>
        <Field label="Correo"><TextInput type="email" value={form.email} onChange={set('email')} /></Field>
        <Field label="Teléfono"><TextInput value={form.phone} onChange={set('phone')} /></Field>
        <Field label="Dirección"><TextInput value={form.address} onChange={set('address')} /></Field>
        <Field label="Ciudad"><TextInput value={form.city} onChange={set('city')} /></Field>

        <p className={section}>Cargo y contrato</p>
        <Field label="Cargo">
          <SelectInput value={form.position_id} onChange={set('position_id')}>
            <option value="">Sin cargo</option>
            {visiblePositions.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </SelectInput>
        </Field>
        <Field label="Área">
          <SelectInput value={form.area_id} onChange={set('area_id')}>
            <option value="">Sin área</option>
            {areas.filter(a => a.active || a.id === form.area_id).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </SelectInput>
        </Field>
        <Field label="Jefe directo">
          <SelectInput value={form.manager_id} onChange={set('manager_id')}>
            <option value="">Sin jefe directo</option>
            {managers.map(m => <option key={m.id} value={m.id}>{fullName(m)}{m.position ? ` — ${m.position.name}` : ''}</option>)}
          </SelectInput>
        </Field>
        <Field label="Fecha de ingreso *"><TextInput type="date" value={form.hire_date} onChange={set('hire_date')} required /></Field>
        <Field label="Tipo de contrato">
          <SelectInput value={form.contract_type} onChange={set('contract_type')}>
            {Object.entries(CONTRACT_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </SelectInput>
        </Field>
        <Field label={form.contract_type === 'fijo' ? 'Fecha de terminación *' : 'Fecha de terminación'}>
          <TextInput type="date" value={form.contract_end_date} onChange={set('contract_end_date')} required={form.contract_type === 'fijo'} />
        </Field>
        {canSeeSalary && <>
          <Field label="Salario mensual (COP)">
            <TextInput inputMode="numeric" value={form.salary} onChange={set('salary')} placeholder="0" />
          </Field>
          <Field label="Tipo de salario">
            <SelectInput value={form.salary_type} onChange={set('salary_type')}>
              {Object.entries(SALARY_TYPE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </SelectInput>
          </Field>
        </>}
        <Field label="Jornada / horario"><TextInput value={form.work_schedule} onChange={set('work_schedule')} placeholder="Ej. L–V 8:00–17:00" /></Field>

        <p className={section}>Vacaciones</p>
        <Field label="¿Trabaja los sábados?" hint="Define si el sábado cuenta como día hábil de vacaciones.">
          <SelectInput value={form.works_saturdays} onChange={set('works_saturdays')}>
            <option value="false">No (lunes a viernes)</option>
            <option value="true">Sí (lunes a sábado)</option>
          </SelectInput>
        </Field>
        <Field label="Ajuste de saldo (días hábiles)" hint="Negativo si ya disfrutó vacaciones antes de registrarlo aquí." className="lg:col-span-2">
          <TextInput inputMode="decimal" value={form.vacation_balance_adjustment} onChange={set('vacation_balance_adjustment')} className="max-w-[160px]" />
        </Field>

        <p className={section}>Seguridad social</p>
        <Field label="EPS"><TextInput value={form.eps} onChange={set('eps')} /></Field>
        <Field label="Fondo de pensiones (AFP)"><TextInput value={form.afp} onChange={set('afp')} /></Field>
        <Field label="ARL"><TextInput value={form.arl} onChange={set('arl')} /></Field>
        <Field label="Caja de compensación"><TextInput value={form.ccf} onChange={set('ccf')} /></Field>
        <Field label="Fondo de cesantías"><TextInput value={form.cesantias} onChange={set('cesantias')} /></Field>

        <p className={section}>Contacto de emergencia</p>
        <Field label="Nombre"><TextInput value={form.emergency_contact_name} onChange={set('emergency_contact_name')} /></Field>
        <Field label="Teléfono"><TextInput value={form.emergency_contact_phone} onChange={set('emergency_contact_phone')} /></Field>

        <Field label="Notas" className="col-span-full">
          <TextArea value={form.notes} onChange={set('notes')} rows={3} />
        </Field>

        {changesTracked && (
          <Field label="¿Desde cuándo rige el cambio?" hint="Queda en el historial. Por defecto, hoy." className="col-span-full sm:col-span-1">
            <TextInput type="date" value={effectiveDate} onChange={e => setEffectiveDate(e.target.value)} />
          </Field>
        )}
        {error && <p className="col-span-full text-sm text-red-500">{error}</p>}
      </form>
    </Modal>
  )
}
