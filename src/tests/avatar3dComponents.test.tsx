// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { act, render, renderHook, screen } from '@testing-library/react'
import { AvatarEngine } from '@/features/avatars/AvatarEngine'
import { AvatarErrorBoundary as ThreeErrorBoundary } from '@/features/avatars/engine/AvatarErrorBoundary'
import { usePageVisible } from '@/features/avatars/engine/hooks'
import { detectWebGL } from '@/features/avatars/engine/resources'
import { ASSISTANT_MAP } from '@/config/assistants'

describe('Fallback automático al SVG', () => {
  it('sin WebGL (jsdom), pedir 3D muestra el avatar SVG accesible', () => {
    expect(detectWebGL()).toBeNull()
    const { container } = render(<AvatarEngine assistant={ASSISTANT_MAP.sofia} renderer="three" />)
    expect(container.querySelector('[data-avatar-renderer]')?.getAttribute('data-avatar-renderer')).toBe('svg')
    expect(screen.getByRole('img', { name: /Avatar de Sofía/ })).toBeInTheDocument()
  })

  it('las miniaturas nunca intentan el 3D', () => {
    const { container } = render(<AvatarEngine assistant={ASSISTANT_MAP.sofia} renderer="three" showStateFx={false} />)
    expect(container.querySelector('[data-avatar-renderer]')?.getAttribute('data-avatar-renderer')).toBe('svg')
  })

  it('un especialista sin modelo usa SVG aunque se pida 3D', () => {
    const { container } = render(<AvatarEngine assistant={ASSISTANT_MAP.nora} renderer="three" />)
    expect(container.querySelector('[data-avatar-renderer]')?.getAttribute('data-avatar-renderer')).toBe('svg')
  })

  it('un error del motor 3D (p. ej. modelo que no carga) dispara el fallback', () => {
    const onError = vi.fn()
    const Boom = () => {
      throw new Error('No se pudo cargar sofia.glb')
    }
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(
      <ThreeErrorBoundary onError={onError}>
        <Boom />
      </ThreeErrorBoundary>,
    )
    expect(onError).toHaveBeenCalledWith('No se pudo cargar sofia.glb')
  })
})

describe('Pausa con la pestaña oculta', () => {
  it('usePageVisible reacciona a visibilitychange', () => {
    const { result } = renderHook(() => usePageVisible())
    expect(result.current).toBe(true)
    const set = (v: 'hidden' | 'visible') => {
      Object.defineProperty(document, 'visibilityState', { value: v, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    }
    act(() => set('hidden'))
    expect(result.current).toBe(false)
    act(() => set('visible'))
    expect(result.current).toBe(true)
  })
})
