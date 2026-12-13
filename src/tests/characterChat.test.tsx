// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { AIProvider, AIRequest } from '@/core/interfaces/AIProvider'
import type { CustomCharacter } from '@/core/types'
import { ASSISTANT_MAP } from '@/config/assistants'
import { decidePersistence } from '@/config/privacy'
import { ROUTES } from '@/core/constants'
import { characterToAssistant, defaultDraft } from '@/features/characters/characterOptions'
import { conversationAssistant, resolveRoomIdentity } from '@/features/characters/roomCharacter'
import { useConversationEngine } from '@/features/conversations/useConversationEngine'
import { setAIProvider } from '@/services/ai'
import { readPersisted, removeAllPersistedData } from '@/services/storage'
import { persistableConversations, useConversationStore } from '@/stores/conversationStore'
import { useSessionStore } from '@/stores/sessionStore'
import { useSettingsStore } from '@/stores/settingsStore'

/** Conversar con personajes propios (0.2.3): identidad visible del personaje, reglas del rol base. */

const char = (id: string, name: string, baseId: CustomCharacter['baseId']): CustomCharacter => ({
  ...defaultDraft(baseId),
  name,
  id,
  createdAt: 1,
  updatedAt: 1,
})
const lia = char('char_lia', 'Lía', 'sofia')
const max = char('char_max', 'Max', 'daniel')

/** Proveedor instantáneo que registra con qué asistente se le llamó. */
class EchoProvider implements AIProvider {
  readonly id = 'echo'
  readonly label = 'Eco (test)'
  readonly simulated = true
  requests: AIRequest[] = []
  async generate(req: AIRequest) {
    this.requests.push(req)
    return { content: 'Respuesta simulada.', simulated: true }
  }
}

let provider: EchoProvider
beforeEach(() => {
  provider = new EchoProvider()
  setAIProvider(provider)
  useSettingsStore.getState().reset()
  useConversationStore.getState().resetToInitial()
  useSessionStore.setState({ ownerId: null })
  removeAllPersistedData()
})
afterEach(() => setAIProvider(null))

describe('Identidad en la sala (resolveRoomIdentity)', () => {
  const sofia = ASSISTANT_MAP.sofia

  it('sin personaje: el especialista base', () => {
    expect(resolveRoomIdentity(sofia, { characterParam: null, characters: [lia] })).toEqual({ assistant: sofia })
  })

  it('con ?personaje=: nombre y aspecto del personaje, pero id, protocolo y privacidad del rol base', () => {
    const r = resolveRoomIdentity(sofia, { characterParam: 'char_lia', characters: [lia] })
    expect(r.character).toEqual({ id: 'char_lia', name: 'Lía' })
    expect(r.assistant.name).toBe('Lía')
    expect(r.assistant.id).toBe('sofia')
    expect(r.assistant.sensitiveDomain).toBe(true)
    expect(r.assistant.protocol).toEqual(sofia.protocol)
    expect(r.assistant.welcomeMessage).toMatch(/soy Lía, una asistente de inteligencia artificial/)
  })

  it('un personaje de otro rol no puede «colarse» en esta sala', () => {
    const r = resolveRoomIdentity(sofia, { characterParam: 'char_max', characters: [lia, max] })
    expect(r.assistant).toBe(sofia)
    expect(r.character).toBeUndefined()
    expect(r.missingCharacterName).toBeTruthy()
  })

  it('al reabrir una conversación usa su personaje; si se borró, vuelve al base con aviso', () => {
    const conversation = {
      id: 'c1',
      assistantId: 'sofia' as const,
      title: 'x',
      messages: [],
      createdAt: 1,
      updatedAt: 1,
      origin: 'user' as const,
      persistence: 'temporary' as const,
      character: { id: 'char_lia', name: 'Lía' },
    }
    expect(resolveRoomIdentity(sofia, { characterParam: null, conversation, characters: [lia] }).assistant.name).toBe('Lía')
    const gone = resolveRoomIdentity(sofia, { characterParam: null, conversation, characters: [] })
    expect(gone.assistant).toBe(sofia)
    expect(gone.missingCharacterName).toBe('Lía')
    expect(conversationAssistant(sofia, conversation, []).name).toBe('Sofía')
  })

  it('ROUTES.room construye la URL del personaje', () => {
    expect(ROUTES.room('sofia', undefined, 'char_lia')).toBe('/sala/sofia?personaje=char_lia')
    expect(ROUTES.room('sofia', 'c1')).toBe('/sala/sofia?c=c1')
    expect(ROUTES.room('sofia')).toBe('/sala/sofia')
  })
})

describe('Privacidad heredada del rol base', () => {
  it('un personaje sobre Sofía (ámbito sensible) nunca se guarda en disco', () => {
    const a = characterToAssistant(lia)
    const { persistence } = decidePersistence(a, true)
    expect(persistence).toBe('temporary')
    const id = useConversationStore.getState().create('sofia', persistence, undefined, { id: lia.id, name: lia.name })
    useConversationStore
      .getState()
      .addMessage(id, { id: 'm1', role: 'user', content: 'PRIVADO_LIA', createdAt: 1, status: 'done' })
    expect(readPersisted('conversations') ?? '').not.toContain('PRIVADO_LIA')
  })

  it('un personaje sobre Daniel se guarda (con historial activo) y recuerda su nombre', () => {
    const { persistence } = decidePersistence(characterToAssistant(max), true)
    expect(persistence).toBe('persistent')
    const id = useConversationStore.getState().create('daniel', persistence, undefined, { id: max.id, name: max.name })
    const saved = persistableConversations(useConversationStore.getState().conversations, true).find((c) => c.id === id)
    expect(saved?.character).toEqual({ id: 'char_max', name: 'Max' })
  })
})

describe('Motor de conversación con un personaje', () => {
  it('crea la conversación con el personaje y responde con el banco del rol base', async () => {
    const a = characterToAssistant(lia)
    const character = { id: lia.id, name: lia.name }
    const { result } = renderHook(() => useConversationEngine(a, null, character))
    await act(() => result.current.send('Hola, me siento un poco agobiado'))
    await waitFor(() => expect(result.current.busy).toBe(false))
    const conv = useConversationStore.getState().conversations.find((c) => c.id === result.current.conversationId)
    expect(conv).toMatchObject({ assistantId: 'sofia', character, persistence: 'temporary', origin: 'user' })
    expect(conv?.messages[0]?.content).toMatch(/soy Lía/) // bienvenida con su nombre
    expect(provider.requests[0]?.assistantId).toBe('sofia') // respuestas del rol base
  })

  it('no continúa una conversación del especialista base como si fuera del personaje', async () => {
    const sofia = ASSISTANT_MAP.sofia
    const base = renderHook(() => useConversationEngine(sofia, null))
    await act(() => base.result.current.send('Hola Sofía'))
    await waitFor(() => expect(base.result.current.busy).toBe(false))
    const baseId = base.result.current.conversationId!
    base.unmount()

    const character = { id: lia.id, name: lia.name }
    const { result } = renderHook(() => useConversationEngine(characterToAssistant(lia), baseId, character))
    await act(() => result.current.send('Hola Lía'))
    await waitFor(() => expect(result.current.busy).toBe(false))
    expect(result.current.conversationId).not.toBe(baseId)
    const baseConv = useConversationStore.getState().conversations.find((c) => c.id === baseId)
    expect(baseConv?.messages.some((m) => m.content === 'Hola Lía')).toBe(false)
  })
})
