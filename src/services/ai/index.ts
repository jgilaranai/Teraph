import type { AIProvider } from '@/core/interfaces/AIProvider'
import { MockAIProvider } from './MockAIProvider'

/**
 * Registro de proveedores de IA.
 * Fase actual: solo MockAIProvider (sin coste, sin red).
 * Fase futura: `OpenAIProvider` llamará a un backend propio (ver docs/BACKEND_CONTRACT.md);
 * nunca se usarán claves de API en el navegador.
 */
export type AIProviderId = 'mock'

const registry: Record<AIProviderId, () => AIProvider> = {
  mock: () => new MockAIProvider(),
}

let current: AIProvider | null = null

export function getAIProvider(): AIProvider {
  current ??= registry.mock()
  return current
}

/** Sustituye el proveedor activo (tests y futuros proveedores). Devuelve el anterior. */
export function setAIProvider(provider: AIProvider | null): AIProvider | null {
  const previous = current
  current = provider
  return previous
}

/** Mientras solo exista el simulador, no hay forma de activar una «IA real». */
export const REAL_AI_AVAILABLE = false

export { MockAIProvider }
