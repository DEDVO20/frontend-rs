import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { router } from './router'
import { initTheme } from './stores/themeStore'
import { CookieNotice } from './components/ui/CookieNotice'
import './index.css'

initTheme()

// Tras un despliegue, una pestaña abierta con la versión anterior pide archivos que ya no
// existen (cambian de nombre en cada build). En vez de mostrar un error, se recarga una vez
// para traer la versión nueva. El aviso en sessionStorage evita recargar en bucle.
const RELOAD_KEY = 'finto:chunk-reload'
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0)
  if (Date.now() - last < 10_000) return // ya se recargó hace poco: dejar ver el error real
  event.preventDefault()
  sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  window.location.reload()
})

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 5 * 60_000,         // 5 minutos — no refetch si los datos tienen menos de 5 min
      gcTime: 10 * 60_000,            // 10 minutos en cache antes de limpiar
      refetchOnWindowFocus: false,     // no refrescar al volver a la pestaña
      refetchOnReconnect: true,        // sí refrescar si se reconecta internet
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster position="top-right" richColors />
      <CookieNotice />
    </QueryClientProvider>
  </StrictMode>,
)
