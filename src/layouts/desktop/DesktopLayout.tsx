import { Suspense, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { Sidebar } from './Sidebar'
import { BottomNav } from '../responsive/BottomNav'
import { useLayoutMode } from '../responsive/useLayoutMode'
import { useUIStore } from '@/stores/uiStore'
import { PageLoader } from '@/components/PageLoader'

/**
 * Layout de la aplicación.
 * Desktop/compact: menú lateral. Mobile: navegación inferior (base de la fase móvil).
 * Las páginas son las mismas en todos los modos; solo cambia la distribución.
 */
export function DesktopLayout() {
  const mode = useLayoutMode()
  const setCollapsed = useUIStore((s) => s.setSidebarCollapsed)
  const { pathname } = useLocation()
  const isRoom = pathname.startsWith('/sala/')

  // En ventanas estrechas el menú se contrae automáticamente.
  useEffect(() => {
    if (mode === 'compact') setCollapsed(true)
  }, [mode, setCollapsed])

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-bg">
      {mode !== 'mobile' && <Sidebar />}
      <main
        className={`relative min-w-0 flex-1 ${isRoom ? 'overflow-hidden' : 'overflow-y-auto'} ${mode === 'mobile' ? 'pb-20' : ''}`}
      >
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </main>
      {mode === 'mobile' && !isRoom && <BottomNav />}
    </div>
  )
}
