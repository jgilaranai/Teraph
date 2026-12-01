import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { dampSigned, dampValue, dampWeights, HALF_LIFE } from '@/features/avatars/engine/damping'
import { BlinkController } from '@/features/avatars/engine/BlinkController'
import { VisemeScheduler } from '@/features/avatars/engine/visemeScheduler'
import { overlayClipFor, planTransition, REQUIRED_CLIPS } from '@/features/avatars/engine/animationPlan'
import { clampDpr, FpsGovernor, motionProfile, QUALITY_PROFILES } from '@/features/avatars/engine/PerformanceController'
import { disposeObject3D } from '@/features/avatars/engine/resources'
import { gazeFromExpression, MAX_EYE_PITCH, MAX_EYE_YAW } from '@/features/avatars/engine/GazeController'
import { canUseThree } from '@/features/avatars/AvatarEngine'
import { resolveExpression } from '@/features/avatars/expression'
import { expressionToBlendshapes } from '@/features/avatars/rig/blendshapes'
import type { AvatarState } from '@/core/types'

describe('Interpolación de expresiones', () => {
  it('converge al objetivo sin sobrepasarlo y sin salir de [0, 1]', () => {
    let v = 0
    const seen: number[] = []
    for (let i = 0; i < 120; i++) {
      v = dampValue(v, 1, 1 / 60, HALF_LIFE.expression)
      seen.push(v)
    }
    expect(seen.every((x, i) => x >= 0 && x <= 1 && (i === 0 || x >= seen[i - 1]!))).toBe(true)
    expect(v).toBeGreaterThan(0.97)
  })

  it('es independiente del framerate (30 vs 120 FPS llegan al mismo punto)', () => {
    let a = 0
    let b = 0
    for (let i = 0; i < 30; i++) a = dampValue(a, 1, 1 / 30, 0.2)
    for (let i = 0; i < 120; i++) b = dampValue(b, 1, 1 / 120, 0.2)
    expect(Math.abs(a - b)).toBeLessThan(1e-6)
  })

  it('tras una vida media recorre la mitad de la distancia', () => {
    expect(dampValue(0, 1, 0.22, 0.22)).toBeCloseTo(0.5, 5)
    expect(dampSigned(0, -0.4, 0.35, 0.35)).toBeCloseTo(-0.2, 5)
  })

  it('las transiciones de emoción son suaves: un cambio brusco no salta en un fotograma', () => {
    const from = expressionToBlendshapes(resolveExpression('idle', 'neutral', 0)).weights
    const to = expressionToBlendshapes(resolveExpression('idle', 'warmth', 1)).weights
    const next = dampWeights(from, to, 1 / 60, HALF_LIFE.expression)
    const jump = Math.abs(next.mouthSmileLeft! - from.mouthSmileLeft)
    expect(jump).toBeLessThan(Math.abs(to.mouthSmileLeft - from.mouthSmileLeft) * 0.1)
  })
})

describe('Parpadeo procedural', () => {
  it('parpadea cada 3–6 s y el cierre dura ~120 ms', () => {
    const blink = new BlinkController(() => 0) // intervalo mínimo: 3 s
    let firstClosed = -1
    let closedFrames = 0
    for (let i = 0; i < 60 * 5; i++) {
      const w = blink.update(1 / 60)
      if (w > 0) {
        if (firstClosed < 0) firstClosed = i / 60
        closedFrames++
      }
    }
    expect(firstClosed).toBeGreaterThanOrEqual(2.9)
    expect(firstClosed).toBeLessThan(3.2)
    expect(closedFrames).toBeGreaterThan(3)
    expect(closedFrames).toBeLessThan(10)
  })

  it('trigger() fuerza un parpadeo inmediato (Avatar Lab)', () => {
    const blink = new BlinkController(() => 0.99)
    blink.trigger()
    expect(blink.update(0.06)).toBeGreaterThan(0.9)
  })
})

describe('Visemas desde texto (aproximación)', () => {
  it('encola solo el texto nuevo del streaming y lo reproduce en orden', () => {
    const s = new VisemeScheduler(10)
    s.feed('Ho')
    s.feed('Hola')
    const seq: string[] = []
    for (let i = 0; i < 6; i++) {
      const f = s.update(0.1)
      if (f.viseme) seq.push(f.viseme)
    }
    expect(seq.slice(0, 3)).toEqual(['viseme_O', 'viseme_DD', 'viseme_aa'])
  })

  it('el peso entra y sale con fundido (nunca salta a 1 de golpe)', () => {
    const s = new VisemeScheduler(10, 0.35)
    s.feed('aaaa')
    const first = s.update(0.1) // entra el primer visema
    const early = s.update(0.005)
    expect(first.viseme).toBe('viseme_aa')
    expect(early.weight).toBeLessThan(0.3)
    const mid = s.update(0.045)
    expect(mid.weight).toBeGreaterThan(0.9)
  })

  it('un texto más corto (respuesta nueva) reinicia la cola', () => {
    const s = new VisemeScheduler()
    s.feed('Una respuesta larga')
    s.feed('Otra')
    expect(s.update(1 / 12).viseme).toBe('viseme_O')
  })
})

