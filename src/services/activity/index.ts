/**
 * Registro de procesos activos (respuestas en streaming, escucha, temporizadores…).
 *
 * Cada sala de conversación registra su función de cancelación al montarse. Las acciones
 * de privacidad que borran datos llaman a `cancelAllActivity()` ANTES de borrar, para
 * que ninguna respuesta o audio en curso pueda volver a escribir datos después.
 */
type Cancel = () => void

const active = new Set<Cancel>()

export function registerActivity(cancel: Cancel): () => void {
  active.add(cancel)
  return () => active.delete(cancel)
}

/** Cancela todo lo registrado. Devuelve cuántos procesos se cancelaron. */
export function cancelAllActivity(): number {
  const list = [...active]
  list.forEach((cancel) => {
    try {
      cancel()
    } catch {
      /* una cancelación fallida no debe impedir el resto */
    }
  })
  return list.length
}

export const activeActivityCount = () => active.size
