import type { AnimationQuality, AvatarEmotion, AvatarState } from '@/core/types'

/**
 * Tipos del TERAPH 3D ENGINE.
 * El núcleo (controladores) no depende de React ni del DOM: solo de three.js. Así se
 * puede reutilizar en una PWA o en Capacitor y probar en Node sin WebGL.
 */

/** Papeles de animación que el motor sabe usar; cada avatar los asigna a sus clips. */
export interface AnimationRoles {
  /** Bucle base (respiración). */
  base?: string
  listen?: string
  think?: string
  /** Variantes de gesto al hablar (se alternan). */
  talk?: string[]
  /** Asentimiento puntual (reacción emocional). */
  nod?: string
  /** Transición a error (postura recogida). */
  error?: string
}

/** Huesos que el motor necesita (todos opcionales: si faltan, esa capa se omite). */
export interface BoneMap {
  head?: string
  neck?: string
  spine?: string
  chest?: string
  leftEye?: string
  rightEye?: string
  jaw?: string
}

export type CameraPresetId = 'closeup' | 'medium' | 'american' | 'full'
export type LightingPresetId = 'calm' | 'neutral' | 'contrast' | 'studio'
export type EnvironmentId = 'none' | 'consultation'

export interface ModelSource {
  url: string
  format: 'glb' | 'gltf'
  /** Tamaño del archivo en bytes (informativo: métricas y presupuestos). */
  sizeBytes?: number
}

/**
 * Definición de un avatar en el registro. Añadir un personaje = añadir una definición:
 * la lógica del motor no cambia.
 */
export interface AvatarDefinition {
  id: string
  label: string
  model: ModelSource
  /** placeholder = provisional para validar el motor; final = diseño artístico aprobado. */
  status: 'placeholder' | 'final' | 'imported'
  transform: { scale: number; position: [number, number, number]; rotationY: number }
  animations: AnimationRoles
  bones: BoneMap
  /** Nombre canónico (ARKit) → nombre en el modelo. Lo no listado se busca por nombre igual. */
  expressionMap: Record<string, string>
  /** Visema canónico (Oculus) → nombre en el modelo. */
  visemeMap: Record<string, string>
  /** Clips emocionales por emoción (opcional; Sofía V3). */
  emotionClips?: Partial<Record<AvatarEmotion, string>>
  camera: { preset: CameraPresetId; fov?: number }
  lighting: LightingPresetId
  environment: EnvironmentId
  quality: { default: AnimationQuality; max: AnimationQuality }
  /**
   * Recursos alternativos: si el modelo no carga, se prueba `modelId` (otro avatar del registro,
   * p. ej. la versión anterior) y, si tampoco, el SVG.
   */
  fallback: { renderer: 'svg'; modelId?: string }
  /** Procedencia y licencia (obligatorio documentarlas). */
  license: string
}

/** Entrada que la aplicación da al motor en cada fotograma. */
export interface EngineInput {
  state: AvatarState
  emotion: AvatarEmotion
  /** 0..1, ya ajustada a la expresividad del personaje. */
  emotionIntensity: number
  /** Texto acumulado que «dice» el avatar (visemas aproximados desde texto). */
  speech: string
  /** Respaldo de apertura de boca 0..1 cuando no hay visemas. */
  mouthOpen: number
  /** Cambia en cada reacción nueva: asentimiento. */
  reactionId: number
}

/** Qué capas de movimiento están activas (calidad, movimiento reducido, Studio). */
export interface MotionFlags {
  breathing: boolean
  gestures: boolean
  idleSway: boolean
  nod: boolean
  blink: boolean
  lipSync: boolean
  gaze: boolean
}

/** Controles manuales (Avatar Studio). Todo opcional: sin overrides, manda la conversación. */
export interface EngineOverrides {
  paused?: boolean
  speed?: number
  /** Multiplicador global de la expresión (0..1). */
  expressionIntensity?: number
  /** Pesos fijados a mano por morph target canónico (0..1). */
  morphs?: Record<string, number>
  manualViseme?: string | null
  /** Intensidad de articulación de los visemas (0..1). */
  articulation?: number
  blink?: boolean
  breathing?: boolean
  /** Capa de clips emocionales (sí por defecto). */
  emotionClips?: boolean
}

/** Telemetría de un fotograma del controlador (para métricas y depuración). */
export interface ControllerFrame {
  activeClips: string[]
  viseme: string | null
  visemeWeight: number
  jawOpen: number
  expression: string
  /** Pesos actuales (canónicos) de los morph targets aplicados. */
  weights: Record<string, number>
  /** Capa de clips emocionales (null si el modelo no tiene clips emocionales). */
  emotionLayer: {
    weight: number
    weights: Partial<Record<AvatarEmotion, number>>
    active: { clip: string; mode: 'sustain' | 'once' } | null
  } | null
}
