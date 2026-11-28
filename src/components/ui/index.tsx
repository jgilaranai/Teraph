import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react'
import { forwardRef, useId } from 'react'
import { motion } from 'motion/react'
import { FlaskConical } from 'lucide-react'
import { SIMULATION_LABEL } from '@/core/constants'

/** Variables CSS de acento de un especialista (ver .accent-text). */
export const accentVars = (a: { color: string; colorSoft: string }) => ({ '--a': a.color, '--as': a.colorSoft }) as CSSProperties

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/* ───────────── Button ───────────── */
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: 'sm' | 'md' | 'lg'
  icon?: ReactNode
  accent?: string
}

const variants: Record<Variant, string> = {
  primary: 'bg-primary text-white hover:brightness-110 shadow-[0_8px_24px_-8px_var(--color-primary)]',
  secondary: 'bg-surface text-ink hairline hover:bg-surface-2',
  ghost: 'text-muted hover:text-ink hover:bg-white/[0.04]',
  danger: 'bg-danger/10 text-danger hover:bg-danger/20',
}
const sizes = { sm: 'h-8 px-3 text-[13px] gap-1.5', md: 'h-10 px-4 text-sm gap-2', lg: 'h-12 px-6 text-[15px] gap-2.5' }

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, accent, className, children, style, ...rest },
  ref,
) {
  const accentStyle =
    accent && variant === 'primary' ? { backgroundColor: accent, boxShadow: `0 8px 24px -10px ${accent}`, ...style } : style
  return (
    <button
      ref={ref}
      className={cx(
        'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xl font-medium transition-all duration-200 ease-[var(--ease-teraph)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40',
        variants[variant],
        sizes[size],
        className,
      )}
      style={accentStyle}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
})

/* ───────────── IconButton ───────────── */
interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  active?: boolean
  size?: 'sm' | 'md' | 'lg' | 'xl'
  tone?: 'default' | 'solid' | 'danger'
  accent?: string
}
export function IconButton({
  label,
  active,
  size = 'md',
  tone = 'default',
  accent,
  className,
  children,
  style,
  ...rest
}: IconButtonProps) {
  const s = { sm: 'size-8', md: 'size-10', lg: 'size-12', xl: 'size-16' }[size]
  const toneCls =
    tone === 'solid'
      ? 'text-white'
      : tone === 'danger'
        ? 'bg-danger/15 text-danger hover:bg-danger/25'
        : active
          ? 'bg-white/[0.08] text-ink'
          : 'text-muted hover:text-ink hover:bg-white/[0.05]'
  return (
    <button
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full transition-all duration-200 active:scale-95 disabled:opacity-40',
        s,
        toneCls,
        className,
      )}
      style={tone === 'solid' ? { backgroundColor: accent ?? 'var(--color-primary)', ...style } : style}
      {...rest}
    >
      {children}
    </button>
  )
}

/* ───────────── Card ───────────── */
export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('rounded-card bg-bg-2 hairline shadow-soft', className)}>{children}</div>
}

/* ───────────── Badges ───────────── */
export function SimulationBadge({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-0.5 text-[11px] font-medium text-warning',
        className,
      )}
      title="Contenido generado por el simulador local. No es asesoramiento profesional."
    >
      <FlaskConical className="size-3" />
      {SIMULATION_LABEL}
    </span>
  )
}

export function AIBadge({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium text-muted',
        className,
      )}
    >
      Asistente IA
    </span>
  )
}

export function Tag({ children, color, soft }: { children: ReactNode; color?: string; soft?: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium',
        color ? 'accent-text' : 'text-muted',
      )}
      style={{
        ...(color ? accentVars({ color, colorSoft: soft ?? color }) : {}),
        backgroundColor: color ? `color-mix(in oklab, ${color} 14%, transparent)` : 'rgb(255 255 255 / 0.05)',
      }}
    >
      {children}
    </span>
  )
}

/* ───────────── Switch ───────────── */
export function Switch({
  checked,
  onChange,
  label,
  accent,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  accent?: string
}) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx(
        'relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-200',
        !checked && 'bg-surface-2',
      )}
      style={checked ? { backgroundColor: accent ?? 'var(--color-primary)' } : undefined}
    >
      <motion.span
        className="absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow"
        animate={{ x: checked ? 20 : 0 }}
        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
      />
    </button>
  )
}

/* ───────────── Slider ───────────── */
export function Slider({
  value,
  onChange,
  min = 0,
  max = 1,
  step = 0.01,
  label,
  className,
}: {
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  step?: number
  label: string
  className?: string
}) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <input
      type="range"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className={cx('h-1.5 cursor-pointer appearance-none rounded-full accent-[var(--color-primary)]', className ?? 'w-full')}
      style={{ background: `linear-gradient(to right, var(--color-primary) ${pct}%, var(--color-surface-2) ${pct}%)` }}
    />
  )
}

/* ───────────── Segmented control ───────────── */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label: string
}) {
  const id = useId()
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl bg-bg p-1 hairline">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cx(
              'relative cursor-pointer rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition-colors',
              active ? 'text-ink' : 'text-muted hover:text-ink',
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-lg bg-surface shadow-soft"
                transition={{ type: 'spring', stiffness: 500, damping: 36 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/* ───────────── Page header ───────────── */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        {eyebrow && <p className="mb-2 text-xs font-semibold tracking-[0.14em] text-primary-soft uppercase">{eyebrow}</p>}
        <h1 className="text-balance text-[28px] leading-tight font-semibold tracking-tight lg:text-[32px]">{title}</h1>
        {description && <p className="mt-2 text-[15px] leading-relaxed text-muted">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  )
}

/* ───────────── Empty state ───────────── */
export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-line-strong px-6 py-16 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-surface text-muted">{icon}</div>
      <p className="font-medium">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
