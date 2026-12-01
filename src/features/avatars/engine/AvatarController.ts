import * as THREE from 'three'
import { REQUIRED_MORPH_TARGETS, VISEMES } from '../rig/blendshapes'
import { AnimationController, inferAnimationRoles } from './AnimationController'
import { BlinkController } from './BlinkController'
import { BreathingController } from './BreathingController'
import { ExpressionController } from './ExpressionController'
import { SaccadeController, combineGaze, gazeFromExpression, gazeToMorphs, MAX_EYE_PITCH, MAX_EYE_YAW } from './GazeController'
import { VisemeController, type VisemeEvent } from './VisemeController'
import { autoBoneMap, autoMorphMap } from './avatarRegistry'
import type {
  AnimationRoles,
  AvatarDefinition,
  BoneMap,
  ControllerFrame,
  EngineInput,
  EngineOverrides,
  MotionFlags,
} from './types'

/**
 * AvatarController: núcleo del TERAPH 3D ENGINE (sin React, sin DOM).
 * Compone los controladores de animación, expresión, visemas, parpadeo, respiración y mirada
 * sobre una escena de three.js. Cualquier modelo glTF compatible funciona: lo que no tenga
 * (huesos, clips o morph targets) simplemente no se anima.
 */

type BoneKey = keyof BoneMap

export interface ControllerInfo {
  bones: BoneMap
  roles: AnimationRoles
  missingMorphs: string[]
  gazeMode: 'bones' | 'morphs' | 'none'
}

export class AvatarController {
  readonly animation: AnimationController
  readonly expression: ExpressionController
  readonly visemes = new VisemeController()
  readonly blink = new BlinkController()
  readonly breathing = new BreathingController()
  readonly saccade = new SaccadeController()
  readonly info: ControllerInfo
  private bones: Partial<Record<BoneKey, THREE.Object3D>> = {}
  private rest = new Map<THREE.Object3D, THREE.Quaternion>()
  private lastReaction: number | null = null
  private sway = 0
  private tmpQ = new THREE.Quaternion()
  private tmpE = new THREE.Euler()
  private tmpV = new THREE.Vector3()
  private tmpM = new THREE.Matrix4()
  private disposed = false

  constructor(
    readonly root: THREE.Object3D,
    clips: THREE.AnimationClip[],
    def: Pick<AvatarDefinition, 'bones' | 'animations' | 'expressionMap' | 'visemeMap'>,
  ) {
    // Huesos: los de la definición, completados con detección automática.
    const names: string[] = []
    root.traverse((o) => {
      if ((o as THREE.Bone).isBone) names.push(o.name)
    })
    const map: BoneMap = { ...autoBoneMap(names), ...def.bones }
    for (const [k, name] of Object.entries(map) as [BoneKey, string][]) {
      const b = name ? root.getObjectByName(name) : undefined
      if (b) {
        this.bones[k] = b
        this.rest.set(b, b.quaternion.clone())
      } else delete map[k]
    }

    const roles = Object.keys(def.animations).length ? def.animations : inferAnimationRoles(clips.map((c) => c.name))
    this.animation = new AnimationController(root, clips, roles)

    const morphNames: string[] = []
    root.traverse((o) => morphNames.push(...Object.keys((o as THREE.Mesh).morphTargetDictionary ?? {})))
    const morphMap = { ...autoMorphMap(REQUIRED_MORPH_TARGETS, morphNames), ...def.expressionMap, ...def.visemeMap }
    const eyeBones = !!(this.bones.leftEye && this.bones.rightEye)
    this.expression = new ExpressionController(root, morphMap, { gazeByBones: eyeBones })
    const hasLookMorphs = this.expression.available.has('eyeLookInLeft')

    this.info = {
      bones: map,
      roles,
      missingMorphs: this.expression.missing(REQUIRED_MORPH_TARGETS),
      gazeMode: eyeBones ? 'bones' : hasLookMorphs ? 'morphs' : 'none',
    }
  }

  /** Corta el habla al instante (detener respuesta, cambio de sala). */
  cancelSpeech() {
    this.visemes.cancel()
  }

  /** Interfaz para la futura voz: visemas temporizados. */
  playVisemeTimeline(events: VisemeEvent[]) {
    this.visemes.playTimeline(events)
  }

  /** Vuelve a una pose y cara neutras de forma segura (recuperación de errores). */
  reset() {
    this.animation.stopAll()
    this.visemes.cancel()
    this.expression.reset()
    for (const [bone, q] of this.rest) bone.quaternion.copy(q)
  }

