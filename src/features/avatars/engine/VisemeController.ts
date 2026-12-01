import { VISEMES, type Viseme } from '../rig/blendshapes'
import { VisemeScheduler } from './visemeScheduler'

/**
 * VisemeController: decide qué visema se ve y con qué peso, y cuánto se abre la mandíbula.
 *
 * Fuentes (en orden de prioridad):
 * 1. manual   → Avatar Studio.
 * 2. timeline → secuencia temporizada de visemas (INTERFAZ PREPARADA para la voz de la fase 04;
 *               hoy solo se usa en pruebas y en el Studio).
 * 3. text     → aproximación a partir del texto (textToVisemes), ~12 visemas/s.
 *
 * IMPORTANTE: no hay sincronización con audio en esta versión. La fuente «text» es una
 * aproximación visual y no pretende precisión fonética.
 */

export interface VisemeEvent {
  viseme: Viseme
  /** Segundos desde el inicio de la secuencia. */
  start: number
  end: number
  /** 0..1 (por defecto 1). */
  weight?: number
}

export interface VisemeOutput {
  viseme: Viseme | null
  weight: number
  /** Apertura de mandíbula aportada por el visema (0..1). */
  jaw: number
  source: 'manual' | 'timeline' | 'text' | 'none'
  /** true en el fotograma en que se canceló: la boca debe cerrarse sin amortiguar. */
  snap: boolean
}

/** Cuánto abre la mandíbula cada visema (aproximación articulatoria). */
export const VISEME_JAW: Record<Viseme, number> = {
  viseme_sil: 0,
  viseme_PP: 0,
  viseme_FF: 0.08,
  viseme_TH: 0.12,
  viseme_DD: 0.18,
  viseme_kk: 0.2,
  viseme_CH: 0.15,
  viseme_SS: 0.08,
  viseme_nn: 0.14,
  viseme_RR: 0.2,
  viseme_aa: 0.55,
  viseme_E: 0.32,
  viseme_I: 0.18,
  viseme_O: 0.42,
  viseme_U: 0.22,
}

const isViseme = (v: string | null | undefined): v is Viseme => !!v && (VISEMES as readonly string[]).includes(v)

export class VisemeController {
  private text = new VisemeScheduler()
  private timeline: VisemeEvent[] | null = null
  private clock = 0
  private manual: Viseme | null = null
  private cancelled = false

  /** Texto acumulado de la respuesta (solo se procesa lo nuevo). */
  feedText(fullText: string) {
    this.text.feed(fullText)
  }

  /** Secuencia temporizada (futura voz). Sustituye a la anterior. */
  playTimeline(events: VisemeEvent[]) {
    this.timeline = [...events].filter((e) => isViseme(e.viseme) && e.end > e.start).sort((a, b) => a.start - b.start)
    this.clock = 0
  }

  setManual(v: string | null) {
    this.manual = isViseme(v) ? v : null
  }

  /** Cancelación inmediata: vacía colas y cierra la boca en el siguiente fotograma. */
  cancel() {
    this.text.reset()
    this.timeline = null
    this.clock = 0
    this.cancelled = true
  }

  get hasTimeline() {
    return !!this.timeline
  }

  update(dt: number, opts: { speaking: boolean; enabled: boolean; articulation?: number }): VisemeOutput {
    const art = Math.max(0, Math.min(1, opts.articulation ?? 1))
    const snap = this.cancelled
    this.cancelled = false
    const out = (viseme: Viseme | null, w: number, source: VisemeOutput['source']): VisemeOutput => {
      const weight = viseme && viseme !== 'viseme_sil' ? w * art : 0
      return { viseme, weight, jaw: viseme ? VISEME_JAW[viseme] * weight : 0, source, snap }
    }

    if (this.manual) return out(this.manual, 1, 'manual')

    if (this.timeline) {
      this.clock += dt
      const ev = this.timeline.find((e) => this.clock >= e.start && this.clock < e.end)
      const last = this.timeline[this.timeline.length - 1]
      if (!ev && (!last || this.clock >= last.end)) {
        this.timeline = null
        return out('viseme_sil', 0, 'timeline')
      }
      if (!ev) return out('viseme_sil', 0, 'timeline')
      // Fundido de entrada/salida de 60 ms dentro de cada evento.
      const fade = Math.min(1, (this.clock - ev.start) / 0.06, (ev.end - this.clock) / 0.06)
      return out(ev.viseme, (ev.weight ?? 1) * fade, 'timeline')
    }

    if (opts.speaking && opts.enabled) {
      const f = this.text.update(dt)
      return out(f.viseme, f.weight, 'text')
    }
    this.text.reset()
    return out(null, 0, 'none')
  }
}

/** Convierte una lista de visemas en una secuencia temporizada a ritmo fijo (demostraciones). */
export function timelineFromVisemes(visemes: Viseme[], step = 0.09): VisemeEvent[] {
  return visemes.map((viseme, i) => ({ viseme, start: i * step, end: (i + 1) * step }))
}
