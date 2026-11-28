import type { EmotionContext, EmotionReading } from '../types'

/**
 * Analiza el tono emocional de un texto para la EXPRESIVIDAD del avatar.
 *
 * - No es una herramienta de diagnóstico psicológico.
 * - No es un mecanismo de seguridad: la detección de emergencias vive en services/safety.
 *
 * Fase actual: analizador léxico local (gratuito, sin red).
 * Fase futura: el proveedor de IA aportará `context.model` (emoción con confianza) y
 * el analizador la combinará con la lectura local, sin cambiar esta interfaz.
 */
export interface EmotionAnalyzer {
  readonly id: string
  analyze(text: string, context?: EmotionContext): EmotionReading
}
