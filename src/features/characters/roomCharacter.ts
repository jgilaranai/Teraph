import type { AssistantConfig, Conversation, CustomCharacter } from '@/core/types'
import { characterToAssistant } from './characterOptions'

export interface RoomIdentity {
  /** Configuración que ve el usuario (personaje o especialista base). */
  assistant: AssistantConfig
  /** Personaje propio activo, si lo hay. */
  character?: { id: string; name: string }
  /** El personaje pedido ya no existe (o no corresponde a este rol): se habla con el especialista base. */
  missingCharacterName?: string
}

/**
 * Decide con quién se habla en la sala (lógica pura, testeable):
 * 1. `?personaje=<id>` en la URL, o el personaje guardado en la conversación abierta.
 * 2. Solo si existe y su rol base es el especialista de la ruta.
 * 3. Si no, el especialista base, avisando de que el personaje ya no está.
 *
 * El `id` del asistente resultante es SIEMPRE el del rol base: respuestas, protocolo,
 * seguridad y privacidad no cambian por la apariencia.
 */
export function resolveRoomIdentity(
  base: AssistantConfig,
  opts: { characterParam: string | null; conversation?: Conversation; characters: CustomCharacter[] },
): RoomIdentity {
  const wanted = opts.characterParam ?? opts.conversation?.character?.id
  if (!wanted) return { assistant: base }
  const c = opts.characters.find((x) => x.id === wanted)
  if (c && c.baseId === base.id) {
    return { assistant: characterToAssistant(c), character: { id: c.id, name: c.name } }
  }
  return { assistant: base, missingCharacterName: opts.conversation?.character?.name ?? 'el personaje' }
}

/** Con quién fue una conversación (para listas: historial, inicio). Si el personaje se borró, el especialista base. */
export function conversationAssistant(base: AssistantConfig, c: Conversation, characters: CustomCharacter[]): AssistantConfig {
  return resolveRoomIdentity(base, { characterParam: null, conversation: c, characters }).assistant
}
