import { memo, useEffect, useId } from 'react'
import { motion, useAnimate } from 'motion/react'
import type { AvatarAppearance, AvatarEmotion, AvatarState, HairStyle, OutfitStyle } from '@/core/types'
import type { AvatarRendererProps } from './types'

/**
 * Renderizador SVG provisional de los especialistas.
 * Personajes estilizados originales, dibujados con primitivas: sin recursos externos.
 * Implementa respiración, parpadeo, movimiento de cabeza, expresiones y lip-sync básico.
 */

const HEAD = 'M125 172C125 112 160 84 200 84C240 84 275 112 275 172C275 226 248 266 200 274C152 266 125 226 125 172Z'

/* ───────────── Pelo ───────────── */
const HAIR_BACK: Partial<Record<HairStyle, string>> = {
  'long-wavy':
    'M116 172C104 96 158 60 204 62C262 64 300 104 290 182C286 248 308 296 294 350C272 366 250 344 248 306L152 306C150 344 128 366 106 350C92 300 112 250 116 172Z',
  bob: 'M114 176C106 100 158 64 200 64C242 64 294 100 286 176C288 220 292 252 284 276C262 286 250 274 248 254L152 254C150 274 138 286 116 276C108 252 112 220 114 176Z',
  bun: 'M200 34a32 30 0 1 0 0.1 0Z',
}

const HAIR_FRONT: Record<HairStyle, string> = {
  'long-wavy':
    'M121 178C116 110 160 72 206 72C254 72 286 112 280 176C272 146 254 122 224 112C204 134 162 146 130 154C125 162 122 170 121 178Z',
  'side-part':
    'M123 168C116 104 158 70 202 70C250 70 284 104 278 162C273 136 262 120 250 112C222 118 176 112 150 98C137 118 129 142 123 168Z',
  'short-crop':
    'M126 160C122 106 160 78 200 78C240 78 278 106 274 160C268 132 250 112 200 110C150 112 132 132 126 160Z',
  bun: 'M124 170C120 104 160 76 200 76C240 76 280 104 276 170C271 134 244 110 200 106C156 110 129 134 124 170Z',
  textured:
    'M124 166C116 110 150 68 200 66C250 68 284 110 276 166C270 142 262 128 252 120L240 130L230 114L214 128L200 112L184 128L170 114L158 130L148 122C136 132 128 148 124 166Z',
  bob: 'M121 176C116 108 160 72 200 72C240 72 284 108 279 176L273 152C260 140 240 138 200 140C160 138 140 140 127 152Z',
}

