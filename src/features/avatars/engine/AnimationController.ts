import * as THREE from 'three'
import type { AvatarState } from '@/core/types'
import type { AnimationRoles } from './types'

/**
 * AnimationController: máquina de estados sobre un AnimationMixer.
 * - El clip `base` (respiración) se reproduce en bucle con mezcla normal.
 * - Los clips de estado (escuchar, pensar, hablar, error) y el asentimiento son ADITIVOS
 *   sobre la base, con fundidos cruzados: nunca dos clips de estado a la vez.
 * - Si un clip no existe en el modelo, esa capa se omite sin error.
 */

export const CROSSFADE = 0.35

/** Deduce los papeles de animación a partir de los nombres de los clips (modelos importados). */
export function inferAnimationRoles(names: string[]): AnimationRoles {
  const find = (re: RegExp) => names.find((n) => re.test(n))
  const talk = names.filter((n) => /talk|speak|gesture/i.test(n))
  return {
    base: find(/^idle_breathe$/) ?? find(/idle|breath/i),
    listen: find(/listen/i),
    think: find(/think/i),
    talk: talk.length ? talk : undefined,
    nod: find(/nod/i),
    error: find(/concern|error|sad/i),
  }
}

/** Clip de estado para un estado conversacional (null = solo la base). Pura. */
export function stateClip(roles: AnimationRoles, state: AvatarState, talkVariant = 0): string | null {
  switch (state) {
    case 'listening':
      return roles.listen ?? null
    case 'thinking':
      return roles.think ?? null
    case 'speaking':
      return roles.talk?.length ? roles.talk[Math.abs(talkVariant) % roles.talk.length]! : null
    case 'error':
      return roles.error ?? null
    default:
      return null
  }
}

export class AnimationController {
  readonly mixer: THREE.AnimationMixer
  readonly actions = new Map<string, THREE.AnimationAction>()
  private overlay: string | null = null
  private state: AvatarState | null = null
  private talkVariant = 0
  private speed = 1
  private paused = false
  private manual: string | null = null

  constructor(
    private readonly root: THREE.Object3D,
    clips: THREE.AnimationClip[],
    readonly roles: AnimationRoles,
  ) {
    this.mixer = new THREE.AnimationMixer(root)
    const layered = new Set([roles.listen, roles.think, roles.nod, roles.error, ...(roles.talk ?? [])].filter(Boolean))
    for (const clip of clips) {
      // Solo se hacen aditivos los clips de capa cuando hay una base sobre la que sumar.
      const additive = !!roles.base && layered.has(clip.name)
      const c = additive ? THREE.AnimationUtils.makeClipAdditive(clip.clone()) : clip
      const action = this.mixer.clipAction(c)
      if (additive) action.blendMode = THREE.AdditiveAnimationBlendMode
      if (clip.name === roles.nod || clip.name === roles.error) {
        action.setLoop(THREE.LoopOnce, 1)
        action.clampWhenFinished = clip.name === roles.error
      }
      this.actions.set(clip.name, action)
    }
  }

  has = (name: string | undefined | null) => !!name && this.actions.has(name)

  /** Activa o desactiva el bucle base (respiración por clip). */
  setBase(enabled: boolean) {
    const a = this.roles.base ? this.actions.get(this.roles.base) : undefined
    if (!a) return
    if (enabled && !a.isRunning()) a.reset().fadeIn(0.4).play()
    if (!enabled && a.isRunning() && a.getEffectiveWeight() > 0) a.fadeOut(0.3)
  }

  /** Cambia de estado conversacional con fundido cruzado. Devuelve el clip de estado activo. */
  setState(state: AvatarState, gestures: boolean): string | null {
    if (state === this.state) return this.overlay
    if (state === 'speaking') this.talkVariant++
    this.state = state
    const next = gestures ? stateClip(this.roles, state, this.talkVariant) : null
    const target = next && this.actions.has(next) ? next : null
    if (target !== this.overlay) {
      if (this.overlay) this.actions.get(this.overlay)?.fadeOut(CROSSFADE)
      if (target) this.actions.get(target)!.reset().fadeIn(CROSSFADE).play()
      this.overlay = target
    }
    return this.overlay
  }

  /** Asentimiento puntual (no interrumpe el clip de estado). */
  nod() {
    const a = this.roles.nod ? this.actions.get(this.roles.nod) : undefined
    a?.reset().play()
  }

  /** Reproduce un clip a mano (Avatar Studio). `loop` = en bucle hasta `stopManual`. */
  play(name: string, loop = false) {
    const a = this.actions.get(name)
    if (!a) return false
    if (this.manual && this.manual !== name) this.actions.get(this.manual)?.fadeOut(0.2)
    a.reset()
    a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1)
    a.clampWhenFinished = !loop
    a.fadeIn(0.2).play()
    this.manual = name
    return true
  }

  stopManual() {
    if (this.manual && this.manual !== this.overlay && this.manual !== this.roles.base)
      this.actions.get(this.manual)?.fadeOut(0.2)
    this.manual = null
  }

  setSpeed(speed: number) {
    this.speed = Math.max(0, Math.min(3, speed))
    this.mixer.timeScale = this.paused ? 0 : this.speed
  }

  setPaused(paused: boolean) {
    this.paused = paused
    this.mixer.timeScale = paused ? 0 : this.speed
  }

  /** Cancela todo y vuelve a la pose de reposo (error de recuperación, cambio de modelo). */
  stopAll() {
    this.mixer.stopAllAction()
    this.overlay = null
    this.state = null
    this.manual = null
  }

  update(dt: number) {
    this.mixer.update(dt)
  }

  activeClips(): string[] {
    return [...this.actions.entries()].filter(([, a]) => a.isRunning() && a.getEffectiveWeight() > 0.01).map(([n]) => n)
  }

  dispose() {
    this.stopAll()
    this.mixer.uncacheRoot(this.root)
    this.actions.clear()
  }
}
