import { useEffect, useId, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { TriangleAlert } from 'lucide-react'
import { useConfirmStore } from '@/stores/confirmStore'
import { Button } from './ui'

/**
 * Diálogo de confirmación accesible para acciones destructivas.
 * - role="alertdialog", título y descripción enlazados.
 * - El foco empieza en «Cancelar» (la opción segura) y queda atrapado dentro.
 * - Esc o clic fuera cancelan. Al cerrar, el foco vuelve a donde estaba.
 */
export function ConfirmHost() {
  const request = useConfirmStore((s) => s.request)
  const close = useConfirmStore((s) => s.close)
  const titleId = useId()
  const descId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!request) return
    returnFocus.current = document.activeElement as HTMLElement | null
    const t = window.setTimeout(() => cancelRef.current?.focus(), 10)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close(false)
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const items = dialogRef.current.querySelectorAll<HTMLElement>('button')
        const first = items[0]
        const last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last?.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first?.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('keydown', onKey)
      returnFocus.current?.focus?.()
    }
  }, [request, close])

  return (
    <AnimatePresence>
      {request && (
        <motion.div
          key="confirm"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && close(false)}
        >
          <motion.div
            ref={dialogRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descId}
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="w-full max-w-md rounded-panel bg-bg-2 p-6 shadow-lift hairline"
          >
            <div className="flex gap-4">
              {request.tone === 'danger' && (
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-danger/12 text-danger">
                  <TriangleAlert className="size-5" aria-hidden />
                </span>
              )}
              <div>
                <h2 id={titleId} className="text-[17px] font-semibold">
                  {request.title}
                </h2>
                <p id={descId} className="mt-2 text-sm leading-relaxed text-muted">
                  {request.description}
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button ref={cancelRef} variant="ghost" onClick={() => close(false)}>
                {request.cancelLabel ?? 'Cancelar'}
              </Button>
              <Button variant={request.tone === 'danger' ? 'danger' : 'primary'} onClick={() => close(true)}>
                {request.confirmLabel}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
