/**
 * Interpolación suave de pesos de blendshape (independiente del framerate).
 *
 * Usa amortiguación exponencial por vida media: tras `halfLife` segundos, la distancia
 * al objetivo se reduce a la mitad. Nunca sobrepasa el objetivo ni sale de [0, 1].
 */
export function dampValue(current: number, target: number, dt: number, halfLife: number): number {
  if (halfLife <= 0 || dt <= 0) return dt > 0 ? target : current
  const k = 1 - Math.pow(0.5, dt / halfLife)
  const next = current + (target - current) * k
  return Math.min(1, Math.max(0, next))
}

/** Igual que dampValue pero sin límites (ángulos en radianes, desplazamientos). */
export function dampSigned(current: number, target: number, dt: number, halfLife: number): number {
  if (halfLife <= 0 || dt <= 0) return dt > 0 ? target : current
  return current + (target - current) * (1 - Math.pow(0.5, dt / halfLife))
}

/** Amortigua un mapa de pesos hacia el objetivo. Las claves ausentes del objetivo tienden a 0. */
export function dampWeights(
  current: Record<string, number>,
  target: Record<string, number>,
  dt: number,
  halfLife: number,
): Record<string, number> {
  const out: Record<string, number> = {}
  const keys = new Set([...Object.keys(current), ...Object.keys(target)])
  for (const k of keys) out[k] = dampValue(current[k] ?? 0, target[k] ?? 0, dt, halfLife)
  return out
}

/** Vidas medias (s) por tipo de canal: la boca responde rápido, las cejas despacio. */
export const HALF_LIFE = {
  expression: 0.22,
  mouth: 0.05,
  gaze: 0.12,
  head: 0.35,
} as const
