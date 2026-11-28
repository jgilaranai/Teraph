import type { AssistantId } from './assistant'

export type MessageRole = 'user' | 'assistant'

/**
 * - streaming: llegando del proveedor.
 * - done: completada.
 * - cancelled: interrumpida por el usuario, por un cambio de sala o por recarga (contenido parcial).
 * - error: el proveedor falló.
 */
export type MessageStatus = 'streaming' | 'done' | 'cancelled' | 'error'

export interface Message {
  id: string
  role: MessageRole
  content: string
  createdAt: number
  /** true si el contenido proviene de un proveedor simulado. */
  simulated?: boolean
  status?: MessageStatus
}

/** demo = datos ficticios incluidos en la app · user = conversación real del usuario. */
export type ConversationOrigin = 'demo' | 'user'

/** persistent = se guarda en el dispositivo · temporary = solo vive en memoria durante la sesión. */
export type ConversationPersistence = 'persistent' | 'temporary'

export interface Conversation {
  id: string
  assistantId: AssistantId
  title: string
  messages: Message[]
  createdAt: number
  updatedAt: number
  origin: ConversationOrigin
  persistence: ConversationPersistence
}
