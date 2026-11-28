import { describe, expect, it } from 'vitest'
import { MockAIProvider } from '@/services/ai/MockAIProvider'
import { pickMockReply, MOCK_BANKS } from '@/services/ai/mockResponses'
import { ASSISTANTS } from '@/config/assistants'
import { mouthFromWord } from '@/features/conversations/useConversationEngine'
import type { Message } from '@/core/types'

const user = (content: string): Message => ({ id: 'u1', role: 'user', content, createdAt: 0 })
const fast = new MockAIProvider({ thinkingMs: [0, 0], tokenMs: 0, random: () => 0 })

describe('MockAIProvider', () => {
  it('recorre el ciclo thinking → start → tokens y marca la respuesta como simulada', async () => {
    const events: string[] = []
    let streamed = ''
    const res = await fast.generate(
      { assistantId: 'sofia', messages: [user('Enséñame un ejercicio de respiración')] },
      { onThinking: () => events.push('thinking'), onStart: () => events.push('start'), onToken: (t) => (streamed += t) },
    )
    expect(events).toEqual(['thinking', 'start'])
    expect(res.simulated).toBe(true)
    expect(streamed).toBe(res.content)
    expect(res.content).toContain('4-7-8')
  })

  it('lanza un error simulado con /error', async () => {
    await expect(fast.generate({ assistantId: 'nora', messages: [user('/error')] })).rejects.toThrow(/simulado/i)
  })

  it('se puede cancelar con AbortSignal', async () => {
    const slow = new MockAIProvider({ thinkingMs: [200, 200] })
    const ctrl = new AbortController()
    const p = slow.generate({ assistantId: 'daniel', messages: [user('hola')] }, {}, ctrl.signal)
    ctrl.abort()
    await expect(p).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('falla sin mensaje de usuario', async () => {
    await expect(fast.generate({ assistantId: 'adrian', messages: [] })).rejects.toThrow()
  })
})

describe('respuestas simuladas', () => {
  it('usa palabras clave sin distinguir acentos', () => {
    expect(pickMockReply('daniel', 'que diferencia hay entre tin y tae', 0)).toMatch(/TAE/)
  })
  it('usa un fallback cuando no hay coincidencias', () => {
    expect(MOCK_BANKS.hector.fallbacks).toContain(pickMockReply('hector', 'zzz', 0))
  })
})

describe('configuración de especialistas', () => {
  it('hay seis especialistas con todos los campos obligatorios', () => {
    expect(ASSISTANTS).toHaveLength(6)
    for (const a of ASSISTANTS) {
      expect(a.welcomeMessage.toLowerCase()).toContain('inteligencia artificial')
      expect(a.suggestedQuestions.length).toBeGreaterThanOrEqual(3)
      expect(a.protocol.limitations.length).toBeGreaterThan(0)
      expect(a.aiInstructions.length).toBeGreaterThan(0)
      expect(MOCK_BANKS[a.id]).toBeDefined()
    }
  })
  it('Héctor no se presenta como policía', () => {
    const h = ASSISTANTS.find((a) => a.id === 'hector')!
    expect(h.welcomeMessage).toMatch(/no soy un agente de policía/i)
  })
})

describe('lip-sync simulado', () => {
  it('abre más la boca con vocales y casi nada con espacios', () => {
    expect(mouthFromWord(' ')).toBeLessThan(0.1)
    expect(mouthFromWord('aaa')).toBeGreaterThan(mouthFromWord('str'))
  })
})
