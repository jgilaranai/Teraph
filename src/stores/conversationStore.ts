import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AssistantId, Conversation, ConversationPersistence, Message } from '@/core/types'
import { persistStorage } from '@/services/storage'
import { createDemoConversations } from '@/config/demoData'
import { ASSISTANT_MAP } from '@/config/assistants'
import { PRIVACY_POLICY } from '@/config/privacy'
import { uid } from '@/hooks/uid'
import { useSettingsStore } from './settingsStore'

interface ConversationState {
  conversations: Conversation[]
  create: (
    assistantId: AssistantId,
    persistence: ConversationPersistence,
    firstMessage?: Message,
    character?: Conversation['character'],
  ) => string
  addMessage: (conversationId: string, message: Message) => void
  updateMessage: (conversationId: string, messageId: string, patch: Partial<Message>) => void
  remove: (conversationId: string) => void
  /** Elimina las conversaciones reales del usuario (mantiene las de demostración). */
  removeUserConversations: () => void
  /** Elimina las conversaciones de demostración. */
  removeDemo: () => void
  restoreDemo: () => void
  /**
   * Convierte las conversaciones reales en temporales: siguen visibles en esta sesión,
   * pero se borran del disco inmediatamente (se usa al desactivar el historial).
   */
  makeUserConversationsTemporary: () => void
  /** Reinicia el store en memoria (tras un borrado completo de datos). */
  resetToInitial: () => void
}

function titleFrom(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > 48 ? `${clean.slice(0, 46).trimEnd()}…` : clean
}

/** Mensaje ficticio incluido en los datos de demostración (ids `demo_*`, ver config/demoData.ts). */
export const isDemoMessage = (m: Message) => m.id.startsWith('demo_')

const isDemoConversation = (conversations: Conversation[], id: string) =>
  conversations.some((c) => c.id === id && c.origin === 'demo')

/**
 * Qué conversaciones pueden escribirse en disco. Es la ÚNICA puerta de salida a almacenamiento.
 * Defensa en profundidad: una conversación demo solo puede salir con sus mensajes ficticios
 * originales; cualquier mensaje real que hubiera llegado a ella se descarta aquí.
 */
export function persistableConversations(conversations: Conversation[], saveHistory: boolean): Conversation[] {
  return conversations
    .filter((c) => {
      if (c.persistence !== 'persistent') return false
      if (c.origin === 'demo') return true
      if (!saveHistory) return false
      if (ASSISTANT_MAP[c.assistantId]?.sensitiveDomain && !PRIVACY_POLICY.persistSensitiveConversations) return false
      return true
    })
    .map((c) => (c.origin === 'demo' ? { ...c, messages: c.messages.filter(isDemoMessage) } : c))
}

const sortByDate = (list: Conversation[]) => [...list].sort((a, b) => b.updatedAt - a.updatedAt)

export const useConversationStore = create<ConversationState>()(
  persist(
    (set) => ({
      conversations: createDemoConversations(),
      create: (assistantId, persistence, firstMessage, character) => {
        const now = Date.now()
        const id = uid('c')
        const conv: Conversation = {
          id,
          assistantId,
          title: 'Nueva conversación',
          messages: firstMessage ? [firstMessage] : [],
          createdAt: now,
          updatedAt: now,
          origin: 'user',
          persistence,
          ...(character ? { character: { id: character.id, name: character.name } } : {}),
        }
        set((s) => ({ conversations: [conv, ...s.conversations] }))
        return id
      },
      // Las conversaciones demo son inmutables: nunca reciben mensajes reales.
      addMessage: (conversationId, message) =>
        set((s) => {
          if (isDemoConversation(s.conversations, conversationId)) {
            console.warn('[TERAPH] Bloqueado: no se pueden añadir mensajes a una conversación de demostración.')
            return s
          }
          return {
            conversations: s.conversations.map((c) => {
              if (c.id !== conversationId) return c
              const isFirstUser = message.role === 'user' && !c.messages.some((m) => m.role === 'user')
              return {
                ...c,
                title: isFirstUser ? titleFrom(message.content) : c.title,
                messages: [...c.messages, message],
                updatedAt: Date.now(),
              }
            }),
          }
        }),
      updateMessage: (conversationId, messageId, patch) =>
        set((s) =>
          isDemoConversation(s.conversations, conversationId)
            ? s
            : {
                conversations: s.conversations.map((c) =>
                  c.id !== conversationId
                    ? c
                    : { ...c, messages: c.messages.map((m) => (m.id === messageId ? { ...m, ...patch } : m)) },
                ),
              },
        ),
      remove: (conversationId) => set((s) => ({ conversations: s.conversations.filter((c) => c.id !== conversationId) })),
      removeUserConversations: () => set((s) => ({ conversations: s.conversations.filter((c) => c.origin === 'demo') })),
      removeDemo: () => set((s) => ({ conversations: s.conversations.filter((c) => c.origin !== 'demo') })),
      restoreDemo: () =>
        set((s) => ({
          conversations: sortByDate([...s.conversations.filter((c) => c.origin !== 'demo'), ...createDemoConversations()]),
        })),
      makeUserConversationsTemporary: () =>
        set((s) => ({
          conversations: s.conversations.map((c) => (c.origin === 'user' ? { ...c, persistence: 'temporary' as const } : c)),
        })),
      resetToInitial: () => set({ conversations: createDemoConversations() }),
    }),
    {
      name: 'conversations',
      storage: persistStorage,
      version: 2,
      partialize: (s) => ({ conversations: persistableConversations(s.conversations, useSettingsStore.getState().saveHistory) }),
      // v1 → v2: `demo?: boolean` pasa a `origin` + `persistence`. Las conversaciones reales de
      // ámbito sensible guardadas por versiones anteriores se descartan (política de privacidad).
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as { conversations?: (Conversation & { demo?: boolean })[] }
        if (version < 2) {
          const list = (state.conversations ?? []).map(({ demo, ...c }) => ({
            ...c,
            origin: demo ? ('demo' as const) : ('user' as const),
            persistence: 'persistent' as const,
          }))
          return { conversations: list.filter((c) => c.origin === 'demo' || !ASSISTANT_MAP[c.assistantId]?.sensitiveDomain) }
        }
        return state as { conversations: Conversation[] }
      },
      // Mensajes que quedaron a medias (recarga durante el streaming) → cancelados.
      onRehydrateStorage: () => (state) => {
        state?.conversations.forEach((c) =>
          c.messages.forEach((m) => {
            if (m.status === 'streaming') m.status = 'cancelled'
          }),
        )
      },
    },
  ),
)

export const selectConversation = (id: string | null | undefined) => (s: ConversationState) =>
  id ? s.conversations.find((c) => c.id === id) : undefined
