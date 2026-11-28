import { useNavigate } from 'react-router'
import { motion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { ASSISTANTS } from '@/config/assistants'
import { APP_TAGLINE, AI_DISCLAIMER, ROUTES } from '@/core/constants'
import { LogoMark } from '@/components/Logo'
import { Button } from '@/components/ui'
import { AvatarEngine } from '@/features/avatars/AvatarEngine'

const ease = [0.22, 1, 0.36, 1] as const

export default function WelcomePage() {
  const navigate = useNavigate()
  return (
    <div className="relative flex h-dvh w-full flex-col items-center justify-center overflow-hidden bg-bg px-6">
      {/* Fondo: halo suave y órbita */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <motion.div
          className="absolute top-1/2 left-1/2 aspect-square w-[900px] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ background: 'radial-gradient(circle, rgb(136 117 255 / 0.16) 0%, transparent 62%)' }}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 2.2, ease }}
        />
        <svg
          className="absolute top-1/2 left-1/2 aspect-square w-[min(760px,140vw)] -translate-x-1/2 -translate-y-1/2"
          viewBox="0 0 100 100"
        >
          <motion.circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke="#8875FF"
            strokeOpacity={0.14}
            strokeWidth={0.18}
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 2.4, ease, delay: 0.3 }}
          />
          <circle cx="50" cy="50" r="34" fill="none" stroke="#B7AEFF" strokeOpacity={0.06} strokeWidth={0.15} />
        </svg>
      </div>

      {/* Equipo en órbita */}
      <div className="relative mb-10 flex items-end justify-center gap-3 sm:gap-4">
        {ASSISTANTS.map((a, i) => (
          <motion.div
            key={a.id}
            initial={{ opacity: 0, y: 24, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.9, ease, delay: 0.9 + i * 0.08 }}
            className="size-12 overflow-hidden rounded-full sm:size-14"
            style={{
              background: `color-mix(in oklab, ${a.color} 26%, var(--color-surface))`,
              boxShadow: `0 0 0 1px color-mix(in oklab, ${a.color} 40%, transparent), 0 12px 30px -12px ${a.color}`,
              marginBottom: Math.abs(2.5 - i) < 1 ? 14 : Math.abs(2.5 - i) < 2 ? 6 : 0,
            }}
          >
            <AvatarEngine assistant={a} framing="portrait" showStateFx={false} quality="medium" className="h-full w-full" />
          </motion.div>
        ))}
      </div>

      <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1, ease }}>
        <LogoMark size={56} animated />
      </motion.div>

      <h1 className="mt-6 flex text-[44px] font-semibold tracking-[0.32em] sm:text-[64px]" aria-label="TERAPH">
        {'TERAPH'.split('').map((ch, i) => (
          <motion.span
            key={i}
            initial={{ opacity: 0, y: 14, filter: 'blur(8px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.8, ease, delay: 0.25 + i * 0.07 }}
            aria-hidden
          >
            {ch}
          </motion.span>
        ))}
      </h1>

      <motion.p
        className="mt-3 text-center text-lg text-muted sm:text-xl"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease, delay: 0.85 }}
      >
        «{APP_TAGLINE}»
      </motion.p>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease, delay: 1.3 }}
        className="mt-10"
      >
        <Button variant="primary" size="lg" onClick={() => navigate(ROUTES.home)} className="group min-w-52">
          Entrar en TERAPH
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </Button>
      </motion.div>

      <motion.p
        className="absolute bottom-6 max-w-lg px-6 text-center text-xs text-faint"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.8, duration: 1 }}
      >
        Desktop 0.1 · Prototipo con conversaciones simuladas. {AI_DISCLAIMER}
      </motion.p>
    </div>
  )
}
