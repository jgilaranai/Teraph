import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { AssistantConfig, EmotionReading, Message } from '@/core/types'
import { getAIProvider } from '@/services/ai'
import { audioService } from '@/services/audio'
import { getEmotionAnalyzer } from '@/services/emotion'
import { useSettingsStore } from '@/stores/settingsStore'
import { getPlatform } from '@/platform'
import { selectConversation, useConversationStore } from '@/stores/conversationStore'
import { useSessionStore } from '@/stores/sessionStore'
import { uid } from '@/hooks/uid'

const VOWELS = /[aeiouáéíóú]/gi

/** Apertura de boca aproximada a partir de una palabra (lip-sync simulado). */
export function mouthFromWord(word: string): number {
  const letters = word.replace(/[^\p{L}]/gu, '')
  if (!letters) return 0.08
  const ratio = (letters.match(VOWELS)?.length ?? 0) / letters.length
  return Math.min(1, 0.35 + ratio * 0.9)
}

/**
 * Motor de conversación independiente de la interfaz.
 * Sirve igual para la vista desktop y la futura vista móvil.
 */
export function useConversationEngine(assistant: AssistantConfig, initialConversationId: string | null) {
  const [conversationId, setConversationId] = useState<string | null>(initialConversationId)
  const conversation = useConversationStore(selectConversation(conversationId))
  const { create, addMessage, updateMessage } = useConversationStore.getState()
  const session = useSessionStore
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const timersRef = useRef<number[]>([])
  const emotionDecayRef = useRef<number | null>(null)
  /** true mientras dura la emoción provocada por el último mensaje enviado. */
  const emotionHoldRef = useRef(false)

  const later = (fn: () => void, ms: number) => {
    timersRef.current.push(window.setTimeout(fn, ms))
  }
  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t))
    timersRef.current = []
  }

  /* ───────────── Emociones del avatar ───────────── */
  const clearEmotionDecay = () => {
    if (emotionDecayRef.current) window.clearTimeout(emotionDecayRef.current)
    emotionDecayRef.current = null
  }

  /** Aplica una lectura emocional al avatar. Solo asiente si la emoción cambia. */
  const applyEmotion = useCallback((reading: Pick<EmotionReading, 'avatarEmotion' | 'intensity'>) => {
    const s = useSessionStore.getState()
    if (!useSettingsStore.getState().emotionalExpressions) {
      if (s.emotion !== 'neutral') s.setEmotion('neutral', 0)
      return
    }
    const changed = reading.avatarEmotion !== s.emotion
    const meaningful = reading.avatarEmotion !== 'neutral' && reading.avatarEmotion !== 'attentive'
    s.setEmotion(reading.avatarEmotion, reading.intensity, changed && meaningful)
  }, [])

  /** Vuelve suavemente a neutral pasado un tiempo. */
  const scheduleEmotionDecay = useCallback((ms: number) => {
    clearEmotionDecay()
    emotionDecayRef.current = window.setTimeout(() => {
      emotionHoldRef.current = false
      applyEmotion({ avatarEmotion: 'neutral', intensity: 0 })
    }, ms)
  }, [applyEmotion])

  /**
   * Reacción mientras el usuario escribe: el avatar se muestra atento y, si el texto
   * transmite una emoción clara, responde a ella de forma discreta antes de enviarlo.
   */
  const observeDraft = useCallback(
    (draft: string) => {
      if (busy || listening) return
      if (!draft.trim()) {
        if (!emotionHoldRef.current) applyEmotion({ avatarEmotion: 'neutral', intensity: 0 })
        return
      }
      clearEmotionDecay()
      emotionHoldRef.current = false
      const reading = getEmotionAnalyzer().analyze(draft)
      applyEmotion(reading.avatarEmotion === 'neutral' ? { avatarEmotion: 'attentive', intensity: 0.6 } : reading)
    },
    [applyEmotion, busy, listening],
  )

  // Al cambiar de especialista o conversación: reiniciar el estado de la sesión.
  useEffect(() => {
    setConversationId(initialConversationId)
  }, [initialConversationId, assistant.id])

  useEffect(() => {
    session.getState().reset()
    return () => {
      abortRef.current?.abort()
      clearTimers()
      clearEmotionDecay()
      audioService.stopSpeaking()
      session.getState().reset()
    }
  }, [assistant.id, session])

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

  const messages: Message[] = conversation?.messages.length ? conversation.messages : [welcome]

  const ensureConversation = useCallback((): string => {
    if (conversationId && useConversationStore.getState().conversations.some((c) => c.id === conversationId)) {
      return conversationId
    }
    const id = create(assistant.id, { ...welcome, id: uid('m'), createdAt: Date.now() })
    setConversationId(id)
    return id
  }, [assistant.id, conversationId, create, welcome])

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim()
      if (!text || busy) return
      clearTimers()
      audioService.stopSpeaking()
      const convId = ensureConversation()
      const { setAvatarState, setSubtitle, setError, setMouthOpen } = session.getState()

      addMessage(convId, { id: uid('m'), role: 'user', content: text, createdAt: Date.now(), status: 'done' })
      audioService.cue('send')
      // El avatar responde emocionalmente a lo que acabas de contarle.
      clearEmotionDecay()
      emotionHoldRef.current = true
      applyEmotion(getEmotionAnalyzer().analyze(text))
      setBusy(true)
      setError(null)
      setSubtitle('')

      const controller = new AbortController()
      abortRef.current = controller
      const replyId = uid('m')
      let content = ''

      try {
        const history = useConversationStore.getState().conversations.find((c) => c.id === convId)?.messages ?? []
        const response = await getAIProvider().generate(
          { assistantId: assistant.id, messages: history },
          {
            onThinking: () => setAvatarState('thinking'),
            onStart: () => {
              setAvatarState('speaking')
              addMessage(convId, {
                id: replyId,
                role: 'assistant',
                content: '',
                createdAt: Date.now(),
                simulated: true,
                status: 'streaming',
              })
            },
            onToken: (chunk) => {
              content += chunk
              updateMessage(convId, replyId, { content })
              setSubtitle(content)
              setMouthOpen(mouthFromWord(chunk))
            },
          },
          controller.signal,
        )
        updateMessage(convId, replyId, { content: response.content, status: 'done', simulated: response.simulated })
        setMouthOpen(0)
        audioService.cue('receive')
        audioService.speak(response.content, assistant.voice)
        later(() => setAvatarState('idle'), 450)
        later(() => setSubtitle(''), 6000)
        scheduleEmotionDecay(9000)
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
        const msg = err instanceof Error ? err.message : 'Error desconocido'
        setMouthOpen(0)
        setAvatarState('error')
        setError(msg)
        audioService.cue('error')
        if (content) updateMessage(convId, replyId, { status: 'error' })
        else
          addMessage(convId, {
            id: replyId,
            role: 'assistant',
            content: `No he podido responder. ${msg}`,
            createdAt: Date.now(),
            simulated: true,
            status: 'error',
          })
        later(() => {
          setAvatarState('idle')
          setError(null)
        }, 4200)
        scheduleEmotionDecay(5000)
      } finally {
        setBusy(false)
        abortRef.current = null
      }
    },
    [addMessage, applyEmotion, assistant, busy, ensureConversation, scheduleEmotionDecay, session, updateMessage],
  )

  /** Escucha simulada: no se captura audio en la fase 01. */
  const listenRef = useRef<AbortController | null>(null)
  const startListening = useCallback(async () => {
    if (busy || listening) return
    const { setAvatarState, setSubtitle } = session.getState()
    clearTimers()
    audioService.stopSpeaking()
    setListening(true)
    setAvatarState('listening')
    setSubtitle('')
    audioService.cue('listen')
    const controller = new AbortController()
    listenRef.current = controller
    // Frase de ejemplo: la primera sugerencia que el usuario aún no ha preguntado.
    const asked = new Set(messages.filter((m) => m.role === 'user').map((m) => m.content))
    const hint = assistant.suggestedQuestions.find((q) => !asked.has(q)) ?? assistant.suggestedQuestions[0]
    try {
      const result = await getPlatform().speechRecognition.start({
        lang: assistant.voice.lang,
        hint,
        signal: controller.signal,
      })
      setListening(false)
      await send(result.transcript)
    } catch {
      setListening(false)
      setAvatarState('idle')
    }
  }, [assistant, busy, listening, messages, send, session])

  const stopListening = useCallback(() => {
    listenRef.current?.abort()
    listenRef.current = null
  }, [])

  const cancel = useCallback(() => {
    abortRef.current?.abort()
    stopListening()
    audioService.stopSpeaking()
    const s = session.getState()
    const conv = useConversationStore.getState().conversations.find((c) => c.id === conversationId)
    conv?.messages.forEach((m) => m.status === 'streaming' && updateMessage(conv.id, m.id, { status: 'done' }))
    s.setMouthOpen(0)
    s.setAvatarState('idle')
    setBusy(false)
  }, [conversationId, session, stopListening, updateMessage])

  useEffect(() => () => listenRef.current?.abort(), [])

  return { conversationId, conversation, messages, send, observeDraft, busy, listening, startListening, stopListening, cancel }
}

export type ConversationEngine = ReturnType<typeof useConversationEngine>