describe('Máquina de estados de animación', () => {
  it('cada estado tiene su capa y todos los clips existen en la especificación', () => {
    const states: AvatarState[] = ['idle', 'listening', 'thinking', 'speaking', 'error']
    for (const s of states) {
      const clip = overlayClipFor(s)
      if (clip) expect(REQUIRED_CLIPS).toContain(clip)
    }
    expect(overlayClipFor('idle')).toBeNull()
    expect(overlayClipFor('thinking')).toBe('think_look')
  })

  it('hablar alterna entre tres gestos', () => {
    expect(new Set([0, 1, 2].map((v) => overlayClipFor('speaking', v))).size).toBe(3)
  })

  it('las transiciones hacen fundido de 0,35 s y no hacen nada si el clip no cambia', () => {
    expect(planTransition('idle', 'listening')).toEqual({ fadeOut: null, fadeIn: 'listen_lean', duration: 0.35 })
    expect(planTransition('listening', 'thinking')).toEqual({ fadeOut: 'listen_lean', fadeIn: 'think_look', duration: 0.35 })
    expect(planTransition('idle', 'idle').duration).toBe(0)
  })
})

describe('Calidad, rendimiento y movimiento reducido', () => {
  it('movimiento reducido = solo parpadeo y labios', () => {
    expect(motionProfile('high', true)).toEqual({
      breathing: false,
      gestures: false,
      idleSway: false,
      nod: false,
      blink: true,
      lipSync: true,
      gaze: false, // sin micro-sacádicos ni seguimiento de mirada
    })
    expect(motionProfile('low', false).breathing).toBe(false)
    expect(motionProfile('low', false).gaze).toBe(true) // Low sin movimiento reducido: la mirada se mantiene
    expect(motionProfile('high', false).gestures).toBe(true)
  })

  it('limita la resolución de render por calidad', () => {
    expect(clampDpr(3, 'high')).toBe(QUALITY_PROFILES.high.maxDpr)
    expect(clampDpr(3, 'medium')).toBe(1.5)
    expect(clampDpr(2, 'low')).toBe(1)
    expect(clampDpr(0, 'high')).toBe(1)
  })

  it('baja la calidad si los FPS son insuficientes y nunca sube sola', () => {
    const g = new FpsGovernor()
    let decision = null
    for (let i = 0; i < 100 && !decision; i++) decision = g.sample(1 / 30, 'high') // 30 FPS
    expect(decision).toBe('medium')
    const ok = new FpsGovernor()
    let none = null
    for (let i = 0; i < 400; i++) none = none ?? ok.sample(1 / 60, 'medium') // 60 FPS
    expect(none).toBeNull()
  })

  it('ignora saltos de tiempo grandes (pestaña oculta) al medir', () => {
    const g = new FpsGovernor()
    expect(g.sample(5, 'high')).toBeNull()
  })
})

describe('Mirada', () => {
  it('pensar mira hacia arriba y nunca supera los límites', () => {
    const think = gazeFromExpression(resolveExpression('thinking', 'neutral', 0))
    expect(think.pitch).toBeLessThan(0)
    const extreme = gazeFromExpression({ lookX: 99, lookY: -99 }, { x: 1, y: -1 })
    expect(Math.abs(extreme.yaw)).toBeLessThanOrEqual(MAX_EYE_YAW)
    expect(Math.abs(extreme.pitch)).toBeLessThanOrEqual(MAX_EYE_PITCH)
  })
})

describe('Gestión de recursos WebGL', () => {
  it('libera geometrías, materiales y texturas una sola vez aunque estén compartidos', () => {
    const geo = new THREE.BoxGeometry()
    const tex = new THREE.Texture()
    const mat = new THREE.MeshStandardMaterial({ map: tex })
    const root = new THREE.Group()
    root.add(
      new THREE.Mesh(geo, mat),
      new THREE.Mesh(geo, mat),
      new THREE.Mesh(new THREE.SphereGeometry(), new THREE.MeshBasicMaterial()),
    )
    const spies = [vi.spyOn(geo, 'dispose'), vi.spyOn(mat, 'dispose'), vi.spyOn(tex, 'dispose')]
    const report = disposeObject3D(root)
    expect(report).toEqual({ geometries: 2, materials: 2, textures: 1 })
    spies.forEach((s) => expect(s).toHaveBeenCalledTimes(1))
  })
})

describe('Decisión 3D / SVG (fallback)', () => {
  const base = {
    renderer: 'three' as const,
    decorative: false,
    hasModel: true,
    webgl: 'webgl2' as 'webgl2' | 'webgl' | null,
    failed: false,
  }
  it('usa 3D solo si se pide, no es miniatura, hay modelo, hay WebGL y no ha fallado', () => {
    expect(canUseThree(base)).toBe(true)
    expect(canUseThree({ ...base, renderer: 'svg' })).toBe(false)
    expect(canUseThree({ ...base, decorative: true })).toBe(false) // tarjetas y menú: siempre SVG
    expect(canUseThree({ ...base, hasModel: false })).toBe(false) // los otros cinco especialistas
    expect(canUseThree({ ...base, webgl: null })).toBe(false)
    expect(canUseThree({ ...base, failed: true })).toBe(false)
  })
  it('«automático» exige WebGL2 y un equipo no muy modesto; «3D» lo intenta con cualquier WebGL', () => {
    const auto = { ...base, renderer: 'auto' as const }
    expect(canUseThree({ ...auto, cores: 8, memoryGb: 8 })).toBe(true)
    expect(canUseThree({ ...auto, webgl: 'webgl' })).toBe(false)
    expect(canUseThree({ ...auto, cores: 2 })).toBe(false)
    expect(canUseThree({ ...auto, memoryGb: 2 })).toBe(false)
    expect(canUseThree({ ...auto, saveData: true })).toBe(false)
    expect(canUseThree({ ...base, webgl: 'webgl', cores: 2 })).toBe(true)
  })
})
