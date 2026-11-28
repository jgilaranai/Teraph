import type { EmotionAnalyzer } from '@/core/interfaces/EmotionAnalyzer'
import type { AvatarEmotion, EmotionContext, EmotionReading, UserEmotion } from '@/core/types'

type Detectable = Exclude<UserEmotion, 'neutral'>

/**
 * Léxico en español (sin tildes; el texto se normaliza).
 * Peso: 1 = señal clara · 0.7 = media · 0.4 = débil.
 * Un espacio inicial/final obliga a que coincida con palabra completa.
 */
const LEXICON: Record<Detectable, [term: string, weight: number][]> = {
  sadness: [
    ['triste', 1],
    ['tristeza', 1],
    ['deprimid', 1],
    ['depresion', 1],
    [' depre ', 0.9],
    ['llorar', 1],
    ['llorando', 1],
    [' lloro', 1],
    ['me siento solo', 1],
    ['me siento sola', 1],
    ['soledad', 0.9],
    ['desanimad', 0.9],
    ['echo de menos', 0.9],
    ['fallecio', 1],
    ['ha muerto', 1],
    ['murio', 1],
    ['duelo', 0.8],
    ['vacio', 0.6],
    ['sin ganas', 0.8],
    ['no puedo mas', 1],
    ['hundid', 0.9],
    ['me siento mal', 0.8],
    [' fatal ', 0.6],
    [' mal ', 0.35],
    ['decepcion', 0.7],
    ['he perdido', 0.6],
    ['ruptura', 0.7],
    ['me ha dejado', 0.8],
    ['cansad', 0.25],
    ['agotad', 0.6],
    // coloquial
    ['de bajon', 1],
    ['hecho polvo', 0.8],
    ['hecha polvo', 0.8],
    [' chof ', 0.7],
    ['por los suelos', 0.8],
    ['con la moral', 0.6],
  ],
  anxiety: [
    ['ansiedad', 1],
    ['ansios', 1],
    ['nervios', 0.8],
    ['preocup', 0.8],
    ['miedo', 0.9],
    ['agobi', 0.9],
    ['estres', 0.9],
    ['panico', 1],
    ['angusti', 1],
    ['insomnio', 0.7],
    ['no duermo', 0.8],
    ['no puedo dormir', 0.8],
    ['inquiet', 0.7],
    ['asustad', 0.9],
    [' temo ', 0.8],
    ['inseguridad', 0.6],
    ['me da miedo', 1],
    ['bloquead', 0.6],
    ['no se que hacer', 0.7],
    ['abrumad', 0.9],
    ['presion', 0.5],
    ['deuda', 0.5],
    ['no llego a fin de mes', 0.9],
    // coloquial
    ['rayad', 0.8],
    ['comiendo la cabeza', 0.9],
    ['corazon en un puno', 0.9],
    ['estoy quemad', 0.7],
    ['acojonad', 0.9],
    ['menudo marron', 0.6],
  ],
  anger: [
    ['enfadad', 1],
    ['cabread', 1],
    ['cabreo', 0.9],
    ['harto', 0.9],
    ['harta', 0.9],
    ['rabia', 1],
    ['furios', 1],
    ['indignad', 1],
    ['injust', 0.8],
    ['no es justo', 0.9],
    ['molest', 0.6],
    [' odio ', 0.9],
    ['me han timado', 0.8],
    ['vergonzoso', 0.7],
    ['es una verguenza', 0.9],
    ['estoy hasta', 0.9],
    ['me niegan', 0.6],
    ['no me devuelve', 0.6],
    ['no me hacen caso', 0.8],
    // coloquial
    ['hasta las narices', 1],
    ['hasta el gorro', 1],
    ['me toca las narices', 0.9],
    ['que exploto', 0.9],
    ['mosquead', 0.8],
    ['rebotad', 0.7],
  ],
  joy: [
    ['gracias', 0.8],
    ['genial', 0.9],
    ['perfecto', 0.7],
    ['feliz', 1],
    ['contento', 0.9],
    ['contenta', 0.9],
    ['alegr', 0.8],
    ['me encanta', 1],
    ['buenisim', 0.9],
    ['estupend', 0.9],
    ['fenomenal', 0.9],
    ['me ha ayudado', 0.9],
    ['que bien', 0.9],
    ['ilusion', 0.8],
    ['emocionad', 0.8],
    ['lo he conseguido', 1],
    ['lo consegui', 1],
    ['aprobe', 0.9],
    ['por fin', 0.5],
    ['muy util', 0.8],
    ['me sirve', 0.6],
    ['tranquil', 0.4],
    // coloquial
    ['que guay', 0.9],
    [' guay ', 0.7],
    [' mola ', 0.7],
    ['de lujo', 0.8],
    ['que pasada', 0.9],
    ['flipando', 0.6],
    [' chulo', 0.5],
  ],
  confusion: [
    ['no entiendo', 1],
    ['no lo entiendo', 1],
    ['no se si', 0.6],
    [' duda', 0.7],
    ['confus', 0.9],
    ['como funciona', 0.6],
    ['que significa', 0.6],
    ['no tengo claro', 0.9],
    ['me lio', 0.8],
    ['un lio', 0.7],
    ['explicame', 0.5],
    ['no se como', 0.6],
    ['que diferencia', 0.5],
    ['perdido con', 0.7],
    ['perdida con', 0.7],
    [' que es ', 0.5],
    // coloquial
    ['ni idea', 0.8],
    ['me pierdo', 0.8],
    ['me suena a chino', 1],
    ['no me aclaro', 1],
  ],
  urgency: [
    ['urgente', 1],
    ['emergencia', 1],
    ['peligro', 1],
    ['me siguen', 1],
    ['me estan siguiendo', 1],
    ['me han robado', 1],
    [' robo ', 0.8],
    ['agresion', 1],
    ['me ha pegado', 1],
    ['accidente', 0.9],
    ['sangr', 0.9],
    ['dolor fuerte', 1],
    ['dolor en el pecho', 1],
    ['no respira', 1],
    ['amenaz', 1],
    ['estafa', 0.45],
    ['fraude', 0.45],
    ['hackead', 0.6],
    ['quitarme la vida', 1],
    ['hacerme dano', 1],
    ['suicid', 1],
    ['me quiero morir', 1],
  ],
}

