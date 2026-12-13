import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { AssistantConfig, EmotionReading, Message } from '@/core/types'
import { getAIProvider } from '@/services/ai'
import { audioService } from '@/services/audio'
import { getEmotionAnalyzer } from '@/services/emotion'
import { assessRisk } from '@/services/safety'
import { decidePersistence } from '@/config/privacy'
import { getPlatform } from '@/platform'
import { selectConversation, useConversationStore } from '@/stores/conversationStore'
import { useSessionStore } from '@/stores/sessionStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { uid } from '@/hooks/uid'
import { registerActivity } from '@/services/activity'

const VOWELS = /[aeiouáéíóú]/gi

/** Apertura de boca aproximada a partir de una palabra (lip-sync simulado). */
export function mouthFromWord(word: string): number {
  const letters = word.replace(/[^\p{L}]/gu, '')
  if (!letters) return 0.08
  const ratio = (letters.match(VOWELS)?.length ?? 0) / letters.length
  return Math.min(1, 0.35 + ratio * 0.9)
}

const isAbort = (err: unknown) => err instanceof DOMException && err.name === 'AbortError'

/**
 * Motor de conversación independiente de la interfaz (desktop y futura vista móvil).
 *
 * Garantías frente a condiciones de carrera:
 * - Cada envío es un «turno» (`run`). Cancelar, desmontar o enviar de nuevo invalida el turno
 *   anterior: sus callbacks dejan de escribir en la sesión.
 * - La sesión (avatar, subtítulos, emoción) tiene un dueño (`ownerId`). Solo la sala montada
 *   puede modificarla; una respuesta tardía de otro especialista se descarta.
 * - `busyRef` impide dos envíos simultáneos aunque React no haya re-renderizado aún.
 * - Las respuestas interrumpidas quedan marcadas como `cancelled` (con su texto parcial).
 * - Temporizadores, audio y escucha se limpian al cancelar y al desmontar.
 */
/**
 * @param character Personaje propio con el que se habla (opcional). Solo cambia la identidad
 *   visible; respuestas, protocolo y privacidad son siempre los del especialista base.
 */
