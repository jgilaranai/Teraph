import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as RPointerEvent,
} from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { ArrowUp, CircleSlash, EyeOff, History, PanelRightClose, Plus, Square, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'
import type { AssistantConfig, AvatarState, Message } from '@/core/types'
import { ROUTES } from '@/core/constants'
import { clockTime } from '@/hooks/format'
import { TEMPORARY_REASON_TEXT } from '@/config/privacy'
import { accentVars, cx, IconButton, SimulationBadge } from '@/components/ui'
import { CHAT_PANEL, useUIStore } from '@/stores/uiStore'
import type { ConversationEngine } from './useConversationEngine'

export interface ChatPanelHandle {
  focus: () => void
}

interface ChatPanelProps {
  assistant: AssistantConfig
  engine: ConversationEngine
  avatarState: AvatarState
  onNewConversation: () => void
  onClose: () => void
  /** 'side' = panel lateral redimensionable (desktop). 'sheet' = futura hoja móvil. */
  variant?: 'side' | 'sheet'
}

export const ChatPanel = forwardRef<ChatPanelHandle, ChatPanelProps>(function ChatPanel(
  { assistant: a, engine, avatarState, onNewConversation, onClose, variant = 'side' },
  ref,
) {
  const width = useUIStore((s) => s.chatPanelWidth)
  const setWidth = useUIStore((s) => s.setChatPanelWidth)
  const [draft, setDraft] = useState('')
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  // Mientras escribes, el avatar "lee" el borrador y reacciona (con una pequeña espera).
  const observeRef = useRef(engine.observeDraft)
  observeRef.current = engine.observeDraft
  useEffect(() => {
    const t = window.setTimeout(() => observeRef.current(draft), 350)
    return () => window.clearTimeout(t)
  }, [draft])

  useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }), [])

  const { messages, busy, listening } = engine
  const userTurns = messages.filter((m) => m.role === 'user').length
  const lastContent = messages[messages.length - 1]?.content.length ?? 0

  // Auto-scroll al final cuando llegan mensajes o tokens.
  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: busy ? 'auto' : 'smooth' })
  }, [messages.length, lastContent, busy, avatarState])

  // Autoajuste de altura del campo de texto.
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [draft])

  const submit = () => {
    if (!draft.trim() || busy) return
    void engine.send(draft)
    setDraft('')
  }
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit()
    }
  }

  // Redimensionado arrastrando el borde izquierdo.
  const onResizeStart = (e: RPointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    const startX = e.clientX
    const startW = width
    const move = (ev: PointerEvent) => setWidth(startW + (startX - ev.clientX))
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      document.body.style.cursor = ''
    }
    document.body.style.cursor = 'col-resize'
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  return (
    <aside
      className={cx(
        'relative flex h-full shrink-0 flex-col border-l border-line bg-bg-2',
        variant === 'sheet' && 'w-full border-l-0',
      )}
      style={variant === 'side' ? { width } : undefined}
      aria-label="Panel de conversación"
    >
      {variant === 'side' && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Redimensionar panel"
          aria-valuemin={CHAT_PANEL.min}
          aria-valuemax={CHAT_PANEL.max}
          aria-valuenow={width}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setWidth(width + 24)
            if (e.key === 'ArrowRight') setWidth(width - 24)
          }}
          onPointerDown={onResizeStart}
          className="group absolute inset-y-0 -left-1 z-10 w-2 cursor-col-resize"
        >
          <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-transparent transition-colors group-hover:bg-primary/60" />
        </div>
      )}

      {/* Cabecera */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-line px-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{engine.conversation?.title ?? `Conversación con ${a.name}`}</p>
          <div className="flex items-center gap-2">
            <ActivityIndicator state={avatarState} color={a.color} />
            {engine.persistence.persistence === 'temporary' && engine.persistence.reason && (
              <span
                className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-1.5 py-px text-[10.5px] font-medium text-warning"
                title={TEMPORARY_REASON_TEXT[engine.persistence.reason]}
                tabIndex={0}
                aria-label={`Conversación temporal. ${TEMPORARY_REASON_TEXT[engine.persistence.reason]}`}
              >
                <EyeOff className="size-3" aria-hidden /> Temporal
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center">
          <IconButton label="Nueva conversación" size="sm" onClick={onNewConversation}>
            <Plus className="size-4" />
          </IconButton>
          <Link
            to={ROUTES.history}
            aria-label="Historial"
            title="Historial"
            className="inline-flex size-8 items-center justify-center rounded-full text-muted hover:bg-white/[0.05] hover:text-ink"
          >
            <History className="size-4" />
          </Link>
          <IconButton label="Ocultar panel" size="sm" onClick={onClose}>
            <PanelRightClose className="size-4" />
          </IconButton>
        </div>
      </header>

      {engine.isDemo && (
        <p
          role="note"
          className="mx-4 mt-3 rounded-xl border border-warning/20 bg-warning/[0.06] px-3 py-2 text-xs leading-relaxed text-ink/85"
        >
          <strong className="font-semibold text-warning">Conversación de demostración</strong> (ficticia, solo lectura). Si
          escribes, se iniciará una conversación nueva tuya; esta no se modifica.
        </p>
      )}

      {/* Mensajes */}
      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-5" aria-live="polite" aria-relevant="additions">
        <div className="flex flex-col gap-4">
          {messages.map((m) => (
            <MessageBubble key={m.id} m={m} assistant={a} />
          ))}
          <AnimatePresence>
            {avatarState === 'thinking' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-2 pl-1 text-xs text-muted"
              >
                <span className="flex gap-1">
                  {[0, 1, 2].map((i) => (
                    <motion.span
                      key={i}
                      className="size-1.5 rounded-full"
                      style={{ backgroundColor: a.color }}
                      animate={{ opacity: [0.25, 1, 0.25] }}
                      transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }}
                    />
                  ))}
                </span>
                {a.name} está pensando…
              </motion.div>
            )}
            {listening && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="pl-1 text-xs text-muted"
              >
                Escuchando… (micrófono simulado)
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Preguntas sugeridas */}
      {userTurns < 2 && !busy && (
        <div className="shrink-0 px-4 pb-3">
          <p className="mb-2 text-[11px] font-semibold tracking-[0.12em] text-faint uppercase">Sugerencias</p>
          <div className="flex flex-wrap gap-1.5">
            {a.suggestedQuestions.slice(0, 3).map((q) => (
              <button
                key={q}
                onClick={() => void engine.send(q)}
                className="cursor-pointer rounded-lg bg-surface px-2.5 py-1.5 text-left text-[12.5px] text-ink/85 transition-colors hover:bg-surface-2"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Composer */}
      <div className="shrink-0 border-t border-line p-3">
        <div className="flex items-end gap-2 rounded-2xl bg-bg p-1.5 pl-3.5 hairline focus-within:border-line-strong">
          <textarea
            ref={inputRef}
            rows={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={`Escribe a ${a.name}…`}
            aria-label={`Mensaje para ${a.name}`}
            className="max-h-40 min-h-9 flex-1 resize-none bg-transparent py-2 text-sm placeholder:text-faint focus:outline-none"
          />
          {busy ? (
            <IconButton label="Detener respuesta" tone="danger" size="md" onClick={engine.cancel} className="size-9">
              <Square className="size-3.5 fill-current" />
            </IconButton>
          ) : (
            <IconButton
              label="Enviar"
              tone="solid"
              accent={a.color}
              size="md"
              onClick={submit}
              disabled={!draft.trim()}
              className="size-9"
            >
              <ArrowUp className="size-4" />
            </IconButton>
          )}
        </div>
        <p className="mt-2 px-1 text-[11px] leading-snug text-faint">
          Respuestas simuladas · {a.name} es una IA y no ofrece asesoramiento profesional. Escribe{' '}
          <code className="text-muted">/error</code> para probar el estado de error.
        </p>
      </div>
    </aside>
  )
})

function MessageBubble({ m, assistant: a }: { m: Message; assistant: AssistantConfig }) {
  const isUser = m.role === 'user'
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={cx('flex flex-col', isUser ? 'items-end' : 'items-start')}
    >
      <div
        className={cx(
          'max-w-[92%] rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed whitespace-pre-wrap',
          isUser
            ? 'rounded-br-md bg-primary/90 text-white'
            : m.status === 'error'
              ? 'rounded-bl-md border border-danger/20 bg-danger/10 text-danger'
              : m.status === 'cancelled'
                ? 'rounded-bl-md border border-dashed border-line-strong bg-surface/60 text-ink/80'
                : 'rounded-bl-md bg-surface text-ink',
        )}
        data-status={m.status ?? 'done'}
      >
        {m.status === 'error' && <TriangleAlert className="mr-1.5 mb-0.5 inline size-3.5" aria-hidden />}
        {m.content || (m.status === 'cancelled' ? '…' : '')}
        {m.status === 'streaming' && (
          <span
            className="ml-0.5 inline-block h-3.5 w-[2px] animate-pulse align-middle"
            style={{ backgroundColor: a.color }}
            aria-hidden
          />
        )}
      </div>
      <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-faint">
        {!isUser && (
          <span className="accent-text" style={accentVars(a)}>
            {a.name}
          </span>
        )}
        <span>{clockTime(m.createdAt)}</span>
        {m.status === 'cancelled' && (
          <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2 py-0.5 font-medium text-muted">
            <CircleSlash className="size-3" aria-hidden /> Respuesta interrumpida
          </span>
        )}
        {!isUser && m.simulated && <SimulationBadge />}
      </div>
    </motion.div>
  )
}

const STATE_TEXT: Record<AvatarState, string> = {
  idle: 'Disponible',
  listening: 'Escuchando',
  thinking: 'Pensando',
  speaking: 'Respondiendo',
  error: 'Error de conexión',
}

export function ActivityIndicator({ state, color }: { state: AvatarState; color: string }) {
  const c = state === 'error' ? 'var(--color-danger)' : state === 'idle' ? 'var(--color-success)' : color
  return (
    <p className="flex items-center gap-1.5 text-xs text-muted">
      <span className="relative flex size-2">
        {state !== 'idle' && state !== 'error' && (
          <span className="absolute inset-0 animate-ping rounded-full opacity-60" style={{ backgroundColor: c }} />
        )}
        <span className="relative size-2 rounded-full" style={{ backgroundColor: c }} />
      </span>
      {STATE_TEXT[state]}
    </p>
  )
}