/** Expresiones que contienen palabras «alarmantes» pero significan otra cosa. Se neutralizan antes de puntuar. */
const IDIOMS: [phrase: string, emotion: Detectable | null, weight: number][] = [
  ['me muero de risa', 'joy', 1],
  ['muerto de risa', 'joy', 0.8],
  ['muerta de risa', 'joy', 0.8],
  ['me muero de ganas', 'joy', 0.7],
  ['me mata de risa', 'joy', 0.8],
  ['estuvo de miedo', 'joy', 0.8],
  ['esta de miedo', 'joy', 0.8],
  ['salio de miedo', 'joy', 0.8],
  ['me muero de hambre', null, 0],
  ['me muero de sueno', null, 0],
  ['me muero de calor', null, 0],
  ['me muero de frio', null, 0],
  ['calor me mata', null, 0],
  ['me mata el calor', null, 0],
  ['que fuerte', null, 0],
  ['muerto de cansancio', 'sadness', 0.5],
  ['muerta de cansancio', 'sadness', 0.5],
]

const EMOJI: Record<Detectable, RegExp> = {
  sadness: /[😢😭😞😔🙁☹💔]/u,
  anxiety: /[😰😟😨😥😬]/u,
  anger: /[😡😠🤬]/u,
  joy: /[😊😀😃😄😁🙂😍🥰🙏❤💜🎉👏😂🤣]/u,
  confusion: /[🤔😕]/u,
  urgency: /[🚨]/u,
}

const INTENSIFIERS = [
  ' muy ',
  ' mucho',
  ' muchisim',
  ' demasiad',
  ' super',
  ' totalmente',
  ' tanto ',
  ' tan ',
  ' fatal',
  ' nada ',
]
const NEGATORS = new Set(['no', 'nunca', 'ni', 'tampoco', 'jamas', 'sin'])
const CONTRAST = / (pero|aunque|sin embargo|no obstante) /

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
    .replace(/ no es que no /g, ' ') // doble negación = afirmación
    .replace(/ no es que /g, ' no ')
}

type Scores = Record<Detectable, number>
const emptyScores = (): Scores => ({ sadness: 0, anxiety: 0, anger: 0, joy: 0, confusion: 0, urgency: 0 })

/** ¿Hay un número impar de negadores en las 3 palabras anteriores? */
function isNegated(clause: string, index: number, term: string): boolean {
  if (NEGATORS.has(term.trim().split(' ')[0] ?? '')) return false // el término ya incluye la negación
  const before = clause.slice(0, index).trim().split(' ').filter(Boolean).slice(-3)
  // «sin» solo niega la palabra inmediatamente siguiente («sin miedo»), no la frase entera.
  // «ni X ni Y»: «ni» niega siempre la palabra que le sigue.
  if (before[before.length - 1] === 'ni') return true
  const count = before.filter((w, i) => NEGATORS.has(w) && w !== 'ni' && (w !== 'sin' || i === before.length - 1)).length
  return count % 2 === 1
}

