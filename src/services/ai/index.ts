import type { AIProvider } from '@/core/interfaces/AIProvider'
import { MockAIProvider } from './MockAIProvider'

/**
 * Registro de proveedores de IA.
 * Fase 01: solo MockAIProvider.
 * Fase futura: registrar aquí `OpenAIProvider`, que llamará a un backend propio
 * (Responses API / Realtime API) sin exponer claves en el navegador.
 */
export type AIProviderId = 'mock'

const registry: Record<AIProviderId, () => AIProvider> = {
  mock: () => new MockAIProvider(),
}

let current: AIProvider | null = null

export function getAIProvider(id: AIProviderId = 'mock'): AIProvider {
  if (!current || current.id !== id) current = registry[id]()
  return current
}

export { MockAIProvider }
