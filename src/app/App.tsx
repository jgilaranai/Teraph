import { Suspense } from 'react'
import { RouterProvider } from 'react-router'
import { router } from './router'
import { SettingsEffects } from '@/core/providers/SettingsEffects'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { PageLoader } from '@/components/PageLoader'

export function App() {
  return (
    <ErrorBoundary>
      <SettingsEffects>
        <Suspense fallback={<PageLoader />}>
          <RouterProvider router={router} />
        </Suspense>
      </SettingsEffects>
    </ErrorBoundary>
  )
}
