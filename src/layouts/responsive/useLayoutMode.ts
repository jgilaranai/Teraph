import { useSyncExternalStore } from 'react'
import { BREAKPOINTS } from '@/core/constants'

export type LayoutMode = 'mobile' | 'compact' | 'desktop' | 'wide'

function compute(): LayoutMode {
  if (typeof window === 'undefined') return 'desktop'
  const w = window.innerWidth
  if (w < BREAKPOINTS.mobile) return 'mobile'
  if (w < BREAKPOINTS.compact) return 'compact'
  if (w < BREAKPOINTS.wide) return 'desktop'
  return 'wide'
}

function subscribe(cb: () => void) {
  window.addEventListener('resize', cb)
  return () => window.removeEventListener('resize', cb)
}

/**
 * Modo de layout según el ancho de ventana.
 * La lógica de negocio nunca depende de esto: solo los layouts lo consultan
 * para redistribuir los mismos componentes.
 */
export function useLayoutMode(): LayoutMode {
  return useSyncExternalStore(subscribe, compute, () => 'desktop')
}
