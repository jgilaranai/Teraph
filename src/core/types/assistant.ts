/** Identificadores estables de los especialistas. */
export type AssistantId = 'sofia' | 'adrian' | 'hector' | 'elena' | 'daniel' | 'nora'

export type HairStyle = 'long-wavy' | 'side-part' | 'short-crop' | 'bun' | 'textured' | 'bob'
export type Accessory = 'none' | 'glasses' | 'earpiece' | 'pendant'
export type OutfitStyle = 'cardigan' | 'suit-tie' | 'jacket-high' | 'coat' | 'blazer-open' | 'turtleneck'

/** Rasgos del avatar provisional (SVG). Un modelo 3D usará `model` en su lugar. */
export interface AvatarAppearance {
  skin: string
  skinShade: string
  hair: string
  hairStyle: HairStyle
  eyes: string
  brows: 'soft' | 'straight' | 'strong'
  outfit: string
  outfitAccent: string
  outfitStyle: OutfitStyle
  accessory: Accessory
  /** Futuro: ruta a un modelo GLB/GLTF con esqueleto y morph targets. */
  model?: {
    url: string
    morphTargets?: string[]
    animations?: string[]
    /** placeholder = modelo provisional para validar el motor; final = diseño artístico aprobado. */
    status: 'placeholder' | 'final'
  }
}

export interface AssistantEnvironment {
  name: string
  /** Tono base del entorno. */
  base: string
  motif: 'warm-room' | 'office' | 'grid' | 'clinic' | 'charts' | 'minimal-tech'
}

export interface VoiceConfig {
  /** Futuro: voz de OpenAI Realtime / TTS. En la fase 01 solo 'browser' (local y gratuita). */
  provider: 'browser' | 'openai' | 'none'
  voiceId: string
  rate: number
  pitch: number
  lang: string
}

export interface AssistantProtocol {
  /** Qué NO puede hacer el asistente. */
  limitations: string[]
  /** Situaciones que requieren derivar a profesionales o servicios de emergencia. */
  escalation: string[]
  disclaimer: string
}

export interface AssistantConfig {
  id: AssistantId
  name: string
  specialty: string
  tagline: string
  description: string
  personality: string[]
  /** 0..1 — cuánto se le notan las emociones (personalidades más contenidas = menos). */
  expressiveness: number
  /** Ámbito sensible (salud, derecho, psicología): sus conversaciones no se guardan en esta fase. */
  sensitiveDomain: boolean
  color: string
  colorSoft: string
  avatar: AvatarAppearance
  environment: AssistantEnvironment
  welcomeMessage: string
  suggestedQuestions: string[]
  capabilities: string[]
  voice: VoiceConfig
  /** Instrucciones de sistema para la futura integración de IA (no se usan en la fase 01). */
  aiInstructions: string
  protocol: AssistantProtocol
}
