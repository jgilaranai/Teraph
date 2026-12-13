import * as THREE from 'three'
import type { AvatarEmotion } from '@/core/types'
import { dampValue } from './damping'

/**
 * EmotionClipController: capa de clips emocionales (Sofía V3: `emotion_warmth`, `emotion_empathy`…).
 *
 * Los clips del modelo traen, además de la expresión, canales que pertenecen a otros
 * controladores: un parpadeo incrustado, rotación de los ojos y apertura de mandíbula.
 * Reproducirlos tal cual en el AnimationMixer provocaría conflictos. Por eso aquí:
 *
 * - Se MUESTREAN los clips (no se reproducen en el mixer).
 * - Solo se usan cabeza, cuello y pecho (como desplazamiento respecto al primer fotograma) y
 *   los canales expresivos: cejas, entrecerrar y abrir ojos, mejillas, sonrisa y ceño.
 * - Se ignoran: `eyeBlink*` (BlinkController), `eyeLook*` y huesos de los ojos
 *   (GazeController) y visemas. `jawOpen` solo cuenta cuando NO se está hablando
 *   (los visemas mandan en la boca).
 * - El peso de cada emoción lo decide el motor con amortiguación, no la envolvente del clip:
 *   transiciones suaves, intensidad variable y vuelta progresiva al estado neutral.
 *
 * Modos:
 * - sostenido (por defecto): se recorre en vaivén la zona estable del clip mientras la emoción esté activa;
 * - una vez (`playOnce`): se reproduce el clip completo con su propia envolvente (Avatar Studio).
 */

export const EMOTION_CLIP_PREFIX = 'emotion_'

/** Canales que esta capa nunca toca (tienen dueño en otro controlador). */
export function isReservedChannel(name: string, speaking: boolean): boolean {
  if (/^eyeBlink|^eyeLook|^viseme_/.test(name)) return true
  return name === 'jawOpen' && speaking
}

/** Emoción del sistema emocional que corresponde a un nombre de clip (`emotion_warmth` → `warmth`). */
export function emotionOfClip(name: string): AvatarEmotion | null {
  const m = /^emotion_([a-z]+)$/.exec(name)
  const e = m?.[1]
  const valid: AvatarEmotion[] = ['attentive', 'empathy', 'concern', 'calm', 'warmth', 'curiosity', 'serious']
  return e && (valid as string[]).includes(e) ? (e as AvatarEmotion) : null
}

/** Vidas medias: entrar en una emoción es algo más rápido que volver a neutral. */
export const EMOTION_HALF_LIFE = { rise: 0.3, fall: 0.8 } as const
/** Zona estable de los clips (s): ni la subida inicial ni la bajada final. */
const HOLD: [number, number] = [0.7, 2.2]
/** En el habla, la sonrisa y el ceño de la emoción se atenúan para que los labios se lean. */
const SPEAKING_MOUTH_SCALE = 0.6
const MOUTH_EMOTION = /^mouth(Smile|Frown)/

interface MorphSampler {
  interpolant: THREE.Interpolant
  /** índice en el vector de la pista → nombre del canal */
  names: string[]
}

interface BoneSampler {
  role: 'head' | 'neck' | 'chest'
  interpolant: THREE.Interpolant
  rest: THREE.Quaternion
}

interface EmotionTrack {
  emotion: AvatarEmotion
  clip: string
  duration: number
  morphs: MorphSampler[]
  bones: BoneSampler[]
  weight: number
  /** tiempo de muestreo dentro del clip */
  t: number
  dir: 1 | -1
}

export interface EmotionLayerFrame {
  /** Pesos de los canales expresivos (ya multiplicados por el peso de cada emoción). */
  face: Record<string, number>
  /** Peso total de la capa (0..1): cuánto sustituye a la expresión base del motor. */
  weight: number
  /** Desplazamientos de rotación para cabeza, cuello y pecho. */
  bones: Partial<Record<'head' | 'neck' | 'chest', THREE.Quaternion>>
  /** Peso actual de cada emoción (telemetría). */
  weights: Partial<Record<AvatarEmotion, number>>
  /** Clip dominante y modo. */
  active: { clip: string; mode: 'sustain' | 'once' } | null
}

export class EmotionClipController {
  readonly tracks = new Map<AvatarEmotion, EmotionTrack>()
  private once: { emotion: AvatarEmotion; intensity: number; t: number } | null = null
  private tmp = new THREE.Quaternion()

