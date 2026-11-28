import type { AvatarEmotion, AvatarState } from '@/core/types'

/**
 * Estado facial independiente del renderizador.
 * Lo usan el renderizador SVG actual y, en la fase 3D, el mapeo a blendshapes
 * (ver rig/blendshapes.ts y AVATAR_SPECIFICATION.md). Valores en unidades del SVG
 * (cejas/mirada/cabeza) o 0..1 (sonrisa, ojos sonrientes, rubor).
 */
export interface Expr {
  browLift: number
  /** >0 sube el extremo interior de las cejas (preocupación, empatía). */
  browTilt: number
  /** Desplazamiento extra de la ceja derecha (gesto de interés). */
  browAsym: number
  lookX: number
  lookY: number
  eyeOpen: number
  /** 0..1 — párpado inferior elevado: "ojos que sonríen". */
  eyeSquint: number
  smile: number
  /** Rubor adicional en las mejillas. */
  blush: number
  headRotate: number
  headY: number
}

const NEUTRAL_EXTRAS = { browAsym: 0, eyeSquint: 0, blush: 0 }

export const EXPRESSIONS: Record<AvatarState, Expr> = {
  idle: { ...NEUTRAL_EXTRAS, browLift: 0, browTilt: 0, lookX: 0, lookY: 0, eyeOpen: 1, smile: 0.6, headRotate: 0, headY: 0 },
  listening: {
    ...NEUTRAL_EXTRAS,
    browLift: -3,
    browTilt: 1,
    lookX: 0,
    lookY: 0,
    eyeOpen: 1.08,
    smile: 0.75,
    headRotate: 3.5,
    headY: 2,
  },
  thinking: {
    ...NEUTRAL_EXTRAS,
    browLift: -2,
    browTilt: -2,
    lookX: -4,
    lookY: -4,
    eyeOpen: 0.92,
    smile: 0.15,
    headRotate: -3,
    headY: -1,
  },
  speaking: {
    ...NEUTRAL_EXTRAS,
    browLift: -1,
    browTilt: 0,
    lookX: 0,
    lookY: 0,
    eyeOpen: 1,
    smile: 0.45,
    headRotate: 0,
    headY: 0,
  },
  error: {
    ...NEUTRAL_EXTRAS,
    browLift: -2,
    browTilt: 4,
    lookX: 0,
    lookY: 1,
    eyeOpen: 0.95,
    smile: -0.4,
    headRotate: -1.5,
    headY: 2,
  },
}

/**
 * Objetivos de cada emoción. Se mezclan con la expresión del estado según la
 * intensidad, por lo que con intensidades bajas el cambio es muy sutil.
 */
export const EMOTION_TARGETS: Record<AvatarEmotion, Partial<Expr>> = {
  neutral: {},
  attentive: { eyeOpen: 1.05, browLift: -1.5, headRotate: 2.5, smile: 0.62 },
  empathy: { browTilt: 5, browLift: -1, smile: 0.3, headRotate: 5, headY: 1.5, eyeOpen: 0.93, lookY: 1.2, blush: 0.05 },
  concern: { browTilt: 4.5, browLift: -2.5, smile: 0.05, eyeOpen: 1.05, headRotate: 2, headY: 1 },
  calm: { browTilt: 1.2, browLift: 0.5, smile: 0.4, eyeOpen: 0.86, eyeSquint: 0.15, headRotate: 0 },
  warmth: { smile: 1, eyeSquint: 0.55, blush: 0.09, browLift: -2, headRotate: -2.5 },
  curiosity: { browLift: -2.5, browAsym: -3.5, browTilt: -0.5, eyeOpen: 1.07, headRotate: -5, smile: 0.5 },
  serious: { browTilt: -2, browLift: 1, smile: 0.05, eyeOpen: 1.03, headRotate: 0, lookX: 0, lookY: 0 },
}

/** Mezcla dos colores hex (t = proporción del segundo). */
export function mixHex(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const [x, y] = [p(a), p(b)]
  return `#${x
    .map((v, i) =>
      Math.round(v + ((y[i] ?? v) - v) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}

export function blendExpression(base: Expr, target: Partial<Expr>, w: number, locked: (keyof Expr)[]): Expr {
  if (w <= 0) return base
  const out = { ...base }
  for (const key of Object.keys(target) as (keyof Expr)[]) {
    if (locked.includes(key)) continue
    const t = target[key]
    if (t !== undefined) out[key] = base[key] + (t - base[key]) * w
  }
  return out
}

/** Estado facial final para un estado conversacional + emoción con intensidad 0..1. */
export function resolveExpression(state: AvatarState, emotion: AvatarEmotion, intensity: number): Expr {
  const weight = state === 'error' ? 0 : intensity * (state === 'thinking' ? 0.7 : 1)
  return blendExpression(EXPRESSIONS[state], EMOTION_TARGETS[emotion], weight, state === 'thinking' ? ['lookX', 'lookY'] : [])
}
