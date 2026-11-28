import { motion } from 'motion/react'
import { LifeBuoy, Phone, X } from 'lucide-react'
import { resourcesFor, type RiskCategory } from '@/services/safety'

/**
 * Aviso de seguridad. Lo activa el detector de riesgo (services/safety), que es
 * independiente del sistema emocional y de la respuesta del asistente.
 */
export function SafetyBanner({ categories, onDismiss }: { categories: RiskCategory[]; onDismiss: () => void }) {
  const resources = resourcesFor(categories)
  return (
    <motion.section
      role="alert"
      aria-label="Recursos de ayuda"
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="relative w-full max-w-2xl rounded-2xl border border-danger/30 bg-[color-mix(in_oklab,var(--color-bg-2)_88%,#ff7a8a)] p-4 pr-12 shadow-lift backdrop-blur"
    >
      <div className="flex gap-3">
        <LifeBuoy className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />
        <div className="min-w-0">
          <p className="text-sm font-semibold">Si estás en peligro o necesitas ayuda ahora, no estás solo.</p>
          <p className="mt-1 text-xs text-muted">
            Este asistente es una IA y no puede atender emergencias. Contacta con estos servicios gratuitos:
          </p>
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {resources.map((r) => (
              <li key={r.phone}>
                <a
                  href={`tel:${r.phone}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-danger/15 px-3 py-1.5 text-sm font-semibold text-ink hover:bg-danger/25"
                  title={r.description}
                >
                  <Phone className="size-3.5 text-danger" aria-hidden />
                  {r.phone}
                  <span className="font-normal text-muted">· {r.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <button
        onClick={onDismiss}
        aria-label="Cerrar aviso de ayuda"
        className="absolute top-3 right-3 inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-white/[0.06] hover:text-ink"
      >
        <X className="size-4" />
      </button>
    </motion.section>
  )
}
