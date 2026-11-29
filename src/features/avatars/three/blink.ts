/**
 * Parpadeo procedural: intervalo aleatorio de 3–6 s y cierre de ~120 ms
 * (AVATAR_SPECIFICATION §5.2). `trigger()` fuerza un parpadeo (Avatar Lab).
 */
export class BlinkController {
  private untilNext: number
  private phase = -1 // -1 = ojos abiertos; 0..1 = progreso del parpadeo
  constructor(
    private readonly random: () => number = Math.random,
    private readonly duration = 0.12,
    private readonly interval: [number, number] = [3, 6],
  ) {
    this.untilNext = this.nextInterval()
  }

  private nextInterval() {
    const [a, b] = this.interval
    return a + this.random() * (b - a)
  }

  trigger() {
    this.phase = 0
  }

  /** Avanza `dt` segundos y devuelve el peso de `eyeBlink*` (0..1). */
  update(dt: number, enabled = true): number {
    if (this.phase >= 0) {
      this.phase += dt / this.duration
      if (this.phase >= 1) {
        this.phase = -1
        this.untilNext = this.nextInterval()
        return 0
      }
      return Math.sin(this.phase * Math.PI) // cierra y abre
    }
    if (!enabled) return 0
    this.untilNext -= dt
    if (this.untilNext <= 0) this.phase = 0
    return 0
  }
}
