import type { EmotionAnalyzer } from '@/core/interfaces/EmotionAnalyzer'
import type { AvatarEmotion, EmotionReading, UserEmotion } from '@/core/types'

type Detectable = Exclude<UserEmotion, 'neutral'>

/**
 * Léxico en español (sin tildes, se normaliza el texto).
 * Peso: 1 = señal clara · 0.7 = señal media · 0.4 = señal débil.
 * Un espacio inicial/final obliga a que coincida con palabra completa.
 */
const LEXICON: Record<Detectable, [term: string, weight: number][]> = {
  sadness: [
    ['triste', 1], ['tristeza', 1], ['deprimid', 1], ['depresion', 1], ['llorar', 1], ['llorando', 1], [' lloro', 1],
    ['me siento solo', 1], ['me siento sola', 1], ['soledad', 0.9], ['desanimad', 0.9], ['echo de menos', 0.9],
    ['fallecio', 1], ['ha muerto', 1], ['murio', 1], ['duelo', 0.8], ['vacio', 0.6], ['sin ganas', 0.8],
    ['no puedo mas', 1], ['hundid', 0.9], ['me siento mal', 0.8], [' fatal ', 0.6], [' mal ', 0.35], ['decepcion', 0.7],
    ['he perdido', 0.6], ['ruptura', 0.7], ['me ha dejado', 0.8], ['cansad', 0.25], ['agotad', 0.6],
  ],
  anxiety: [
    ['ansiedad', 1], ['ansios', 1], ['nervios', 0.8], ['preocup', 0.8], ['miedo', 0.9], ['agobi', 0.9],
    ['estres', 0.9], ['panico', 1], ['angusti', 1], ['insomnio', 0.7], ['no duermo', 0.8], ['no puedo dormir', 0.8],
    ['inquiet', 0.7], ['asustad', 0.9], [' temo ', 0.8], ['inseguridad', 0.6], ['me da miedo', 1], ['bloquead', 0.6],
    ['no se que hacer', 0.7], ['abrumad', 0.9], ['presion', 0.5], ['deuda', 0.5], ['no llego a fin de mes', 0.9],
  ],
  anger: [
    ['enfadad', 1], ['cabread', 1], ['harto', 0.9], ['harta', 0.9], ['rabia', 1], ['furios', 1], ['indignad', 1],
    ['injust', 0.8], ['no es justo', 0.9], ['molest', 0.6], [' odio ', 0.9], ['me han timado', 0.8], ['vergonzoso', 0.7],
    ['es una verguenza', 0.9], ['estoy hasta', 0.9], ['me niegan', 0.6], ['no me devuelve', 0.6], ['no me hacen caso', 0.8],
  ],
  joy: [
    ['gracias', 0.8], ['genial', 0.9], ['perfecto', 0.7], ['feliz', 1], ['contento', 0.9], ['contenta', 0.9], ['alegr', 0.8],
    ['me encanta', 1], ['buenisim', 0.9], ['estupend', 0.9], ['fenomenal', 0.9], ['me ha ayudado', 0.9], ['que bien', 0.9],
    ['ilusion', 0.8], ['emocionad', 0.8], ['lo he conseguido', 1], ['lo consegui', 1], ['aprobe', 0.9], ['por fin', 0.5],
    ['muy util', 0.8], ['me sirve', 0.6], ['tranquil', 0.4],
  ],
  confusion: [
    ['no entiendo', 1], ['no lo entiendo', 1], ['no se si', 0.6], [' duda', 0.7], ['confus', 0.9], ['como funciona', 0.6],
    ['que significa', 0.6], ['no tengo claro', 0.9], ['me lio', 0.8], ['un lio', 0.7], ['explicame', 0.5], ['no se como', 0.6],
    ['que diferencia', 0.5], ['perdido con', 0.7], ['perdida con', 0.7],
  ],
  urgency: [
    ['urgente', 1], ['emergencia', 1], ['peligro', 1], ['me siguen', 1], ['me estan siguiendo', 1], ['me han robado', 1],
    [' robo ', 0.8], ['agresion', 1], ['me ha pegado', 1], ['accidente', 0.9], ['sangr', 0.9], ['dolor fuerte', 1],
    ['dolor en el pecho', 1], ['no respira', 1], ['amenaz', 1], ['estafa', 0.7], ['fraude', 0.7], ['hackead', 0.8],
    ['quitarme la vida', 1], ['hacerme dano', 1], ['suicid', 1],
  ],
}

