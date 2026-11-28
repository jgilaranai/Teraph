import { describe, expect, it } from 'vitest'
import { LexiconEmotionAnalyzer } from '@/services/emotion'
import { MockAIProvider } from '@/services/ai/MockAIProvider'
import type { Message } from '@/core/types'

const analyzer = new LexiconEmotionAnalyzer()
const read = (t: string) => analyzer.analyze(t)

describe('LexiconEmotionAnalyzer', () => {
  it.each([
    ['Hoy me siento muy triste, no tengo ganas de nada', 'sadness', 'empathy'],
    ['Tengo mucha ansiedad con el trabajo y no duermo', 'anxiety', 'concern'],
    ['Estoy harto, mi casero no me devuelve la fianza y es injusto', 'anger', 'calm'],
    ['¡Muchas gracias, me ha ayudado un montón!', 'joy', 'warmth'],
    ['No entiendo qué significa TAE', 'confusion', 'curiosity'],
    ['Creo que me están siguiendo por la calle', 'urgency', 'serious'],
  ] as const)('«%s» → %s → avatar %s', (text, user, avatar) => {
    const r = read(text)
    expect(r.userEmotion).toBe(user)
    expect(r.avatarEmotion).toBe(avatar)
    expect(r.intensity).toBeGreaterThan(0)
    expect(r.intensity).toBeLessThanOrEqual(1)
  })

  it('ignora acentos y mayúsculas', () => {
    expect(read('ESTOY MUY PREOCUPADO').userEmotion).toBe('anxiety')
  })

  it('respeta las negaciones', () => {
    expect(read('No estoy triste, solo cansado de esperar').userEmotion).not.toBe('sadness')
  })

  it('un texto neutro no provoca emoción', () => {
    expect(read('Quiero organizar las tareas del lunes').avatarEmotion).toBe('neutral')
  })

  it('la urgencia tiene prioridad', () => {
    expect(read('Estoy muy nervioso, me han robado el móvil ahora mismo').userEmotion).toBe('urgency')
  })

  it('las exclamaciones e intensificadores suben la intensidad', () => {
    expect(read('Estoy muy muy triste!!!').intensity).toBeGreaterThan(read('estoy triste').intensity)
  })

  it('detecta emojis', () => {
    expect(read('hoy no ha sido mi día 😢').userEmotion).toBe('sadness')
  })
})

describe('MockAIProvider con emociones', () => {
  const fast = new MockAIProvider({ thinkingMs: [0, 0], tokenMs: 0, random: () => 0 })
  const user = (content: string): Message => ({ id: 'u', role: 'user', content, createdAt: 0 })

  it('reconoce la emoción antes de responder', async () => {
    const r = await fast.generate({ assistantId: 'sofia', messages: [user('Me siento muy triste y sola')] })
    expect(r.content.startsWith('Siento mucho')).toBe(true)
    expect(r.meta?.emotion).toBe('sadness')
  })

  it('responde con calidez a un agradecimiento', async () => {
    const r = await fast.generate({ assistantId: 'nora', messages: [user('¡Muchas gracias, genial!')] })
    expect(r.content).toMatch(/alegra/)
  })
})
