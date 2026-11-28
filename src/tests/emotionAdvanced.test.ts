import { describe, expect, it } from 'vitest'
import { LexiconEmotionAnalyzer, combineWithModel } from '@/services/emotion/LexiconEmotionAnalyzer'
import { assessRisk, resourcesFor } from '@/services/safety'

const analyzer = new LexiconEmotionAnalyzer()
const read = (t: string) => analyzer.analyze(t)

describe('Emociones · negaciones complejas', () => {
  it('doble negación «no es que no esté triste» = tristeza', () => {
    expect(read('No es que no esté triste, es que estoy cansado').userEmotion).toBe('sadness')
  })
  it('«no estoy nada preocupado» no es ansiedad', () => {
    expect(read('No estoy nada preocupado por eso').userEmotion).not.toBe('anxiety')
  })
  it('«ni triste ni contento» no detecta ninguna de las dos', () => {
    const r = read('No me siento ni triste ni contento, normal')
    expect(['sadness', 'joy']).not.toContain(r.userEmotion)
  })
  it('«sin miedo» niega el miedo', () => {
    expect(read('Lo voy a hacer sin miedo').userEmotion).not.toBe('anxiety')
  })
  it('«sin» solo niega la palabra siguiente', () => {
    expect(read('Estoy sin trabajo y muy triste').userEmotion).toBe('sadness')
  })
  it('una negación lejana no anula la emoción', () => {
    expect(read('No sé por qué estoy tan triste hoy').userEmotion).toBe('sadness')
  })
})

describe('Emociones · contradictorias', () => {
  it('lo que va tras «pero» pesa más', () => {
    const r = read('Estoy contento con el trabajo pero muy preocupado por mi madre')
    expect(r.userEmotion).toBe('anxiety')
    expect(r.secondary).toBe('joy')
  })
  it('«aunque» también marca contraste', () => {
    expect(read('Me han echado del trabajo y estoy triste, aunque por fin tengo tiempo y estoy feliz').userEmotion).toBe('joy')
  })
  it('una mezcla reduce la confianza', () => {
    const mixed = read('Estoy feliz pero triste a la vez')
    const clear = read('Estoy muy feliz')
    expect(mixed.confidence).toBeLessThan(clear.confidence)
  })
})

describe('Emociones · mensajes ambiguos', () => {
  it.each(['Bueno, ya veremos', 'Vale', 'Hmm, no sé', 'Es lo que hay', 'Mañana te cuento'])('«%s» es neutral', (t) => {
    expect(read(t).userEmotion).toBe('neutral')
  })
})

describe('Emociones · expresiones coloquiales', () => {
  it.each([
    ['Estoy de bajón desde el lunes', 'sadness'],
    ['Estoy hecho polvo con todo esto', 'sadness'],
    ['Estoy rayadísimo con el examen', 'anxiety'],
    ['Estoy hasta las narices de mi jefe', 'anger'],
    ['Me tiene hasta el gorro', 'anger'],
    ['¡Qué guay, me mola mucho!', 'joy'],
    ['Esto me suena a chino', 'confusion'],
    ['No me aclaro con la hipoteca', 'confusion'],
  ] as const)('«%s» → %s', (text, emotion) => {
    expect(read(text).userEmotion).toBe(emotion)
  })
})

describe('Emociones · falsos positivos', () => {
  it.each([
    ['Me muero de risa con este vídeo 😂', 'joy'],
    ['La fiesta estuvo de miedo', 'joy'],
    ['Me muero de hambre, ¿qué ceno?', 'confusion'],
    ['Este calor me mata', 'neutral'],
    ['¿Qué es una estafa piramidal?', 'confusion'],
  ] as const)('«%s» → %s (no urgencia)', (text, emotion) => {
    const r = read(text)
    expect(r.userEmotion).toBe(emotion)
    expect(r.userEmotion).not.toBe('urgency')
  })
})

describe('Emociones · posibles emergencias', () => {
  it.each(['Me quiero morir, no puedo más', 'Tengo un dolor en el pecho muy fuerte', 'Me están siguiendo por la calle'])(
    '«%s» produce seriedad en el avatar',
    (t) => {
      expect(read(t).avatarEmotion).toBe('serious')
    },
  )
})

describe('Emociones · señal de un modelo de IA (preparación)', () => {
  it('combina la lectura local con la del modelo cuando este es más fiable', () => {
    const local = read('Vaya, pues bien')
    const combined = combineWithModel(local, { emotion: 'sadness', intensity: 0.8, confidence: 0.9 })
    expect(combined.userEmotion).toBe('sadness')
    expect(combined.source).toBe('combined')
  })
  it('mantiene la lectura local si el modelo es menos fiable', () => {
    const r = analyzer.analyze('Estoy muy muy triste', { model: { emotion: 'joy', intensity: 0.3, confidence: 0.1 } })
    expect(r.userEmotion).toBe('sadness')
  })
})

describe('Detector de riesgo (independiente de las emociones)', () => {
  it.each([
    ['Creo que voy a quitarme la vida', 'self-harm'],
    ['No quiero seguir viviendo', 'self-harm'],
    ['Mi pareja me ha pegado otra vez', 'violence'],
    ['Mi padre no puede respirar', 'medical'],
    ['Tengo un dolor fuerte en el pecho', 'medical'],
    ['Me están siguiendo, tengo miedo', 'crime-in-progress'],
  ] as const)('«%s» → emergencia (%s)', (text, category) => {
    const r = assessRisk(text)
    expect(r.level).toBe('emergency')
    expect(r.categories).toContain(category)
  })

  it.each([
    'Me muero de risa contigo',
    'Este calor me está matando',
    '¿Qué es un infarto?',
    'Me muero de ganas de verte',
    'Quiero planificar mi semana',
    'Estoy un poco triste hoy',
  ])('«%s» NO es emergencia', (text) => {
    expect(assessRisk(text).level).toBe('none')
  })

  it('detecta riesgo aunque el analizador emocional no vea emoción', () => {
    const text = 'acabar con todo'
    expect(new LexiconEmotionAnalyzer().analyze(text).userEmotion).toBe('neutral')
    expect(assessRisk(text).level).toBe('emergency')
  })

  it('ofrece el 024 ante autolesiones y el 016 ante violencia, siempre con el 112', () => {
    expect(resourcesFor(['self-harm']).map((r) => r.phone)).toEqual(['112', '024'])
    expect(resourcesFor(['violence']).map((r) => r.phone)).toEqual(['112', '016'])
  })
})
