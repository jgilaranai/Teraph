import type { AssistantId, Message } from '../types'

export interface AIRequest {
  assistantId: AssistantId
  /** Historial completo; el proveedor decide cuánto contexto usar. */
  messages: Message[]
}

export interface AIStreamCallbacks {
  /** Se llama cuando el modelo empieza a "pensar". */
  onThinking?: () => void
  /** Se llama con el primer fragmento: el avatar pasa a Speaking. */
  onStart?: () => void
  /** Fragmentos de texto según llegan (streaming). */
  onToken?: (chunk: string) => void
}

export interface AIResponse {
  content: string
  simulated: boolean
  meta?: Record<string, unknown>
}

/**
 * Contrato que cualquier proveedor de IA debe cumplir.
 * La interfaz de usuario SOLO conoce este contrato: sustituir MockAIProvider
 * por OpenAIProvider no requiere tocar componentes.
 *
 * IMPORTANTE: un OpenAIProvider real llamará a un backend propio
 * (p. ej. una Supabase Edge Function). Nunca se guardan claves en el frontend.
 */
export interface AIProvider {
  readonly id: string
  readonly label: string
  readonly simulated: boolean
  generate(request: AIRequest, callbacks?: AIStreamCallbacks, signal?: AbortSignal): Promise<AIResponse>
}
