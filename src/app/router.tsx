import { lazy } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'
import { DesktopLayout } from '@/layouts/desktop/DesktopLayout'

/* Carga diferida: cada pantalla se descarga solo cuando se visita. */
const WelcomePage = lazy(() => import('@/features/welcome/WelcomePage'))
const HomePage = lazy(() => import('@/features/home/HomePage'))
const SpecialistsPage = lazy(() => import('@/features/assistants/SpecialistsPage'))
const SpecialistProfilePage = lazy(() => import('@/features/assistants/SpecialistProfilePage'))
const ConversationRoomPage = lazy(() => import('@/features/conversations/ConversationRoomPage'))
const HistoryPage = lazy(() => import('@/features/conversations/HistoryPage'))
const MemoryPage = lazy(() => import('@/features/memory/MemoryPage'))
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'))
const CharacterStudioPage = lazy(() => import('@/features/characters/CharacterStudioPage'))

/**
 * Avatar Studio: SOLO en desarrollo. En producción `import.meta.env.DEV` es false, esta rama
 * se elimina al compilar y no se genera su chunk (lo comprueba el E2E y la build).
 */
const devRoutes = import.meta.env.DEV
  ? [
      {
        path: '/dev/avatar-studio',
        element: (() => {
          const AvatarStudioPage = lazy(() => import('@/features/avatar-studio/AvatarStudioPage'))
          return <AvatarStudioPage />
        })(),
      },
      // Antiguo Avatar Lab (0.2.0) → Studio.
      { path: '/lab/avatares', element: <Navigate to="/dev/avatar-studio" replace /> },
    ]
  : []

export const router = createBrowserRouter([
  { path: '/', element: <WelcomePage /> },
  ...devRoutes,
  {
    element: <DesktopLayout />,
    children: [
      { path: '/inicio', element: <HomePage /> },
      { path: '/especialistas', element: <SpecialistsPage /> },
      { path: '/especialistas/:id', element: <SpecialistProfilePage /> },
      { path: '/sala/:id', element: <ConversationRoomPage /> },
      { path: '/conversaciones', element: <HistoryPage /> },
      { path: '/memoria', element: <MemoryPage /> },
      { path: '/configuracion', element: <SettingsPage /> },
      { path: '/personajes', element: <CharacterStudioPage /> },
    ],
  },
  { path: '*', element: <Navigate to="/inicio" replace /> },
])
