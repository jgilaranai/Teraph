import type { EmotionAnalyzer } from '@/core/interfaces/EmotionAnalyzer'
import type { UserEmotion } from '@/core/types'
import { LexiconEmotionAnalyzer } from './LexiconEmotionAnalyzer'

let instance: EmotionAnalyzer | null = null

/** Analizador activo. Sustituible por uno basado en IA sin tocar la interfaz. */
export function getEmotionAnalyzer(): EmotionAnalyzer {
  instance ??= new LexiconEmotionAnalyzer()
  return instance
}

/** Etiquetas discretas que se muestran junto al estado del avatar. */
export const EMOTION_LABELS = {
  neutral: '',
  attentive: 'Atento a lo que escribes',
  empathy: 'Empatía',
  concern: 'Preocupación',
  calm: 'Calma',
  warmth: 'Calidez',
  curiosity: 'Interés',
  serious: 'Seriedad',
} as const

/** Frases de reconocimiento que el simulador antepone cuando la emoción es clara. */
export const ACKNOWLEDGEMENTS: Partial<Record<UserEmotion, string>> = {
  sadness: 'Siento mucho que estés pasando por esto.',
  anxiety: 'Entiendo que esto te preocupe; vamos con calma.',
  anger: 'Es comprensible que te sientas así.',
  confusion: 'Buena pregunta, vamos a aclararlo.',
  urgency: 'Lo primero es tu seguridad: si estás en peligro, llama al 112.',
}

export { LexiconEmotionAnalyzer }
