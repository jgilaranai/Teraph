import type { AIProvider, AIRequest, AIResponse, AIStreamCallbacks } from '@/core/interfaces/AIProvider'
import { matchMockRule, pickMockReply } from './mockResponses'
import { ACKNOWLEDGEMENTS, getEmotionAnalyzer } from '@/services/emotion'

export interface MockAIOptions {
  /** Tiempo de "pensamiento" simulado (ms). */
  thinkingMs?: [min: number, max: number]
  /** Retardo entre palabras al emitir la respuesta (ms). */
  tokenMs?: number
  random?: () => number
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'))
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(t)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

/**
 * Proveedor de IA simulado. No hace llamadas de red ni genera costes.
 * Imita el ciclo real: pensar → emitir tokens en streaming → terminar.
 */
export class MockAIProvider implements AIProvider {
  readonly id = 'mock'
  readonly label = 'Simulador local'
  readonly simulated = true
  private readonly opts: Required<MockAIOptions>

  constructor(options: MockAIOptions = {}) {
    this.opts = {
      thinkingMs: options.thinkingMs ?? [900, 1600],
      tokenMs: options.tokenMs ?? 55,
      random: options.random ?? Math.random,
    }
  }

  async generate(request: AIRequest, callbacks: AIStreamCallbacks = {}, signal?: AbortSignal): Promise<AIResponse> {
    const lastUser = [...request.messages].reverse().find((m) => m.role === 'user')
    if (!lastUser) throw new Error('No hay mensaje del usuario al que responder.')

    // Comando de demostración para probar el estado Error.
    if (/^\s*\/error\b/i.test(lastUser.content)) {
      callbacks.onThinking?.()
      await wait(700, signal)
      throw new Error('Error simulado: así se verá un fallo de conexión con el proveedor.')
    }

    const turn = request.messages.filter((m) => m.role === 'assistant').length
    const emotion = getEmotionAnalyzer().analyze(lastUser.content)
    const matched = matchMockRule(request.assistantId, lastUser.content)
    let reply: string
    if (emotion.userEmotion === 'joy' && emotion.intensity >= 0.45 && !matched) {
      reply = 'Me alegra de verdad leer eso. ¿Seguimos con algo más?'
    } else {
      reply = pickMockReply(request.assistantId, lastUser.content, turn)
      // Reconocimiento breve de la emoción cuando es clara: la respuesta demuestra que ha entendido.
      const ack = emotion.intensity >= 0.45 ? ACKNOWLEDGEMENTS[emotion.userEmotion] : undefined
      if (ack && !reply.startsWith(ack)) reply = `${ack} ${reply}`
    }

    callbacks.onThinking?.()
    const [min, max] = this.opts.thinkingMs
    await wait(min + this.opts.random() * (max - min), signal)

    callbacks.onStart?.()
    const words = reply.split(/(\s+)/)
    let content = ''
    for (const w of words) {
      if (!w) continue
      content += w
      callbacks.onToken?.(w)
      if (w.trim()) await wait(this.opts.tokenMs, signal)
    }
    return { content, simulated: true, meta: { provider: this.id, turn, emotion: emotion.userEmotion } }
  }
}
