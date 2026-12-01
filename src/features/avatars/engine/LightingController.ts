import type { AnimationQuality } from '@/core/types'
import type { LightingPresetId } from './types'

/**
 * LightingController: esquemas de luz de tres puntos (principal, relleno, contraluz) +
 * ambiental, con exposición y sombras según la calidad. Estética cinematográfica
 * estilizada; nada de hiperrealismo. Lógica pura: el renderizador solo la aplica.
 */

export interface LightSpec {
  color: string
  intensity: number
  position: [number, number, number]
}

export interface LightingRig {
  label: string
  key: LightSpec
  fill: LightSpec
  rim: LightSpec
  ambient: { sky: string; ground: string; intensity: number }
  exposure: number
}

export const LIGHTING_PRESETS: Record<LightingPresetId, LightingRig> = {
  calm: {
    label: 'Cálida (consulta)',
    key: { color: '#ffd6b0', intensity: 2.3, position: [1.2, 2.3, 1.6] },
    fill: { color: '#ffe6d6', intensity: 1.3, position: [-0.6, 1.25, 2.0] },
    rim: { color: '#b7a6ff', intensity: 2.2, position: [-1.5, 2.0, -1.3] },
    ambient: { sky: '#fff1e6', ground: '#6a5577', intensity: 1.2 },
    exposure: 1,
  },
  neutral: {
    label: 'Neutra',
    key: { color: '#ffffff', intensity: 2.0, position: [1.2, 2.3, 1.6] },
    fill: { color: '#ffffff', intensity: 0.6, position: [-0.6, 1.25, 2.0] },
    rim: { color: '#ffffff', intensity: 1.0, position: [-1.5, 2.0, -1.3] },
    ambient: { sky: '#ffffff', ground: '#555566', intensity: 1.0 },
    exposure: 1,
  },
  contrast: {
    label: 'Contraste',
    key: { color: '#ffcf9e', intensity: 3.2, position: [1.4, 2.2, 1.2] },
    fill: { color: '#8f86c8', intensity: 0.15, position: [-0.8, 1.2, 2.0] },
    rim: { color: '#9d86ff', intensity: 3.0, position: [-1.5, 2.1, -1.2] },
    ambient: { sky: '#d8d0ff', ground: '#1a1530', intensity: 0.5 },
    exposure: 0.95,
  },
  studio: {
    label: 'Estudio (inspección)',
    key: { color: '#ffffff', intensity: 2.4, position: [1.5, 2.5, 2.0] },
    fill: { color: '#e8eeff', intensity: 1.1, position: [-1.6, 1.6, 1.8] },
    rim: { color: '#ffffff', intensity: 1.6, position: [0, 2.4, -2.0] },
    ambient: { sky: '#ffffff', ground: '#40404a', intensity: 0.9 },
    exposure: 1,
  },
}

export interface LightingOverrides {
  exposure?: number
  /** Multiplicadores 0..2 por luz. */
  key?: number
  fill?: number
  rim?: number
  ambient?: number
  shadows?: boolean
}

export interface ResolvedLighting extends LightingRig {
  shadows: { enabled: boolean; mapSize: number; soft: boolean }
}

/** Esquema final para una calidad: en Low se simplifica (sin contraluz ni sombras). */
export function resolveLighting(
  preset: LightingPresetId,
  quality: AnimationQuality,
  o: LightingOverrides = {},
): ResolvedLighting {
  const base = LIGHTING_PRESETS[preset]
  const m = (spec: LightSpec, k = 1): LightSpec => ({ ...spec, intensity: spec.intensity * Math.max(0, Math.min(2, k)) })
  const shadowsAllowed = quality !== 'low'
  return {
    ...base,
    key: m(base.key, o.key),
    fill: m(base.fill, o.fill),
    rim: quality === 'low' ? { ...base.rim, intensity: 0 } : m(base.rim, o.rim),
    ambient: {
      ...base.ambient,
      intensity: base.ambient.intensity * Math.max(0, Math.min(2, o.ambient ?? 1)) * (quality === 'low' ? 1.25 : 1),
    },
    exposure: Math.max(0.3, Math.min(2.5, o.exposure ?? base.exposure)),
    shadows: {
      enabled: shadowsAllowed && (o.shadows ?? true),
      mapSize: quality === 'high' ? 1024 : 512,
      soft: quality === 'high',
    },
  }
}
