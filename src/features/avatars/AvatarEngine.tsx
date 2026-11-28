import type { ComponentType } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import type { AnimationQuality, AssistantConfig, AvatarEmotion, AvatarRendererKind, AvatarState } from '@/core/types'
import { SvgAvatar } from './SvgAvatar'
import type { AvatarRendererProps } from './types'
import { SVG_CAPABILITIES, THREE_CAPABILITIES } from './types'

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
  renderer?: AvatarRendererKind
  className?: string
}

/**
 * AvatarEngine: fachada única para mostrar a un especialista.
 * Hoy usa el renderizador SVG. Para pasar a 3D basta con implementar un
 * `ThreeAvatar` (React Three Fiber + GLB con morph targets) que reciba las mismas
 * AvatarRendererProps y registrarlo en `RENDERERS`. La UI no cambia.
 */
const RENDERERS: Record<AvatarRendererKind, ComponentType<AvatarRendererProps>> = {
  svg: SvgAvatar,
  three: SvgAvatar, // provisional: se sustituirá por ThreeAvatar (carga diferida) en la fase 3D
}

export function getAvatarCapabilities(kind: AvatarRendererKind) {
  return kind === 'three' ? THREE_CAPABILITIES : SVG_CAPABILITIES
}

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
  className = '',
}: AvatarEngineProps) {
  const Renderer = RENDERERS[renderer]
  return (
    <div className={`relative isolate ${className}`} data-avatar-state={state}>
      {showStateFx && <StateAura color={assistant.color} state={state} quality={quality} />}
      <div className="relative z-10 h-full w-full">
        <Renderer
          assistant={assistant}
          state={state}
          mouthOpen={mouthOpen}
          quality={quality}
          framing={framing}
          decorative={!showStateFx}
          emotion={emotion}
          emotionIntensity={Math.min(1, emotionIntensity * assistant.expressiveness)}
          reactionId={reactionId}
        />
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
