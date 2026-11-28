import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AssistantId, MemoryItem, MemoryScope } from '@/core/types'
import { persistStorage } from '@/services/storage'
import { createDemoMemory } from '@/config/demoData'

/**
 * Interfaz de memoria preparada para el futuro.
 * Fase 01: solo datos de demostración, nunca información personal sensible.
 */
interface MemoryState {
  enabled: boolean
  sharedEnabled: boolean
  perAssistant: Record<AssistantId, boolean>
  items: MemoryItem[]
  setEnabled: (v: boolean) => void
  setSharedEnabled: (v: boolean) => void
  toggleAssistant: (id: AssistantId) => void
  remove: (id: string) => void
  clearScope: (scope: MemoryScope) => void
  clearAll: () => void
  restoreDemo: () => void
  resetToInitial: () => void
}

export const useMemoryStore = create<MemoryState>()(
  persist(
    (set) => ({
      enabled: true,
      sharedEnabled: true,
      perAssistant: { sofia: true, adrian: true, hector: true, elena: true, daniel: true, nora: true },
      items: createDemoMemory(),
      setEnabled: (enabled) => set({ enabled }),
      setSharedEnabled: (sharedEnabled) => set({ sharedEnabled }),
      toggleAssistant: (id) => set((s) => ({ perAssistant: { ...s.perAssistant, [id]: !s.perAssistant[id] } })),
      remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
      clearScope: (scope) => set((s) => ({ items: s.items.filter((i) => i.scope !== scope) })),
      clearAll: () => set({ items: [] }),
      restoreDemo: () => set({ items: createDemoMemory() }),
      resetToInitial: () =>
        set({
          enabled: true,
          sharedEnabled: true,
          perAssistant: { sofia: true, adrian: true, hector: true, elena: true, daniel: true, nora: true },
          items: createDemoMemory(),
        }),
    }),
    { name: 'memory', storage: persistStorage, version: 1 },
  ),
)
