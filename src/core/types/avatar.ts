/** Estados del asistente; cada uno produce una respuesta visual diferenciada. */
export type AvatarState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error'

export type AnimationQuality = 'high' | 'medium' | 'low'

/** Renderizadores intercambiables del AvatarEngine. */
export type AvatarRendererKind = 'svg' | 'three'

/**
 * Capacidades que un renderizador declara soportar.
 * El renderizador SVG implementa un subconjunto; el futuro renderizador 3D, todas.
 */
export interface AvatarCapabilities {
  breathing: boolean
  blinking: boolean
  headMotion: boolean
  bodyMotion: boolean
  gestures: boolean
  facialExpressions: boolean
  /** Reacciones emocionales a lo que escribe o dice el usuario. */
  emotionalReactions: boolean
  lipSync: boolean
  listeningAnimation: boolean
  thinkingAnimation: boolean
  speakingAnimation: boolean
}