/* ───────────── Ropa ───────────── */
function Outfit({ a, style }: { a: AvatarAppearance; style: OutfitStyle }) {
  const torso = 'M48 480C50 384 116 336 200 330C284 336 350 384 352 480Z'
  switch (style) {
    case 'cardigan':
      return (
        <g>
          <path d={torso} fill={a.outfit} />
          <path d="M162 334L200 404L238 334C224 331 212 330 200 330C188 330 176 331 162 334Z" fill={a.outfitAccent} opacity={0.55} />
          <path d="M162 334L200 404L200 480L150 480C150 420 154 370 162 334Z" fill="#000" opacity={0.06} />
          <path d="M238 334L200 404L200 480L250 480C250 420 246 370 238 334Z" fill="#000" opacity={0.06} />
          <circle cx={200} cy={428} r={3.5} fill={a.outfitAccent} />
          <circle cx={200} cy={454} r={3.5} fill={a.outfitAccent} />
        </g>
      )
    case 'suit-tie':
      return (
        <g>
          <path d={torso} fill={a.outfit} />
          <path d="M166 333L200 420L234 333C222 331 211 330 200 330C189 330 178 331 166 333Z" fill="#F4F6FB" />
          <path d="M192 346L208 346L212 360L204 430L200 438L196 430L188 360Z" fill={a.outfitAccent} />
          <path d="M192 346L208 346L204 356L196 356Z" fill="#000" opacity={0.2} />
          <path d="M166 333L200 420L178 480L150 480L140 400Z" fill="#000" opacity={0.18} />
          <path d="M234 333L200 420L222 480L250 480L260 400Z" fill="#000" opacity={0.18} />
        </g>
      )
    case 'jacket-high':
      return (
        <g>
          <path d={torso} fill={a.outfit} />
          <path d="M170 332C178 352 222 352 230 332C220 330 210 329 200 329C190 329 180 330 170 332Z" fill="#000" opacity={0.25} />
          <path d="M200 350L200 480" stroke="#fff" strokeOpacity={0.14} strokeWidth={2} />
          <path d="M84 404C110 386 130 380 150 378" stroke={a.outfitAccent} strokeWidth={4} strokeLinecap="round" opacity={0.85} />
          <path d="M316 404C290 386 270 380 250 378" stroke={a.outfitAccent} strokeWidth={4} strokeLinecap="round" opacity={0.85} />
        </g>
      )
    case 'coat':
      return (
        <g>
          <path d={torso} fill={a.outfit} />
          <path d="M170 334L200 396L230 334C220 331 210 330 200 330C190 330 180 331 170 334Z" fill={a.outfitAccent} />
          <path d="M170 334L200 396L188 480L140 480L132 400Z" fill="#0B1020" opacity={0.06} />
          <path d="M230 334L200 396L212 480L260 480L268 400Z" fill="#0B1020" opacity={0.06} />
          <rect x={244} y={420} width={34} height={6} rx={3} fill={a.outfitAccent} opacity={0.7} />
        </g>
      )
    case 'blazer-open':
      return (
        <g>
          <path d={torso} fill={a.outfit} />
          <path d="M168 333L200 390L232 333C221 331 211 330 200 330C189 330 179 331 168 333Z" fill="#EEF3F1" />
          <path d="M184 334L200 352L216 334" fill="none" stroke="#C9D3CF" strokeWidth={2} />
          <path d="M168 333L200 390L186 480L146 480L136 404Z" fill="#000" opacity={0.15} />
          <path d="M232 333L200 390L214 480L254 480L264 404Z" fill="#000" opacity={0.15} />
          <rect x={246} y={406} width={22} height={4} rx={2} fill={a.outfitAccent} />
        </g>
      )
    case 'turtleneck':
      return (
        <g>
          <path d={torso} fill={a.outfit} />
          <path d="M166 312C166 300 234 300 234 312L238 344C226 352 174 352 162 344Z" fill={a.outfit} />
          <path d="M166 318C186 326 214 326 234 318M164 330C186 338 214 338 236 330" stroke="#000" strokeOpacity={0.2} strokeWidth={2} fill="none" />
          <circle cx={200} cy={400} r={5} fill={a.outfitAccent} opacity={0.9} />
        </g>
      )
  }
}

/* ───────────── Expresiones ───────────── */
interface Expr {
  browLift: number
  /** >0 sube el extremo interior de las cejas (preocupación, empatía). */
  browTilt: number
  /** Desplazamiento extra de la ceja derecha (gesto de interés). */
  browAsym: number
  lookX: number
  lookY: number
  eyeOpen: number
  /** 0..1 — párpado inferior elevado: "ojos que sonríen". */
  eyeSquint: number
  smile: number
  /** Rubor adicional en las mejillas. */
  blush: number
  headRotate: number
  headY: number
}

const NEUTRAL_EXTRAS = { browAsym: 0, eyeSquint: 0, blush: 0 }

const EXPRESSIONS: Record<AvatarState, Expr> = {
  idle: { ...NEUTRAL_EXTRAS, browLift: 0, browTilt: 0, lookX: 0, lookY: 0, eyeOpen: 1, smile: 0.6, headRotate: 0, headY: 0 },
  listening: { ...NEUTRAL_EXTRAS, browLift: -3, browTilt: 1, lookX: 0, lookY: 0, eyeOpen: 1.08, smile: 0.75, headRotate: 3.5, headY: 2 },
  thinking: { ...NEUTRAL_EXTRAS, browLift: -2, browTilt: -2, lookX: -4, lookY: -4, eyeOpen: 0.92, smile: 0.15, headRotate: -3, headY: -1 },
  speaking: { ...NEUTRAL_EXTRAS, browLift: -1, browTilt: 0, lookX: 0, lookY: 0, eyeOpen: 1, smile: 0.45, headRotate: 0, headY: 0 },
  error: { ...NEUTRAL_EXTRAS, browLift: -2, browTilt: 4, lookX: 0, lookY: 1, eyeOpen: 0.95, smile: -0.4, headRotate: -1.5, headY: 2 },
}

