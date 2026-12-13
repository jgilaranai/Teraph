import { beforeAll, describe, expect, it } from 'vitest'
import { readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as THREE from 'three'
import { ASSISTANT_MAP } from '@/config/assistants'
import { AvatarController } from '@/features/avatars/engine/AvatarController'
import { parseModel, type LoadedModel } from '@/features/avatars/engine/AssetManager'
import { EMOTION_CLIPS, REQUIRED_CLIPS } from '@/features/avatars/engine/animationPlan'
import { getAvatarDefinition, SOFIA_DEFINITION, SOFIA_V2_DEFINITION } from '@/features/avatars/engine/avatarRegistry'
import { EMOTION_HALF_LIFE, emotionOfClip, isReservedChannel } from '@/features/avatars/engine/EmotionClipController'
import { MODEL_LIMITS, validateModelFile } from '@/features/avatars/engine/modelValidation'
import { motionProfile } from '@/features/avatars/engine/PerformanceController'
import type { EngineInput } from '@/features/avatars/engine/types'
import { REQUIRED_MORPH_TARGETS } from '@/features/avatars/rig/blendshapes'
import type { AvatarEmotion } from '@/core/types'

/**
 * Sofía V3: carga del modelo, los 15 clips y la capa de clips emocionales.
 * Se ejecuta en Node, sin WebGL (el render real lo cubren los E2E).
 */

const FILE = fileURLToPath(new URL('../../public/models/Sofia-v3.glb', import.meta.url))
const V2_FILE = fileURLToPath(new URL('../../public/models/sofia.glb', import.meta.url))
const raw = readFileSync(FILE)
const BUFFER = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer

let v3: LoadedModel
beforeAll(async () => {
  v3 = await parseModel(BUFFER.slice(0), 'Sofia-v3.glb', 'test:v3')
})

const FULL = motionProfile('high', false)
const input = (o: Partial<EngineInput> = {}): EngineInput => ({
  state: 'idle',
  emotion: 'neutral',
  emotionIntensity: 0,
  speech: '',
  mouthOpen: 0,
  reactionId: 0,
  ...o,
})
const make = () => new AvatarController(v3.scene.clone(true), v3.animations, SOFIA_DEFINITION)
const step = (c: AvatarController, seconds: number, i: EngineInput, ov = {}) => {
  let f = c.update(1 / 60, i, FULL, ov)
  for (let n = 1; n < Math.round(seconds * 60); n++) f = c.update(1 / 60, i, FULL, ov)
  return f
}
const weightOf = (f: ReturnType<AvatarController['update']>, e: AvatarEmotion) => f.emotionLayer?.weights[e] ?? 0

describe('Sofía V3 · archivo y carga', () => {
  it('existe, pesa menos de 6 MB y pasa la validación de seguridad', () => {
    expect(statSync(FILE).size).toBeLessThan(6 * 1024 * 1024)
    const r = validateModelFile(BUFFER, 'Sofia-v3.glb')
    expect(r.errors).toEqual([])
    expect(r.ok).toBe(true)
  })

  it('contiene exactamente los 15 clips: 8 de estado y 7 emocionales', () => {
    const names = v3.animations.map((a) => a.name).sort()
    expect(names).toEqual([...REQUIRED_CLIPS, ...EMOTION_CLIPS].sort())
    expect(names).toHaveLength(15)
    for (const c of v3.animations) expect(c.duration, c.name).toBeGreaterThan(0.5)
  })

  it('tiene los 41 morph targets y los 9 huesos del contrato', () => {
    expect(v3.stats.morphTargets).toEqual(expect.arrayContaining([...REQUIRED_MORPH_TARGETS]))
    expect(v3.stats.bones.sort()).toEqual(['Head', 'Hips', 'Jaw', 'LeftEye', 'Neck', 'RightEye', 'Spine', 'Spine1', 'Spine2'])
  })

  it('el propio archivo lo declara provisional y la app también', () => {
    const meta = v3.scene.getObjectByName('Sofia_Placeholder')?.userData?.teraph
    expect(meta?.status).toBe('emotion-prototype-v3')
    expect(String(meta?.note)).toMatch(/provisional/i)
    expect(SOFIA_DEFINITION.status).toBe('placeholder')
    expect(ASSISTANT_MAP.sofia.avatar.model?.status).toBe('placeholder')
  })

  it('complejidad: dentro del límite del motor, pero por encima del presupuesto High de la especificación (documentado)', () => {
    expect(v3.stats.triangles).toBeLessThan(MODEL_LIMITS.maxTriangles)
    // AVATAR_SPECIFICATION §4 pide ≤ 40.000 en High para el modelo DEFINITIVO. V3 es un prototipo:
    // se registra el valor real para que el informe no lo oculte.
    expect(v3.stats.triangles).toBe(77_728)
  })
})

describe('Sofía V3 · registro y configuración (la V2 queda de respaldo)', () => {
  it('Sofía activa = V3; V2 sigue registrada como respaldo con su archivo intacto', () => {
    expect(getAvatarDefinition('sofia')).toBe(SOFIA_DEFINITION)
    expect(SOFIA_DEFINITION.model.url).toMatch(/models\/Sofia-v3\.glb$/)
    expect(SOFIA_DEFINITION.model.sizeBytes).toBe(BUFFER.byteLength)
    expect(SOFIA_DEFINITION.fallback.modelId).toBe('sofia-v2')
    expect(getAvatarDefinition('sofia-v2')).toBe(SOFIA_V2_DEFINITION)
    expect(SOFIA_V2_DEFINITION.model.url).toMatch(/models\/sofia\.glb$/)
    expect(SOFIA_V2_DEFINITION.model.sizeBytes).toBe(statSync(V2_FILE).size)
    expect(SOFIA_V2_DEFINITION.fallback.modelId).toBeUndefined() // V2 → SVG (sin bucles)
  })

  it('assistants.ts apunta a V3 y declara sus 15 animaciones', () => {
    const m = ASSISTANT_MAP.sofia.avatar.model!
    expect(m.url).toMatch(/models\/Sofia-v3\.glb$/)
    expect(m.animations).toHaveLength(15)
    expect(Object.values(SOFIA_DEFINITION.emotionClips ?? {}).sort()).toEqual([...EMOTION_CLIPS].sort())
  })
})

describe('Capa de clips emocionales', () => {
  it('detecta las 7 emociones y no mete sus clips en el mixer', () => {
    const c = make()
    expect(c.info.emotionClips.sort()).toEqual([...EMOTION_CLIPS].sort())
    expect([...c.animation.actions.keys()].some((n) => n.startsWith('emotion_'))).toBe(false)
    expect(c.animation.actions.size).toBe(8)
    c.dispose()
  })

  it('conecta con el motor emocional: la emoción activa sube su clip y se refleja en la cara', () => {
    const c = make()
    const f = step(c, 1.5, input({ emotion: 'warmth', emotionIntensity: 1 }))
    expect(weightOf(f, 'warmth')).toBeGreaterThan(0.9)
    expect(f.emotionLayer?.active).toMatchObject({ clip: 'emotion_warmth', mode: 'sustain' })
    expect(f.weights.mouthSmileLeft).toBeGreaterThan(0.5)
    c.dispose()
  })

  it('intensidad variable: 50 % → peso ≈ 0,5', () => {
    const c = make()
    const f = step(c, 3, input({ emotion: 'serious', emotionIntensity: 0.5 }))
    expect(weightOf(f, 'serious')).toBeCloseTo(0.5, 1)
    c.dispose()
  })

  it('transición suave entre emociones (sin saltos entre fotogramas)', () => {
    const c = make()
    step(c, 2, input({ emotion: 'warmth', emotionIntensity: 1 }))
    let prev = c.update(1 / 60, input({ emotion: 'concern', emotionIntensity: 1 }), FULL)
    let maxJump = 0
    let crossed = false
    for (let n = 0; n < 150; n++) {
      const f = c.update(1 / 60, input({ emotion: 'concern', emotionIntensity: 1 }), FULL)
      maxJump = Math.max(maxJump, Math.abs((f.weights.mouthSmileLeft ?? 0) - (prev.weights.mouthSmileLeft ?? 0)))
      if (weightOf(f, 'concern') > weightOf(f, 'warmth')) crossed = true
      prev = f
    }
    expect(crossed).toBe(true)
    expect(maxJump).toBeLessThan(0.08)
    expect(weightOf(prev, 'warmth')).toBeLessThan(0.15)
    c.dispose()
  })

  it('vuelta progresiva a neutral (más lenta que la entrada)', () => {
    const c = make()
    step(c, 2, input({ emotion: 'empathy', emotionIntensity: 1 }))
    const half = step(c, EMOTION_HALF_LIFE.fall, input())
    expect(weightOf(half, 'empathy')).toBeGreaterThan(0.35)
    expect(weightOf(half, 'empathy')).toBeLessThan(0.65)
    const later = step(c, 5, input())
    expect(later.emotionLayer?.weight).toBe(0)
    expect(later.emotionLayer?.active).toBeNull()
    c.dispose()
  })

  it('en estado de error manda el estado: la capa vuelve a neutral', () => {
    const c = make()
    step(c, 2, input({ emotion: 'warmth', emotionIntensity: 1 }))
    const f = step(c, 5, input({ state: 'error', emotion: 'warmth', emotionIntensity: 1 }))
    expect(f.emotionLayer?.weight).toBe(0)
    c.dispose()
  })

  it('«reproducir clip completo» sigue la envolvente del clip y termina solo', () => {
    const c = make()
    c.emotions.playOnce('attentive', 1)
    const start = c.update(1 / 60, input(), FULL)
    expect(start.emotionLayer?.active).toMatchObject({ clip: 'emotion_attentive', mode: 'once' })
    expect(start.weights.eyeWideLeft ?? 0).toBeLessThan(0.1)
    const peak = step(c, 1.2, input())
    expect(peak.weights.eyeWideLeft).toBeGreaterThan(0.3)
    const end = step(c, 2.2, input())
    expect(end.emotionLayer?.active).toBeNull()
    c.dispose()
  })
})

describe('Sin conflictos con parpadeo, mirada, respiración y labios', () => {
  it('el parpadeo incrustado en los clips se ignora (manda el BlinkController)', () => {
    const c = make()
    let maxBlink = 0
    c.emotions.playOnce('serious', 1) // trae eyeBlink = 1 a mitad de clip
    for (let n = 0; n < 200; n++) {
      const f = c.update(1 / 60, input(), FULL, { blink: false })
      maxBlink = Math.max(maxBlink, f.weights.eyeBlinkLeft ?? 0, f.weights.eyeBlinkRight ?? 0)
    }
    expect(maxBlink).toBe(0)
    c.dispose()
  })

  it('los ojos no los mueve la capa emocional (la mirada es del GazeController)', () => {
    const run = (emotionClips: boolean) => {
      const c = make()
      // Sin micro-sacádicos aleatorios (gaze: false) la comparación es exacta.
      const still = { ...FULL, gaze: false }
      const i = input({ emotion: 'curiosity', emotionIntensity: 1 })
      let f = c.update(1 / 60, i, still, { emotionClips })
      for (let n = 0; n < 90; n++) f = c.update(1 / 60, i, still, { emotionClips })
      const q = c.root.getObjectByName('LeftEye')!.quaternion.clone()
      c.dispose()
      return { q, f }
    }
    const withLayer = run(true)
    const without = run(false)
    expect(withLayer.f.emotionLayer?.weight).toBeGreaterThan(0.5)
    expect(withLayer.q.angleTo(without.q)).toBeLessThan(1e-6) // la capa emocional no toca los ojos
  })

  it('al hablar, los visemas mandan en la boca: sin jawOpen de la emoción y sonrisa atenuada', () => {
    const c = make()
    const speech = 'Hola, vamos a respirar despacio juntas, inhala y suelta el aire.'
    let maxViseme = 0
    let f = c.update(1 / 60, input({ state: 'speaking', speech, emotion: 'warmth', emotionIntensity: 1 }), FULL)
    for (let n = 0; n < 90; n++) {
      f = c.update(1 / 60, input({ state: 'speaking', speech, emotion: 'warmth', emotionIntensity: 1 }), FULL)
      maxViseme = Math.max(maxViseme, f.visemeWeight)
    }
    expect(maxViseme).toBeGreaterThan(0.3)
    const idle = make()
    const fi = step(idle, 1.5, input({ emotion: 'warmth', emotionIntensity: 1 }))
    expect(f.weights.mouthSmileLeft ?? 0).toBeLessThan(fi.weights.mouthSmileLeft ?? 0)
    c.dispose()
    idle.dispose()
  })

  it('la respiración (clip base) sigue activa con una emoción encima', () => {
    const c = make()
    const f = step(c, 1, input({ emotion: 'calm', emotionIntensity: 1 }))
    expect(f.activeClips).toContain('idle_breathe')
    c.dispose()
  })

  it('canales reservados y nombres de clip', () => {
    expect(isReservedChannel('eyeBlinkLeft', false)).toBe(true)
    expect(isReservedChannel('eyeLookInRight', false)).toBe(true)
    expect(isReservedChannel('viseme_aa', false)).toBe(true)
    expect(isReservedChannel('jawOpen', true)).toBe(true)
    expect(isReservedChannel('jawOpen', false)).toBe(false)
    expect(isReservedChannel('browInnerUp', true)).toBe(false)
    expect(emotionOfClip('emotion_warmth')).toBe('warmth')
    expect(emotionOfClip('emotion_angry')).toBeNull()
    expect(emotionOfClip('idle_breathe')).toBeNull()
  })

  it('reset vuelve todo a neutral al instante', () => {
    const c = make()
    step(c, 2, input({ emotion: 'warmth', emotionIntensity: 1 }))
    c.reset()
    const f = c.update(1 / 60, input(), FULL)
    expect(f.emotionLayer?.weight).toBe(0)
    expect(c.root.getObjectByName('Head')!.quaternion.angleTo(new THREE.Quaternion())).toBeLessThan(0.2)
    c.dispose()
  })
})
