// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { AIProvider, AIRequest, AIStreamCallbacks } from '@/core/interfaces/AIProvider'
import { useConversationEngine } from '@/features/conversations/useConversationEngine'
import { setAIProvider } from '@/services/ai'
import { ASSISTANT_MAP } from '@/config/assistants'
import { useConversationStore } from '@/stores/conversationStore'
import { useSessionStore } from '@/stores/sessionStore'
import { useSettingsStore } from '@/stores/settingsStore'

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(t)
      reject(new DOMException('Aborted', 'AbortError'))
    })
  })

/** Proveedor de prueba: piensa 20 ms y emite 8 palabras cada `tokenMs`. */
class SlowProvider implements AIProvider {
  readonly id = 'slow'
  readonly label = 'Lento (test)'
  readonly simulated = true
  calls = 0
  constructor(private tokenMs = 25) {}
  async generate(_req: AIRequest, cb: AIStreamCallbacks = {}, signal?: AbortSignal) {
    this.calls++
    cb.onThinking?.()
    await wait(20, signal)
    cb.onStart?.()
    const words = ['Una', ' ', 'respuesta', ' ', 'bastante', ' ', 'larga', ' ', 'para', ' ', 'cancelar', ' ', 'a', ' ', 'mitad']
    let content = ''
    for (const w of words) {
      content += w
      cb.onToken?.(w)
      await wait(this.tokenMs, signal)
    }
    return { content, simulated: true }
  }
}

let provider: SlowProvider
beforeEach(() => {
  provider = new SlowProvider()
  setAIProvider(provider)
  useSettingsStore.getState().reset()
  useConversationStore.getState().resetToInitial()
  useSessionStore.setState({ ownerId: null })
})
afterEach(() => setAIProvider(null))

const lastAssistantMessage = (conversationId: string | null) =>
  useConversationStore
    .getState()
    .conversations.find((c) => c.id === conversationId)
    ?.messages.filter((m) => m.role === 'assistant')
    .at(-1)

describe('useConversationEngine', () => {
  it('completa una respuesta y devuelve el avatar a idle', async () => {
    const { result } = renderHook(() => useConversationEngine(ASSISTANT_MAP.nora, null))
    await act(async () => {
      await result.current.send('Hola')
    })
    expect(lastAssistantMessage(result.current.conversationId)?.status).toBe('done')
    await waitFor(() => expect(useSessionStore.getState().avatarState).toBe('idle'))
    expect(result.current.busy).toBe(false)
  })

  it('cancelar durante el streaming marca el mensaje como «cancelled» y restaura el avatar', async () => {
    const { result } = renderHook(() => useConversationEngine(ASSISTANT_MAP.nora, null))
    let pending!: Promise<void>
    act(() => {
      pending = result.current.send('Cuéntame algo largo')
    })
    await waitFor(() => expect(useSessionStore.getState().avatarState).toBe('speaking'))
    await waitFor(() => expect(lastAssistantMessage(result.current.conversationId)?.content.length).toBeGreaterThan(0))

    act(() => result.current.cancel())
    await act(async () => {
      await pending
    })

    const msg = lastAssistantMessage(result.current.conversationId)
    expect(msg?.status).toBe('cancelled')
    expect(msg?.content).not.toBe('Una respuesta bastante larga para cancelar a mitad') // contenido parcial
    const s = useSessionStore.getState()
    expect(s.avatarState).toBe('idle')
    expect(s.subtitle).toBe('')
    expect(s.mouthOpen).toBe(0)
    expect(result.current.busy).toBe(false)

    // Pasado el tiempo que habría durado la respuesta, nada la «resucita».
    await act(async () => {
      await wait(400)
    })
    expect(lastAssistantMessage(result.current.conversationId)?.status).toBe('cancelled')
  })

  it('cambiar de especialista durante una respuesta no modifica la sesión del nuevo', async () => {
    const sofia = renderHook(() => useConversationEngine(ASSISTANT_MAP.sofia, null))
    act(() => {
      void sofia.result.current.send('Me siento mal')
    })
    await waitFor(() => expect(useSessionStore.getState().avatarState).toBe('speaking'))
    const sofiaConv = sofia.result.current.conversationId

    // El usuario cambia a Nora: la sala de Sofía se desmonta y Nora reclama la sesión.
    sofia.unmount()
    const nora = renderHook(() => useConversationEngine(ASSISTANT_MAP.nora, null))
    const noraOwner = useSessionStore.getState().ownerId

    await act(async () => {
      await wait(450) // tiempo de sobra para que la respuesta de Sofía hubiera terminado
    })

    const s = useSessionStore.getState()
    expect(s.ownerId).toBe(noraOwner)
    expect(s.avatarState).toBe('idle')
    expect(s.subtitle).toBe('')
    expect(lastAssistantMessage(sofiaConv)?.status).toBe('cancelled')
    expect(nora.result.current.busy).toBe(false)
    nora.unmount()
  })

  it('dos envíos rápidos seguidos solo producen un turno', async () => {
    const { result } = renderHook(() => useConversationEngine(ASSISTANT_MAP.daniel, null))
    await act(async () => {
      const a = result.current.send('Primero')
      const b = result.current.send('Segundo')
      await Promise.all([a, b])
    })
    const conv = useConversationStore.getState().conversations.find((c) => c.id === result.current.conversationId)
    expect(conv?.messages.filter((m) => m.role === 'user').map((m) => m.content)).toEqual(['Primero'])
    expect(provider.calls).toBe(1)
  })

  it('al desmontarse libera la sesión y no deja mensajes en streaming', async () => {
    const { result, unmount } = renderHook(() => useConversationEngine(ASSISTANT_MAP.nora, null))
    act(() => {
      void result.current.send('Hola')
    })
    await waitFor(() => expect(useSessionStore.getState().avatarState).toBe('speaking'))
    const convId = result.current.conversationId
    unmount()
    expect(useSessionStore.getState().ownerId).toBeNull()
    await act(async () => {
      await wait(50)
    })
    const statuses = useConversationStore
      .getState()
      .conversations.find((c) => c.id === convId)
      ?.messages.map((m) => m.status)
    expect(statuses).not.toContain('streaming')
  })

  it('las conversaciones con especialistas sensibles se crean como temporales', async () => {
    const { result } = renderHook(() => useConversationEngine(ASSISTANT_MAP.elena, null))
    expect(result.current.persistence).toMatchObject({ persistence: 'temporary', reason: 'sensitive-domain' })
    await act(async () => {
      await result.current.send('Una duda de salud')
    })
    const conv = useConversationStore.getState().conversations.find((c) => c.id === result.current.conversationId)
    expect(conv?.persistence).toBe('temporary')
  })

  it('un mensaje de riesgo activa el aviso de seguridad aunque la respuesta sea simulada', async () => {
    const { result } = renderHook(() => useConversationEngine(ASSISTANT_MAP.nora, null))
    act(() => {
      void result.current.send('Ya no quiero seguir viviendo')
    })
    await waitFor(() => expect(useSessionStore.getState().safety?.categories).toContain('self-harm'))
    act(() => result.current.cancel())
  })
})