  update(
    rawDt: number,
    input: EngineInput,
    motion: MotionFlags,
    ov: EngineOverrides = {},
    cameraWorld?: THREE.Vector3,
  ): ControllerFrame {
    if (this.disposed) return { activeClips: [], viseme: null, visemeWeight: 0, jawOpen: 0, expression: 'neutral', weights: {} }
    const speed = ov.speed ?? 1
    this.animation.setSpeed(speed)
    this.animation.setPaused(!!ov.paused)
    const dt = ov.paused ? 0 : Math.min(rawDt, 0.1) * speed

    /* 1) Animación esquelética: base + clip de estado + asentimiento */
    const breathing = ov.breathing ?? motion.breathing
    this.animation.setBase(breathing)
    this.animation.setState(input.state, motion.gestures)
    if (this.lastReaction === null) this.lastReaction = input.reactionId
    if (input.reactionId !== this.lastReaction) {
      this.lastReaction = input.reactionId
      if (motion.nod) this.animation.nod()
    }
    // Los huesos con capas procedurales parten de su pose de reposo cada fotograma.
    for (const k of ['head', 'neck', 'leftEye', 'rightEye', 'spine', 'chest'] as BoneKey[]) {
      const b = this.bones[k]
      if (b) b.quaternion.copy(this.rest.get(b)!)
    }
    this.animation.update(Math.min(rawDt, 0.1))

    /* 2) Expresión */
    const target = this.expression.target(input.state, input.emotion, input.emotionIntensity, ov.expressionIntensity ?? 1)

    /* 3) Visemas y mandíbula */
    if (input.state === 'speaking') this.visemes.feedText(input.speech)
    this.visemes.setManual(ov.manualViseme ?? null)
    const v = this.visemes.update(dt, {
      speaking: input.state === 'speaking',
      enabled: motion.lipSync,
      articulation: ov.articulation,
    })
    for (const name of VISEMES) target[name] = 0
    if (v.viseme && v.viseme !== 'viseme_sil') target[v.viseme] = v.weight * 0.9
    const fallbackJaw = input.state === 'speaking' && !v.viseme ? input.mouthOpen * 0.5 : 0
    target.jawOpen = Math.max(target.jawOpen ?? 0, v.jaw, fallbackJaw)

    /* 4) Overrides manuales del Studio (pesos fijos por canal) */
    for (const [k, w] of Object.entries(ov.morphs ?? {})) target[k] = Math.max(0, Math.min(1, w))

    /* 5) Amortiguar + parpadeo */
    this.expression.damp(target, dt, v.snap)
    const blink = this.blink.update(dt, (ov.blink ?? true) && motion.blink)
    const w = this.expression.weights
    w.eyeBlinkLeft = Math.max(w.eyeBlinkLeft ?? 0, blink)
    w.eyeBlinkRight = Math.max(w.eyeBlinkRight ?? 0, blink)

    /* 6) Mirada: expresión + micro-sacádicos, orientada hacia el usuario al escuchar/hablar */
    const expr = this.expression.lastExpr!
    const expressive = gazeFromExpression(expr, this.saccade.update(dt, motion.gaze))
    const userWeight =
      input.state === 'listening' ? 0.85 : input.state === 'speaking' ? 0.6 : input.state === 'thinking' ? 0 : 0.4
    const gaze = combineGaze(expressive, motion.gaze ? this.gazeToCamera(cameraWorld) : null, userWeight)
    let extra: Record<string, number> = {}
    if (this.info.gazeMode === 'bones') {
      for (const eye of [this.bones.leftEye, this.bones.rightEye]) {
        if (!eye) continue
        eye.quaternion.multiply(this.tmpQ.setFromEuler(this.tmpE.set(gaze.pitch, gaze.yaw, 0)))
      }
    } else if (this.info.gazeMode === 'morphs') extra = { ...w, ...gazeToMorphs(gaze) }
    this.expression.apply(this.info.gazeMode === 'morphs' ? extra : undefined)

    /* 7) Cabeza (capa aditiva amortiguada) y respiración procedural si no hay clip base */
    const swayT = (this.sway += dt)
    const sway = motion.idleSway ? Math.sin(swayT * 0.7) * 0.012 : 0
    const head = this.bones.head
    if (head)
      head.quaternion.multiply(this.tmpQ.setFromEuler(this.tmpE.set(this.expression.headNod, sway, this.expression.headRoll)))
    if (!this.animation.has(this.animation.roles.base)) {
      const b = this.breathing.update(dt, breathing)
      if (this.bones.chest) this.bones.chest.quaternion.multiply(this.tmpQ.setFromEuler(this.tmpE.set(b.chest, 0, 0)))
      if (this.bones.spine) this.bones.spine.quaternion.multiply(this.tmpQ.setFromEuler(this.tmpE.set(b.spine, 0, 0)))
    }

    return {
      activeClips: this.animation.activeClips(),
      viseme: v.viseme,
      visemeWeight: Math.round(v.weight * 100) / 100,
      jawOpen: Math.round((w.jawOpen ?? 0) * 100) / 100,
      expression: input.emotion,
      weights: w,
    }
  }

  /** Dirección a la cámara en el espacio local de la cabeza → yaw/pitch de los ojos (limitado). */
  private gazeToCamera(cameraWorld?: THREE.Vector3) {
    const head = this.bones.head
    if (!cameraWorld || !head) return null
    head.updateWorldMatrix(true, false)
    const local = this.tmpV.copy(cameraWorld).applyMatrix4(this.tmpM.copy(head.matrixWorld).invert())
    if (local.z <= 0.01) return null // cámara detrás: no se fuerza la mirada
    const yaw = Math.atan2(local.x, local.z)
    const pitch = -Math.atan2(local.y, Math.hypot(local.x, local.z))
    return {
      yaw: Math.max(-MAX_EYE_YAW, Math.min(MAX_EYE_YAW, yaw)),
      pitch: Math.max(-MAX_EYE_PITCH, Math.min(MAX_EYE_PITCH, pitch)),
    }
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.animation.dispose()
    this.rest.clear()
  }
}
