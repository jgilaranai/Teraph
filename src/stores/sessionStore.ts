import { create } from 'zustand'
import type { AvatarEmotion, AvatarState } from '@/core/types'

/**
 * Estado efímero de la sesión de conversación activa (no se persiste).
 * El AvatarEngine y el panel de chat leen de aquí; el motor de conversación escribe.
 */
interface SessionState {
  avatarState: AvatarState
  subtitle: string
  error: string | null
  /** Intensidad de apertura de boca 0..1 (lip-sync simulado). */
  mouthOpen: number
  /** Emoción con la que el avatar responde a lo que escribe el usuario. */
  emotion: AvatarEmotion
  emotionIntensity: number
  /** Se incrementa en cada reacción nueva (dispara un leve asentimiento). */
  reactionId: number
  setAvatarState: (s: AvatarState) => void
  setSubtitle: (t: string) => void
  setError: (e: string | null) => void
  setMouthOpen: (v: number) => void
  setEmotion: (emotion: AvatarEmotion, intensity: number, react?: boolean) => void
  reset: () => void
}

export const useSessionStore = create<SessionState>()((set) => ({
  avatarState: 'idle',
  subtitle: '',
  error: null,
  mouthOpen: 0,
  emotion: 'neutral',
  emotionIntensity: 0,
  reactionId: 0,
  setAvatarState: (avatarState) => set({ avatarState }),
  setSubtitle: (subtitle) => set({ subtitle }),
  setError: (error) => set({ error }),
  setMouthOpen: (mouthOpen) => set({ mouthOpen }),
  setEmotion: (emotion, emotionIntensity, react = false) =>
    set((s) => ({ emotion, emotionIntensity, reactionId: react ? s.reactionId + 1 : s.reactionId })),
  reset: () => set({ avatarState: 'idle', subtitle: '', error: null, mouthOpen: 0, emotion: 'neutral', emotionIntensity: 0 }),
}))
