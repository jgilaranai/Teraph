import { create } from 'zustand'
import type { AnimationQuality } from '@/core/types'
import type { CameraPresetId, EnvironmentId, LightingPresetId } from './types'

/**
 * Estado compartido del TERAPH 3D ENGINE:
 * - `studio`: controles del Avatar Studio (solo desarrollo). El motor los lee en cada
 *   fotograma con getState(), sin provocar renders de React.
 * - `telemetry`: lo que publica el motor (~4 Hz) para depuración y métricas.
 */

export interface StudioControls {
  cameraPreset: CameraPresetId
  orbitYaw: number
  orbitPitch: number
  zoom: number
  lighting: LightingPresetId
  exposure: number
  keyLight: number
  fillLight: number
  rimLight: number
  ambientLight: number
  shadows: boolean
  environment: EnvironmentId
  /** Color de fondo o 'transparent'. */
  background: string
  grid: boolean
  wireframe: boolean
  showSkeleton: boolean
  paused: boolean
  speed: number
  playClip: { name: string; loop: boolean; nonce: number } | null
  stopClipNonce: number
  expressionIntensity: number
  /** Pesos fijados a mano (canal canónico → 0..1). */
  morphs: Record<string, number>
  manualViseme: string | null
  articulation: number
  autoBlink: boolean
  blinkNonce: number
  breathing: boolean
  autoQuality: boolean
  simulateLoadError: boolean
  /** Fuerza una pérdida real de contexto WebGL (prueba del fallback). */
  loseContextNonce: number
  /** Reproduce una secuencia de visemas temporizada de ejemplo (interfaz de voz futura). */
  timelineNonce: number
  /** Capa de clips emocionales activa (para comparar con y sin ella). */
  emotionClipsEnabled: boolean
  /** Reproducir un clip emocional completo una vez (con su envolvente original). */
  emotionOnce: { emotion: string; intensity: number; nonce: number } | null
  emotionStopNonce: number
}

/** Telemetría publicada por el motor. Medido = del renderer en vivo; Calculado = del archivo; Estimado = aproximación. */
export interface AvatarTelemetry {
  renderer: 'three' | 'svg'
  fallbackReason: string | null
  /** El modelo principal falló y se usa el de respaldo (p. ej. «… → Sofía V2»). */
  modelFallback: string | null
  /** Capa de clips emocionales. */
  emotionLayer: {
    weight: number
    weights: Partial<Record<string, number>>
    active: { clip: string; mode: 'sustain' | 'once' } | null
  } | null
  emotionClips: string[]
  state: string
  emotion: string
  emotionIntensity: number
  viseme: string | null
  visemeWeight: number
  visemeSource: string
  mouthOpen: number
  jawOpen: number
  activeClips: string[]
  quality: AnimationQuality
  qualityDowngraded: boolean
  dpr: number
  // Medido
  fps: number
  frameMs: number
  drawCalls: number
  triangles: number
  geometries: number
  textures: number
  // Calculado del modelo
  modelBytes: number
  modelTriangles: number
  bones: string[]
  morphTargets: string[]
  missingMorphs: string[]
  clips: { name: string; duration: number; tracks: number }[]
  boneMap: Record<string, string>
  gazeMode: string
  // Estimado
  estimatedGpuMb: number
  weights: Record<string, number>
  webgl: string | null
  motion: string
  paused: boolean
  modelKey: string
}

export const DEFAULT_STUDIO: StudioControls = {
  cameraPreset: 'medium',
  orbitYaw: 0,
  orbitPitch: 0,
  zoom: 1,
  lighting: 'calm',
  exposure: 1,
  keyLight: 1,
  fillLight: 1,
  rimLight: 1,
  ambientLight: 1,
  shadows: true,
  environment: 'consultation',
  background: '#1b1726',
  grid: false,
  wireframe: false,
  showSkeleton: false,
  paused: false,
  speed: 1,
  playClip: null,
  stopClipNonce: 0,
  expressionIntensity: 1,
  morphs: {},
  manualViseme: null,
  articulation: 1,
  autoBlink: true,
  blinkNonce: 0,
  breathing: true,
  autoQuality: false,
  simulateLoadError: false,
  loseContextNonce: 0,
  timelineNonce: 0,
  emotionClipsEnabled: true,
  emotionOnce: null,
  emotionStopNonce: 0,
}

interface EngineState {
  studio: StudioControls
  telemetry: Partial<AvatarTelemetry>
  setStudio: (patch: Partial<StudioControls>) => void
  resetStudio: () => void
  publish: (t: Partial<AvatarTelemetry>) => void
  clearTelemetry: () => void
}

export const useEngineStore = create<EngineState>()((set) => ({
  studio: DEFAULT_STUDIO,
  telemetry: {},
  setStudio: (patch) => set((s) => ({ studio: { ...s.studio, ...patch } })),
  resetStudio: () => set({ studio: DEFAULT_STUDIO }),
  publish: (t) => set((s) => ({ telemetry: { ...s.telemetry, ...t } })),
  clearTelemetry: () => set({ telemetry: {} }),
}))

/** Alias histórico (0.2.0): el modo de depuración de la sala usa el mismo store. */
export const useAvatarDebugStore = useEngineStore

/** Exporta la configuración del avatar en el Studio (JSON descargable). */
export function studioConfigJson(
  avatarId: string,
  quality: AnimationQuality,
  c: StudioControls,
  extra: Record<string, unknown> = {},
) {
  const {
    playClip: _p,
    stopClipNonce: _s,
    blinkNonce: _b,
    loseContextNonce: _l,
    timelineNonce: _t,
    simulateLoadError: _e,
    emotionOnce: _o,
    emotionStopNonce: _x,
    ...rest
  } = c
  return JSON.stringify({ format: 'teraph-avatar-config', version: 1, avatarId, quality, controls: rest, ...extra }, null, 2)
}