/**
 * Objetivos de cada emoción. Se mezclan con la expresión del estado según la
 * intensidad, por lo que con intensidades bajas el cambio es muy sutil.
 */
const EMOTION_TARGETS: Record<AvatarEmotion, Partial<Expr>> = {
  neutral: {},
  attentive: { eyeOpen: 1.05, browLift: -1.5, headRotate: 2.5, smile: 0.62 },
  empathy: { browTilt: 5, browLift: -1, smile: 0.3, headRotate: 5, headY: 1.5, eyeOpen: 0.93, lookY: 1.2, blush: 0.05 },
  concern: { browTilt: 4.5, browLift: -2.5, smile: 0.05, eyeOpen: 1.05, headRotate: 2, headY: 1 },
  calm: { browTilt: 1.2, browLift: 0.5, smile: 0.4, eyeOpen: 0.86, eyeSquint: 0.15, headRotate: 0 },
  warmth: { smile: 1, eyeSquint: 0.55, blush: 0.09, browLift: -2, headRotate: -2.5 },
  curiosity: { browLift: -2.5, browAsym: -3.5, browTilt: -0.5, eyeOpen: 1.07, headRotate: -5, smile: 0.5 },
  serious: { browTilt: -2, browLift: 1, smile: 0.05, eyeOpen: 1.03, headRotate: 0, lookX: 0, lookY: 0 },
}

/** Mezcla dos colores hex (t = proporción del segundo). */
function mixHex(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const [x, y] = [p(a), p(b)]
  return `#${x.map((v, i) => Math.round(v + ((y[i] ?? v) - v) * t).toString(16).padStart(2, '0')).join('')}`
}

function blendExpression(base: Expr, target: Partial<Expr>, w: number, locked: (keyof Expr)[]): Expr {
  if (w <= 0) return base
  const out = { ...base }
  for (const key of Object.keys(target) as (keyof Expr)[]) {
    if (locked.includes(key)) continue
    const t = target[key]
    if (t !== undefined) out[key] = base[key] + (t - base[key]) * w
  }
  return out
}

function browPath(side: -1 | 1, style: AvatarAppearance['brows'], e: Expr) {
  const cx = 200 + side * 30
  const y = 160 + e.browLift + (side === 1 ? e.browAsym : 0)
  const inner = cx - side * 15
  const outer = cx + side * 15
  const innerY = y + 1 - e.browTilt
  const outerY = y + 2 + (style === 'strong' ? -1 : 0)
  const arch = style === 'soft' ? 5 : style === 'strong' ? 2 : 3
  return `M${inner} ${innerY}Q${cx} ${y - arch} ${outer} ${outerY}`
}

function mouthPath(open: number, smile: number) {
  const y = 240
  const w = 15 + open * 2 + Math.max(0, smile - 0.6) * 5
  if (open < 0.12) {
    const curve = y + smile * (smile > 0.6 ? 9 : 7)
    return { d: `M${200 - w} ${y}Q200 ${curve} ${200 + w} ${y}`, filled: false }
  }
  const top = y - 1 - open * 2
  const bottom = y + 4 + open * 15
  return { d: `M${200 - w} ${y}Q200 ${top} ${200 + w} ${y}Q200 ${bottom} ${200 - w} ${y}Z`, filled: true }
}

