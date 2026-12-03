import { create } from 'zustand'
import axios from 'axios'

const BASE = import.meta.env.VITE_API_URL || ''

// Los tokens de sesión viven SOLO en cookies httpOnly emitidas por el backend:
// el JavaScript no puede leerlos. El perfil tampoco se guarda en disco: vive en
// memoria y se rehidrata desde GET /auth/me al cargar la app, así el rol y los
// módulos siempre son los vigentes (y no queda PII en localStorage).
const http = axios.create({ baseURL: BASE, withCredentials: true })

// Versiones anteriores persistían el perfil (y antes, tokens) en localStorage.
try { localStorage.removeItem('rs-auth') } catch { /* almacenamiento bloqueado */ }

export interface User {
  id: string
  email: string
  full_name?: string
  role: string
  companyId: string | null
  modules: string[]
}

/** unknown: aún no se consultó /auth/me · ready: ya se sabe si hay sesión */
type SessionStatus = 'unknown' | 'loading' | 'ready'

interface AuthState {
  user: User | null
  status: SessionStatus
  hydrate: () => Promise<void>
  login: (email: string, password: string) => Promise<void>
  refresh: () => Promise<boolean>
  logout: () => Promise<void>
  clearSession: () => void
}

// Varias peticiones pueden recibir 401 a la vez: un solo refresh compartido
let refreshing: Promise<boolean> | null = null
let hydrating: Promise<void> | null = null

async function fetchMe(): Promise<User> {
  const { data } = await http.get('/auth/me')
  return { ...data, email: data.email ?? '', full_name: data.full_name ?? undefined }
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  status: 'unknown',

  hydrate: () => {
    hydrating ??= (async () => {
      set({ status: 'loading' })
      try {
        set({ user: await fetchMe(), status: 'ready' })
      } catch (e: any) {
        // Access token vencido: un intento con el refresh token antes de rendirse
        if (e?.response?.status === 401 && await get().refresh()) {
          try {
            set({ user: await fetchMe(), status: 'ready' })
            return
          } catch { /* sin sesión */ }
        }
        set({ user: null, status: 'ready' })
      }
    })().finally(() => { hydrating = null })
    return hydrating
  },

  login: async (email, password) => {
    await http.post('/auth/login', { email, password })
    try {
      set({ user: await fetchMe(), status: 'ready' })
    } catch (e) {
      // Credenciales válidas pero sin acceso (usuario o empresa inactiva): no dejar la sesión abierta
      await http.post('/auth/logout').catch(() => {})
      throw e
    }
  },

  refresh: () => {
    refreshing ??= http
      .post('/auth/refresh')
      .then(() => true)
      .catch(() => false)
      .finally(() => { refreshing = null })
    return refreshing
  },

  logout: async () => {
    try {
      await http.post('/auth/logout')
    } catch {
      // aunque falle la red, se limpia la sesión local
    }
    set({ user: null, status: 'ready' })
  },

  clearSession: () => set({ user: null, status: 'ready' }),
}))

export type AccessRule = { internalOnly?: boolean; roles?: string[]; module?: string }

/**
 * Acceso a una sección (misma regla que el menú lateral): rol interno o roles
 * concretos si se exigen, y el módulo habilitado salvo para admin.
 */
export function canAccess(user: User | null, rule: AccessRule, internalRoles: string[]): boolean {
  if (!user) return false
  if (rule.internalOnly && !internalRoles.includes(user.role)) return false
  if (rule.roles && !rule.roles.includes(user.role)) return false
  if (rule.module && user.role !== 'admin' && !user.modules?.includes(rule.module)) return false
  return true
}
