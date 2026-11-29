import { removeAllPersistedData } from '@/services/storage'
import { cancelAllActivity } from '@/services/activity'
import { audioService } from '@/services/audio'
import { useConversationStore } from './conversationStore'
import { useMemoryStore } from './memoryStore'
import { useSettingsStore } from './settingsStore'
import { useUIStore } from './uiStore'
import { useSessionStore } from './sessionStore'
import { useCharacterStore } from './characterStore'

/**
 * Acciones de privacidad centralizadas. La interfaz pide confirmación ANTES de llamarlas;
 * aquí se ejecutan de forma inmediata y verificable (cubiertas por tests).
 */

/** Número de conversaciones reales que están guardadas en el dispositivo ahora mismo. */
export function countStoredUserConversations(): number {
  const { conversations } = useConversationStore.getState()
  const { saveHistory } = useSettingsStore.getState()
  return saveHistory ? conversations.filter((c) => c.origin === 'user' && c.persistence === 'persistent').length : 0
}

/**
 * Desactiva el historial: las conversaciones nuevas serán temporales y las guardadas se
 * borran del disco en este mismo instante (siguen visibles hasta recargar).
 */
export function disableHistory() {
  useSettingsStore.getState().set('saveHistory', false)
  // Fuerza la reescritura del store: `partialize` ya excluye las conversaciones reales.
  useConversationStore.getState().makeUserConversationsTemporary()
}

/** Reactiva el historial para las conversaciones NUEVAS (las temporales siguen siéndolo). */
export function enableHistory() {
  useSettingsStore.getState().set('saveHistory', true)
}

/** Borra todas las conversaciones reales del usuario (memoria y disco). */
export function deleteUserHistory() {
  useConversationStore.getState().removeUserConversations()
}

/**
 * Borrado completo: elimina del dispositivo todas las claves de TERAPH y devuelve la
 * aplicación a su estado inicial (con datos de demostración ficticios).
 */
export function wipeAllData(): number {
  // 1) Detener cualquier respuesta, escucha o audio en curso para que nada reescriba datos.
  cancelAllActivity()
  audioService.stopSpeaking()
  useSessionStore.getState().reset()
  useConversationStore.getState().resetToInitial()
  useMemoryStore.getState().resetToInitial()
  useUIStore.getState().resetToInitial()
  useSettingsStore.getState().reset()
  useCharacterStore.getState().resetToInitial()
  // Al final: los `reset` anteriores reescriben valores por defecto; aquí se elimina todo.
  return removeAllPersistedData()
}
