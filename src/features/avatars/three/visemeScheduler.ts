import { textToVisemes, type Viseme } from '../rig/blendshapes'

/**
 * Programador de visemas a partir de TEXTO (aproximación provisional).
 *
 * Recibe el texto acumulado de la respuesta en streaming, convierte solo lo nuevo en
 * visemas y los reproduce a un ritmo fijo con fundido. NO está sincronizado con audio:
 * cuando exista voz real (fase 04) se sustituirá por visemas temporizados del motor de voz.
 */
export interface VisemeFrame {
  viseme: Viseme | null
  /** Peso del visema activo (0..1). */
  weight: number
  /** Visemas pendientes en cola. */
  queued: number
}

export class VisemeScheduler {
  private queue: Viseme[] = []
  private consumed = 0
  private current: Viseme | null = null
  private t = 0

  constructor(
    /** Visemas por segundo (≈ ritmo de habla en español con texto). */
    private readonly rate = 12,
    /** Fracción del intervalo dedicada a entrar/salir del visema. */
    private readonly blend = 0.35,
  ) {}

  /** Recibe el texto completo acumulado; solo se encolan los caracteres nuevos. */
  feed(fullText: string) {
    if (fullText.length < this.consumed) this.reset() // nueva respuesta
    const delta = fullText.slice(this.consumed)
    if (!delta) return
    this.consumed = fullText.length
    this.queue.push(...textToVisemes(delta))
  }

  reset() {
    this.queue = []
    this.consumed = 0
    this.current = null
    this.t = 0
  }

  /** Avanza el tiempo y devuelve el visema activo con su peso. */
  update(dt: number): VisemeFrame {
    const step = 1 / this.rate
    this.t += dt
    while (this.t >= step) {
      this.t -= step
      this.current = this.queue.shift() ?? null
    }
    if (!this.current || this.current === 'viseme_sil') return { viseme: this.current, weight: 0, queued: this.queue.length }
    const p = this.t / step // 0..1 dentro del visema
    const fadeIn = Math.min(1, p / this.blend)
    const fadeOut = Math.min(1, (1 - p) / this.blend)
    return { viseme: this.current, weight: Math.min(fadeIn, fadeOut), queued: this.queue.length }
  }
}