const EMOJI: Record<Detectable, RegExp> = {
  sadness: /[😢😭😞😔🙁☹💔]/u,
  anxiety: /[😰😟😨😥😬]/u,
  anger: /[😡😠🤬]/u,
  joy: /[😊😀😃😄😁🙂😍🥰🙏❤💜🎉👏]/u,
  confusion: /[🤔😕]/u,
  urgency: /[🚨]/u,
}

const INTENSIFIERS = [' muy ', ' mucho', ' muchisim', ' demasiad', ' super', ' totalmente', ' tanto ', ' tan ', ' fatal', ' nada ']

/** Respuesta del avatar a cada emoción del usuario. */
export const RESPONSE_MAP: Record<UserEmotion, AvatarEmotion> = {
  neutral: 'neutral',
  sadness: 'empathy',
  anxiety: 'concern',
  anger: 'calm',
  joy: 'warmth',
  confusion: 'curiosity',
  urgency: 'serious',
}

export function normalizeForEmotion(text: string): string {
  const base = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[.,;:!?¡¿()"'«»\-_/]/g, ' ')
    .replace(/\s+/g, ' ')
  return ` ${base.trim()} `
}

const NEGATION = /\b(no|nunca|ni|tampoco)\s+(\S+\s+)?$/

export class LexiconEmotionAnalyzer implements EmotionAnalyzer {
  readonly id = 'lexicon-es'

  analyze(text: string): EmotionReading {
    const t = normalizeForEmotion(text)
    const scores: Record<Detectable, number> = { sadness: 0, anxiety: 0, anger: 0, joy: 0, confusion: 0, urgency: 0 }
    const cues: string[] = []

    for (const emotion of Object.keys(LEXICON) as Detectable[]) {
      for (const [term, weight] of LEXICON[emotion]) {
        let idx = t.indexOf(term)
        while (idx >= 0) {
          const before = t.slice(Math.max(0, idx - 18), idx + (term.startsWith(' ') ? 1 : 0))
          const negated = !term.trim().startsWith('no ') && NEGATION.test(before)
          if (!negated) {
            scores[emotion] += weight
            cues.push(`${emotion}:${term.trim()}`)
          }
          idx = t.indexOf(term, idx + term.length)
        }
      }
      if (EMOJI[emotion].test(text)) {
        scores[emotion] += 0.9
        cues.push(`${emotion}:emoji`)
      }
    }

    // Una pregunta sin otras señales indica interés por entender algo.
    if (text.includes('?')) scores.confusion += 0.3

    // Modificadores de intensidad.
    const exclamations = Math.min(3, (text.match(/!/g) ?? []).length)
    const intensifiers = INTENSIFIERS.reduce((n, w) => n + (t.includes(w) ? 1 : 0), 0)
    const letters = text.replace(/[^\p{L}]/gu, '')
    const shouting = letters.length > 6 && letters.replace(/[^\p{Lu}]/gu, '').length / letters.length > 0.6
    const multiplier = (1 + 0.15 * exclamations) * (1 + 0.12 * intensifiers) * (shouting ? 1.25 : 1)

    let best: Detectable | null = null
    let bestScore = 0
    for (const e of Object.keys(scores) as Detectable[]) {
      if (scores[e] > bestScore) {
        best = e
        bestScore = scores[e]
      }
    }
    // La urgencia manda aunque haya otras emociones más "puntuadas".
    if (scores.urgency >= 0.7) {
      best = 'urgency'
      bestScore = Math.max(bestScore, scores.urgency)
    }

    if (!best || bestScore < 0.3) {
      return { userEmotion: 'neutral', avatarEmotion: 'neutral', intensity: 0, cues }
    }
    const intensity = Math.min(1, (0.25 + bestScore * 0.4) * multiplier)
    return { userEmotion: best, avatarEmotion: RESPONSE_MAP[best], intensity: Math.round(intensity * 100) / 100, cues }
  }
}
