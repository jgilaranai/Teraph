import { describe, expect, it } from 'vitest'
import { EXPRESSIONS, EMOTION_TARGETS, resolveExpression } from '@/features/avatars/expression'
import {
  EXPRESSION_BLENDSHAPES,
  REQUIRED_MORPH_TARGETS,
  VISEMES,
  expressionToBlendshapes,
  textToVisemes,
} from '@/features/avatars/rig/blendshapes'
import type { AvatarEmotion, AvatarState } from '@/core/types'

const STATES = Object.keys(EXPRESSIONS) as AvatarState[]
const EMOTIONS = Object.keys(EMOTION_TARGETS) as AvatarEmotion[]

describe('Rig 3D · blendshapes', () => {
  it('todas las combinaciones estado × emoción producen pesos válidos (0..1)', () => {
    for (const s of STATES)
      for (const em of EMOTIONS)
        for (const i of [0, 0.5, 1]) {
          const { weights } = expressionToBlendshapes(resolveExpression(s, em, i))
          for (const k of EXPRESSION_BLENDSHAPES) {
            expect(weights[k]).toBeGreaterThanOrEqual(0)
            expect(weights[k]).toBeLessThanOrEqual(1)
          }
        }
  })

  it('la calidez sonríe con los ojos; la preocupación sube el interior de las cejas', () => {
    const warm = expressionToBlendshapes(resolveExpression('idle', 'warmth', 1)).weights
    const neutral = expressionToBlendshapes(resolveExpression('idle', 'neutral', 0)).weights
    expect(warm.mouthSmileLeft).toBeGreaterThan(neutral.mouthSmileLeft)
    expect(warm.eyeSquintLeft).toBeGreaterThan(0.3)
    const concern = expressionToBlendshapes(resolveExpression('idle', 'concern', 1)).weights
    expect(concern.browInnerUp).toBeGreaterThan(0.5)
  })

  it('en error la emoción no se aplica (manda el estado)', () => {
    expect(resolveExpression('error', 'warmth', 1)).toEqual(EXPRESSIONS.error)
  })

  it('pensando, la mirada no la cambia la emoción', () => {
    const e = resolveExpression('thinking', 'empathy', 1)
    expect(e.lookY).toBe(EXPRESSIONS.thinking.lookY)
    expect(expressionToBlendshapes(e).weights.eyeLookUpLeft).toBeGreaterThan(0.5)
  })

  it('el modelo debe declarar 26 blendshapes de expresión y 15 visemas', () => {
    expect(EXPRESSION_BLENDSHAPES).toHaveLength(26)
    expect(VISEMES).toHaveLength(15)
    expect(new Set(REQUIRED_MORPH_TARGETS).size).toBe(41)
  })
})

describe('Rig 3D · visemas desde texto', () => {
  it('convierte español a visemas conocidos', () => {
    expect(textToVisemes('Hola, Sofía')).toEqual([
      'viseme_O',
      'viseme_DD',
      'viseme_aa',
      'viseme_sil',
      'viseme_SS',
      'viseme_O',
      'viseme_FF',
      'viseme_I',
      'viseme_aa',
    ])
  })
  it('agrupa dígrafos (ch, ll, rr) y no repite silencios', () => {
    expect(textToVisemes('chorro  llama')).toEqual([
      'viseme_CH',
      'viseme_O',
      'viseme_RR',
      'viseme_O',
      'viseme_sil',
      'viseme_CH',
      'viseme_aa',
      'viseme_PP',
      'viseme_aa',
    ])
  })
})
