import type { AssistantConfig } from '@/core/types'

/**
 * Entorno visual de cada especialista. Composición ligera en SVG/CSS
 * (sin imágenes externas). En la fase 3D se sustituirá por una escena R3F.
 */
export function EnvironmentScene({ assistant, className = '' }: { assistant: AssistantConfig; className?: string }) {
  const { color, environment } = assistant
  const base = environment.base
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden>
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(120% 90% at 50% 18%, color-mix(in oklab, ${base} 85%, ${color} 15%) 0%, ${base} 45%, var(--color-bg) 100%)`,
        }}
      />
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <Motif motif={environment.motif} color={color} />
      </svg>
      {/* Suelo y viñeta */}
      <div
        className="absolute inset-x-0 bottom-0 h-1/3"
        style={{ background: `linear-gradient(to top, var(--color-bg) 0%, transparent 100%)` }}
      />
      <div className="absolute inset-0" style={{ boxShadow: 'inset 0 0 220px 40px rgb(0 0 0 / 0.35)' }} />
    </div>
  )
}

function Motif({ motif, color }: { motif: AssistantConfig['environment']['motif']; color: string }) {
  const stroke = { stroke: color, strokeOpacity: 0.12, fill: 'none', strokeWidth: 1.5 }
  switch (motif) {
    case 'warm-room':
      return (
        <g>
          <circle cx={1240} cy={250} r={190} fill="#FFC99A" opacity={0.06} />
          <circle cx={1240} cy={250} r={90} fill="#FFD7B0" opacity={0.07} />
          <path d="M240 900V360a170 170 0 0 1 340 0V900" {...stroke} strokeOpacity={0.1} />
          <path d="M410 190V900" {...stroke} strokeOpacity={0.06} />
          <path d="M1180 900c0-90 40-150 120-170M1300 730c50 10 90 60 90 170" {...stroke} strokeOpacity={0.1} />
        </g>
      )
    case 'office':
      return (
        <g>
          {[180, 300, 420, 1180, 1300, 1420].map((x) => (
            <rect key={x} x={x} y={120} width={90} height={620} rx={6} {...stroke} strokeOpacity={0.08} />
          ))}
          {[240, 380, 520].map((y) => (
            <path key={y} d={`M180 ${y}H510M1180 ${y}H1510`} {...stroke} strokeOpacity={0.08} />
          ))}
          <rect x={560} y={90} width={480} height={260} rx={14} fill={color} opacity={0.035} />
        </g>
      )
    case 'grid':
      return (
        <g>
          {Array.from({ length: 17 }).map((_, i) => (
            <path key={`v${i}`} d={`M${800 + (i - 8) * 40} 560L${800 + (i - 8) * 180} 900`} {...stroke} strokeOpacity={0.09} />
          ))}
          {[600, 650, 715, 800].map((y) => (
            <path key={y} d={`M0 ${y}H1600`} {...stroke} strokeOpacity={0.07} />
          ))}
          <circle cx={800} cy={330} r={300} {...stroke} strokeOpacity={0.06} strokeDasharray="4 10" />
        </g>
      )
    case 'clinic':
      return (
        <g>
          <rect x={160} y={140} width={300} height={420} rx={40} fill="#fff" opacity={0.025} />
          <rect x={1140} y={140} width={300} height={420} rx={40} fill="#fff" opacity={0.025} />
          <path d="M1290 250v60M1260 280h60" stroke={color} strokeOpacity={0.18} strokeWidth={6} strokeLinecap="round" />
          <path d="M0 640C300 600 500 690 800 650S1300 600 1600 640" {...stroke} strokeOpacity={0.1} />
        </g>
      )
    case 'charts':
      return (
        <g>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect
              key={i}
              x={170 + i * 52}
              y={620 - i * 46}
              width={30}
              height={i * 46 + 40}
              rx={6}
              fill={color}
              opacity={0.05 + i * 0.008}
            />
          ))}
          <path d="M1120 600L1210 520L1290 560L1380 430L1470 380" {...stroke} strokeOpacity={0.18} strokeWidth={2.5} />
          {[
            [1210, 520],
            [1290, 560],
            [1380, 430],
            [1470, 380],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r={5} fill={color} opacity={0.22} />
          ))}
        </g>
      )
    case 'minimal-tech':
      return (
        <g>
          {[160, 260, 360].map((r) => (
            <circle key={r} cx={800} cy={340} r={r} {...stroke} strokeOpacity={0.07} />
          ))}
          {Array.from({ length: 12 }).map((_, i) => {
            const ang = (i / 12) * Math.PI * 2
            return (
              <circle key={i} cx={800 + Math.cos(ang) * 360} cy={340 + Math.sin(ang) * 360} r={3} fill={color} opacity={0.22} />
            )
          })}
        </g>
      )
  }
}
