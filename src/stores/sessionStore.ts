import { create } from 'zustand'
import type { AvatarEmotion, AvatarState } from '@/core/types'
import type { RiskCategory } from '@/services/safety'

/**
 * Estado efímero de la sesión de conversación activa (no se persiste).
 *
 * Propiedad: solo una sala (motor de conversación) es «dueña» de la sesión a la vez.
 * El motor reclama la sesión al montarse y solo escribe si sigue siendo el dueño, de modo
 * que una respuesta cancelada o tardía de otro especialista no puede modificarla.
 */
interface SessionState {
  ownerId: string | null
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
  /** Aviso de seguridad activo (detector de riesgo, independiente de las emociones). */
  safety: { categories: RiskCategory[]; at: number } | null
  claim: (ownerId: string) => void
  release: (ownerId: string) => void
  setAvatarState: (s: AvatarState) => void
  setSubtitle: (t: string) => void
  setError: (e: string | null) => void
  setMouthOpen: (v: number) => void
  setEmotion: (emotion: AvatarEmotion, intensity: number, react?: boolean) => void
  setSafety: (safety: SessionState['safety']) => void
  reset: () => void
}

const INITIAL = {
  avatarState: 'idle' as AvatarState,
  subtitle: '',
  error: null,
  mouthOpen: 0,
  emotion: 'neutral' as AvatarEmotion,
  emotionIntensity: 0,
  safety: null,
}

export const useSessionStore = create<SessionState>()((set, get) => ({
  ownerId: null,
  reactionId: 0,
  ...INITIAL,
  claim: (ownerId) => set({ ...INITIAL, ownerId }),
  release: (ownerId) => {
    if (get().ownerId === ownerId) set({ ...INITIAL, ownerId: null })
  },
  setAvatarState: (avatarState) => set({ avatarState }),
  setSubtitle: (subtitle) => set({ subtitle }),
  setError: (error) => set({ error }),
  setMouthOpen: (mouthOpen) => set({ mouthOpen }),
  setEmotion: (emotion, emotionIntensity, react = false) =>
    set((s) => ({ emotion, emotionIntensity, reactionId: react ? s.reactionId + 1 : s.reactionId })),
  setSafety: (safety) => set({ safety }),
  reset: () => set({ ...INITIAL }),
}))
