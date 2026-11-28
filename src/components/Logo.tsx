import { motion } from 'motion/react'

/** Isotipo TERAPH: un núcleo rodeado de órbitas (un equipo alrededor de ti). */
export function LogoMark({ size = 28, animated = false }: { size?: number; animated?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <defs>
        <linearGradient id="teraph-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#B7AEFF" />
          <stop offset="100%" stopColor="#8875FF" />
        </linearGradient>
      </defs>
      <motion.circle
        cx={20}
        cy={20}
        r={15}
        fill="none"
        stroke="url(#teraph-mark)"
        strokeWidth={2.6}
        strokeDasharray="70 30"
        strokeLinecap="round"
        initial={animated ? { pathLength: 0, rotate: -90 } : false}
        animate={animated ? { pathLength: 1, rotate: 0 } : undefined}
        transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
        style={{ originX: 0.5, originY: 0.5 }}
      />
      <circle cx={20} cy={20} r={8.5} fill="none" stroke="#8875FF" strokeOpacity={0.45} strokeWidth={1.4} />
      <circle cx={20} cy={20} r={4.2} fill="url(#teraph-mark)" />
      <circle cx={33.5} cy={13} r={2.2} fill="#B7AEFF" />
    </svg>
  )
}

export function Logo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      {!collapsed && <span className="text-[15px] font-semibold tracking-[0.22em]">TERAPH</span>}
    </div>
  )
}
