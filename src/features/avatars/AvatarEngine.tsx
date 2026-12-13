import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import type { AnimationQuality, AssistantConfig, AvatarEmotion, AvatarRendererKind, AvatarState } from '@/core/types'
import { SvgAvatar } from './SvgAvatar'
import type { AvatarRendererProps } from './types'
import { SVG_CAPABILITIES, THREE_CAPABILITIES } from './types'
import { detectWebGL } from './engine/resources'
import { useEngineStore } from './engine/engineStore'
import { getAvatarDefinition } from './engine/avatarRegistry'
import { chooseRenderer, readDeviceCapabilities, type RendererPreference } from './engine/PerformanceController'
import type { AvatarDefinition, EnvironmentId } from './engine/types'

/** El motor 3D (Three.js + R3F) solo se descarga cuando se usa. */
const AvatarRenderer = lazy(() => import('./engine/AvatarRenderer'))

export interface AvatarEngineProps {
  assistant: AssistantConfig
  state?: AvatarState
  mouthOpen?: number
  /** Emoción de respuesta del avatar (ver services/emotion). */
  emotion?: AvatarEmotion
  /** 0..1 antes de aplicar la expresividad del especialista. */
  emotionIntensity?: number
  reactionId?: number
  quality?: AnimationQuality
  framing?: AvatarRendererProps['framing']
  /** Efectos visuales de estado (halo, ondas, anillos). */
  showStateFx?: boolean
  /**
   * Renderizador preferido: 'svg', 'three' (lo intenta y cae a SVG si falla) o 'auto'
   * (3D solo si el equipo lo soporta bien).
   */
  renderer?: AvatarRendererKind | 'auto'
  /** Texto que está diciendo el avatar (visemas aproximados en 3D). */
  speech?: string
  /** Movimiento reducido (preferencia del sistema o del usuario). */
  reducedMotion?: boolean
  /** Avatar Studio: lee sus controles. */
  studio?: boolean
  /** Definición 3D explícita (modelos importados en el Studio). */
  definition?: AvatarDefinition
  /** Escenario 3D (por defecto ninguno: se ve el entorno 2D de la app). */
  environment?: EnvironmentId
  /** Avisa de qué renderizador se está usando realmente (tras la decisión automática o un fallback). */
  onRendererChange?: (kind: 'three' | 'svg') => void
  /** Publica telemetría para el modo de depuración. */
  debug?: boolean
  className?: string
}

let webglCache: ReturnType<typeof detectWebGL> | undefined
const webglSupport = () => (webglCache === undefined ? (webglCache = detectWebGL()) : webglCache)

export function getAvatarCapabilities(kind: AvatarRendererKind) {
  return kind === 'three' ? THREE_CAPABILITIES : SVG_CAPABILITIES
}

/** ¿Se puede usar el 3D para este especialista en este contexto? (puro, testeable) */
export function canUseThree(opts: {
  renderer: RendererPreference
  decorative: boolean
  hasModel: boolean
  webgl: 'webgl2' | 'webgl' | null
  failed: boolean
  cores?: number
  memoryGb?: number
  saveData?: boolean
}): boolean {
  if (opts.decorative || !opts.hasModel || opts.failed) return false
  return chooseRenderer(opts.renderer, opts) === 'three'
}

/**
 * AvatarEngine: fachada única para mostrar a un especialista.
 * - 'svg': renderizador SVG (siempre disponible; miniaturas y tarjetas lo usan siempre).
 * - 'three': ThreeAvatar (carga diferida). Mientras carga, o si falla (sin WebGL, error
 *   de modelo, pérdida de contexto…), se muestra el SVG automáticamente.
 * Solo los avatares grandes (sala, perfil, Lab) pueden ser 3D: nunca hay seis escenas a la vez.
 */
