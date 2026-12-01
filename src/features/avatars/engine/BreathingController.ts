/**
 * BreathingController: respiración procedural para modelos SIN clip de respiración
 * (p. ej. importados). Devuelve rotaciones pequeñas (rad) para pecho y columna.
 * Si el modelo ya tiene clip base, el motor no la usa (evita duplicar el movimiento).
 */
export class BreathingController {
  private t = 0
  constructor(
    /** Respiraciones por minuto (adulto en reposo: 12–16). */
    private readonly rate = 14,
    /** Amplitud máxima (rad). */
    private readonly amplitude = 0.018,
  ) {}

  /** Avanza y devuelve la fase (−1..1) y las rotaciones para pecho y columna. */
  update(dt: number, enabled: boolean): { phase: number; chest: number; spine: number } {
    if (!enabled) return { phase: 0, chest: 0, spine: 0 }
    this.t += dt
    const phase = Math.sin((this.t * this.rate * 2 * Math.PI) / 60)
    return { phase, chest: -phase * this.amplitude, spine: -phase * this.amplitude * 0.4 }
  }
}