  constructor(root: THREE.Object3D, clips: THREE.AnimationClip[], bones: { head?: string; neck?: string; chest?: string }) {
    // nombre de malla → nombres de sus morph targets en orden de índice
    const meshMorphs = new Map<string, string[]>()
    root.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh && m.morphTargetDictionary) {
        const names: string[] = []
        for (const [n, i] of Object.entries(m.morphTargetDictionary)) names[i] = n
        meshMorphs.set(m.name, names)
      }
    })
    const roleOf = new Map<string, BoneSampler['role']>()
    if (bones.head) roleOf.set(bones.head, 'head')
    if (bones.neck) roleOf.set(bones.neck, 'neck')
    if (bones.chest) roleOf.set(bones.chest, 'chest')

    for (const clip of clips) {
      const emotion = emotionOfClip(clip.name)
      if (!emotion) continue
      const track: EmotionTrack = {
        emotion,
        clip: clip.name,
        duration: clip.duration,
        morphs: [],
        bones: [],
        weight: 0,
        t: HOLD[0],
        dir: 1,
      }
      for (const kt of clip.tracks) {
        const dot = kt.name.lastIndexOf('.')
        const node = kt.name.slice(0, dot)
        const prop = kt.name.slice(dot + 1)
        if (prop === 'morphTargetInfluences') {
          const names = meshMorphs.get(node)
          if (names) track.morphs.push({ interpolant: interpolantOf(kt), names })
        } else if (prop === 'quaternion' && roleOf.has(node)) {
          // Los ojos (LeftEye/RightEye) no están en roleOf: la mirada es del GazeController.
          const v = kt.values
          const rest = new THREE.Quaternion(v[0], v[1], v[2], v[3]).invert()
          track.bones.push({ role: roleOf.get(node)!, interpolant: interpolantOf(kt), rest })
        }
      }
      this.tracks.set(emotion, track)
    }
  }

  get available(): AvatarEmotion[] {
    return [...this.tracks.keys()]
  }

  has(emotion: AvatarEmotion) {
    return this.tracks.has(emotion)
  }

  /** Reproduce el clip completo una vez, con su envolvente original (Studio). */
  playOnce(emotion: AvatarEmotion, intensity = 1) {
    if (this.tracks.has(emotion)) this.once = { emotion, intensity: clamp01(intensity), t: 0 }
  }

  /** Detiene la reproducción «una vez» (la capa vuelve a neutral de forma progresiva). */
  stopOnce() {
    this.once = null
  }

  /** Vuelve a neutral al instante (recuperación de errores, cambio de modelo). */
  reset() {
    this.once = null
    for (const t of this.tracks.values()) {
      t.weight = 0
      t.t = HOLD[0]
      t.dir = 1
    }
  }

  /**
   * Avanza la capa.
   * @param target emoción del sistema emocional y su intensidad (0..1, ya ajustada a la personalidad)
   */
  update(
    dt: number,
    target: { emotion: AvatarEmotion; intensity: number },
    opts: { speaking: boolean; enabled: boolean },
  ): EmotionLayerFrame {
    const face: Record<string, number> = {}
    const bones: EmotionLayerFrame['bones'] = {}
    const weights: EmotionLayerFrame['weights'] = {}
    let total = 0
    let dominant: { clip: string; w: number } | null = null

    // Modo «una vez»: el clip marca su propia envolvente; la capa sostenida queda en pausa.
    if (this.once) {
      this.once.t += dt
      const tr = this.tracks.get(this.once.emotion)!
      if (this.once.t >= tr.duration) {
        // El clip ya terminó en neutral con su propia envolvente: su peso no debe «rebotar».
        tr.weight = 0
        this.once = null
      }
    }

    for (const tr of this.tracks.values()) {
      const onceHere = this.once?.emotion === tr.emotion
      const goal = !opts.enabled
        ? 0
        : this.once
          ? onceHere
            ? this.once.intensity
            : 0
          : tr.emotion === target.emotion
            ? clamp01(target.intensity)
            : 0
      // Con «una vez» el peso es inmediato (la envolvente ya está en el clip).
      tr.weight = onceHere
        ? goal
        : dampValue(tr.weight, goal, dt, goal > tr.weight ? EMOTION_HALF_LIFE.rise : EMOTION_HALF_LIFE.fall)
      // Por debajo del 2 % no se percibe: se corta para no dejar una cola de varios segundos.
      if (tr.weight < 0.02 && goal === 0) {
        tr.weight = 0
        continue
      }
      let t: number
      if (onceHere) t = this.once!.t
      else {
        // Vaivén lento por la zona estable: la expresión «respira» sin repetir saltos.
        tr.t += dt * 0.5 * tr.dir
        if (tr.t > HOLD[1]) {
          tr.t = HOLD[1]
          tr.dir = -1
        } else if (tr.t < HOLD[0]) {
          tr.t = HOLD[0]
          tr.dir = 1
        }
        t = tr.t
      }
      weights[tr.emotion] = round2(tr.weight)
      total += tr.weight
      if (!dominant || tr.weight > dominant.w) dominant = { clip: tr.clip, w: tr.weight }

      for (const s of tr.morphs) {
        const v = s.interpolant.evaluate(t)
        for (let i = 0; i < s.names.length; i++) {
          const name = s.names[i]
          if (!name || isReservedChannel(name, opts.speaking)) continue
          let x = (v[i] ?? 0) * tr.weight
          if (opts.speaking && MOUTH_EMOTION.test(name)) x *= SPEAKING_MOUTH_SCALE
          // Un mismo canal vive en varias mallas (labio superior, inferior, interior): se toma el máximo.
          face[name] = Math.max(face[name] ?? 0, x)
        }
      }
      for (const b of tr.bones) {
        const v = b.interpolant.evaluate(t)
        const q = this.tmp.set(v[0]!, v[1]!, v[2]!, v[3]!).premultiply(b.rest) // desplazamiento respecto al primer fotograma
        const partial = new THREE.Quaternion().slerp(q, tr.weight)
        bones[b.role] = (bones[b.role] ?? new THREE.Quaternion()).multiply(partial)
      }
    }
    // Varias emociones a la vez (durante una transición) suman como mucho 1.
    const weight = Math.min(1, total)
    if (total > 1) for (const k of Object.keys(face)) face[k] = Math.min(1, face[k]! / total)
    return {
      face,
      weight,
      bones,
      weights,
      active: dominant ? { clip: dominant.clip, mode: this.once ? 'once' : 'sustain' } : null,
    }
  }
}

/**
 * Interpolador de una pista con su modo propio (lineal; esférico en cuaterniones).
 * `createInterpolant` existe en tiempo de ejecución (lo fija `setInterpolation`) pero
 * @types/three no lo declara.
 */
function interpolantOf(track: THREE.KeyframeTrack): THREE.Interpolant {
  return (track as unknown as { createInterpolant: () => THREE.Interpolant }).createInterpolant()
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
const round2 = (x: number) => Math.round(x * 100) / 100
