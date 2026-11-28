/** Emoción percibida en lo que escribe el usuario (aproximación; NO es un diagnóstico). */
export type UserEmotion = 'neutral' | 'sadness' | 'anxiety' | 'anger' | 'joy' | 'confusion' | 'urgency'

/**
 * Emoción que expresa el avatar como respuesta. No imita al usuario: le responde
 * (tristeza → empatía, enfado → calma, alegría → calidez…).
 */
export type AvatarEmotion = 'neutral' | 'attentive' | 'empathy' | 'concern' | 'calm' | 'warmth' | 'curiosity' | 'serious'

export type EmotionSource = 'lexicon' | 'model' | 'combined'

export interface EmotionReading {
  userEmotion: UserEmotion
  avatarEmotion: AvatarEmotion
  /** 0..1 — cuánto se expresa. */
  intensity: number
  /** 0..1 — fiabilidad de la lectura (baja con mensajes ambiguos o contradictorios). */
  confidence: number
  source: EmotionSource
  /** Segunda emoción relevante cuando el mensaje mezcla varias. */
  secondary?: UserEmotion
  /** Pistas que han provocado la lectura (depuración y tests). */
  cues: string[]
}

/** Señal emocional aportada por un modelo de IA (fase futura, vía AIResponse.meta). */
export interface ModelEmotionSignal {
  emotion: UserEmotion
  intensity: number
  confidence: number
}

/** Contexto opcional para el análisis. */
export interface EmotionContext {
  /** Lectura anterior de la conversación (continuidad). */
  previous?: EmotionReading
  /** Señal del modelo de IA, si existe. Se combina con la lectura local. */
  model?: ModelEmotionSignal
}
