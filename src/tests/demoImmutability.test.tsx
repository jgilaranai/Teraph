// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { useConversationEngine } from '@/features/conversations/useConversationEngine'
import { MockAIProvider, setAIProvider } from '@/services/ai'
import { ASSISTANT_MAP } from '@/config/assistants'
import { persistableConversations, useConversationStore } from '@/stores/conversationStore'
import { useSessionStore } from '@/stores/sessionStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { disableHistory, wipeAllData } from '@/stores/dataControl'
import { readPersisted, removeAllPersistedData } from '@/services/storage'
import type { Conversation } from '@/core/types'

const fast = () => new MockAIProvider({ thinkingMs: [5, 5], tokenMs: 1, random: () => 0 })
const demoOf = (assistantId: string) =>
  useConversationStore.getState().conversations.find((c) => c.origin === 'demo' && c.assistantId === assistantId)!

beforeEach(() => {
  setAIProvider(fast())
  useSettingsStore.getState().reset()
  useConversationStore.getState().resetToInitial()
  removeAllPersistedData()
  useSessionStore.setState({ ownerId: null })
})
afterEach(() => setAIProvider(null))

describe('Conversaciones de demostración: inmutables', () => {
  it('continuar una demo de Sofía crea una conversación NUEVA de usuario y temporal', async () => {
    const demo = demoOf('sofia')
    const before = JSON.stringify(demo.messages)
    const { result } = renderHook(() => useConversationEngine(ASSISTANT_MAP.sofia, demo.id))
    expect(result.current.isDemo).toBe(true)

    await act(async () => {
      await result.current.send('DATO_REAL_SENSIBLE me siento fatal')
    })

    // La demo no ha cambiado…
    expect(JSON.stringify(demoOf('sofia').messages)).toBe(before)
    // …se ha creado otra conversación, real y temporal (Sofía es ámbito sensible)
    const created = useConversationStore.getState().conversations.find((c) => c.id === result.current.conversationId)!
    expect(created.id).not.toBe(demo.id)
    expect(created.origin).toBe('user')
    expect(created.persistence).toBe('temporary')
    expect(created.messages.some((m) => m.content.includes('DATO_REAL_SENSIBLE'))).toBe(true)
    // …y nada real llega al almacenamiento
    expect(readPersisted('conversations') ?? '').not.toContain('DATO_REAL_SENSIBLE')
  })

  it('continuar una demo de Daniel crea una conversación de usuario persistente (ámbito no sensible)', async () => {
    const demo = demoOf('daniel')
    const { result } = renderHook(() => useConversationEngine(ASSISTANT_MAP.daniel, demo.id))
    await act(async () => {
      await result.current.send('MENSAJE_DANIEL')
    })
    const created = useConversationStore.getState().conversations.find((c) => c.id === result.current.conversationId)!
    expect(created.origin).toBe('user')
    expect(created.persistence).toBe('persistent')
    expect(demoOf('daniel').messages.some((m) => m.content.includes('MENSAJE_DANIEL'))).toBe(false)
  })

  it('con el historial desactivado, continuar una demo crea una conversación temporal', async () => {
    disableHistory()
    const demo = demoOf('nora')
    const { result } = renderHook(() => useConversationEngine(ASSISTANT_MAP.nora, demo.id))
    await act(async () => {
      await result.current.send('SIN_HISTORIAL')
    })
    const created = useConversationStore.getState().conversations.find((c) => c.id === result.current.conversationId)!
    expect(created.persistence).toBe('temporary')
    expect(readPersisted('conversations') ?? '').not.toContain('SIN_HISTORIAL')
  })
})

describe('Capa de almacenamiento: defensa en profundidad', () => {
  it('el store rechaza añadir o modificar mensajes en una conversación demo', () => {
    const demo = demoOf('sofia')
    const n = demo.messages.length
    useConversationStore.getState().addMessage(demo.id, { id: 'x1', role: 'user', content: 'INYECTADO', createdAt: Date.now() })
    useConversationStore.getState().updateMessage(demo.id, demo.messages[0]!.id, { content: 'ALTERADO' })
    const after = demoOf('sofia')
    expect(after.messages).toHaveLength(n)
    expect(after.messages[0]!.content).not.toBe('ALTERADO')
  })

  it('persistableConversations descarta cualquier mensaje no ficticio dentro de una demo', () => {
    const demo = demoOf('elena')
    const tampered: Conversation = {
      ...demo,
      messages: [...demo.messages, { id: 'm_real', role: 'user', content: 'SALUD_REAL', createdAt: Date.now() }],
    }
    const out = persistableConversations([tampered], true)
    expect(JSON.stringify(out)).not.toContain('SALUD_REAL')
    expect(out[0]!.messages).toHaveLength(demo.messages.length)
  })
})

describe('Borrado total con actividad en curso', () => {
  it('«Eliminar todos los datos» invalida la respuesta activa: nada se reescribe después', async () => {
    setAIProvider(new MockAIProvider({ thinkingMs: [10, 10], tokenMs: 30, random: () => 0 }))
    const { result } = renderHook(() => useConversationEngine(ASSISTANT_MAP.nora, null))
    act(() => {
      void result.current.send('Ayúdame a planificar mi semana')
    })
    await waitFor(() => expect(useSessionStore.getState().avatarState).toBe('speaking'))

    act(() => {
      wipeAllData()
    })
    expect(result.current.busy).toBe(false)

    await act(async () => {
      await new Promise((r) => setTimeout(r, 500))
    })
    // Ninguna escritura posterior: el almacenamiento sigue vacío y no hay conversaciones reales
    expect(readPersisted('conversations')).toBeNull()
    expect(useConversationStore.getState().conversations.every((c) => c.origin === 'demo')).toBe(true)
    expect(useSessionStore.getState().avatarState).toBe('idle')
  })
})
