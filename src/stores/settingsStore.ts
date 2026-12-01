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
  /** Avatar en la sala: 2D, 3D o automático según el equipo (3D solo si el especialista tiene modelo: hoy, Sofía). */
  avatarRenderer: 'auto' | 'three' | 'svg'
  /** Escenario 3D del especialista (consulta de Sofía) en lugar del fondo 2D. */
  avatarScene3D: boolean
  // Expresiones emocionales del avatar
  emotionalExpressions: boolean
  emotionStrength: 'subtle' | 'normal'
  showEmotionLabel: boolean
  // Privacidad
  saveHistory: boolean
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
  avatarRenderer: 'auto',
  avatarScene3D: false,
  emotionalExpressions: true,
  emotionStrength: 'subtle',
  showEmotionLabel: true,
  saveHistory: true,
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (key, value) => set({ [key]: value } as Partial<SettingsState>),
      reset: () => set(DEFAULT_SETTINGS),
    }),
    {
      name: 'settings',
      storage: persistStorage,
      version: 3,
      // v1 → v2: se elimina demoMode (no existe IA real que activar mientras solo haya MockAIProvider).
      // v2 → v3: avatar3D (sí/no) pasa a avatarRenderer (auto/3D/2D).
      migrate: (persisted) => {
        const {
          demoMode: _demoMode,
          avatar3D,
          ...rest
        } = (persisted ?? {}) as Partial<SettingsValues> & { demoMode?: boolean; avatar3D?: boolean }
        return { ...rest, ...(avatar3D === false ? { avatarRenderer: 'svg' } : {}) } as SettingsValues
      },
    },
  ),
)
