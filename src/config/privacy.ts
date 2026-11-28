import type { AssistantConfig, ConversationPersistence } from '@/core/types'

/**
 * Política de privacidad de la fase actual (Desktop 0.1.x).
 *
 * - No se almacenan datos sanitarios, jurídicos o psicológicos reales: las conversaciones
 *   con especialistas de ámbito sensible son SIEMPRE temporales (solo en memoria).
 * - Si el usuario desactiva el historial, todas las conversaciones nuevas son temporales
 *   y las guardadas se borran del dispositivo (previa confirmación).
 * - Las conversaciones de demostración son ficticias y pueden guardarse.
 */
export const PRIVACY_POLICY = {
  persistSensitiveConversations: false,
} as const

export type TemporaryReason = 'sensitive-domain' | 'history-disabled' | null

export function decidePersistence(
  assistant: Pick<AssistantConfig, 'sensitiveDomain'>,
  saveHistory: boolean,
): { persistence: ConversationPersistence; reason: TemporaryReason } {
  if (assistant.sensitiveDomain && !PRIVACY_POLICY.persistSensitiveConversations) {
    return { persistence: 'temporary', reason: 'sensitive-domain' }
  }
  if (!saveHistory) return { persistence: 'temporary', reason: 'history-disabled' }
  return { persistence: 'persistent', reason: null }
}

export const TEMPORARY_REASON_TEXT: Record<Exclude<TemporaryReason, null>, string> = {
  'sensitive-domain':
    'Por privacidad, en esta versión las conversaciones de apoyo emocional, jurídicas y sanitarias no se guardan: desaparecen al recargar TERAPH.',
  'history-disabled': 'Has desactivado el historial: esta conversación no se guarda y desaparecerá al recargar TERAPH.',
}
