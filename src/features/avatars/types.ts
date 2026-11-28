import type { AnimationQuality, AssistantConfig, AvatarCapabilities, AvatarEmotion, AvatarState } from '@/core/types'

/** Props comunes a cualquier renderizador de avatar (SVG hoy, Three.js mañana). */
export interface AvatarRendererProps {
  assistant: AssistantConfig
  state: AvatarState
  /** Apertura de boca 0..1 para sincronización labial. */
  mouthOpen: number
  quality: AnimationQuality
  /** Retrato compacto (tarjetas) o completo (sala). */
  framing: 'portrait' | 'bust'
  /** Emoción de respuesta y su intensidad final (0..1, ya ajustada a la personalidad). */
  emotion: AvatarEmotion
  emotionIntensity: number
  /** Cambia en cada reacción nueva: dispara un micro-gesto (asentimiento). */
  reactionId: number
  /** Miniaturas decorativas: se ocultan a lectores de pantalla (el texto ya nombra al especialista). */
  decorative: boolean
}

export const SVG_CAPABILITIES: AvatarCapabilities = {
  breathing: true,
  blinking: true,
  headMotion: true,
  bodyMotion: true,
  gestures: false,
  facialExpressions: true,
  emotionalReactions: true,
  lipSync: true,
  listeningAnimation: true,
  thinkingAnimation: true,
  speakingAnimation: true,
}

/** Capacidades previstas para el renderizador 3D (React Three Fiber + GLB). */
export const THREE_CAPABILITIES: AvatarCapabilities = {
  ...SVG_CAPABILITIES,
  gestures: true,
}

export const STATE_LABELS: Record<AvatarState, string> = {
  idle: 'En espera',
  listening: 'Escuchando',
  thinking: 'Pensando',
  speaking: 'Hablando',
  error: 'Error',
}
