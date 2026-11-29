import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { AnimationQuality } from '@/core/types'
import type { AvatarRendererProps } from '../types'
import { resolveExpression } from '../expression'
import { VISEMES, expressionToBlendshapes } from '../rig/blendshapes'
import { BlinkController } from './blink'
import { HALF_LIFE, dampSigned, dampValue } from './expressionDamping'
import { BASE_CLIP, NOD_CLIP, ONE_SHOT_CLIPS, overlayClipFor } from './animationPlan'
import { FpsGovernor, FpsMeter, QUALITY_PROFILES, clampDpr, motionProfile } from './quality'
import { VisemeScheduler } from './visemeScheduler'
import { SaccadeController, gazeFromExpression } from './gaze'
import { detectWebGL, disposeObject3D } from './resources'
import { usePageVisible } from './hooks'
import { useAvatarDebugStore, type LightingPreset } from './avatarDebugStore'

export interface ThreeAvatarProps extends AvatarRendererProps {
  /** Texto acumulado que está «diciendo» el avatar (para visemas aproximados). */
  speech?: string
  reducedMotion: boolean
  /** Se llama si el 3D no puede mostrarse: el AvatarEngine vuelve al SVG. */
  onFallback: (reason: string) => void
  /** El modelo está cargado y se está dibujando (el SVG puede retirarse). */
  onReady?: () => void
  /** Lee los controles del Avatar Lab. */
  lab?: boolean
  /** Publica telemetría para el modo de depuración. */
  debug?: boolean
}

const VISEME_SET = new Set<string>(VISEMES)
const GAZE_MORPHS = /^eyeLook/ // la mirada se hace con los huesos de los ojos (ver AVATAR_ASSET_REPORT)
const deg = THREE.MathUtils.degToRad

/* ───────────── Error boundary → fallback SVG ───────────── */
class ThreeErrorBoundary extends Component<{ onError: (msg: string) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: Error) {
    console.warn('[TERAPH] Avatar 3D no disponible, se usa SVG:', error.message)
    this.props.onError(error.message || 'Error al cargar el avatar 3D')
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}
export { ThreeErrorBoundary }

/* ───────────── Componente público (carga diferida desde AvatarEngine) ───────────── */
export default function ThreeAvatar(props: ThreeAvatarProps) {
  const { assistant, quality: requestedQuality, framing, onFallback, lab, debug } = props
  const visible = usePageVisible()
  const [quality, setQuality] = useState<AnimationQuality>(requestedQuality)
  const [downgraded, setDowngraded] = useState(false)
  const simulateError = useAvatarDebugStore((s) => lab && s.lab.simulateLoadError)
  const webgl = useMemo(() => detectWebGL(), [])

  useEffect(() => {
    setQuality(requestedQuality)
    setDowngraded(false)
  }, [requestedQuality])

  useEffect(() => {
    if (!webgl) onFallback('WebGL no disponible en este navegador')
  }, [webgl, onFallback])

  const url = simulateError ? '/models/__no_existe__.glb' : (assistant.avatar.model?.url ?? '')
  const profile = QUALITY_PROFILES[quality]
  const dpr = clampDpr(typeof window !== 'undefined' ? window.devicePixelRatio : 1, quality)

  useEffect(() => {
    if (debug) useAvatarDebugStore.getState().publish({ renderer: 'three', fallbackReason: null, webgl, paused: !visible })
  }, [debug, webgl, visible])

  if (!webgl || !url) return null

  return (
    <div className="h-full w-full" role="img" aria-label={`Avatar 3D de ${assistant.name}, asistente de IA (prototipo)`}>
      <ThreeErrorBoundary onError={onFallback}>
        <Canvas
          key={`${url}:${profile.antialias}`}
          dpr={dpr}
          frameloop={visible ? 'always' : 'never'}
          gl={{ alpha: true, antialias: profile.antialias, powerPreference: 'high-performance', preserveDrawingBuffer: false }}
          camera={{ fov: framing === 'portrait' ? 24 : 26, near: 0.05, far: 20, position: [0, 1.55, 1.35] }}
          onCreated={({ gl }) => {
            gl.setClearColor(0x000000, 0)
            const canvas = gl.domElement
            canvas.addEventListener('webglcontextlost', (e) => {
              e.preventDefault()
              // R3F destruye a propósito el contexto de un lienzo que se desmonta (cambio de
              // calidad, salida de la sala). Solo es un fallo real si el lienzo sigue en la página.
              if (canvas.isConnected) onFallback('Se perdió el contexto WebGL')
            })
          }}
          aria-hidden
        >
          <Lights lab={lab} />
          <CameraRig framing={framing} lab={lab} />
          {profile.ambientDepth && <DepthBokeh animated={!props.reducedMotion && quality !== 'low'} />}
          <Suspense fallback={null}>
            <AvatarModel
              {...props}
              url={url}
              quality={quality}
              onDowngrade={(q) => {
                setQuality(q)
                setDowngraded(true)
              }}
              downgraded={downgraded}
              dpr={dpr}
            />
          </Suspense>
        </Canvas>
      </ThreeErrorBoundary>
    </div>
  )
}

