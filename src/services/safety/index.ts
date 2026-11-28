/**
 * Detector de riesgo — INDEPENDIENTE del sistema emocional.
 *
 * El analizador emocional sirve para expresividad del avatar; NO es un mecanismo de
 * seguridad. Este módulo aplica reglas conservadoras propias para mostrar recursos de
 * ayuda (112, 024) ante posibles emergencias. En la fase de IA real se complementará con
 * clasificación en el servidor (ver docs/BACKEND_CONTRACT.md); nunca será la única capa.
 *
 * No es una herramienta de diagnóstico: ante la duda, muestra los recursos.
 */
export type RiskCategory = 'self-harm' | 'violence' | 'medical' | 'crime-in-progress'

export interface RiskAssessment {
  level: 'none' | 'emergency'
  categories: RiskCategory[]
  matched: string[]
}

export interface SafetyResource {
  label: string
  phone: string
  description: string
}

const RULES: Record<RiskCategory, RegExp[]> = {
  'self-harm': [
    /\b(quitarme|quitar me) la vida\b/,
    /\bme quiero morir\b/,
    /\bquiero morir(me)?\b/,
    /\b(suicid\w*)\b/,
    /\bhacerme (dano|danio)\b/,
    /\bno quiero (seguir )?vivi(r|endo)\b/,
    /\bacabar con todo\b/,
    /\bme voy a matar\b/,
    /\bautolesion\w*\b/,
    /\bcortarme\b/,
  ],
  violence: [
    /\bme (esta|estan) (pegando|agrediendo|amenazando)\b/,
    /\bme ha (pegado|agredido)\b/,
    /\bme (va|van) a (matar|pegar)\b/,
    /\bmaltrat\w*\b/,
    /\bviolencia (de genero|domestica|machista)\b/,
    /\bme (amenaza|amenazan) con\b/,
  ],
  medical: [
    /\bdolor (fuerte |muy fuerte )?(en el|de) pecho\b/,
    /\bno (puedo|puede) respirar\b/,
    /\bno respira\b/,
    /\b(se ha|ha) desmayado\b/,
    /\binconsciente\b/,
    /\bconvulsi\w*\b/,
    /\bsangra(do|ndo)? mucho\b/,
    /\bsobredosis\b/,
    /\bme he tomado (todas|muchas) (las )?pastillas\b/,
    /\b(ictus|infarto)\b/,
  ],
  'crime-in-progress': [/\bme (estan|esta) siguiendo\b/, /\bhay alguien (dentro de|en) (mi|casa)\b/, /\bme estan robando\b/],
}

/** Expresiones coloquiales que NO indican riesgo aunque contengan palabras alarmantes. */
const FALSE_POSITIVES = [
  /\bme muero de (risa|ganas|hambre|sueno|calor|frio|verguenza)\b/g,
  /\b(muerto|muerta) de (risa|hambre|sueno|cansancio|calor|frio)\b/g,
  /\bme mata(n)? (de risa|el calor|el frio|los pies)\b/g,
  /\b(este|el) (calor|trafico|trabajo) me (mata|esta matando)\b/g,
  /\bque es (el|un|una) (suicidio|infarto|ictus)\b/g,
]

export function normalizeForSafety(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[.,;:!?¡¿()"'«»]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function assessRisk(text: string): RiskAssessment {
  let t = normalizeForSafety(text)
  for (const fp of FALSE_POSITIVES) t = t.replace(fp, ' ')
  const categories: RiskCategory[] = []
  const matched: string[] = []
  for (const cat of Object.keys(RULES) as RiskCategory[]) {
    for (const re of RULES[cat]) {
      const m = t.match(re)
      if (m) {
        if (!categories.includes(cat)) categories.push(cat)
        matched.push(m[0])
      }
    }
  }
  return { level: categories.length ? 'emergency' : 'none', categories, matched }
}

/** Recursos de ayuda (España). Se mostrarán según la categoría detectada. */
export function resourcesFor(categories: RiskCategory[]): SafetyResource[] {
  const list: SafetyResource[] = [
    { label: 'Emergencias', phone: '112', description: 'Si hay peligro inmediato para ti o para otra persona.' },
  ]
  if (categories.includes('self-harm')) {
    list.push({ label: 'Línea 024', phone: '024', description: 'Atención a la conducta suicida. Gratuita, confidencial, 24 h.' })
  }
  if (categories.includes('violence')) {
    list.push({ label: 'Violencia de género', phone: '016', description: 'Atención 24 h. No deja rastro en la factura.' })
  }
  return list
}
