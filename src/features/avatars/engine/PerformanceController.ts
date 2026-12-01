import type { AnimationQuality } from '@/core/types'
import type { MotionFlags } from './types'

/** Presupuestos de render por calidad (AVATAR_SPECIFICATION §8). */
export interface QualityProfile {
  /** Límite superior de devicePixelRatio. */
  maxDpr: number
  antialias: boolean
  /** Elementos de entorno 3D (bokeh) para dar profundidad. */
  ambientDepth: boolean
}

export const QUALITY_PROFILES: Record<AnimationQuality, QualityProfile> = {
  high: { maxDpr: 2, antialias: true, ambientDepth: true },
  medium: { maxDpr: 1.5, antialias: true, ambientDepth: true },
  low: { maxDpr: 1, antialias: false, ambientDepth: false },
}

/** Qué movimiento se permite. Movimiento reducido = solo parpadeo y labios. */
export type MotionProfile = MotionFlags

export function motionProfile(quality: AnimationQuality, reducedMotion: boolean): MotionProfile {
  if (reducedMotion || quality === 'low') {
    return { breathing: false, gestures: false, idleSway: false, nod: false, blink: true, lipSync: true, gaze: !reducedMotion }
  }
  return { breathing: true, gestures: true, idleSway: quality === 'high', nod: true, blink: true, lipSync: true, gaze: true }
}

export const clampDpr = (deviceDpr: number, quality: AnimationQuality) =>
  Math.max(1, Math.min(deviceDpr || 1, QUALITY_PROFILES[quality].maxDpr))

/**
 * Gobernador de rendimiento: si la media de FPS cae por debajo del umbral durante
 * `window` segundos, recomienda bajar un nivel. Nunca sube solo (evita oscilaciones).
 */
export class FpsGovernor {
  private samples: number[] = []
  private elapsed = 0
  private cooldown = 0
  constructor(
    private readonly thresholds: Record<'high' | 'medium', number> = { high: 45, medium: 40 },
    private readonly window = 3,
  ) {}

  /** Registra un fotograma; devuelve la calidad recomendada si hay que bajar, o null. */
  sample(dt: number, quality: AnimationQuality): AnimationQuality | null {
    if (dt <= 0 || dt > 1) return null // pestaña en segundo plano, pausa…
    if (this.cooldown > 0) {
      this.cooldown -= dt
      return null
    }
    this.samples.push(1 / dt)
    this.elapsed += dt
    if (this.elapsed < this.window) return null
    const avg = this.samples.reduce((a, b) => a + b, 0) / this.samples.length
    this.samples = []
    this.elapsed = 0
    if (quality === 'high' && avg < this.thresholds.high) return this.down('medium')
    if (quality === 'medium' && avg < this.thresholds.medium) return this.down('low')
    return null
  }

  private down(q: AnimationQuality) {
    this.cooldown = this.window // margen para que el cambio surta efecto
    return q
  }
}

/** Media móvil de FPS para mostrar métricas (no decide nada). */
export class FpsMeter {
  private frames = 0
  private time = 0
  fps = 0
  frameMs = 0
  update(dt: number) {
    this.frames++
    this.time += dt
    if (this.time >= 0.5) {
      this.fps = this.frames / this.time
      this.frameMs = (this.time / this.frames) * 1000
      this.frames = 0
      this.time = 0
    }
  }
}

/* ───────────── Decisión de renderizador y métricas ───────────── */

export type RendererPreference = 'auto' | 'three' | 'svg'

export interface DeviceCapabilities {
  webgl: 'webgl2' | 'webgl' | null
  /** navigator.hardwareConcurrency (núcleos lógicos), si se conoce. */
  cores?: number
  /** navigator.deviceMemory (GB, solo algunos navegadores), si se conoce. */
  memoryGb?: number
  saveData?: boolean
}

/**
 * ¿Usar 3D? «auto» exige WebGL2 y un equipo no muy modesto (o ahorro de datos desactivado);
 * «three» lo intenta siempre que haya WebGL; «svg» nunca. Pura (testeable).
 */
export function chooseRenderer(pref: RendererPreference, caps: DeviceCapabilities): 'three' | 'svg' {
  if (pref === 'svg' || !caps.webgl) return 'svg'
  if (pref === 'three') return 'three'
  if (caps.webgl !== 'webgl2' || caps.saveData) return 'svg'
  if (caps.cores !== undefined && caps.cores < 4) return 'svg'
  if (caps.memoryGb !== undefined && caps.memoryGb < 4) return 'svg'
  return 'three'
}

/** Calidad inicial recomendada según el equipo (solo una pista: el gobernador ajusta después). */
export function suggestQuality(caps: DeviceCapabilities, requested: AnimationQuality): AnimationQuality {
  if ((caps.cores ?? 8) < 6 || (caps.memoryGb ?? 8) < 6) return requested === 'high' ? 'medium' : requested
  return requested
}

export function readDeviceCapabilities(webgl: DeviceCapabilities['webgl']): DeviceCapabilities {
  const nav = (typeof navigator !== 'undefined' ? navigator : {}) as Navigator & {
    deviceMemory?: number
    connection?: { saveData?: boolean }
  }
  return { webgl, cores: nav.hardwareConcurrency, memoryGb: nav.deviceMemory, saveData: nav.connection?.saveData }
}

/** Métricas de render MEDIDAS (no estimadas) en el dispositivo actual. */
export interface RenderMetrics {
  fps: number
  frameMs: number
  drawCalls: number
  triangles: number
  geometries: number
  textures: number
}

/**
 * PerformanceController: mide FPS y tiempo por fotograma, lee las estadísticas del renderer
 * y recomienda bajar la calidad si el rendimiento cae (nunca la sube solo).
 */
export class PerformanceController {
  readonly meter = new FpsMeter()
  readonly governor = new FpsGovernor()

  /** Devuelve la calidad a la que bajar, o null. */
  frame(dt: number, quality: AnimationQuality, auto: boolean): AnimationQuality | null {
    this.meter.update(dt)
    return auto ? this.governor.sample(dt, quality) : null
  }

  metrics(info: {
    render: { calls: number; triangles: number }
    memory: { geometries: number; textures: number }
  }): RenderMetrics {
    return {
      fps: Math.round(this.meter.fps),
      frameMs: Math.round(this.meter.frameMs * 10) / 10,
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
    }
  }
}
