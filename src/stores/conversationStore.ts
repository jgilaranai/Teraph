import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AssistantId, Conversation, Message } from '@/core/types'
import { persistStorage } from '@/services/storage'
import { createDemoConversations } from '@/config/demoData'
import { uid } from '@/hooks/uid'
import { useSettingsStore } from './settingsStore'

interface ConversationState {
  conversations: Conversation[]
  create: (assistantId: AssistantId, firstMessage?: Message) => string
  addMessage: (conversationId: string, message: Message) => void
  updateMessage: (conversationId: string, messageId: string, patch: Partial<Message>) => void
  remove: (conversationId: string) => void
  clearAll: () => void
  restoreDemo: () => void
}

function titleFrom(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > 48 ? `${clean.slice(0, 46).trimEnd()}…` : clean
}

export const useConversationStore = create<ConversationState>()(
  persist(
    (set) => ({
      conversations: createDemoConversations(),
      create: (assistantId, firstMessage) => {
        const now = Date.now()
        const id = uid('c')
        const conv: Conversation = {
          id,
          assistantId,
          title: 'Nueva conversación',
          messages: firstMessage ? [firstMessage] : [],
          createdAt: now,
          updatedAt: now,
        }
        set((s) => ({ conversations: [conv, ...s.conversations] }))
        return id
      },
      addMessage: (conversationId, message) =>
        set((s) => ({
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
        })),
      updateMessage: (conversationId, messageId, patch) =>
        set((s) => ({
          conversations: s.conversations.map((c) =>
            c.id !== conversationId
              ? c
              : { ...c, messages: c.messages.map((m) => (m.id === messageId ? { ...m, ...patch } : m)) },
          ),
        })),
      remove: (conversationId) =>
        set((s) => ({ conversations: s.conversations.filter((c) => c.id !== conversationId) })),
      clearAll: () => set({ conversations: [] }),
      restoreDemo: () =>
        set((s) => ({
          conversations: [...s.conversations.filter((c) => !c.demo), ...createDemoConversations()].sort(
            (a, b) => b.updatedAt - a.updatedAt,
          ),
        })),
    }),
    {
      name: 'conversations',
      storage: persistStorage,
      version: 1,
      // Privacidad: si el usuario desactiva "Guardar historial", no se escribe nada en disco.
      partialize: (s) => ({ conversations: useSettingsStore.getState().saveHistory ? s.conversations : [] }),
      // Los mensajes que quedaron a medias (recarga durante el streaming) se cierran.
      onRehydrateStorage: () => (state) => {
        state?.conversations.forEach((c) =>
          c.messages.forEach((m) => {
            if (m.status === 'streaming') m.status = 'done'
          }),
        )
      },
    },
  ),
)

export const selectConversation = (id: string | null | undefined) => (s: ConversationState) =>
  id ? s.conversations.find((c) => c.id === id) : undefined
