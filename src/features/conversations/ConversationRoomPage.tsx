import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { motion, AnimatePresence } from 'motion/react'
import {
  ArrowLeft,
  Captions,
  CaptionsOff,
  ChevronDown,
  Keyboard,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  PanelRightOpen,
  TriangleAlert,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { ASSISTANTS, getAssistant } from '@/config/assistants'
import { ROUTES } from '@/core/constants'
import type { AssistantConfig } from '@/core/types'
import { accentVars, AIBadge, cx, IconButton, SimulationBadge, Slider } from '@/components/ui'
import { AvatarEngine } from '@/features/avatars/AvatarEngine'
import { EnvironmentScene } from '@/features/avatars/EnvironmentScene'
import { STATE_LABELS } from '@/features/avatars/types'
import { EMOTION_LABELS } from '@/services/emotion'
import { useLayoutMode } from '@/layouts/responsive/useLayoutMode'
import { useSessionStore } from '@/stores/sessionStore'
import { AvatarDebugOverlay } from '@/features/avatars/engine/AvatarDebugOverlay'
import { usePrefersReducedMotion } from '@/features/avatars/engine/hooks'
import { resolveRoomIdentity, type RoomIdentity } from '@/features/characters/roomCharacter'
import { useCharacterStore } from '@/stores/characterStore'
import { useConversationStore } from '@/stores/conversationStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { useUIStore } from '@/stores/uiStore'
import { ChatPanel, type ChatPanelHandle } from './ChatPanel'
import { SafetyBanner } from './SafetyBanner'
import { useConversationEngine } from './useConversationEngine'

/** Ruta /sala/:id — remonta la sala al cambiar de especialista o conversación. */
export default function ConversationRoomPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const location = useLocation()
  const base = getAssistant(id)
  const c = params.get('c')
  const characterParam = params.get('personaje')
  const conversation = useConversationStore((s) => (c ? s.conversations.find((x) => x.id === c) : undefined))
  const characters = useCharacterStore((s) => s.characters)
  const identity = useMemo(
    () => (base ? resolveRoomIdentity(base, { characterParam, conversation, characters }) : null),
    [base, characterParam, conversation, characters],
  )
  if (!base || !identity) return <Navigate to={ROUTES.specialists} replace />
  const fresh = (location.state as { fresh?: number } | null)?.fresh ?? 0
  return (
    <Room
      key={`${base.id}:${identity.character?.id ?? ''}:${c ?? ''}:${fresh}`}
      identity={identity}
      conversationId={c}
      initialQuestion={params.get('q')}
    />
  )
}

