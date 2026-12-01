import * as THREE from 'three'
import type { AvatarEmotion, AvatarState } from '@/core/types'
import { resolveExpression, type Expr } from '../expression'
import { EXPRESSION_BLENDSHAPES, VISEMES, expressionToBlendshapes } from '../rig/blendshapes'
import { HALF_LIFE, dampSigned, dampValue } from './damping'

/**
 * ExpressionController: cara del avatar a partir de morph targets.
 *
 * estado + emoción + intensidad → resolveExpression() → expressionToBlendshapes() → pesos ARKit
 * → overrides del Studio → amortiguación → mapeo a los nombres del modelo → influencias.
 *
 * - Cada canal (cejas, párpados, ojos, mejillas, mandíbula, labios, sonrisa) es independiente.
 * - Si el modelo no tiene un morph target, ese canal se ignora sin error (y se informa).
 * - La emoción NO es un diagnóstico: solo modula una expresión discreta.
 */

const MOUTH = new Set<string>([...VISEMES, 'jawOpen'])

/** Canales agrupados por zona de la cara (para el Studio y la documentación). */
export const FACE_CHANNELS: Record<string, string[]> = {
  Cejas: ['browInnerUp', 'browDownLeft', 'browDownRight', 'browOuterUpLeft', 'browOuterUpRight'],
  Párpados: ['eyeBlinkLeft', 'eyeBlinkRight', 'eyeSquintLeft', 'eyeSquintRight', 'eyeWideLeft', 'eyeWideRight'],
  Mejillas: ['cheekSquintLeft', 'cheekSquintRight'],
  Sonrisa: ['mouthSmileLeft', 'mouthSmileRight', 'mouthFrownLeft', 'mouthFrownRight'],
  Mandíbula: ['jawOpen'],
}

/** Expresiones de referencia del Studio → emoción del sistema emocional existente. */
export const EXPRESSION_PRESETS: { id: string; label: string; emotion: AvatarEmotion }[] = [
  { id: 'neutral', label: 'Neutral', emotion: 'neutral' },
  { id: 'joy', label: 'Alegría / calidez', emotion: 'warmth' },
  { id: 'empathy', label: 'Empatía', emotion: 'empathy' },
  { id: 'concern', label: 'Preocupación', emotion: 'concern' },
  { id: 'reflection', label: 'Reflexión', emotion: 'curiosity' },
  { id: 'calm', label: 'Calma', emotion: 'calm' },
  { id: 'attentive', label: 'Atención', emotion: 'attentive' },
  { id: 'serious', label: 'Seriedad', emotion: 'serious' },
]

interface MorphBinding {
  mesh: THREE.Mesh
  /** índice de influencia por nombre canónico */
  index: Map<string, number>
}

export class ExpressionController {
  readonly bindings: MorphBinding[] = []
  /** Nombres canónicos que el motor controla en este modelo. */
  readonly available = new Set<string>()
  /** Todos los canónicos presentes (incluidos los eyeLook* que se omiten si la mirada va por huesos). */
  readonly present = new Set<string>()
  weights: Record<string, number> = {}
  headRoll = 0
  headNod = 0
  lastExpr: Expr | null = null

  constructor(root: THREE.Object3D, map: Record<string, string> = {}, opts: { gazeByBones?: boolean } = {}) {
    // canónico → nombre en el modelo (si no hay mapeo, el mismo nombre)
    const reverse = new Map<string, string>()
    for (const [canon, model] of Object.entries(map)) reverse.set(model, canon)
    root.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh || !m.morphTargetDictionary || !m.morphTargetInfluences) return
      const index = new Map<string, number>()
      for (const [name, i] of Object.entries(m.morphTargetDictionary)) {
        const canon = reverse.get(name) ?? name
        this.present.add(canon)
        // Con huesos para los ojos, la mirada no se hace por morphs (evita doble giro).
        if (opts.gazeByBones && /^eyeLook/.test(canon)) continue
        index.set(canon, i)
        this.available.add(canon)
      }
      if (index.size) this.bindings.push({ mesh: m, index })
    })
  }

  /** Canales requeridos que faltan en el modelo. */
  missing(required: readonly string[]) {
    return required.filter((n) => !this.present.has(n))
  }

  /** Objetivo de pesos (sin amortiguar) para el estado y la emoción. Puro respecto al modelo. */
  target(state: AvatarState, emotion: AvatarEmotion, intensity: number, scale = 1): Record<string, number> {
    const expr = resolveExpression(state, emotion, Math.max(0, Math.min(1, intensity)))
    this.lastExpr = expr
    const w = expressionToBlendshapes(expr).weights
    const out: Record<string, number> = {}
    for (const k of EXPRESSION_BLENDSHAPES) out[k] = Math.max(0, Math.min(1, (w[k] ?? 0) * scale))
    for (const v of VISEMES) out[v] = 0
    return out
  }

  /** Amortigua hacia el objetivo. `snapMouth` cierra la boca sin transición (cancelación). */
  damp(target: Record<string, number>, dt: number, snapMouth = false) {
    for (const [k, v] of Object.entries(target)) {
      const mouth = MOUTH.has(k)
      this.weights[k] =
        snapMouth && mouth ? v : dampValue(this.weights[k] ?? 0, v, dt, mouth ? HALF_LIFE.mouth : HALF_LIFE.expression)
    }
    if (this.lastExpr) {
      this.headRoll = dampSigned(this.headRoll, THREE.MathUtils.degToRad(-this.lastExpr.headRotate * 0.9), dt, HALF_LIFE.head)
      this.headNod = dampSigned(this.headNod, this.lastExpr.headY * 0.012, dt, HALF_LIFE.head)
    }
  }

  /** Aplica los pesos actuales a todas las mallas. Los canales inexistentes se ignoran. */
  apply(extra: Record<string, number> = {}) {
    for (const b of this.bindings) {
      const infl = b.mesh.morphTargetInfluences!
      for (const [canon, i] of b.index) infl[i] = Math.max(0, Math.min(1, extra[canon] ?? this.weights[canon] ?? 0))
    }
  }

  /** Vuelve a la cara neutra al instante (error, cambio de modelo). */
  reset() {
    this.weights = {}
    this.headRoll = 0
    this.headNod = 0
    this.apply()
  }
}