export function AvatarEngine({
  assistant,
  state = 'idle',
  mouthOpen = 0,
  emotion = 'neutral',
  emotionIntensity = 0,
  reactionId = 0,
  quality = 'high',
  framing = 'bust',
  showStateFx = true,
  renderer = 'svg',
  speech,
  reducedMotion = false,
  studio = false,
  definition,
  environment,
  onRendererChange,
  debug = false,
  className = '',
}: AvatarEngineProps) {
  const [failure, setFailure] = useState<{ assistant: string; reason: string } | null>(null)
  // Respaldo de modelo: si el modelo principal falla y su definición tiene `fallback.modelId`
  // (Sofía V3 → V2), se prueba ese antes de caer al SVG.
  const [backup, setBackup] = useState<{ assistant: string; modelId: string; reason: string } | null>(null)
  const baseDef = definition ?? (assistant.avatar.model ? getAvatarDefinition(assistant.id) : undefined)
  const backupDef = backup?.assistant === assistant.id ? getAvatarDefinition(backup.modelId) : undefined
  const effectiveDef = backupDef ?? baseDef
  const failed = failure?.assistant === assistant.id
  const use3D = canUseThree({
    ...(renderer === 'svg' ? { webgl: null } : readDeviceCapabilities(webglSupport())),
    renderer,
    decorative: !showStateFx,
    hasModel: !!baseDef,
    failed,
  })
  // Se decide con una referencia (no con el estado del render) porque el aviso de error puede
  // llegar con un cierre antiguo: sin esto, si fallaban V3 y V2 se volvía a pedir el respaldo
  // y nunca se llegaba al SVG (lo detectó el E2E «si fallan V3 y V2…»).
  const backupTried = useRef<string | null>(null)
  const onFallback = useCallback(
    (reason: string, kind: 'load' | 'fatal' = 'load') => {
      const next = baseDef?.fallback.modelId
      if (kind === 'load' && backupTried.current !== assistant.id && next && getAvatarDefinition(next)) {
        backupTried.current = assistant.id
        setBackup({ assistant: assistant.id, modelId: next, reason })
      } else setFailure({ assistant: assistant.id, reason })
    },
    [assistant.id, baseDef],
  )
  useEffect(() => {
    onRendererChange?.(use3D ? 'three' : 'svg')
  }, [use3D, onRendererChange])

  const readyKey = `${assistant.id}:${effectiveDef?.model.url ?? ''}`
  const [readyFor, setReadyFor] = useState<string | null>(null)
  const ready3D = use3D && readyFor === readyKey
  const onReady = useCallback(() => setReadyFor(readyKey), [readyKey])

  // Reintentar cuando cambian las condiciones (el Studio desactiva el error simulado, cambia de modelo…).
  const simulateError = useEngineStore((s) => studio && s.studio.simulateLoadError)
  const modelKey = definition?.model.url
  const failureRef = useRef(failure || backup)
  failureRef.current = failure || backup
  useEffect(() => {
    if (simulateError || !failureRef.current) return
    setFailure(null)
    setBackup(null)
    backupTried.current = null
    // Reintento explícito: se olvidan las cargas fallidas (quedan en caché a propósito para no
    // reintentar en bucle). Solo se importa si hubo un fallo 3D: así las miniaturas nunca
    // descargan three.js.
    void import('./engine/AssetManager').then((m) => m.assetManager.clearFailed())
  }, [simulateError, renderer, modelKey])

  useEffect(() => {
    if (debug && use3D)
      useEngineStore
        .getState()
        .publish({ modelFallback: backupDef ? `${backup?.reason ?? 'Fallo de carga'} → ${backupDef.label}` : null })
  }, [debug, use3D, backupDef, backup?.reason])

  useEffect(() => {
    if (debug && !use3D)
      useEngineStore.getState().publish({
        renderer: 'svg',
        fallbackReason:
          renderer !== 'svg'
            ? (failure?.reason ?? (webglSupport() ? 'Sin modelo 3D para este personaje' : 'WebGL no disponible'))
            : null,
        state,
        emotion,
      })
  }, [debug, use3D, renderer, failure, state, emotion])

  const rendererProps: AvatarRendererProps = {
    assistant,
    state,
    mouthOpen,
    quality,
    framing,
    decorative: !showStateFx,
    emotion,
    emotionIntensity: Math.min(1, emotionIntensity * assistant.expressiveness),
    reactionId,
  }
  const svg = <SvgAvatar {...rendererProps} />

  return (
    <div className={`relative isolate ${className}`} data-avatar-state={state} data-avatar-renderer={use3D ? 'three' : 'svg'}>
      {showStateFx && <StateAura color={assistant.color} state={state} quality={quality} />}
      <div className="relative z-10 h-full w-full">
        {use3D && (
          <Suspense fallback={null}>
            <AvatarRenderer
              {...rendererProps}
              speech={speech}
              reducedMotion={reducedMotion}
              onFallback={onFallback}
              onReady={onReady}
              studio={studio}
              debug={debug}
              definition={effectiveDef}
              environment={environment}
            />
          </Suspense>
        )}
        {/* El SVG se ve mientras el 3D carga (o siempre, si no hay 3D) y se retira con un fundido. */}
        <div
          className={`absolute inset-0 transition-opacity duration-500 ${ready3D ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
          aria-hidden={ready3D || undefined}
        >
          {svg}
        </div>
      </div>
      {showStateFx && <StateForeground color={assistant.color} state={state} quality={quality} />}
    </div>
  )
}

/* ───────────── Efectos por estado ───────────── */
const ERROR_COLOR = '#FF7A8A'

function StateAura({ color, state, quality }: { color: string; state: AvatarState; quality: AnimationQuality }) {
  const tint = state === 'error' ? ERROR_COLOR : color
  const intensity = { idle: 0.18, listening: 0.32, thinking: 0.24, speaking: 0.34, error: 0.3 }[state]
  return (
    <div className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center" aria-hidden>
      <motion.div
        className="absolute aspect-square w-[78%] rounded-full blur-3xl"
        animate={{ opacity: intensity, scale: state === 'speaking' ? 1.04 : 1, backgroundColor: tint }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      />
      {state === 'listening' && quality !== 'low' && (
        <>
          {[0, 0.6, 1.2].map((delay) => (
            <span
              key={delay}
              className="animate-pulse-ring absolute aspect-square w-[62%] rounded-full border-2"
              style={{ borderColor: tint, animationDelay: `${delay}s` }}
            />
          ))}
        </>
      )}
      {state === 'thinking' && (
        <svg className="animate-spin-slow absolute aspect-square w-[70%]" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="48" fill="none" stroke={tint} strokeOpacity={0.45} strokeWidth={0.6} strokeDasharray="2 5" />
          <circle cx="50" cy="2" r="1.6" fill={tint} />
        </svg>
      )}
    </div>
  )
}

function StateForeground({ color, state, quality }: { color: string; state: AvatarState; quality: AnimationQuality }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[6%] z-20 flex justify-center" aria-hidden>
      <AnimatePresence mode="wait">
        {state === 'thinking' && (
          <motion.div
            key="thinking"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="glass flex gap-1.5 rounded-full px-3.5 py-2"
          >
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="size-1.5 rounded-full"
                style={{ backgroundColor: color }}
                animate={quality === 'low' ? undefined : { opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
                transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.16 }}
              />
            ))}
          </motion.div>
        )}
        {state === 'speaking' && (
          <motion.div
            key="speaking"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="glass flex h-8 items-center gap-[3px] rounded-full px-3.5"
          >
            {Array.from({ length: 9 }).map((_, i) => (
              <motion.span
                key={i}
                className="w-[3px] rounded-full"
                style={{ backgroundColor: color }}
                animate={quality === 'low' ? { height: 8 } : { height: [5, 8 + ((i * 7) % 13), 5] }}
                transition={{ duration: 0.55 + (i % 4) * 0.12, repeat: Infinity, ease: 'easeInOut' }}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
