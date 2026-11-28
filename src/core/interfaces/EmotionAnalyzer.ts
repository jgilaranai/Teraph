import type { EmotionReading } from '../types'

/**
 * Analiza el tono emocional de un texto.
 * Fase 01: analizador léxico local (gratuito, sin red).
 * Futuro: el proveedor de IA podrá devolver la emoción en `AIResponse.meta`
 * o un modelo ligero en el dispositivo, sin cambiar la interfaz.
 */
export interface EmotionAnalyzer {
  readonly id: string
  analyze(text: string): EmotionReading
}
