import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { persistStorage } from '@/services/storage'

export const CHAT_PANEL = { min: 320, max: 560, default: 400 } as const

interface UIState {
  sidebarCollapsed: boolean
  chatPanelOpen: boolean
  chatPanelWidth: number
  toggleSidebar: () => void
  setSidebarCollapsed: (v: boolean) => void
  toggleChatPanel: () => void
  setChatPanelOpen: (v: boolean) => void
  setChatPanelWidth: (w: number) => void
  resetToInitial: () => void
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      chatPanelOpen: true,
      chatPanelWidth: CHAT_PANEL.default,
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSidebarCollapsed: (v) => set({ sidebarCollapsed: v }),
      toggleChatPanel: () => set((s) => ({ chatPanelOpen: !s.chatPanelOpen })),
      setChatPanelOpen: (v) => set({ chatPanelOpen: v }),
      resetToInitial: () => set({ sidebarCollapsed: false, chatPanelOpen: true, chatPanelWidth: CHAT_PANEL.default }),
      setChatPanelWidth: (w) => set({ chatPanelWidth: Math.round(Math.min(CHAT_PANEL.max, Math.max(CHAT_PANEL.min, w))) }),
    }),
    { name: 'ui', storage: persistStorage, version: 1 },
  ),
)