function scoreClause(clause: string, weight: number, scores: Scores, cues: string[]) {
  for (const emotion of Object.keys(LEXICON) as Detectable[]) {
    for (const [term, w] of LEXICON[emotion]) {
      let idx = clause.indexOf(term)
      while (idx >= 0) {
        if (!isNegated(clause, idx + (term.startsWith(' ') ? 1 : 0), term)) {
          scores[emotion] += w * weight
          cues.push(`${emotion}:${term.trim()}`)
        } else cues.push(`negado:${term.trim()}`)
        idx = clause.indexOf(term, idx + term.length)
      }
    }
  }
}

export class LexiconEmotionAnalyzer implements EmotionAnalyzer {
  readonly id = 'lexicon-es-v2'

  analyze(text: string, context?: EmotionContext): EmotionReading {
    let t = normalizeForEmotion(text)
    const scores = emptyScores()
    const cues: string[] = []

    // 1) Modismos: se puntúan aparte y se retiran del texto.
    for (const [phrase, emotion, w] of IDIOMS) {
      if (t.includes(` ${phrase} `) || t.includes(phrase)) {
        t = t.split(phrase).join(' ')
        if (emotion) scores[emotion] += w
        cues.push(`modismo:${phrase}`)
      }
    }

    // 2) Contraste («pero», «aunque»…): lo que viene después pesa más.
    const parts = t.split(CONTRAST).filter((_p, i) => i % 2 === 0) // descarta los conectores capturados
    if (parts.length > 1) {
      parts.forEach((p, i) => scoreClause(` ${p.trim()} `, i === parts.length - 1 ? 1.3 : 0.6, scores, cues))
      cues.push('contraste')
    } else scoreClause(t, 1, scores, cues)

    // 3) Emojis y preguntas.
    for (const emotion of Object.keys(EMOJI) as Detectable[]) {
      if (EMOJI[emotion].test(text)) {
        scores[emotion] += 0.9
        cues.push(`${emotion}:emoji`)
      }
    }
    if (text.includes('?')) scores.confusion += 0.3

    // 4) Intensidad.
    const exclamations = Math.min(3, (text.match(/!/g) ?? []).length)
    const intensifiers = INTENSIFIERS.reduce((n, w) => n + (t.includes(w) ? 1 : 0), 0)
    const letters = text.replace(/[^\p{L}]/gu, '')
    const shouting = letters.length > 6 && letters.replace(/[^\p{Lu}]/gu, '').length / letters.length > 0.6
    const multiplier = (1 + 0.15 * exclamations) * (1 + 0.12 * intensifiers) * (shouting ? 1.25 : 1)

    // 5) Elección: la urgencia clara manda; si no, la más puntuada.
    const ranked = (Object.keys(scores) as Detectable[]).sort((a, b) => scores[b] - scores[a])
    let best = ranked[0]!
    if (scores.urgency >= 0.9) best = 'urgency'
    const bestScore = scores[best]
    const second = ranked.find((e) => e !== best && scores[e] >= 0.5)

    let reading: EmotionReading
    if (bestScore < 0.3) {
      reading = { userEmotion: 'neutral', avatarEmotion: 'neutral', intensity: 0, confidence: 0.5, source: 'lexicon', cues }
    } else {
      const margin = second ? (bestScore - scores[second]) / bestScore : 1
      const confidence = Math.round(Math.min(0.9, (0.35 + bestScore * 0.25) * (0.5 + margin / 2)) * 100) / 100
      const intensity = Math.min(1, (0.25 + bestScore * 0.4) * multiplier)
      reading = {
        userEmotion: best,
        avatarEmotion: RESPONSE_MAP[best],
        intensity: Math.round(intensity * 100) / 100,
        confidence,
        source: 'lexicon',
        secondary: second,
        cues,
      }
    }
    return context?.model ? combineWithModel(reading, context.model) : reading
  }
}

/**
 * Combina la lectura local con la señal de un modelo de IA (fase futura).
 * Si el modelo es más fiable, su emoción manda; la intensidad se promedia.
 */
export function combineWithModel(local: EmotionReading, model: NonNullable<EmotionContext['model']>): EmotionReading {
  const useModel = model.confidence >= local.confidence
  const emotion = useModel ? model.emotion : local.userEmotion
  return {
    ...local,
    userEmotion: emotion,
    avatarEmotion: RESPONSE_MAP[emotion],
    intensity: Math.round(((local.intensity + model.intensity) / 2) * 100) / 100,
    confidence: Math.max(local.confidence, model.confidence),
    secondary: useModel && local.userEmotion !== emotion && local.userEmotion !== 'neutral' ? local.userEmotion : local.secondary,
    source: 'combined',
    cues: [...local.cues, `modelo:${model.emotion}`],
  }
}
