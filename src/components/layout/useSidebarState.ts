import { useEffect, useState } from 'react'

const readJSON = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch { return fallback }
}

const isDesktop = () => window.matchMedia('(min-width: 1024px)').matches

/**
 * Menú lateral oculto en pantalla grande (se recuerda entre visitas).
 * Ctrl/Cmd + B lo muestra u oculta.
 */
export function useSidebarCollapsed(key: string) {
  const [collapsed, setCollapsed] = useState<boolean>(() => readJSON(key, false))

  useEffect(() => { localStorage.setItem(key, JSON.stringify(collapsed)) }, [key, collapsed])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b' && isDesktop()) {
        e.preventDefault()
        setCollapsed(c => !c)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return [collapsed, setCollapsed] as const
}

export { isDesktop }

/**
 * Secciones y submenús abiertos del menú. Se recuerdan entre visitas y, al
 * cambiar de página, se abre solo la sección donde está la página actual.
 */
export function useOpenSections(key: string, defaults: string[], activeIds: string[], route: string) {
  const [state, setState] = useState(() => ({
    open: new Set([...readJSON<string[]>(key, defaults), ...activeIds]),
    route,
  }))

  // Ajuste durante el render (patrón recomendado por React en vez de un efecto)
  if (state.route !== route) {
    const open = new Set(state.open)
    activeIds.forEach(id => open.add(id))
    setState({ open, route })
  }

  useEffect(() => { localStorage.setItem(key, JSON.stringify([...state.open])) }, [key, state.open])

  const toggle = (id: string) => setState(s => {
    const open = new Set(s.open)
    if (open.has(id)) open.delete(id)
    else open.add(id)
    return { ...s, open }
  })

  return { isOpen: (id: string) => state.open.has(id), toggle }
}