function Room({
  identity,
  conversationId,
  initialQuestion,
}: {
  identity: RoomIdentity
  conversationId: string | null
  initialQuestion: string | null
}) {
  const a: AssistantConfig = identity.assistant
  const navigate = useNavigate()
  const engine = useConversationEngine(a, conversationId, identity.character)
  const avatarState = useSessionStore((s) => s.avatarState)
  const subtitle = useSessionStore((s) => s.subtitle)
  const mouthOpen = useSessionStore((s) => s.mouthOpen)
  const error = useSessionStore((s) => s.error)
  const safety = useSessionStore((s) => s.safety)
  const emotion = useSessionStore((s) => s.emotion)
  const emotionIntensity = useSessionStore((s) => s.emotionIntensity)
  const reactionId = useSessionStore((s) => s.reactionId)
  const settings = useSettingsStore()
  const panelOpen = useUIStore((s) => s.chatPanelOpen)
  const setPanelOpen = useUIStore((s) => s.setChatPanelOpen)
  const mode = useLayoutMode()
  const stageRef = useRef<HTMLDivElement>(null)
  const chatRef = useRef<ChatPanelHandle>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const [switcherOpen, setSwitcherOpen] = useState(false)
  const [rendererKind, setRendererKind] = useState<'three' | 'svg'>('svg')
  const consumed = useRef(false)
  const prefersReducedMotion = usePrefersReducedMotion()
  // Modo de depuración del avatar: /sala/:id?avatarDebug=1
  const avatarDebug = useMemo(() => new URLSearchParams(window.location.search).has('avatarDebug'), [])

  // Pregunta inicial (?q=…) desde dashboard o perfil. El temporizador hace el envío
  // robusto ante el doble montaje de StrictMode en desarrollo.
  useEffect(() => {
    if (!initialQuestion || consumed.current) return
    const t = window.setTimeout(() => {
      consumed.current = true
      void engine.send(initialQuestion)
      const url = new URL(window.location.href)
      url.searchParams.delete('q')
      window.history.replaceState(window.history.state, '', url.pathname + url.search)
    }, 350)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuestion])

  useEffect(() => {
    const onFs = () => setFullscreen(document.fullscreenElement === stageRef.current?.parentElement)
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  const toggleFullscreen = async () => {
    const el = stageRef.current?.parentElement
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await el?.requestFullscreen()
    } catch {
      /* pantalla completa no disponible */
    }
  }

  const focusKeyboard = () => {
    setPanelOpen(true)
    window.setTimeout(() => chatRef.current?.focus(), 60)
  }

  const newConversation = () => navigate(ROUTES.room(a.id), { state: { fresh: Date.now() } })

  const showPanel = panelOpen && mode !== 'mobile'
  const avatarHeight = mode === 'compact' || mode === 'mobile' ? 'h-[72%]' : 'h-[80%]'

  return (
    <div className="flex h-full w-full bg-bg">
      {/* Escenario */}
      <section ref={stageRef} className="relative flex min-w-0 flex-1 flex-col overflow-hidden" aria-label={`Sala de ${a.name}`}>
        <EnvironmentScene assistant={a} />

        {/* Barra superior */}
        <header className="relative z-30 flex h-16 shrink-0 items-center justify-between gap-3 px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <IconButton label="Volver" size="sm" onClick={() => navigate(ROUTES.specialist(a.id))}>
              <ArrowLeft className="size-4" />
            </IconButton>
            <div className="relative">
              <button
                onClick={() => setSwitcherOpen((v) => !v)}
                aria-expanded={switcherOpen}
                aria-haspopup="menu"
                className="flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-1.5 transition-colors hover:bg-white/[0.06]"
              >
                <span className="size-2 rounded-full" style={{ backgroundColor: a.color }} />
                <span className="whitespace-nowrap text-[15px] font-semibold">{a.name}</span>
                <span className="hidden whitespace-nowrap text-[13px] text-muted xl:inline">· {a.specialty}</span>
                {identity.character && (
                  <span
                    className="hidden rounded-full bg-black/25 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-white lg:inline"
                    title="Personaje creado por ti. Responde con los conocimientos, límites y privacidad de su rol base."
                  >
                    Personaje propio
                  </span>
                )}
                <ChevronDown className={cx('size-4 text-muted transition-transform', switcherOpen && 'rotate-180')} />
              </button>
              <AnimatePresence>
                {switcherOpen && (
                  <SpecialistSwitcher
                    current={a.id}
                    onClose={() => setSwitcherOpen(false)}
                    onPick={(id) => {
                      setSwitcherOpen(false)
                      navigate(ROUTES.room(id))
                    }}
                  />
                )}
              </AnimatePresence>
            </div>
            <span className="hidden 2xl:inline-flex">
              <AIBadge className="bg-black/20" />
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <span
              className="hidden items-center gap-1 rounded-full bg-warning/10 px-2.5 py-1 text-[11px] font-medium text-warning 2xl:inline-flex"
              title="Todas las respuestas y el micrófono son simulados en esta versión."
            >
              Modo demostración
            </span>
            <StatusPill
              state={avatarState}
              color={a.color}
              emotionLabel={
                settings.emotionalExpressions && settings.showEmotionLabel && avatarState !== 'error'
                  ? EMOTION_LABELS[emotion]
                  : ''
              }
            />
            {!showPanel && mode !== 'mobile' && (
              <IconButton label="Mostrar conversación" size="sm" onClick={() => setPanelOpen(true)}>
                <PanelRightOpen className="size-4" />
              </IconButton>
            )}
          </div>
        </header>

        {/* Avatar */}
        <div className="relative z-10 flex min-h-0 flex-1 items-end justify-center">
          <AvatarEngine
            assistant={a}
            state={avatarState}
            mouthOpen={mouthOpen}
            emotion={settings.emotionalExpressions ? emotion : 'neutral'}
            emotionIntensity={emotionIntensity * (settings.emotionStrength === 'subtle' ? 0.75 : 1)}
            reactionId={reactionId}
            quality={settings.reduceMotion ? 'low' : settings.animationQuality}
            renderer={settings.avatarRenderer}
            environment={settings.avatarScene3D ? 'consultation' : 'none'}
            onRendererChange={setRendererKind}
            speech={subtitle}
            reducedMotion={settings.reduceMotion || prefersReducedMotion}
            debug={avatarDebug}
            className={
              settings.avatarScene3D && rendererKind === 'three'
                ? // Con escenario 3D el lienzo ocupa todo el escenario y se funde arriba y abajo.
                  'h-full w-full [mask-image:linear-gradient(to_bottom,transparent_0%,black_10%,black_82%,transparent_100%)]'
                : cx(
                    'aspect-[400/460] max-w-full [mask-image:linear-gradient(to_bottom,black_78%,transparent_100%)]',
                    avatarHeight,
                  )
            }
          />
          {rendererKind === 'three' && a.avatar.model?.status === 'placeholder' && (
            <span
              className="absolute bottom-3 left-4 rounded-full bg-black/40 px-2.5 py-1 text-[11px] font-medium text-white/85 backdrop-blur"
              title="Modelo 3D provisional para validar el motor. No es el diseño definitivo."
            >
              Prototipo 3D · modelo provisional
            </span>
          )}
          {avatarDebug && <AvatarDebugOverlay className="absolute top-2 left-4 z-30 w-80" />}
        </div>

        {/* Avisos apilados: seguridad (detector de riesgo, independiente de las emociones) y error */}
        <div className="pointer-events-none absolute inset-x-0 top-20 z-40 flex flex-col items-center gap-2 px-6 [&>*]:pointer-events-auto">
          <AnimatePresence>
            {safety && <SafetyBanner key="safety" categories={safety.categories} onDismiss={engine.dismissSafety} />}
            {identity.missingCharacterName && (
              <p key="missing-character" role="status" className="glass rounded-xl px-4 py-2 text-[13px] text-ink">
                «{identity.missingCharacterName}» ya no existe en este dispositivo. Estás hablando con {a.name}.
              </p>
            )}
            {error && (
              <motion.div
                key="error"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-danger/25 bg-danger/10 px-4 py-2.5 text-sm text-danger backdrop-blur"
              >
                <TriangleAlert className="size-4" aria-hidden /> {error}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Subtítulos */}
        <div className="pointer-events-none absolute inset-x-0 bottom-32 z-20 flex justify-center px-6">
          <AnimatePresence>
            {settings.subtitles && (subtitle || avatarState === 'listening') && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                className="glass max-w-3xl rounded-2xl px-5 py-3 text-center hairline"
              >
                {avatarState === 'listening' ? (
                  <p className="text-[15px] text-muted">
                    Escuchando… <span className="text-faint">(micrófono simulado: se usará una pregunta de ejemplo)</span>
                  </p>
                ) : (
                  <>
                    <p className="line-clamp-3 text-[16px] leading-relaxed lg:text-[17px]">{lastSentences(subtitle)}</p>
                    <div className="mt-1.5 flex items-center justify-center gap-2 text-[11px] text-faint">
                      <span className="accent-text" style={accentVars(a)}>
                        {a.name}
                      </span>
                      <SimulationBadge />
                    </div>
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Controles */}
        <div className="relative z-30 flex shrink-0 justify-center pb-6">
          <div className="glass flex items-center gap-1.5 rounded-full p-2 shadow-lift hairline">
            <IconButton
              label={settings.subtitles ? 'Ocultar subtítulos' : 'Mostrar subtítulos'}
              active={settings.subtitles}
              onClick={() => settings.set('subtitles', !settings.subtitles)}
            >
              {settings.subtitles ? <Captions className="size-[18px]" /> : <CaptionsOff className="size-[18px]" />}
            </IconButton>
            <div className="flex items-center gap-1 pr-1">
              <IconButton
                label={settings.muted ? 'Activar sonido' : 'Silenciar'}
                onClick={() => settings.set('muted', !settings.muted)}
              >
                {settings.muted || settings.volume === 0 ? (
                  <VolumeX className="size-[18px]" />
                ) : (
                  <Volume2 className="size-[18px]" />
                )}
              </IconButton>
              <Slider
                label="Volumen"
                value={settings.muted ? 0 : settings.volume}
                onChange={(v) => {
                  settings.set('volume', v)
                  if (settings.muted && v > 0) settings.set('muted', false)
                }}
                className="hidden w-20 lg:block"
              />
            </div>
            <motion.div whileTap={{ scale: 0.94 }} className="relative mx-1">
              <span
                className="pointer-events-none absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 rounded-full bg-[#f2c46d] px-1.5 py-px text-[9px] font-bold tracking-wide text-[#0b1020]"
                aria-hidden
              >
                SIMULADO
              </span>
              {engine.listening && (
                <span className="animate-pulse-ring absolute inset-0 rounded-full" style={{ backgroundColor: a.color }} />
              )}
              <IconButton
                label={engine.listening ? 'Detener escucha' : 'Hablar (micrófono simulado)'}
                tone="solid"
                accent={engine.listening ? 'var(--color-danger)' : a.color}
                size="xl"
                onClick={engine.listening ? engine.stopListening : engine.startListening}
                disabled={engine.busy}
                className="relative shadow-lg"
              >
                {engine.listening ? <MicOff className="size-6" /> : <Mic className="size-6" />}
              </IconButton>
            </motion.div>
            <IconButton label="Escribir" onClick={focusKeyboard}>
              <Keyboard className="size-[18px]" />
            </IconButton>
            <IconButton label={fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'} onClick={toggleFullscreen}>
              {fullscreen ? <Minimize2 className="size-[18px]" /> : <Maximize2 className="size-[18px]" />}
            </IconButton>
          </div>
        </div>
      </section>

      {/* Panel lateral derecho */}
      <AnimatePresence initial={false}>
        {showPanel && (
          <motion.div
            key="panel"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="h-full"
          >
            <ChatPanel
              ref={chatRef}
              assistant={a}
              engine={engine}
              avatarState={avatarState}
              onNewConversation={newConversation}
              onClose={() => setPanelOpen(false)}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Muestra solo el final del texto para que el subtítulo no crezca sin límite. */
function lastSentences(text: string, max = 220) {
  if (text.length <= max) return text
  const cut = text.slice(-max)
  const i = cut.search(/[.!?]\s/)
  return i >= 0 && i < max - 40 ? cut.slice(i + 2) : `…${cut.slice(cut.indexOf(' ') + 1)}`
}

function StatusPill({ state, color, emotionLabel }: { state: keyof typeof STATE_LABELS; color: string; emotionLabel: string }) {
  const c = state === 'error' ? 'var(--color-danger)' : state === 'idle' ? 'var(--color-success)' : color
  return (
    <motion.div
      layout
      className="glass flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium hairline"
      aria-live="polite"
    >
      <span className="relative flex size-2">
        {state !== 'idle' && (
          <span className="absolute inset-0 animate-ping rounded-full opacity-70" style={{ backgroundColor: c }} />
        )}
        <span className="relative size-2 rounded-full" style={{ backgroundColor: c }} />
      </span>
      <AnimatePresence mode="wait">
        <motion.span
          key={state}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.15 }}
        >
          {STATE_LABELS[state]}
        </motion.span>
      </AnimatePresence>
      <AnimatePresence>
        {emotionLabel && (
          <motion.span
            key={emotionLabel}
            initial={{ opacity: 0, width: 0 }}
            animate={{ opacity: 1, width: 'auto' }}
            exit={{ opacity: 0, width: 0 }}
            transition={{ duration: 0.35 }}
            className="overflow-hidden whitespace-nowrap font-normal text-muted"
            title="Cómo está percibiendo el asistente tu mensaje"
          >
            · {emotionLabel}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

function SpecialistSwitcher({
  current,
  onPick,
  onClose,
}: {
  current: string
  onPick: (id: AssistantConfig['id']) => void
  onClose: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} aria-hidden />
      <motion.div
        role="menu"
        initial={{ opacity: 0, y: -6, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -6, scale: 0.98 }}
        transition={{ duration: 0.16 }}
        className="absolute top-full left-0 z-50 mt-2 w-72 rounded-2xl bg-bg-2 p-1.5 shadow-lift hairline"
      >
        <p className="px-3 pt-2 pb-1.5 text-[11px] font-semibold tracking-[0.12em] text-faint uppercase">
          Cambiar de especialista
        </p>
        {ASSISTANTS.map((s) => (
          <button
            key={s.id}
            role="menuitem"
            onClick={() => onPick(s.id)}
            className={cx(
              'flex w-full cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-white/[0.05]',
              s.id === current && 'bg-white/[0.06]',
            )}
          >
            <span
              className="size-9 overflow-hidden rounded-full"
              style={{ background: `color-mix(in oklab, ${s.color} 22%, var(--color-surface))` }}
            >
              <AvatarEngine assistant={s} framing="portrait" showStateFx={false} quality="low" className="h-full w-full" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium">{s.name}</span>
              <span className="block truncate text-xs text-muted">{s.specialty}</span>
            </span>
          </button>
        ))}
        <Link
          to={ROUTES.specialists}
          onClick={onClose}
          className="mt-1 block rounded-xl px-3 py-2 text-center text-xs text-muted hover:bg-white/[0.04] hover:text-ink"
        >
          Ver todos los perfiles
        </Link>
      </motion.div>
    </>
  )
}
