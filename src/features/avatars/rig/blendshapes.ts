import type { Expr } from '../expression'

/**
 * Preparación del rig 3D (fase 02). Sin dependencias de Three.js.
 *
 * Convención de nombres:
 * - Expresión: subconjunto de los 52 blendshapes de ARKit (estándar de facto; lo
 *   exportan Blender, Reallusion, VRoid, Ready-made rigs…).
 * - Lip-sync: 15 visemas de Oculus/Meta (`viseme_*`).
 * Ver AVATAR_SPECIFICATION.md §5.
 */
export const EXPRESSION_BLENDSHAPES = [
  'browInnerUp',
  'browDownLeft',
  'browDownRight',
  'browOuterUpLeft',
  'browOuterUpRight',
  'eyeBlinkLeft',
  'eyeBlinkRight',
  'eyeSquintLeft',
  'eyeSquintRight',
  'eyeWideLeft',
  'eyeWideRight',
  'eyeLookUpLeft',
  'eyeLookUpRight',
  'eyeLookDownLeft',
  'eyeLookDownRight',
  'eyeLookInLeft',
  'eyeLookOutRight',
  'eyeLookOutLeft',
  'eyeLookInRight',
  'cheekSquintLeft',
  'cheekSquintRight',
  'mouthSmileLeft',
  'mouthSmileRight',
  'mouthFrownLeft',
  'mouthFrownRight',
  'jawOpen',
] as const

export type ExpressionBlendshape = (typeof EXPRESSION_BLENDSHAPES)[number]

export const VISEMES = [
  'viseme_sil',
  'viseme_PP',
  'viseme_FF',
  'viseme_TH',
  'viseme_DD',
  'viseme_kk',
  'viseme_CH',
  'viseme_SS',
  'viseme_nn',
  'viseme_RR',
  'viseme_aa',
  'viseme_E',
  'viseme_I',
  'viseme_O',
  'viseme_U',
] as const

export type Viseme = (typeof VISEMES)[number]

/** Morph targets que el modelo GLB de cada personaje DEBE incluir. */
export const REQUIRED_MORPH_TARGETS: readonly string[] = [...EXPRESSION_BLENDSHAPES, ...VISEMES]

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/** Huesos que se animan por código además de los blendshapes. */
export interface HeadPose {
  /** grados, + = inclinación a la derecha del personaje */
  roll: number
  /** desplazamiento vertical normalizado (asentimiento) */
  nod: number
}

/**
 * Traduce el estado facial (renderer-agnóstico) a pesos de blendshape 0..1
 * y a la pose de cabeza. Es la misma información que hoy dibuja el SVG.
 */
export function expressionToBlendshapes(e: Expr): { weights: Record<ExpressionBlendshape, number>; head: HeadPose } {
  const w = Object.fromEntries(EXPRESSION_BLENDSHAPES.map((k) => [k, 0])) as Record<ExpressionBlendshape, number>

  // Cejas: browLift negativo = subir (unidades SVG ≈ píxeles, ±5).
  const lift = clamp01(-e.browLift / 5)
  const lower = clamp01(e.browLift / 3)
  w.browOuterUpLeft = lift
  w.browOuterUpRight = clamp01(lift + -e.browAsym / 5)
  w.browInnerUp = clamp01(e.browTilt / 5 + lift * 0.4)
  w.browDownLeft = clamp01(-e.browTilt / 3) + lower
  w.browDownRight = w.browDownLeft

  // Ojos: apertura relativa (1 = neutro) y «ojos que sonríen».
  w.eyeWideLeft = w.eyeWideRight = clamp01((e.eyeOpen - 1) / 0.1)
  const closing = clamp01((1 - e.eyeOpen) / 0.2)
  w.eyeSquintLeft = w.eyeSquintRight = clamp01(e.eyeSquint + closing * 0.5)
  w.cheekSquintLeft = w.cheekSquintRight = clamp01(e.eyeSquint * 0.8 + e.blush * 3)

  // Mirada (unidades SVG ±4).
  w.eyeLookUpLeft = w.eyeLookUpRight = clamp01(-e.lookY / 4)
  w.eyeLookDownLeft = w.eyeLookDownRight = clamp01(e.lookY / 4)
  w.eyeLookOutLeft = w.eyeLookInRight = clamp01(-e.lookX / 4)
  w.eyeLookInLeft = w.eyeLookOutRight = clamp01(e.lookX / 4)

  // Boca: smile -1..1 (negativo = tristeza/preocupación).
  w.mouthSmileLeft = w.mouthSmileRight = clamp01(e.smile)
  w.mouthFrownLeft = w.mouthFrownRight = clamp01(-e.smile)

  for (const k of EXPRESSION_BLENDSHAPES) w[k] = Math.round(clamp01(w[k]) * 1000) / 1000
  return { weights: w, head: { roll: e.headRotate, nod: e.headY } }
}

/**
 * Aproximación de visemas a partir de texto en español (sin audio).
 * Sirve para el lip-sync de la fase 3D mientras no haya audio real; con audio
 * (TTS/Realtime) se sustituirá por visemas temporizados del motor de voz.
 */
export function textToVisemes(text: string): Viseme[] {
  const t = text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  const out: Viseme[] = []
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!
    const next = t[i + 1]
    let v: Viseme | null = null
    if (c === 'c' && next === 'h') {
      v = 'viseme_CH'
      i++
    } else if (c === 'l' && next === 'l') {
      v = 'viseme_CH'
      i++
    } else if (c === 'r' && next === 'r') {
      v = 'viseme_RR'
      i++
    } else if ('a'.includes(c)) v = 'viseme_aa'
    else if ('e'.includes(c)) v = 'viseme_E'
    else if ('iy'.includes(c)) v = 'viseme_I'
    else if ('o'.includes(c)) v = 'viseme_O'
    else if ('u'.includes(c)) v = 'viseme_U'
    else if ('pbm'.includes(c)) v = 'viseme_PP'
    else if ('fv'.includes(c)) v = 'viseme_FF'
    else if ('z'.includes(c)) v = 'viseme_TH'
    else if ('tdl'.includes(c)) v = 'viseme_DD'
    else if ('kgjqx'.includes(c)) v = 'viseme_kk'
    else if ('sc'.includes(c)) v = 'viseme_SS'
    else if ('nñ'.includes(c)) v = 'viseme_nn'
    else if ('r'.includes(c)) v = 'viseme_RR'
    else if (/\s|[.,;:!?]/.test(c)) v = 'viseme_sil'
    if (v && !(v === 'viseme_sil' && out[out.length - 1] === 'viseme_sil')) out.push(v)
  }
  return out
}
