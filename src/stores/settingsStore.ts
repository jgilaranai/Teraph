import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AnimationQuality } from '@/core/types'
import { persistStorage } from '@/services/storage'

export interface SettingsState {
  displayName: string
  theme: 'dark' | 'light'
  // Voz y audio
  voiceEnabled: boolean
  voiceRate: number
  volume: number
  muted: boolean
  uiSounds: boolean
  // Animación y accesibilidad
  animationQuality: AnimationQuality
  reduceMotion: boolean
  fontScale: number
  highContrast: boolean
  subtitles: boolean
  // Expresiones emocionales del avatar
  emotionalExpressions: boolean
  emotionStrength: 'subtle' | 'normal'
  showEmotionLabel: boolean
  // Privacidad / demo
  saveHistory: boolean
  demoMode: boolean
  set: <K extends keyof SettingsValues>(key: K, value: SettingsValues[K]) => void
  reset: () => void
}

export type SettingsValues = Omit<SettingsState, 'set' | 'reset'>

export const DEFAULT_SETTINGS: SettingsValues = {
  displayName: '',
  theme: 'dark',
  voiceEnabled: false,
  voiceRate: 1,
  volume: 0.7,
  muted: false,
  uiSounds: true,
  animationQuality: 'high',
  reduceMotion: false,
  fontScale: 1,
  highContrast: false,
  subtitles: true,
  emotionalExpressions: true,
  emotionStrength: 'subtle',
  showEmotionLabel: true,
  saveHistory: true,
  demoMode: true,
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (key, value) => set({ [key]: value } as Partial<SettingsState>),
      reset: () => set(DEFAULT_SETTINGS),
    }),
    { name: 'settings', storage: persistStorage, version: 1 },
  ),
)
