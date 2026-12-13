import type { AvatarState } from '@/core/types'

/**
 * Máquina de estados de animación (AVATAR_SPECIFICATION §6).
 * `idle_breathe` es la base en bucle; cada estado añade un clip ADITIVO encima.
 */
export const BASE_CLIP = 'idle_breathe'
export const NOD_CLIP = 'nod_small'
export const TALK_CLIPS = ['talk_gesture_a', 'talk_gesture_b', 'talk_gesture_c'] as const
export const REQUIRED_CLIPS = [BASE_CLIP, 'listen_lean', 'think_look', ...TALK_CLIPS, NOD_CLIP, 'concern_settle'] as const

/** Clips emocionales de Sofía V3 (los muestrea EmotionClipController; no van al mixer). */
export const EMOTION_CLIPS = [
  'emotion_warmth',
  'emotion_empathy',
  'emotion_concern',
  'emotion_curiosity',
  'emotion_calm',
  'emotion_attentive',
  'emotion_serious',
] as const

export const CROSSFADE_SECONDS = 0.35

/** Clip de superposición por estado (null = solo la base). */
export function overlayClipFor(state: AvatarState, talkVariant = 0): string | null {
  switch (state) {
    case 'listening':
      return 'listen_lean'
    case 'thinking':
      return 'think_look'
    case 'speaking':
      return TALK_CLIPS[Math.abs(talkVariant) % TALK_CLIPS.length]!
    case 'error':
      return 'concern_settle'
    default:
      return null
  }
}

/** Clips que se reproducen una vez y se mantienen en su último fotograma. */
export const ONE_SHOT_CLIPS: ReadonlySet<string> = new Set([NOD_CLIP, 'concern_settle'])

export interface TransitionPlan {
  fadeOut: string | null
  fadeIn: string | null
  duration: number
}

/** Qué fundidos hay que hacer al pasar de un estado a otro. */
export function planTransition(from: AvatarState, to: AvatarState, talkVariant = 0): TransitionPlan {
  const out = overlayClipFor(from, talkVariant)
  const inn = overlayClipFor(to, talkVariant)
  if (out === inn) return { fadeOut: null, fadeIn: null, duration: 0 }
  return { fadeOut: out, fadeIn: inn, duration: CROSSFADE_SECONDS }
}
