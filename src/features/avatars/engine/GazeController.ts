import type { Expr } from '../expression'

/**
 * Mirada: rotación de los huesos de los ojos (radianes) a partir del estado facial
 * (lookX/lookY en unidades del SVG, ±4) más micro-sacádicos para que no parezca fija.
 */
export const MAX_EYE_YAW = 0.35
export const MAX_EYE_PITCH = 0.28

export function gazeFromExpression(e: Pick<Expr, 'lookX' | 'lookY'>, saccade: { x: number; y: number } = { x: 0, y: 0 }) {
  const yaw = Math.max(-MAX_EYE_YAW, Math.min(MAX_EYE_YAW, (e.lookX / 4) * MAX_EYE_YAW + saccade.x))
  // lookY negativo = mirar arriba → pitch negativo en Three (rotación X)
  const pitch = Math.max(-MAX_EYE_PITCH, Math.min(MAX_EYE_PITCH, (e.lookY / 4) * MAX_EYE_PITCH + saccade.y))
  return { yaw, pitch }
}

/** Micro-sacádicos: pequeños saltos de mirada cada 0,6–2 s (±0,03 rad). */
export class SaccadeController {
  private timer = 0.8
  value = { x: 0, y: 0 }
  constructor(private readonly random: () => number = Math.random) {}
  update(dt: number, enabled: boolean) {
    if (!enabled) {
      this.value = { x: 0, y: 0 }
      return this.value
    }
    this.timer -= dt
    if (this.timer <= 0) {
      this.timer = 0.6 + this.random() * 1.4
      this.value = { x: (this.random() - 0.5) * 0.06, y: (this.random() - 0.5) * 0.04 }
    }
    return this.value
  }
}

/**
 * GazeController: aplica la mirada a los huesos de los ojos (o, si el modelo no los tiene,
 * a los morph targets eyeLook*). Puede orientar la mirada hacia la cámara (el usuario).
 */
export interface GazeTarget {
  yaw: number
  pitch: number
}

/** Mezcla la mirada expresiva con la dirección hacia el usuario y la limita. Pura. */
export function combineGaze(expressive: GazeTarget, toUser: GazeTarget | null, userWeight: number): GazeTarget {
  const w = toUser ? Math.max(0, Math.min(1, userWeight)) : 0
  const yaw = expressive.yaw * (1 - w) + (toUser?.yaw ?? 0) * w
  const pitch = expressive.pitch * (1 - w) + (toUser?.pitch ?? 0) * w
  return {
    yaw: Math.max(-MAX_EYE_YAW, Math.min(MAX_EYE_YAW, yaw)),
    pitch: Math.max(-MAX_EYE_PITCH, Math.min(MAX_EYE_PITCH, pitch)),
  }
}

/** Convierte una mirada (rad) en pesos eyeLook* para modelos sin huesos de ojos. Pura. */
export function gazeToMorphs(g: GazeTarget): Record<string, number> {
  const r = Math.max(0, g.yaw) / MAX_EYE_YAW
  const l = Math.max(0, -g.yaw) / MAX_EYE_YAW
  const up = Math.max(0, -g.pitch) / MAX_EYE_PITCH
  const down = Math.max(0, g.pitch) / MAX_EYE_PITCH
  return {
    eyeLookOutLeft: r,
    eyeLookInRight: r,
    eyeLookInLeft: l,
    eyeLookOutRight: l,
    eyeLookUpLeft: up,
    eyeLookUpRight: up,
    eyeLookDownLeft: down,
    eyeLookDownRight: down,
  }
}
