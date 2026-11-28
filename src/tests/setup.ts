/**
 * Preparación común de los tests.
 * En los tests con `// @vitest-environment jsdom` se añaden las APIs del navegador
 * que jsdom no implementa (matchMedia, scrollTo, ResizeObserver).
 */
import { afterEach } from 'vitest'

if (typeof window !== 'undefined') {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
  Element.prototype.scrollTo ??= function scrollTo() {}
  window.scrollTo ??= (() => {}) as typeof window.scrollTo
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver

  await import('@testing-library/jest-dom/vitest')
  const { cleanup } = await import('@testing-library/react')
  afterEach(() => cleanup())
}
