/** Emoción detectada en lo que escribe el usuario. */
export type UserEmotion = 'neutral' | 'sadness' | 'anxiety' | 'anger' | 'joy' | 'confusion' | 'urgency'

/**
 * Emoción que expresa el avatar como respuesta. No imita al usuario: le responde
 * (tristeza → empatía, enfado → calma, alegría → calidez…).
 */
export type AvatarEmotion =
  | 'neutral'
  | 'attentive'
  | 'empathy'
  | 'concern'
  | 'calm'
  | 'warmth'
  | 'curiosity'
  | 'serious'

export interface EmotionReading {
  userEmotion: UserEmotion
  avatarEmotion: AvatarEmotion
  /** 0..1 */
  intensity: number
  /** Pistas que han provocado la lectura (depuración y tests). */
  cues: string[]
}