export function useConversationEngine(
  assistant: AssistantConfig,
  initialConversationId: string | null,
  character?: { id: string; name: string },
) {
  const [conversationId, setConversationId] = useState<string | null>(initialConversationId)
  const conversation = useConversationStore(selectConversation(conversationId))
  const saveHistory = useSettingsStore((s) => s.saveHistory)
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)

  const ownerRef = useRef(uid('room'))
  const runRef = useRef(0)
  const busyRef = useRef(false)
  const mountedRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)
  const listenRef = useRef<AbortController | null>(null)
  const replyRef = useRef<{ convId: string; replyId: string } | null>(null)
  const timersRef = useRef<number[]>([])
  const emotionDecayRef = useRef<number | null>(null)
  /** true mientras dura la emoción provocada por el último mensaje enviado. */
  const emotionHoldRef = useRef(false)

  /** Acceso a la sesión SOLO si esta sala sigue siendo su dueña. */
  const session = useCallback(() => {
    const s = useSessionStore.getState()
    return s.ownerId === ownerRef.current ? s : null
  }, [])

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t))
    timersRef.current = []
  }, [])
  const later = useCallback((fn: () => void, ms: number) => {
    timersRef.current.push(window.setTimeout(() => mountedRef.current && fn(), ms))
  }, [])
  const clearEmotionDecay = useCallback(() => {
    if (emotionDecayRef.current) window.clearTimeout(emotionDecayRef.current)
    emotionDecayRef.current = null
  }, [])

  /** Marca la respuesta en curso como interrumpida (idempotente). */
  const markReplyCancelled = useCallback(() => {
    const reply = replyRef.current
    if (!reply) return
    const conv = useConversationStore.getState().conversations.find((c) => c.id === reply.convId)
    const msg = conv?.messages.find((m) => m.id === reply.replyId)
    if (msg?.status === 'streaming')
      useConversationStore.getState().updateMessage(reply.convId, reply.replyId, { status: 'cancelled' })
    replyRef.current = null
  }, [])

  /** Invalida el turno actual: aborta, marca el mensaje y libera el bloqueo. */
  const invalidateRun = useCallback(() => {
    runRef.current += 1
    abortRef.current?.abort()
    abortRef.current = null
    listenRef.current?.abort()
    listenRef.current = null
    markReplyCancelled()
    busyRef.current = false
  }, [markReplyCancelled])

  // Montaje: reclamar la sesión. Desmontaje (o cambio de especialista): invalidar todo.
  useEffect(() => {
    const owner = uid('room')
    ownerRef.current = owner
    mountedRef.current = true
    useSessionStore.getState().claim(owner)
    // Borrado total de datos (u otra acción de privacidad) → parada inmediata de esta sala.
    const unregister = registerActivity(() => {
      invalidateRun()
      clearTimers()
      clearEmotionDecay()
      audioService.stopSpeaking()
      const s = useSessionStore.getState()
      if (s.ownerId === owner) s.claim(owner) // reinicia avatar, subtítulos y emoción
      setBusy(false)
      setListening(false)
      setConversationId(null)
    })
    return () => {
      unregister()
      mountedRef.current = false
      invalidateRun()
      clearTimers()
      clearEmotionDecay()
      audioService.stopSpeaking()
      useSessionStore.getState().release(owner)
    }
  }, [assistant.id, invalidateRun, clearTimers, clearEmotionDecay])

  useEffect(() => {
    setConversationId(initialConversationId)
  }, [initialConversationId, assistant.id])

  /* ───────────── Emociones del avatar ───────────── */
  const applyEmotion = useCallback(
    (reading: Pick<EmotionReading, 'avatarEmotion' | 'intensity'>) => {
      const s = session()
      if (!s) return
      if (!useSettingsStore.getState().emotionalExpressions) {
        if (s.emotion !== 'neutral') s.setEmotion('neutral', 0)
        return
      }
      const changed = reading.avatarEmotion !== s.emotion
      const meaningful = reading.avatarEmotion !== 'neutral' && reading.avatarEmotion !== 'attentive'
      s.setEmotion(reading.avatarEmotion, reading.intensity, changed && meaningful)
    },
    [session],
  )

  const scheduleEmotionDecay = useCallback(
    (ms: number) => {
      clearEmotionDecay()
      emotionDecayRef.current = window.setTimeout(() => {
        emotionHoldRef.current = false
        applyEmotion({ avatarEmotion: 'neutral', intensity: 0 })
      }, ms)
    },
    [applyEmotion, clearEmotionDecay],
  )

  /** Reacción mientras el usuario escribe (atento + emoción discreta si la hay). */
  const observeDraft = useCallback(
    (draft: string) => {
      if (busyRef.current || listenRef.current) return
      if (!draft.trim()) {
        if (!emotionHoldRef.current) applyEmotion({ avatarEmotion: 'neutral', intensity: 0 })
        return
      }
      clearEmotionDecay()
      emotionHoldRef.current = false
      const reading = getEmotionAnalyzer().analyze(draft)
      applyEmotion(reading.avatarEmotion === 'neutral' ? { avatarEmotion: 'attentive', intensity: 0.6 } : reading)
    },
    [applyEmotion, clearEmotionDecay],
  )

  /* ───────────── Conversación ───────────── */
  const welcome: Message = useMemo(
    () => ({
      id: `welcome_${assistant.id}`,
      role: 'assistant',
      content: assistant.welcomeMessage,
      createdAt: Date.now(),
      simulated: true,
      status: 'done',
    }),
    [assistant],
  )

  const messages: Message[] = useMemo(
    () => (conversation?.messages.length ? conversation.messages : [welcome]),
    [conversation, welcome],
  )

  /** La conversación abierta es ficticia: se muestra en solo lectura y nunca recibe mensajes reales. */
  const isDemo = conversation?.origin === 'demo'

  /** Persistencia que tendrá (o tiene) esta conversación según la política de privacidad. */
  const persistenceInfo = useMemo(() => {
    if (conversation && conversation.origin !== 'demo') {
      const decided = decidePersistence(assistant, saveHistory)
      return {
        persistence: conversation.persistence,
        reason: conversation.persistence === 'temporary' ? (decided.reason ?? 'history-disabled') : null,
      }
    }
    return decidePersistence(assistant, saveHistory)
  }, [assistant, conversation, saveHistory])

  /**
   * Conversación en la que se escribirá el próximo mensaje real.
   * Una conversación de demostración NUNCA se continúa: se crea una nueva de usuario
   * y se le aplica la política de privacidad (decidePersistence) del contexto actual.
   */
  const ensureConversation = useCallback((): string => {
    const store = useConversationStore.getState()
    const current = conversationId ? store.conversations.find((c) => c.id === conversationId) : undefined
    // Solo se continúa una conversación real del MISMO interlocutor (especialista o personaje).
    if (current && current.origin === 'user' && current.character?.id === character?.id) return current.id
    const { persistence } = decidePersistence(assistant, useSettingsStore.getState().saveHistory)
    const id = store.create(assistant.id, persistence, { ...welcome, id: uid('m'), createdAt: Date.now() }, character)
    setConversationId(id)
    return id
  }, [assistant, conversationId, welcome, character])

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim()
      if (!text || busyRef.current || !mountedRef.current) return
      busyRef.current = true
      const run = ++runRef.current
      const live = () => mountedRef.current && runRef.current === run
      setBusy(true)
      clearTimers()
      audioService.stopSpeaking()

      const store = useConversationStore.getState()
      const convId = ensureConversation()
      store.addMessage(convId, { id: uid('m'), role: 'user', content: text, createdAt: Date.now(), status: 'done' })
      audioService.cue('send')

      // Seguridad (independiente de las emociones) y reacción emocional del avatar.
      const risk = assessRisk(text)
      if (risk.level === 'emergency') session()?.setSafety({ categories: risk.categories, at: Date.now() })
      clearEmotionDecay()
      emotionHoldRef.current = true
      applyEmotion(getEmotionAnalyzer().analyze(text))
      session()?.setError(null)
      session()?.setSubtitle('')

      const controller = new AbortController()
      abortRef.current = controller
      const replyId = uid('m')
      let content = ''

      try {
        const history = useConversationStore.getState().conversations.find((c) => c.id === convId)?.messages ?? []
        const response = await getAIProvider().generate(
          { assistantId: assistant.id, messages: history },
          {
            onThinking: () => live() && session()?.setAvatarState('thinking'),
            onStart: () => {
              if (!live()) return
              replyRef.current = { convId, replyId }
              session()?.setAvatarState('speaking')
              useConversationStore.getState().addMessage(convId, {
                id: replyId,
                role: 'assistant',
                content: '',
                createdAt: Date.now(),
                simulated: getAIProvider().simulated,
                status: 'streaming',
              })
            },
            onToken: (chunk) => {
              if (!live()) return
              content += chunk
              useConversationStore.getState().updateMessage(convId, replyId, { content })
              session()?.setSubtitle(content)
              session()?.setMouthOpen(mouthFromWord(chunk))
            },
          },
          controller.signal,
        )
        if (!live()) return
        useConversationStore
          .getState()
          .updateMessage(convId, replyId, { content: response.content, status: 'done', simulated: response.simulated })
        replyRef.current = null
        session()?.setMouthOpen(0)
        audioService.cue('receive')
        audioService.speak(response.content, assistant.voice)
        later(() => session()?.setAvatarState('idle'), 450)
        later(() => session()?.setSubtitle(''), 6000)
        scheduleEmotionDecay(9000)
      } catch (err) {
        if (isAbort(err) || !live()) return // cancelado: invalidateRun ya marcó el mensaje
        const msg = err instanceof Error ? err.message : 'Error desconocido'
        const s = session()
        s?.setMouthOpen(0)
        s?.setAvatarState('error')
        s?.setError(msg)
        audioService.cue('error')
        if (replyRef.current) useConversationStore.getState().updateMessage(convId, replyId, { status: 'error' })
        else
          useConversationStore.getState().addMessage(convId, {
            id: replyId,
            role: 'assistant',
            content: `No he podido responder. ${msg}`,
            createdAt: Date.now(),
            simulated: true,
            status: 'error',
          })
        replyRef.current = null
        later(() => {
          session()?.setAvatarState('idle')
          session()?.setError(null)
        }, 4200)
        scheduleEmotionDecay(5000)
      } finally {
        if (runRef.current === run) {
          busyRef.current = false
          abortRef.current = null
        }
        if (mountedRef.current && runRef.current === run) setBusy(false)
      }
    },
    [applyEmotion, assistant, clearEmotionDecay, clearTimers, ensureConversation, later, scheduleEmotionDecay, session],
  )

  /** Escucha SIMULADA: no se captura audio en esta fase. */
  const startListening = useCallback(async () => {
    if (busyRef.current || listenRef.current || !mountedRef.current) return
    const s = session()
    clearTimers()
    audioService.stopSpeaking()
    setListening(true)
    s?.setAvatarState('listening')
    // Al escuchar, la emoción del mensaje anterior deja de mostrarse (E5 de la auditoría 0.1.1).
    clearEmotionDecay()
    emotionHoldRef.current = false
    applyEmotion({ avatarEmotion: 'neutral', intensity: 0 })
    s?.setSubtitle('')
    audioService.cue('listen')
    const controller = new AbortController()
    listenRef.current = controller
    const asked = new Set(messages.filter((m) => m.role === 'user').map((m) => m.content))
    const hint = assistant.suggestedQuestions.find((q) => !asked.has(q)) ?? assistant.suggestedQuestions[0]
    try {
      const result = await getPlatform().speechRecognition.start({ lang: assistant.voice.lang, hint, signal: controller.signal })
      if (listenRef.current !== controller || !mountedRef.current) return
      listenRef.current = null
      setListening(false)
      await send(result.transcript)
    } catch {
      if (listenRef.current === controller) listenRef.current = null
      if (!mountedRef.current) return
      setListening(false)
      session()?.setAvatarState('idle')
    }
  }, [applyEmotion, assistant, clearEmotionDecay, clearTimers, messages, send, session])

  const stopListening = useCallback(() => {
    listenRef.current?.abort()
    listenRef.current = null
    setListening(false)
    session()?.setAvatarState('idle')
  }, [session])

  /** Cancela la respuesta o la escucha en curso y restaura el avatar. */
  const cancel = useCallback(() => {
    invalidateRun()
    clearTimers()
    audioService.stopSpeaking()
    const s = session()
    s?.setMouthOpen(0)
    s?.setSubtitle('')
    s?.setAvatarState('idle')
    setBusy(false)
    setListening(false)
    scheduleEmotionDecay(3000)
  }, [clearTimers, invalidateRun, scheduleEmotionDecay, session])

  const dismissSafety = useCallback(() => session()?.setSafety(null), [session])

  return {
    conversationId,
    conversation,
    messages,
    persistence: persistenceInfo,
    isDemo,
    send,
    observeDraft,
    busy,
    listening,
    startListening,
    stopListening,
    cancel,
    dismissSafety,
  }
}

export type ConversationEngine = ReturnType<typeof useConversationEngine>