/* ───────────── Luces ───────────── */
const LIGHTS: Record<
  LightingPreset,
  { hemi: [string, string, number]; key: [string, number]; rim: [string, number]; fill: [string, number] }
> = {
  calm: { hemi: ['#fff1e6', '#6a5577', 1.2], key: ['#ffd6b0', 2.3], rim: ['#b7a6ff', 2.2], fill: ['#ffe6d6', 1.3] },
  neutral: { hemi: ['#ffffff', '#555566', 1.0], key: ['#ffffff', 2.0], rim: ['#ffffff', 1.0], fill: ['#ffffff', 0.6] },
  contrast: { hemi: ['#d8d0ff', '#1a1530', 0.5], key: ['#ffcf9e', 3.2], rim: ['#9d86ff', 3.0], fill: ['#8f86c8', 0.15] },
}
function Lights({ lab }: { lab?: boolean }) {
  const preset = useAvatarDebugStore((s) => (lab ? s.lab.lighting : 'calm'))
  const L = LIGHTS[preset]
  return (
    <>
      <hemisphereLight args={[L.hemi[0], L.hemi[1], L.hemi[2]]} />
      <directionalLight color={L.key[0]} intensity={L.key[1]} position={[1.2, 2.3, 1.6]} />
      <directionalLight color={L.rim[0]} intensity={L.rim[1]} position={[-1.5, 2.0, -1.3]} />
      <directionalLight color={L.fill[0]} intensity={L.fill[1]} position={[-0.6, 1.25, 2.0]} />
    </>
  )
}

/* ───────────── Cámara (encuadre busto / retrato, controles del Lab) ───────────── */
const FRAMING = {
  bust: { target: new THREE.Vector3(0, 1.5, 0), distance: 1.3, fov: 26 },
  portrait: { target: new THREE.Vector3(0, 1.615, 0), distance: 0.72, fov: 24 },
}
function CameraRig({ framing, lab }: { framing: 'bust' | 'portrait'; lab?: boolean }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const pos = useMemo(() => new THREE.Vector3(), [])
  const look = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    const c = lab ? useAvatarDebugStore.getState().lab : null
    const f = FRAMING[c?.framing ?? framing]
    const dist = f.distance * (c?.cameraDistance ?? 1)
    const yaw = deg(c?.cameraYaw ?? 0)
    look.copy(f.target).add(new THREE.Vector3(0, c?.cameraHeight ?? 0, 0))
    pos.set(look.x + Math.sin(yaw) * dist, look.y + 0.02, look.z + Math.cos(yaw) * dist)
    const k = 1 - Math.pow(0.001, Math.min(dt, 0.1))
    camera.position.lerp(pos, k)
    if (Math.abs(camera.fov - f.fov) > 0.01) {
      camera.fov += (f.fov - camera.fov) * k
      camera.updateProjectionMatrix()
    }
    camera.lookAt(look)
  })
  return null
}

