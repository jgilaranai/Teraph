import type { AssistantId, AvatarAppearance } from './assistant'

/**
 * Personaje creado por el usuario en el Estudio de personajes.
 * Es una «apariencia + carácter» sobre un especialista base: el rol base decide
 * conocimientos, límites, protocolo de seguridad y privacidad (nunca se relajan).
 */
export interface CustomCharacter {
  id: string
  name: string
  /** Especialista del que hereda rol, respuestas, protocolo y `sensitiveDomain`. */
  baseId: AssistantId
  /** Apariencia SVG (sin modelo 3D: el 3D de personajes propios es una fase futura). */
  appearance: Omit<AvatarAppearance, 'model'>
  /** Color de acento del personaje. */
  color: string
  /** Rasgos de personalidad elegidos (máx. 3). */
  personality: string[]
  /** 0..1 — cuánto se le notan las emociones. */
  expressiveness: number
  createdAt: number
  updatedAt: number
}

export type CharacterDraft = Omit<CustomCharacter, 'id' | 'createdAt' | 'updatedAt'>
