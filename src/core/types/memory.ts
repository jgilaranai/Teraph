import type { AssistantId } from './assistant'

export type MemoryScope = 'shared' | AssistantId

export interface MemoryItem {
  id: string
  scope: MemoryScope
  category: 'preference' | 'authorized' | 'context'
  label: string
  value: string
  createdAt: number
  /** En la fase 01 toda la memoria es de demostración: nunca datos sensibles reales. */
  demo: true
}
