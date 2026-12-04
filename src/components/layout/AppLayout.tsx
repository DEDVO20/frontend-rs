import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { ConfirmProvider } from '../ui/ConfirmDialog'
import { SiigoSyncWatcher } from './SiigoSyncWatcher'
import { Menu } from 'lucide-react'
import { isDesktop, useSidebarCollapsed } from './useSidebarState'
import { FintoLogo } from '@/components/ui/FintoLogo'

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  // En pantalla grande el menú se puede ocultar (botón en el menú o Ctrl + B)
  const [collapsed, setCollapsed] = useSidebarCollapsed('finto.app.sidebarCollapsed')
  const openMenu = () => (isDesktop() ? setCollapsed(false) : setSidebarOpen(true))

  return (
    <ConfirmProvider>
      <SiigoSyncWatcher />
      {/* La app interna no tiene modo oscuro: se fuerza claro aunque <html> tenga data-theme="dark"
          (el tema del portal o la preferencia del sistema), para que las variantes dark: no apliquen aquí */}
      <div data-theme="light" style={{ colorScheme: 'light' }} className="flex h-screen bg-slate-50 overflow-hidden">
        {/* Mobile overlay */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-30 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar — hidden on mobile, slide-in when open */}
        <div className={`
        fixed inset-y-0 left-0 z-40 w-64 shrink-0 transition-[translate,width] duration-200 lg:static lg:translate-x-0 lg:z-auto lg:overflow-hidden
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} ${collapsed ? 'lg:w-0' : 'lg:w-64'}
      `}>
          <Sidebar onClose={() => setSidebarOpen(false)} onCollapse={() => setCollapsed(true)} />
        </div>

        {/* Main content */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Mobile topbar */}
          <div className={`flex items-center gap-3 px-4 py-3 bg-slate-900 shrink-0 ${collapsed ? '' : 'lg:hidden'}`}>
            <button
              onClick={openMenu}
              title="Mostrar menú (Ctrl + B)"
              aria-label="Mostrar menú"
              className="text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <FintoLogo variant="white" height={22} />
          </div>

          <main className="flex-1 overflow-y-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </ConfirmProvider>
  )
}