function SvgAvatarBase({ assistant, state, mouthOpen, quality, framing, emotion, emotionIntensity, reactionId }: AvatarRendererProps) {
  const a = assistant.avatar
  // En error la expresión del estado manda; pensando, la mirada sigue "buscando la respuesta".
  const weight = state === 'error' ? 0 : emotionIntensity * (state === 'thinking' ? 0.7 : 1)
  const e = blendExpression(EXPRESSIONS[state], EMOTION_TARGETS[emotion], weight, state === 'thinking' ? ['lookX', 'lookY'] : [])
  const gid = useId().replace(/:/g, '')
  const animated = quality !== 'low'

  // Leve asentimiento cuando el avatar "capta" una emoción nueva.
  const [nodScope, animateNod] = useAnimate<SVGGElement>()
  useEffect(() => {
    if (!reactionId || !animated || !nodScope.current) return
    void animateNod(nodScope.current, { y: [0, 3.2, -0.8, 0] }, { duration: 1.1, ease: 'easeInOut' })
  }, [reactionId, animated, animateNod, nodScope])
  const mouth = mouthPath(state === 'speaking' ? mouthOpen : 0, e.smile)
  const spring = { type: 'spring', stiffness: 120, damping: 16 } as const
  const lineColor = '#3A2420'
  const lidColor = mixHex(a.skin, a.skinShade, 0.35)

  return (
    <svg
      viewBox={framing === 'portrait' ? '70 30 260 300' : '0 20 400 460'}
      className="h-full w-full"
      role="img"
      aria-label={`Avatar de ${assistant.name}, asistente de IA`}
    >
      <defs>
        <radialGradient id={`skin-${gid}`} cx="50%" cy="40%" r="65%">
          <stop offset="0%" stopColor={a.skin} />
          <stop offset="100%" stopColor={a.skinShade} />
        </radialGradient>
        <linearGradient id={`hair-${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={a.hair} stopOpacity={1} />
          <stop offset="100%" stopColor={a.hair} stopOpacity={0.88} />
        </linearGradient>
        <linearGradient id={`cloth-${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity={0.1} />
          <stop offset="100%" stopColor="#000" stopOpacity={0.2} />
        </linearGradient>
      </defs>

      {/* Cuerpo con respiración */}
      <g className={animated ? 'animate-breathe' : undefined} style={{ transformOrigin: '200px 480px' }}>
        {HAIR_BACK[a.hairStyle] && a.hairStyle !== 'bun' && <path d={HAIR_BACK[a.hairStyle]} fill={`url(#hair-${gid})`} />}
        <Outfit a={a} style={a.outfitStyle} />
        <path d="M48 480C50 384 116 336 200 330C284 336 350 384 352 480Z" fill={`url(#cloth-${gid})`} />

        {/* Cuello */}
        {a.outfitStyle !== 'turtleneck' && (
          <>
            <path d="M178 250L222 250L224 318C214 330 186 330 176 318Z" fill={a.skinShade} />
            <path d="M178 286C190 296 210 296 222 286L222 300C210 308 190 308 178 300Z" fill="#000" opacity={0.08} />
          </>
        )}
        {a.outfitStyle === 'turtleneck' && <path d="M180 250L220 250L222 302L178 302Z" fill={a.skinShade} />}
        {a.accessory === 'pendant' && (
          <g>
            <path d="M182 318Q200 352 218 318" fill="none" stroke="#E9D9A6" strokeWidth={1.4} />
            <circle cx={200} cy={340} r={4.5} fill={assistant.color} stroke="#F4EBCB" strokeWidth={1.2} />
          </g>
        )}

        {/* Cabeza */}
        <motion.g
          style={{ originX: 0.5, originY: 0.95 }}
          animate={animated ? { rotate: e.headRotate, y: e.headY } : { rotate: 0, y: 0 }}
          transition={spring}
        >
          <g ref={nodScope}>
          <g className={animated && quality === 'high' ? 'animate-float' : undefined} style={{ animationDuration: '9s' }}>
            {a.hairStyle === 'bun' && <path d={HAIR_BACK.bun} fill={`url(#hair-${gid})`} />}
            {/* Orejas */}
            <ellipse cx={126} cy={190} rx={10} ry={17} fill={a.skinShade} />
            <ellipse cx={274} cy={190} rx={10} ry={17} fill={a.skinShade} />
            <path d={HEAD} fill={`url(#skin-${gid})`} />

            {/* Mejillas */}
            {[160, 240].map((cx) => (
              <motion.ellipse
                key={cx}
                cx={cx}
                cy={222}
                rx={14}
                ry={8}
                fill="#FF7E7E"
                animate={{ opacity: (state === 'listening' ? 0.2 : 0.12) + e.blush }}
                transition={{ duration: 0.8 }}
              />
            ))}

            {/* Ojos */}
            {([-1, 1] as const).map((side) => (
              <g key={side} transform={`translate(${200 + side * 30} 188)`}>
                <motion.g animate={{ scaleY: e.eyeOpen }} transition={spring}>
                  <g className={animated ? 'animate-blink' : undefined} style={{ transformOrigin: 'center', transformBox: 'fill-box' }}>
                    <ellipse rx={13} ry={9.5} fill="#FBFAF8" />
                    <motion.g animate={{ x: e.lookX, y: e.lookY }} transition={spring}>
                      <circle r={7.2} fill={a.eyes} />
                      <circle r={3.4} fill="#0D0A0A" />
                      <circle cx={2.4} cy={-2.6} r={1.9} fill="#fff" />
                    </motion.g>
                    <path d="M-14 -2Q0 -13 14 -2" fill="none" stroke={lineColor} strokeWidth={2.6} strokeLinecap="round" />
                    {/* Párpado inferior: "ojos que sonríen" (calidez, calma) */}
                    <motion.path
                      fill={lidColor}
                      animate={{
                        d: `M-16 14L-16 ${9.5 - e.eyeSquint * 3}Q0 ${9.5 - e.eyeSquint * 11} 16 ${9.5 - e.eyeSquint * 3}L16 14Z`,
                        opacity: e.eyeSquint > 0.03 ? 1 : 0,
                      }}
                      transition={spring}
                    />
                    <motion.path
                      fill="none"
                      stroke={lineColor}
                      strokeWidth={1.6}
                      strokeLinecap="round"
                      animate={{
                        d: `M-12 ${9.5 - e.eyeSquint * 3.5}Q0 ${9.5 - e.eyeSquint * 11} 12 ${9.5 - e.eyeSquint * 3.5}`,
                        opacity: e.eyeSquint > 0.03 ? Math.min(0.5, e.eyeSquint) : 0,
                      }}
                      transition={spring}
                    />
                  </g>
                </motion.g>
              </g>
            ))}

            {/* Cejas */}
            {([-1, 1] as const).map((side) => (
              <motion.path
                key={side}
                animate={{ d: browPath(side, a.brows, e) }}
                transition={spring}
                fill="none"
                stroke={a.hair}
                strokeWidth={a.brows === 'strong' ? 5 : 3.6}
                strokeLinecap="round"
              />
            ))}

            {/* Nariz */}
            <path d="M199 200Q194 216 199 219Q203 221 207 218" fill="none" stroke={a.skinShade} strokeWidth={2.4} strokeLinecap="round" />

            {/* Boca (lip-sync) */}
            <motion.path
              animate={{ d: mouth.d }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              fill={mouth.filled ? '#6B2E33' : 'none'}
              stroke={mouth.filled ? '#8C3E44' : '#9A4A4E'}
              strokeWidth={mouth.filled ? 1.5 : 3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Pelo delantero */}
            <path d={HAIR_FRONT[a.hairStyle]} fill={`url(#hair-${gid})`} />
            {a.hairStyle === 'long-wavy' && (
              <path d="M224 112C238 136 262 152 280 176" fill="none" stroke="#fff" strokeOpacity={0.08} strokeWidth={3} />
            )}

            {/* Accesorios */}
            {a.accessory === 'glasses' && (
              <g fill="none" stroke="#1A1D2A" strokeWidth={2.6}>
                <rect x={152} y={175} width={36} height={26} rx={9} fill="#fff" fillOpacity={0.06} />
                <rect x={212} y={175} width={36} height={26} rx={9} fill="#fff" fillOpacity={0.06} />
                <path d="M188 186Q200 181 212 186M152 184L128 180M248 184L272 180" />
              </g>
            )}
            {a.accessory === 'earpiece' && (
              <g>
                <rect x={270} y={180} width={10} height={18} rx={5} fill="#1B2030" />
                <path d="M275 196Q272 226 238 240" fill="none" stroke="#1B2030" strokeWidth={2} strokeLinecap="round" />
                <circle cx={238} cy={240} r={2.6} fill={assistant.color} />
              </g>
            )}
          </g>
          </g>
        </motion.g>
      </g>
    </svg>
  )
}

export const SvgAvatar = memo(SvgAvatarBase)
