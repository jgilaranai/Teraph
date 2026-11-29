import { create } from 'zustand'
import type { AnimationQuality } from '@/core/types'
import type { Viseme } from '../rig/blendshapes'

export type LightingPreset = 'calm' | 'neutral' | 'contrast'
export type CameraFraming = 'bust' | 'portrait'

/**
 * Controles del Avatar Lab (solo desarrollo). El motor los lee en cada fotograma con
 * getState(), sin provocar renders de React.
 */
export interface AvatarLabControls {
  lighting: LightingPreset
  framing: CameraFraming
  cameraDistance: number // multiplicador 0.6..1.6
  cameraHeight: number // desplazamiento (m) −0.15..0.15
  cameraYaw: number // grados −40..40
  manualViseme: Viseme | null
  playClip: { name: string; nonce: number } | null
  blinkNonce: number
  autoBlink: boolean
  simulateLoadError: boolean
  autoQuality: boolean
}

/** Telemetría publicada por el motor (~4 Hz) para el modo de depuración y las métricas. */
export interface AvatarTelemetry {
  renderer: 'three' | 'svg'
  fallbackReason: string | null
  state: string
  emotion: string
  emotionIntensity: number
  viseme: string | null
  visemeWeight: number
  mouthOpen: number
  jawOpen: number
  activeClips: string[]
  quality: AnimationQuality
  qualityDowngraded: boolean
  dpr: number
  fps: number
  frameMs: number
  drawCalls: number
  triangles: number
  geometries: number
  textures: number
  webgl: string | null
  motion: string
  paused: boolean
}

export const DEFAULT_LAB: AvatarLabControls = {
  lighting: 'calm',
  framing: 'bust',
  cameraDistance: 1,
  cameraHeight: 0,
  cameraYaw: 0,
  manualViseme: null,
  playClip: null,
  blinkNonce: 0,
  autoBlink: true,
  simulateLoadError: false,
  autoQuality: true,
}

interface DebugState {
  lab: AvatarLabControls
  telemetry: Partial<AvatarTelemetry>
  setLab: (patch: Partial<AvatarLabControls>) => void
  resetLab: () => void
  publish: (t: Partial<AvatarTelemetry>) => void
}

export const useAvatarDebugStore = create<DebugState>()((set) => ({
  lab: DEFAULT_LAB,
  telemetry: {},
  setLab: (patch) => set((s) => ({ lab: { ...s.lab, ...patch } })),
  resetLab: () => set({ lab: DEFAULT_LAB }),
  publish: (t) => set((s) => ({ telemetry: { ...s.telemetry, ...t } })),
}))
