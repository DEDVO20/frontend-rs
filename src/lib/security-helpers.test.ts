import { describe, it, expect } from 'vitest'
import { csvText, csvNumber } from './csv'
import { safeHttpUrl } from './utils'
import { canAccess, type User } from '@/stores/authStore'

describe('csvText / csvNumber (FE-LOW-01)', () => {
  it('neutraliza celdas que Excel interpretaría como fórmula', () => {
    expect(csvText('=HYPERLINK("http://x","clic")')).toBe(`"'=HYPERLINK(""http://x"",""clic"")"`)
    expect(csvText('+57 300')).toBe(`"'+57 300"`)
    expect(csvText('@SUM(A1)')).toBe(`"'@SUM(A1)"`)
    expect(csvText('-1+1')).toBe(`"'-1+1"`)
  })

  it('deja el texto normal (con # y ;) entrecomillado', () => {
    expect(csvText('Factura #12; abono')).toBe('"Factura #12; abono"')
    expect(csvText(null)).toBe('""')
  })

  it('los montos negativos siguen siendo números', () => {
    expect(csvNumber(-50000)).toBe('-50000')
    expect(csvNumber('=1+1')).toBe('0')
  })
})

describe('safeHttpUrl (FE-LOW-04)', () => {
  it('solo deja pasar http(s) absolutos', () => {
    expect(safeHttpUrl('https://acme.co')).toBe('https://acme.co/')
    expect(safeHttpUrl('javascript:alert(1)')).toBeUndefined()
    expect(safeHttpUrl('data:text/html,<script>')).toBeUndefined()
    expect(safeHttpUrl('www.acme.co')).toBeUndefined()
    expect(safeHttpUrl(null)).toBeUndefined()
  })
})

describe('canAccess (FE-LOW-02)', () => {
  const INTERNAL = ['admin', 'rs_admin', 'rs_staff']
  const u = (role: string, modules: string[] = []): User => ({ id: '1', email: 'a@b.co', role, companyId: null, modules })

  it('sigue la regla del menú: interno + módulo; admin no necesita módulo', () => {
    expect(canAccess(u('admin'), { internalOnly: true, module: 'roles' }, INTERNAL)).toBe(true)
    expect(canAccess(u('rs_staff'), { internalOnly: true, module: 'roles' }, INTERNAL)).toBe(false)
    expect(canAccess(u('rs_staff', ['roles']), { internalOnly: true, module: 'roles' }, INTERNAL)).toBe(true)
    expect(canAccess(u('client_admin', ['roles']), { internalOnly: true, module: 'roles' }, INTERNAL)).toBe(false)
  })

  it('módulos de cliente y roles concretos', () => {
    expect(canAccess(u('client_admin', ['participations']), { module: 'participations' }, INTERNAL)).toBe(true)
    expect(canAccess(u('rs_staff'), { roles: ['admin', 'rs_admin'] }, INTERNAL)).toBe(false)
    expect(canAccess(null, {}, INTERNAL)).toBe(false)
  })
})
