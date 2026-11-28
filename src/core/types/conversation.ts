import type { AssistantId } from './assistant'

export type MessageRole = 'user' | 'assistant'

export interface Message {
  id: string
  role: MessageRole
  content: string
  createdAt: number
  /** true si el contenido proviene de un proveedor simulado. */
  simulated?: boolean
  status?: 'streaming' | 'done' | 'error'
}

export interface Conversation {
  id: string
  assistantId: AssistantId
  title: string
  messages: Message[]
  createdAt: number
  updatedAt: number
  demo?: boolean
}
