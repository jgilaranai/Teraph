import { Suspense, use, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { AnimationQuality, AvatarEmotion } from '@/core/types'
import type { AvatarRendererProps } from '../types'
import { textToVisemes } from '../rig/blendshapes'
import { AvatarErrorBoundary } from './AvatarErrorBoundary'
import { AvatarController } from './AvatarController'
import { assetManager } from './AssetManager'
import { capQuality, getAvatarDefinition } from './avatarRegistry'
import { CameraController, computeCameraPose, measureBounds, type ModelBounds } from './CameraController'
import { Environment3D, ENVIRONMENTS } from './EnvironmentController'
import { resolveLighting, type ResolvedLighting } from './LightingController'
import { PerformanceController, QUALITY_PROFILES, clampDpr, motionProfile } from './PerformanceController'
import { timelineFromVisemes } from './VisemeController'
import { detectWebGL, estimateGpuMemoryMb } from './resources'
import { usePageVisible } from './hooks'
import { useEngineStore, type StudioControls } from './engineStore'
import type { AvatarDefinition, CameraPresetId, EnvironmentId } from './types'

/**
 * AvatarRenderer: capa React Three Fiber del TERAPH 3D ENGINE.
 * Monta el lienzo (cámara, luces, escenario) y conecta el AvatarController (núcleo sin React)
 * con la conversación o con el Avatar Studio. Se carga en diferido desde AvatarEngine.
 */

export interface AvatarRenderer3DProps extends AvatarRendererProps {
  speech?: string
  reducedMotion: boolean
  /** El 3D no puede mostrarse: el AvatarEngine vuelve al SVG. */
  /** `kind: 'fatal'` = sin WebGL o contexto perdido: no tiene sentido probar otro modelo. */
  onFallback: (reason: string, kind?: 'load' | 'fatal') => void
  /** Modelo cargado y dibujándose (el SVG puede retirarse). */
  onReady?: () => void
  /** Lee los controles del Avatar Studio. */
  studio?: boolean
  /** Publica telemetría (modo depuración). */
  debug?: boolean
  /** Definición explícita (modelos importados). Por defecto, la del registro. */
  definition?: AvatarDefinition
  /** Escenario. Por defecto: ninguno (fondo 2D de la app) salvo en el Studio. */
  environment?: EnvironmentId
}

const FRAMING_PRESET: Record<'bust' | 'portrait', CameraPresetId> = { bust: 'medium', portrait: 'closeup' }

export default function AvatarRenderer(props: AvatarRenderer3DProps) {
  const { assistant, quality: requested, onFallback, studio, debug } = props
  const def = props.definition ?? getAvatarDefinition(assistant.id)
  const visible = usePageVisible()
  const [quality, setQuality] = useState<AnimationQuality>(def ? capQuality(requested, def) : requested)
  const [downgraded, setDowngraded] = useState(false)
  const st = useEngineStore((s) => (studio ? s.studio : null))
  const webgl = useMemo(() => detectWebGL(), [])
  const glRef = useRef<THREE.WebGLRenderer | null>(null)

  useEffect(() => {
    setQuality(def ? capQuality(requested, def) : requested)
    setDowngraded(false)
  }, [requested, def])

  useEffect(() => {
    if (!webgl) onFallback('WebGL no disponible en este navegador', 'fatal')
    else if (!def) onFallback('Este personaje no tiene modelo 3D registrado')
  }, [webgl, def, onFallback])

  // Prueba real de pérdida de contexto (Studio): el handler de `onCreated` cae al SVG.
  // Si se pide antes de que exista el lienzo, la orden queda pendiente hasta `onCreated`
  // (antes se perdía: carrera detectada por el E2E con la máquina cargada).
  const handledLoss = useRef(st?.loseContextNonce ?? 0)
  const loseContextIfPending = () => {
    const n = useEngineStore.getState().studio.loseContextNonce
    if (!studio || n === handledLoss.current || !glRef.current) return
    handledLoss.current = n
    glRef.current.getContext().getExtension('WEBGL_lose_context')?.loseContext()
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(loseContextIfPending, [st?.loseContextNonce])

  const environment: EnvironmentId = st ? st.environment : (props.environment ?? 'none')
  const lighting = resolveLighting(st?.lighting ?? def?.lighting ?? 'calm', quality, {
    exposure: st?.exposure,
    key: st?.keyLight,
    fill: st?.fillLight,
    rim: st?.rimLight,
    ambient: st?.ambientLight,
    shadows: st ? st.shadows : environment !== 'none',
  })
  const profile = QUALITY_PROFILES[quality]
  const dpr = clampDpr(typeof window !== 'undefined' ? window.devicePixelRatio : 1, quality)
  const modelKey = st?.simulateLoadError ? '/models/__no_existe__.glb' : (def?.model.url ?? '')

  useEffect(() => {
    if (debug || studio) useEngineStore.getState().publish({ renderer: 'three', fallbackReason: null, webgl, paused: !visible })
  }, [debug, studio, webgl, visible])

  if (!webgl || !def || !modelKey) return null
  // three 0.187 retiró PCFSoftShadowMap: el suavizado se hace con PCF + shadow.radius (ver Lights).
  const shadowMode = lighting.shadows.enabled ? 'percentage' : false

  return (
    <div className="h-full w-full" role="img" aria-label={`Avatar 3D de ${assistant.name}, asistente de IA (prototipo)`}>
      {/* key: al cambiar de modelo (p. ej. V3 → V2 de respaldo) la red de seguridad se reinicia. */}
      <AvatarErrorBoundary key={`${def.id}:${modelKey}`} onError={onFallback}>
        <Canvas
          key={`${modelKey}:${profile.antialias}:${shadowMode}`}
          dpr={dpr}
          shadows={shadowMode}
          frameloop={visible ? 'always' : 'never'}
          gl={{ alpha: true, antialias: profile.antialias, powerPreference: 'high-performance', preserveDrawingBuffer: !!studio }}
          camera={{ fov: 26, near: 0.05, far: 30, position: [0, 1.55, 1.35] }}
          onCreated={({ gl }) => {
            glRef.current = gl
            gl.setClearColor(0x000000, 0)
            const canvas = gl.domElement
            canvas.addEventListener('webglcontextlost', (e) => {
              e.preventDefault()
              // R3F destruye a propósito el contexto de un lienzo que se desmonta (cambio de
              // calidad, salida de la sala). Solo es un fallo real si el lienzo sigue en la página.
              if (canvas.isConnected) onFallback('Se perdió el contexto WebGL', 'fatal')
            })
            loseContextIfPending() // orden del Studio llegada antes de crear el lienzo
          }}
          aria-hidden
        >
          <SceneSetup lighting={lighting} environment={environment} studio={st} />
          <Lights rig={lighting} />
          <Environment3D id={environment} quality={quality} shadows={lighting.shadows.enabled} />
          {st?.grid && <gridHelper args={[10, 40, '#8a83b0', '#4a4560']} />}
          {profile.ambientDepth && environment === 'none' && !st && (
            <DepthBokeh animated={!props.reducedMotion && quality !== 'low'} />
          )}
          <Suspense fallback={null}>
            <AvatarModel
              {...props}
              def={def}
              modelKey={modelKey}
              quality={quality}
              downgraded={downgraded}
              dpr={dpr}
              envOffsetY={ENVIRONMENTS[environment].avatarOffsetY}
              shadows={lighting.shadows.enabled}
              onDowngrade={(q) => {
                setQuality(q)
                setDowngraded(true)
              }}
            />
          </Suspense>
        </Canvas>
      </AvatarErrorBoundary>
    </div>
  )
}

/* ───────────── Exposición y fondo ───────────── */
function SceneSetup({
  lighting,
  environment,
  studio,
}: {
  lighting: ResolvedLighting
  environment: EnvironmentId
  studio: StudioControls | null
}) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const envBg = ENVIRONMENTS[environment].background
  const bg = studio ? (studio.background === 'transparent' ? envBg : studio.background) : envBg
  useEffect(() => {
    gl.toneMappingExposure = lighting.exposure
  }, [gl, lighting.exposure])
  useEffect(() => {
    scene.background = bg ? new THREE.Color(bg) : null
    return () => {
      scene.background = null
    }
  }, [scene, bg])
  return null
}

/* ───────────── Luces: principal, relleno, contraluz y ambiental ───────────── */
function Lights({ rig }: { rig: ResolvedLighting }) {
  const s = rig.shadows
  return (
    <>
      <hemisphereLight color={rig.ambient.sky} groundColor={rig.ambient.ground} intensity={rig.ambient.intensity} />
      <directionalLight
        name="KeyLight"
        color={rig.key.color}
        intensity={rig.key.intensity}
        position={rig.key.position}
        castShadow={s.enabled}
        shadow-mapSize={[s.mapSize, s.mapSize]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={s.soft ? 4 : 1}
        shadow-camera-left={-2.5}
        shadow-camera-right={2.5}
        shadow-camera-top={2.5}
        shadow-camera-bottom={-2.5}
        shadow-camera-near={0.5}
        shadow-camera-far={9}
      />
      <directionalLight name="FillLight" color={rig.fill.color} intensity={rig.fill.intensity} position={rig.fill.position} />
      {rig.rim.intensity > 0 && (
        <directionalLight name="RimLight" color={rig.rim.color} intensity={rig.rim.intensity} position={rig.rim.position} />
      )}
    </>
  )
}

/* ───────────── Profundidad sin escenario: luces desenfocadas ───────────── */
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
interface ModelProps extends AvatarRenderer3DProps {
  def: AvatarDefinition
  modelKey: string
  downgraded: boolean
  dpr: number
  envOffsetY: number
  shadows: boolean
  onDowngrade: (q: AnimationQuality) => void
}

function AvatarModel(props: ModelProps) {
  const { modelKey, def, envOffsetY, shadows, studio } = props
  const model = use(assetManager.get(modelKey))
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const wireframe = useEngineStore((s) => !!studio && s.studio.wireframe)
  const showSkeleton = useEngineStore((s) => !!studio && s.studio.showSkeleton)

  // Copia propia (esqueleto incluido): la caché conserva el original.
  const scene = useMemo(() => cloneSkinned(model.scene) as THREE.Group, [model])
  const group = useRef<THREE.Group>(null)
  const ctl = useRef<AvatarController | null>(null)
  const bounds = useRef<ModelBounds | null>(null)
  const propsRef = useRef(props)
  propsRef.current = props
  const gpuMb = useMemo(() => estimateGpuMemoryMb(model.scene), [model])

  useEffect(() => {
    assetManager.acquire(modelKey)
    return () => assetManager.release(modelKey)
  }, [modelKey])

  // El controlador se crea en un efecto (no en useMemo) para que StrictMode no reutilice uno ya liberado.
  useEffect(() => {
    scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) m.frustumCulled = false
    })
    const c = new AvatarController(scene, model.animations, def)
    ctl.current = c
    propsRef.current.onReady?.()
    if (propsRef.current.debug || studio)
      useEngineStore.getState().publish({
        modelKey,
        modelBytes: model.stats.bytes,
        modelTriangles: model.stats.triangles,
        bones: model.stats.bones,
        morphTargets: model.stats.morphTargets,
        clips: model.stats.clips,
        missingMorphs: c.info.missingMorphs,
        boneMap: { ...c.info.bones } as Record<string, string>,
        gazeMode: c.info.gazeMode,
        emotionClips: c.info.emotionClips,
        estimatedGpuMb: gpuMb,
      })
    return () => {
      c.dispose()
      if (ctl.current === c) ctl.current = null
    }
  }, [scene, model, def, modelKey, studio, gpuMb])

  // Colocación (transformación del registro + asiento del escenario) y medidas para la cámara.
  useEffect(() => {
    const g = group.current
    if (!g) return
    const t = def.transform
    g.position.set(t.position[0], t.position[1] + envOffsetY, t.position[2])
    g.rotation.set(0, t.rotationY, 0)
    g.scale.setScalar(t.scale)
    bounds.current = measureBounds(
      g,
      def.bones.leftEye ? [def.bones.leftEye, def.bones.rightEye ?? ''] : undefined,
      def.bones.head,
    )
  }, [def, envOffsetY, scene])

  useEffect(() => {
    scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      m.castShadow = shadows
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        if ('wireframe' in mat) (mat as THREE.MeshStandardMaterial).wireframe = wireframe
      }
    })
  }, [scene, shadows, wireframe])

  const skeleton = useMemo(() => (showSkeleton ? new THREE.SkeletonHelper(scene) : null), [showSkeleton, scene])
  useEffect(() => () => skeleton?.dispose(), [skeleton])

  const camCtl = useMemo(() => new CameraController(), [])
  const perf = useMemo(() => new PerformanceController(), [])
  const nonces = useRef({ blink: 0, play: 0, stop: 0, timeline: 0, emotionOnce: 0, emotionStop: 0 })
  const telemetryTimer = useRef(0)

  useFrame((_, rawDt) => {
    const c = ctl.current
    const p = propsRef.current
    if (!c) return
    const s = studio ? useEngineStore.getState().studio : null
    const motion = motionProfile(p.quality, p.reducedMotion)

    // Órdenes puntuales del Studio (nonces).
    if (s) {
      const n = nonces.current
      if (s.blinkNonce !== n.blink) {
        n.blink = s.blinkNonce
        c.blink.trigger()
      }
      if (s.playClip && s.playClip.nonce !== n.play) {
        n.play = s.playClip.nonce
        c.animation.play(s.playClip.name, s.playClip.loop)
      }
      if (s.stopClipNonce !== n.stop) {
        n.stop = s.stopClipNonce
        c.animation.stopManual()
      }
      if (s.timelineNonce !== n.timeline) {
        n.timeline = s.timelineNonce
        c.playVisemeTimeline(timelineFromVisemes(textToVisemes('Hola, soy Sofía. ¿Cómo estás hoy?')))
      }
      if (s.emotionOnce && s.emotionOnce.nonce !== n.emotionOnce) {
        n.emotionOnce = s.emotionOnce.nonce
        c.emotions.playOnce(s.emotionOnce.emotion as AvatarEmotion, s.emotionOnce.intensity)
      }
      if (s.emotionStopNonce !== n.emotionStop) {
        n.emotionStop = s.emotionStopNonce
        c.emotions.stopOnce()
      }
    }

    const frame = c.update(
      rawDt,
      {
        state: p.state,
        emotion: p.emotion,
        emotionIntensity: p.emotionIntensity,
        speech: p.speech ?? '',
        mouthOpen: p.mouthOpen,
        reactionId: p.reactionId,
      },
      motion,
      s
        ? {
            paused: s.paused,
            speed: s.speed,
            expressionIntensity: s.expressionIntensity,
            morphs: s.morphs,
            manualViseme: s.manualViseme,
            articulation: s.articulation,
            blink: s.autoBlink,
            emotionClips: s.emotionClipsEnabled,
            breathing: s.breathing && motion.breathing,
          }
        : {},
      camera.position,
    )

    // Cámara: encuadre calculado con las medidas del modelo.
    if (bounds.current) {
      const pose = computeCameraPose(s?.cameraPreset ?? FRAMING_PRESET[p.framing], bounds.current, {
        orbitYaw: s?.orbitYaw,
        orbitPitch: s?.orbitPitch,
        zoom: s?.zoom,
        aspect: size.width / Math.max(1, size.height),
        groundY: p.envOffsetY !== 0 ? 0 : undefined,
      })
      camCtl.apply(camera, pose, rawDt)
    }

    // Rendimiento: medición y bajada automática de calidad.
    const down = perf.frame(rawDt, p.quality, s ? s.autoQuality : true)
    if (down) p.onDowngrade(down)

    // Telemetría (~4 Hz).
    if (p.debug || studio) {
      telemetryTimer.current += rawDt
      if (telemetryTimer.current > 0.25) {
        telemetryTimer.current = 0
        const weights: Record<string, number> = {}
        for (const [k, v] of Object.entries(frame.weights)) if (v > 0.005) weights[k] = Math.round(v * 100) / 100
        useEngineStore.getState().publish({
          renderer: 'three',
          state: p.state,
          emotion: p.emotion,
          emotionIntensity: Math.round(p.emotionIntensity * 100) / 100,
          viseme: frame.viseme,
          visemeWeight: frame.visemeWeight,
          mouthOpen: Math.round(p.mouthOpen * 100) / 100,
          jawOpen: frame.jawOpen,
          activeClips: frame.activeClips,
          quality: p.quality,
          qualityDowngraded: p.downgraded,
          dpr: p.dpr,
          ...perf.metrics(gl.info),
          weights,
          emotionLayer: frame.emotionLayer,
          motion: motion.breathing ? 'completo' : 'reducido (solo parpadeo y labios)',
        })
      }
    }
  })

  return (
    <group ref={group}>
      <primitive object={scene} />
      {skeleton && <primitive object={skeleton} />}
    </group>
  )
}
