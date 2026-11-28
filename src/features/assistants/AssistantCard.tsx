import { Link } from 'react-router'
import { motion } from 'motion/react'
import { ArrowUpRight, MessageCircle } from 'lucide-react'
import type { AssistantConfig } from '@/core/types'
import { ROUTES } from '@/core/constants'
import { AvatarEngine } from '@/features/avatars/AvatarEngine'
import { accentVars } from '@/components/ui'
import { useSettingsStore } from '@/stores/settingsStore'

/**
 * Tarjeta de especialista.
 * Accesible con teclado: el nombre es un enlace real que se extiende a toda la tarjeta
 * (patrón «stretched link») y «Hablar» es un segundo enlace independiente encima.
 */
export function AssistantCard({ assistant: a, index = 0 }: { assistant: AssistantConfig; index?: number }) {
  const quality = useSettingsStore((s) => s.animationQuality)

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: index * 0.05, ease: [0.22, 1, 0.36, 1] }}
      whileHover="hover"
      className="group relative flex flex-col overflow-hidden rounded-card bg-bg-2 hairline shadow-soft transition-shadow duration-300 focus-within:shadow-lift hover:shadow-lift"
      aria-labelledby={`card-${a.id}`}
    >
      {/* Borde de acento al pasar el cursor o con foco */}
      <span
        className="pointer-events-none absolute inset-0 rounded-card opacity-0 transition-opacity duration-300 group-focus-within:opacity-100 group-hover:opacity-100"
        style={{ boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${a.color} 45%, transparent)` }}
      />
      {/* Escenario */}
      <div
        className="relative h-44 overflow-hidden"
        style={{
          background: `radial-gradient(90% 100% at 50% 0%, color-mix(in oklab, ${a.environment.base} 70%, ${a.color} 30%) 0%, ${a.environment.base} 60%, var(--color-bg-2) 100%)`,
        }}
        aria-hidden
      >
        <motion.div
          className="absolute inset-x-0 -bottom-2 mx-auto h-48 w-48"
          variants={{ hover: { y: -6, scale: 1.04 } }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        >
          <AvatarEngine
            assistant={a}
            framing="portrait"
            showStateFx={false}
            quality={quality === 'high' ? 'medium' : 'low'}
            className="h-full w-full"
          />
        </motion.div>
        <span className="absolute top-3 right-3 rounded-full bg-black/40 px-2 py-0.5 text-[10.5px] font-medium tracking-wide text-white">
          IA
        </span>
      </div>
      {/* Texto */}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-2">
          <span className="size-2 rounded-full" style={{ backgroundColor: a.color }} aria-hidden />
          <p className="accent-text text-xs font-medium" style={accentVars(a)}>
            {a.specialty}
          </p>
        </div>
        <h3 id={`card-${a.id}`} className="mt-1.5 text-lg font-semibold tracking-tight">
          <Link
            to={ROUTES.specialist(a.id)}
            className="rounded-sm after:absolute after:inset-0 after:rounded-card after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-primary-soft"
            aria-label={`${a.name}, ${a.specialty}. Ver perfil`}
          >
            {a.name}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-[13.5px] leading-relaxed text-muted">{a.tagline}</p>
        <div className="mt-auto flex items-center justify-between pt-5">
          <Link
            to={ROUTES.room(a.id)}
            className="accent-text relative z-10 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors"
            style={{ ...accentVars(a), backgroundColor: `color-mix(in oklab, ${a.color} 14%, transparent)` }}
            aria-label={`Hablar con ${a.name}`}
          >
            <MessageCircle className="size-3.5" aria-hidden /> Hablar
          </Link>
          <ArrowUpRight
            className="size-4 text-faint transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink"
            aria-hidden
          />
        </div>
      </div>
    </motion.article>
  )
}