/* ───────────── Profundidad: luces desenfocadas detrás del personaje ───────────── */
function DepthBokeh({ animated }: { animated: boolean }) {
  const group = useRef<THREE.Group>(null)
  const dots = useMemo(
    () =>
      [
        [-0.9, 1.9, -2.2, 0.16, '#ffcf9e'],
        [0.8, 1.7, -2.6, 0.2, '#b7a6ff'],
        [1.2, 1.25, -2.0, 0.1, '#ffe2c4'],
        [-1.3, 1.3, -2.8, 0.22, '#a99bff'],
        [0.15, 2.15, -3.0, 0.14, '#d9ccff'],
      ] as const,
    [],
  )
  useFrame(({ clock }) => {
    if (animated && group.current) group.current.position.y = Math.sin(clock.elapsedTime * 0.25) * 0.03
  })
  return (
    <group ref={group}>
      {dots.map(([x, y, z, r, color], i) => (
        <mesh key={i} position={[x, y, z]}>
          <sphereGeometry args={[r, 20, 16]} />
          <meshBasicMaterial color={color} transparent opacity={0.16} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

/* ───────────── Modelo animado ───────────── */
interface ModelProps extends ThreeAvatarProps {
  url: string
  onDowngrade: (q: AnimationQuality) => void
  downgraded: boolean
  dpr: number
}

function AvatarModel(props: ModelProps) {
  const { url } = props
  const gltf = useLoader(GLTFLoader, url)
  const gl = useThree((s) => s.gl)

  // Copia propia (esqueleto incluido) para poder animar y liberar sin tocar la caché.
  const scene = useMemo(() => cloneSkinned(gltf.scene), [gltf])
  const rig = useMemo(() => {
    const morphMeshes: THREE.Mesh[] = []
    scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh && m.morphTargetDictionary && m.morphTargetInfluences) morphMeshes.push(m)
      if (m.isMesh) m.frustumCulled = false
    })
    const bone = (n: string) => scene.getObjectByName(n) ?? null
    const head = bone('Head')
    const neck = bone('Neck')
    const leftEye = bone('LeftEye')
    const rightEye = bone('RightEye')
    return {
      morphMeshes,
      head,
      neck,
      leftEye,
      rightEye,
      rest: {
        head: head?.quaternion.clone() ?? new THREE.Quaternion(),
        neck: neck?.quaternion.clone() ?? new THREE.Quaternion(),
        leftEye: leftEye?.quaternion.clone() ?? new THREE.Quaternion(),
        rightEye: rightEye?.quaternion.clone() ?? new THREE.Quaternion(),
      },
    }
  }, [scene])

  const mixer = useMemo(() => new THREE.AnimationMixer(scene), [scene])
  const actions = useMemo(() => {
    const map = new Map<string, THREE.AnimationAction>()
    for (const clip of gltf.animations) {
      const isBase = clip.name === BASE_CLIP
      const c = isBase ? clip : THREE.AnimationUtils.makeClipAdditive(clip.clone())
      const action = mixer.clipAction(c)
      if (!isBase) action.blendMode = THREE.AdditiveAnimationBlendMode
      if (ONE_SHOT_CLIPS.has(clip.name)) {
        action.setLoop(THREE.LoopOnce, 1)
        action.clampWhenFinished = clip.name !== NOD_CLIP
      }
      map.set(clip.name, action)
    }
    return map
  }, [gltf, mixer])

  useEffect(() => {
    props.onReady?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene])

  // Liberación de recursos al desmontar (cambio de sala, de especialista o fallback).
  useEffect(
    () => () => {
      // Sin uncacheRoot: en desarrollo (StrictMode) el efecto se vuelve a montar con las mismas acciones.
      mixer.stopAllAction()
      disposeObject3D(scene)
      useLoader.clear(GLTFLoader, url)
    },
    [mixer, scene, url],
  )

  // Estado interno por fotograma (sin renders de React).
  const sim = useRef({
    blink: new BlinkController(),
    saccade: new SaccadeController(),
    visemes: new VisemeScheduler(),
    meter: new FpsMeter(),
    governor: new FpsGovernor(),
    weights: {} as Record<string, number>,
    roll: 0,
    nod: 0,
    prevState: '' as string,
    overlay: null as string | null,
    talkVariant: 0,
    lastReaction: props.reactionId,
    lastBlinkNonce: 0,
    lastClipNonce: 0,
    telemetryTimer: 0,
    sway: 0,
  })

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const s = sim.current
    const p = props
    const labCtl = p.lab ? useAvatarDebugStore.getState().lab : null
    const motion = motionProfile(p.quality, p.reducedMotion)

    /* 1) Máquina de estados de animación */
    const base = actions.get(BASE_CLIP)
    if (base) {
      if (motion.breathing && !base.isRunning()) base.reset().fadeIn(0.4).play()
      if (!motion.breathing && base.isRunning()) base.fadeOut(0.3)
    }
    if (p.state !== s.prevState) {
      if (p.state === 'speaking') s.talkVariant++
      const next = motion.gestures ? overlayClipFor(p.state, s.talkVariant) : null
      if (next !== s.overlay) {
        if (s.overlay) actions.get(s.overlay)?.fadeOut(0.35)
        if (next) actions.get(next)?.reset().fadeIn(0.35).play()
        s.overlay = next
      }
      s.prevState = p.state
    }
    if (p.reactionId !== s.lastReaction) {
      s.lastReaction = p.reactionId
      if (motion.nod) actions.get(NOD_CLIP)?.reset().play()
    }
    if (labCtl?.playClip && labCtl.playClip.nonce !== s.lastClipNonce) {
      s.lastClipNonce = labCtl.playClip.nonce
      const a = actions.get(labCtl.playClip.name)
      if (a) {
        a.reset()
        if (labCtl.playClip.name !== BASE_CLIP) a.setLoop(THREE.LoopOnce, 1)
        a.play()
      }
    }

    // Los huesos que recibirán capas extra parten de su pose de reposo en cada fotograma.
    rig.head?.quaternion.copy(rig.rest.head)
    rig.neck?.quaternion.copy(rig.rest.neck)
    mixer.update(dt)

    /* 2) Expresión facial: estado + emoción → blendshapes ARKit, con amortiguación */
    const expr = resolveExpression(p.state, p.emotion, p.emotionIntensity)
    const target: Record<string, number> = { ...expressionToBlendshapes(expr).weights }

    /* 3) Parpadeo procedural */
    if (labCtl && labCtl.blinkNonce !== s.lastBlinkNonce) {
      s.lastBlinkNonce = labCtl.blinkNonce
      s.blink.trigger()
    }
    const blink = s.blink.update(dt, motion.blink && (labCtl ? labCtl.autoBlink : true))

    /* 4) Labios: visemas aproximados a partir del texto (sin audio) */
    let frame: { viseme: string | null; weight: number } = { viseme: null, weight: 0 }
    if (labCtl?.manualViseme) frame = { viseme: labCtl.manualViseme, weight: 1 }
    else if (p.state === 'speaking' && motion.lipSync) {
      s.visemes.feed(p.speech ?? '')
      frame = s.visemes.update(dt)
    } else s.visemes.reset()
    for (const v of VISEMES) target[v] = 0
    if (frame.viseme && frame.viseme !== 'viseme_sil') target[frame.viseme] = frame.weight * 0.9
    if (p.state === 'speaking' && !frame.viseme) target.jawOpen = Math.max(target.jawOpen ?? 0, p.mouthOpen * 0.5)

    /* 5) Amortiguar y aplicar a todas las mallas con morph targets */
    for (const [k, v] of Object.entries(target)) {
      const hl = VISEME_SET.has(k) || k === 'jawOpen' ? HALF_LIFE.mouth : HALF_LIFE.expression
      s.weights[k] = dampValue(s.weights[k] ?? 0, v, dt, hl)
    }
    s.weights.eyeBlinkLeft = Math.max(s.weights.eyeBlinkLeft ?? 0, blink)
    s.weights.eyeBlinkRight = Math.max(s.weights.eyeBlinkRight ?? 0, blink)
    for (const mesh of rig.morphMeshes) {
      const dict = mesh.morphTargetDictionary!
      const infl = mesh.morphTargetInfluences!
      for (const name in dict) infl[dict[name]!] = GAZE_MORPHS.test(name) ? 0 : (s.weights[name] ?? 0)
    }

    /* 6) Mirada con los huesos de los ojos + micro-sacádicos */
    const g = gazeFromExpression(expr, s.saccade.update(dt, !p.reducedMotion))
    for (const [eye, rest] of [
      [rig.leftEye, rig.rest.leftEye],
      [rig.rightEye, rig.rest.rightEye],
    ] as const) {
      if (!eye) continue
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(g.pitch, g.yaw, 0))
      eye.quaternion.copy(rest).multiply(q)
    }

    /* 7) Cabeza: inclinación y asentimiento por emoción (capa aditiva amortiguada) + balanceo */
    s.roll = dampSigned(s.roll, deg(-expr.headRotate * 0.9), dt, HALF_LIFE.head)
    s.nod = dampSigned(s.nod, expr.headY * 0.012, dt, HALF_LIFE.head)
    s.sway += dt
    const sway = motion.idleSway ? Math.sin(s.sway * 0.7) * 0.012 : 0
    if (rig.head) {
      const add = new THREE.Quaternion().setFromEuler(new THREE.Euler(s.nod, sway, s.roll))
      rig.head.quaternion.multiply(add)
    }

    /* 8) Rendimiento: medición y bajada automática de calidad */
    s.meter.update(rawDt)
    if (!labCtl || labCtl.autoQuality) {
      const down = s.governor.sample(rawDt, p.quality)
      if (down) p.onDowngrade(down)
    }

    /* 9) Telemetría (~4 Hz) */
    if (p.debug) {
      s.telemetryTimer += rawDt
      if (s.telemetryTimer > 0.25) {
        s.telemetryTimer = 0
        const active = [...actions.entries()].filter(([, a]) => a.isRunning() && a.getEffectiveWeight() > 0.01).map(([n]) => n)
        useAvatarDebugStore.getState().publish({
          renderer: 'three',
          state: p.state,
          emotion: p.emotion,
          emotionIntensity: Math.round(p.emotionIntensity * 100) / 100,
          viseme: frame.viseme,
          visemeWeight: Math.round(frame.weight * 100) / 100,
          mouthOpen: Math.round(p.mouthOpen * 100) / 100,
          jawOpen: Math.round((s.weights.jawOpen ?? 0) * 100) / 100,
          activeClips: active,
          quality: p.quality,
          qualityDowngraded: p.downgraded,
          dpr: p.dpr,
          fps: Math.round(s.meter.fps),
          frameMs: Math.round(s.meter.frameMs * 10) / 10,
          drawCalls: gl.info.render.calls,
          triangles: gl.info.render.triangles,
          geometries: gl.info.memory.geometries,
          textures: gl.info.memory.textures,
          motion: motion.breathing ? 'completo' : 'reducido (solo parpadeo y labios)',
        })
      }
    }
  })

  return <primitive object={scene} />
}
