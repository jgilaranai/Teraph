import { useNavigate } from 'react-router'
import { motion } from 'motion/react'
import { ArrowUpRight, MessageCircle } from 'lucide-react'
import type { AssistantConfig } from '@/core/types'
import { ROUTES } from '@/core/constants'
import { AvatarEngine } from '@/features/avatars/AvatarEngine'
import { accentVars } from '@/components/ui'
import { useSettingsStore } from '@/stores/settingsStore'

export function AssistantCard({ assistant: a, index = 0 }: { assistant: AssistantConfig; index?: number }) {
  const navigate = useNavigate()
  const quality = useSettingsStore((s) => s.animationQuality)

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: index * 0.05, ease: [0.22, 1, 0.36, 1] }}
      whileHover="hover"
      className="group relative flex cursor-pointer flex-col overflow-hidden rounded-card bg-bg-2 hairline shadow-soft transition-shadow duration-300 hover:shadow-lift"
      onClick={() => navigate(ROUTES.specialist(a.id))}
      style={{ ['--accent' as string]: a.color }}
    >
      {/* Borde de acento al pasar el cursor */}
      <span
        className="pointer-events-none absolute inset-0 rounded-card opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${a.color} 45%, transparent)` }}
      />
      {/* Escenario */}
      <div
        className="relative h-44 overflow-hidden"
        style={{
          background: `radial-gradient(90% 100% at 50% 0%, color-mix(in oklab, ${a.environment.base} 70%, ${a.color} 30%) 0%, ${a.environment.base} 60%, var(--color-bg-2) 100%)`,
        }}
      >
        <motion.div
          className="absolute inset-x-0 -bottom-2 mx-auto h-48 w-48"
          variants={{ hover: { y: -6, scale: 1.04 } }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        >
          <AvatarEngine assistant={a} framing="portrait" showStateFx={false} quality={quality === 'high' ? 'medium' : 'low'} className="h-full w-full" />
        </motion.div>
        <span className="absolute top-3 right-3 rounded-full bg-black/25 px-2 py-0.5 text-[10.5px] font-medium tracking-wide text-white/80 backdrop-blur">
          IA
        </span>
      </div>
      {/* Texto */}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-2">
          <span className="size-2 rounded-full" style={{ backgroundColor: a.color }} />
          <p className="accent-text text-xs font-medium" style={accentVars(a)}>
            {a.specialty}
          </p>
        </div>
        <h3 className="mt-1.5 text-lg font-semibold tracking-tight">{a.name}</h3>
        <p className="mt-1 line-clamp-2 text-[13.5px] leading-relaxed text-muted">{a.tagline}</p>
        <div className="mt-auto flex items-center justify-between pt-5">
          <button
            onClick={(e) => {
              e.stopPropagation()
              navigate(ROUTES.room(a.id))
            }}
            className="accent-text inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors"
            style={{ ...accentVars(a), backgroundColor: `color-mix(in oklab, ${a.color} 14%, transparent)` }}
          >
            <MessageCircle className="size-3.5" /> Hablar
          </button>
          <ArrowUpRight className="size-4 text-faint transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
        </div>
      </div>
    </motion.article>
  )
}
